import {readFileSync,writeFileSync} from 'node:fs'
import {gzipSync} from 'node:zlib'


const [,,source,vertexPath,dest,rays,field,paths,depth]=process.argv
if(!rays)throw Error('Usage: canopy-cache.mjs input.raw world.tri.vtx output.bin samples [incident.raw paths depth]')
const raw=readFileSync(source),mesh=readFileSync(vertexPath)
const count=raw.length/2
if(count*20!==mesh.length||count%1!==0)throw Error('Vertex count mismatch')
const id=JSON.parse(readFileSync(vertexPath+'.json','utf8'))
if(id.count!==count)throw Error('Surface metadata does not match')
const bounced=field?readFileSync(field):null
if(bounced&&(bounced.length!==4*count||!Number(paths)||!Number(depth)))throw Error('Missing surface responses or invalid path metadata')
const header=Buffer.alloc(bounced?20:16)
header.write('LEAF')
header.writeUInt32LE(count,4)
header.writeUInt32LE(id.key,8)
header.writeUInt16LE(Number(rays),12)
header.writeUInt16LE(bounced?2:1,14)
if(bounced){
  header.writeUInt16LE(Number(paths),16)
  header.writeUInt16LE(Number(depth),18)
  for(let i=bounced.length-1;i>=4;i--)bounced[i]-=bounced[i-4]
}
const byKind={}
for(let i=0;i<count;i++){
  const m=mesh[20*i+18]
  const entry=byKind[m]??={n:0,openness:0,panel:0}
  entry.n++
  const a=raw[i*2]/255,b=raw[i*2+1]/255
  entry.openness+=a
  entry.panel+=b*b
}
for(const [name,v] of Object.entries(byKind)){
  console.log(name,v.n,'vertices, mean openness',(v.openness/v.n).toFixed(3),'softbox',(v.panel/v.n).toFixed(3))
}
for(let i=raw.length-1;i>=2;i--)raw[i]-=raw[i-2]
const result=gzipSync(Buffer.concat(bounced?[header,raw,bounced]:[header,raw]),{level:7})
writeFileSync(dest,result)
console.log('Wrote '+count+' vertex responses, '+(result.length/1048576).toFixed(2)+' MiB')
