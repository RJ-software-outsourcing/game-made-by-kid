// Offline compression of the two visibility and four irradiance channels.
// Group samples by lighting, never by vertex proximity. An edge that
// separates a bright leaf from a shaded leaf stays a sharp discontinuity.
import {readFileSync,writeFileSync} from 'node:fs'
import {gzipSync,gunzipSync} from 'node:zlib'
import {decodeOcclusion} from '../src/occlusion.js'
import {pathToFileURL} from 'node:url'

import {entries as colours,tableBegin} from '../src/light-palette.js'
const weight=[.728,1.14,.846,1.152,.62,1.284]
const curve=[0,.421,.488,.481,.564,.488]
const response=new Float64Array(1536)
for(let j=0;j<6;j++)for(let x=0;x<256;x++){
  response[j*256+x]=weight[j]*x*(1-curve[j]+curve[j]*x/255)
}

// Split the group with the greatest remaining error first. All entries
// live in a single permutation even when the tank has 10M+ vertices.
function partition(samples,count,entries){
  const index=new Uint32Array(count)
  for(let i=0;i<count;i++)index[i]=i
  const sum=new Float64Array(6),sq=new Float64Array(6),raw=new Float64Array(6)
  function group(start,end){
    sum.fill(0);sq.fill(0);raw.fill(0)
    for(let i=start;i<end;i++){
      const k=6*index[i]
      for(let j=0;j<6;j++){
        const v=samples[k+j],r=response[j*256+v]
        sum[j]+=r;sq[j]+=r*r;raw[j]+=v
      }
    }
    const n=end-start
    let axis=0,error=1e-5
    for(let j=0;j<6;j++){
      const s=sq[j]-sum[j]*sum[j]/n
      if(s>error){axis=j;error=s}
    }
    return {start,end,error,axis,cut:raw[axis]/n,lo:null,hi:null}
  }
  const tree=group(0,count),queue=[tree]
  function push(item){
    let i=queue.length
    while(i>0){
      const parent=(i-1)>>1
      if(queue[parent].error>=item.error)break
      queue[i]=queue[parent];i=parent
    }
    queue[i]=item
  }
  function pop(){
    const first=queue[0],last=queue.pop()
    if(!queue.length)return first
    let i=0
    while(i*2+1<queue.length){
      let child=i*2+1
      if(child+1<queue.length&&queue[child].error<queue[child+1].error)child++
      if(queue[child].error<=last.error)break
      queue[i]=queue[child];i=child
    }
    queue[i]=last
    return first
  }
  for(let n=1;n<entries&&queue[0]?.error>1e-4;){
    const item=pop(),{axis,start,end,cut}=item
    let i=start,j=end
    while(i<j){
      if(samples[6*index[i]+axis]<=cut){i++;continue}
      const tmp=index[--j]
      index[j]=index[i];index[i]=tmp
    }
    if(i===start||i===end)continue
    push(item.lo=group(start,i))
    push(item.hi=group(i,end))
    n++
  }
  return {tree,index}
}

export function encodeLight(cache,entries=colours){
  const {count,key,samples,data,incident,paths,depth}=cache
  if(!incident||!paths||!depth||!Number.isInteger(entries)||entries<2||entries>colours)
    throw Error('A full surface cache and a 16-bit palette are required')
  const source=new Uint8Array(count*6)
  for(let i=0;i<count;i++){
    const k=6*i
    source[k]=data[i*2];source[k+1]=data[i*2+1]
    for(let j=0;j<4;j++)source[k+2+j]=incident[i*4+j]
  }
  const {tree,index}=partition(source,count,entries)
  const header=Buffer.alloc(tableBegin)
  header.write('LEAF')
  header.writeUInt32LE(count,20);header.writeUInt32LE(key,8)
  header.writeUInt16LE(samples,12);header.writeUInt16LE(3,14)
  header.writeUInt16LE(paths,16);header.writeUInt16LE(depth,18)
  const palette=Buffer.alloc(colours*6)
  const codes=Buffer.alloc(count*2)
  const sum=new Float64Array(6),deltas=new Float64Array(6),peak=new Uint8Array(6)
  let filled=0,escaped=0
  function visit(node){
    if(node.lo){visit(node.lo);visit(node.hi);return}
    const {start,end}=node
    sum.fill(0)
    for(let i=start;i<end;i++){
      const k=6*index[i]
      for(let j=0;j<6;j++)sum[j]+=source[k+j]
    }
    const o=6*filled
    for(let j=0;j<6;j++)palette[o+j]=Math.round(sum[j]/(end-start))
    for(let i=start;i<end;i++){
      const id=index[i]
      // The shader squares the direct and indirect terms. Bound the
      // error after that curve too, especially on wet, bright facets.
      let original=false
      for(let j=0;j<6;j++){
        const x=source[6*id+j],y=palette[o+j]
        const d=Math.abs(y-x)
        if(j===0?d>10:d>14||d*(x+y)>2320){original=true;break}
      }
      if(original){
        codes[2*id]=255;codes[2*id+1]=255
        escaped++
        continue
      }
      codes[2*id]=filled;codes[2*id+1]=filled>>>8
      for(let j=0;j<6;j++){
        const d=Math.abs(palette[o+j]-source[6*id+j])
        deltas[j]+=d;peak[j]=Math.max(peak[j],d)
      }
    }
    filled++
  }
  visit(tree)
  const extra=Buffer.alloc(6*escaped)
  let offset=0
  for(let i=0;i<count;i++)if(codes[2*i]===255&&codes[2*i+1]===255){
    for(let j=0;j<6;j++)extra[offset++]=source[6*i+j]
  }
  header.writeUInt32LE(header.length+palette.length+codes.length+extra.length,4)
  return {bytes:Buffer.concat([header,palette,codes,extra]),filled,escaped,
    mae:Array.from(deltas,n=>+(n/count).toFixed(4)),peak:[...peak]}
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const [,,src,dest]=process.argv
  if(!dest)throw Error('Usage: node tools/compact-canopy.mjs assets/canopy.bin assets/mobile-canopy.bin')
  const input=readFileSync(src)
  const cache=decodeOcclusion(gunzipSync(input))
  const {bytes,...stats}=encodeLight(cache)
  const compressed=gzipSync(bytes,{level:7})
  writeFileSync(dest,compressed)
  console.log({vertices:cache.count,...stats,input:input.length,output:compressed.length})
}
