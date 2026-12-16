import {release} from './storage.js'
import {THREE} from './core.js'

// A restart ends each run. Preserve the original triangle order, winding
// and the boundaries of the ranges that can be exposed by a moving shoot.
// Choosing the parity of the first triangle is what lets a row continue
// around a stem without having to swap two corners of a quad.
export const stripStep=384*3
let pool=new Uint16Array(0)

export function strips(input,ranges=null){
  const big=input instanceof Uint32Array
  if(!big&&!(input instanceof Uint16Array)||input.length%3||input.length<240)return null
  const n=input.length,restart=big?4294967295:65535
  if(input.includes(restart))return null
  const size=Math.ceil(n*4/3)
  if(!big&&size>pool.length)pool=new Uint16Array(size)
  const output=big?new Uint32Array(size):pool
  const parts=ranges?ranges.length:Math.ceil(n/stripStep)
  const offsets=new Uint32Array(parts+1)
  let cursor=0
  for(let part=0;part<parts;part++){
    offsets[part]=cursor
    const base=ranges?ranges[part].start:part*stripStep
    const end=ranges?base+ranges[part].count:Math.min(base+stripStep,n)
    for(let i=base;i<end;){
      let a=input[i],b=input[i+1],c=input[i+2]
      i+=3
      let d=-1
      if(i<end){
        d=third(input,i,c,b)
        if(d<0){
          d=third(input,i,a,c)
          if(d>=0){const t=a;a=b;b=c;c=t}
          else{
            d=third(input,i,b,a)
            if(d>=0){const t=c;c=b;b=a;a=t}
          }
        }
      }
      if(d<0){
        output[cursor++]=a;output[cursor++]=b;output[cursor++]=c;output[cursor++]=restart
        continue
      }
      const odd=i+3<end&&third(input,i+3,d,b)>=0&&third(input,i+3,c,d)<0
      if(odd)output[cursor++]=a
      output[cursor++]=a
      output[cursor++]=odd?c:b
      output[cursor++]=odd?b:c
      output[cursor++]=d
      i+=3
      let x=odd?b:c,y=d,flip=odd
      while(i<end){
        const t=flip?third(input,i,y,x):third(input,i,x,y)
        if(t<0)break
        output[cursor++]=t
        flip=!flip;x=y;y=t;i+=3
      }
      output[cursor++]=restart
    }
  }
  offsets[offsets.length-1]=cursor
  if(cursor>.89*n)return null
  const data=big&&output.buffer.transfer?new Uint32Array(output.buffer.transfer(cursor*4)):output.slice(0,cursor)
  return {data,offsets}
}

function third(input,i,a,b){
  const p=input[i],q=input[i+1],r=input[i+2]
  return p===a&&q===b?r:q===a&&r===b?p:r===a&&p===b?q:-1
}

// Three's single-mesh draw path defaults to TRIANGLES. At the direct
// draw boundary submit strips for eligible static streams. A range may
// be specified by the view frustum, the material group or both. Never
// change a source range, a BVH, or the indices used by the feet.
// The adapter owns only this renderer and this GL context.
export function linkStrips(renderer){
  const gl=renderer.getContext(),draw=gl.drawElements,direct=renderer.renderBufferDirect
  const linked=new WeakMap()
  let running=false
  const issue=function(mode,count,type,offset){
    return draw.call(this,running&&mode===gl.TRIANGLES?gl.TRIANGLE_STRIP:mode,count,type,offset)
  }
  try{gl.drawElements=issue}catch{return}
  if(gl.drawElements!==issue)return
  const stats={original:0,packed:0,count:0,skipped:0}
  function connect(index){
    const slices=index.regions||index.finishes
    const got=strips(index.array,slices)
    if(!got){linked.set(index,null);stats.skipped++;return null}
    const gpu=new THREE.BufferAttribute(got.data,1)
    gpu.onUpload(release)
    // No further reads are needed after the visibility tables are built.
    // Keep the logical count and release only streams that explicitly
    // relinquish CPU ownership. The original foot grid stays untouched.
    if(index.onUploadCallback===release)release.call(index)
    const edges=slices?new Map():null
    if(slices)for(let i=0;i<slices.length;i++)edges.set(slices[i].start,got.offsets[i])
    const record={gpu,offsets:got.offsets,edges}
    linked.set(index,record)
    stats.original+=index.count*got.data.BYTES_PER_ELEMENT;stats.packed+=got.data.byteLength;stats.count++
    return record
  }
  renderer.renderBufferDirect=function(camera,scene,g,material,object,group){
    const index=g.index
    if(!index||object.isInstancedMesh||!object.isMesh||material.wireframe)return direct.apply(this,arguments)
    let record=linked.get(index)
    if(record===undefined){
      if(!material.defines?.FLORA&&!index.regions&&!index.finishes)return direct.apply(this,arguments)
      record=connect(index)
    }
    if(!record)return direct.apply(this,arguments)
    const {start,count}=g.drawRange,{gpu,offsets,edges}=record
    const from=group?Math.max(start,group.start):start
    const end=Math.min(index.count,start+count,group?group.start+group.count:Infinity)
    if(from>=end)return
    const a=edges?edges.get(from):offsets[from/stripStep]
    const b=end===index.count?gpu.count:edges?edges.get(end):offsets[end/stripStep]
    if(a===undefined||b===undefined)throw Error('Unexpected clipping interval '+from+'..'+end+' of '+index.count)
    g.index=gpu
    g.setDrawRange(a,b-a)
    running=true
    try{
      // The group's material has already been selected by Three.
      const result=direct.call(this,camera,scene,g,material,object,null)
      this.info.render.triangles+=(end-from-(b-a))/3
      return result
    }finally{
      g.index=index
      g.setDrawRange(start,count)
      running=false
    }
  }
  function prepare(index){
    if(index&&!linked.has(index))connect(index)
  }
  return {prepare,stats}
}
