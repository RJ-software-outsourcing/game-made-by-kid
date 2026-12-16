// A narrow leaf can fall between samples at one raster scale. Retain
// potential visibility at any scale. All sweeps start at the same time,
// so the number of distinct poses per view is the longest sweep.
import {gunzipSync,gzipSync} from 'node:zlib'
import {readFileSync,writeFileSync} from 'node:fs'

const [,,output,...inputs]=process.argv
if(inputs.length<2)throw Error('Usage: node tools/union.mjs output.bin first.bin second.bin [...]')
let result
for(const file of inputs){
  const a=gunzipSync(readFileSync(file))
  const kind=a.toString('ascii',0,4)
  if(!['CULL','RETN'].includes(kind)||a.length!==20+(kind==='RETN'?2:1)*a.readUInt32LE(4))throw Error('Bad mask')
  if(!result){result=a;continue}
  if(!result.subarray(0,14).equals(a.subarray(0,14))||!result.subarray(16,20).equals(a.subarray(16,20)))
    throw Error('Masks refer to different geometry, views or packets')
  result.writeUInt16LE(Math.max(result.readUInt16LE(14),a.readUInt16LE(14)),14)
  for(let i=20;i<a.length;i++)result[i]|=a[i]
}
writeFileSync(output,gzipSync(result,{level:9}))
