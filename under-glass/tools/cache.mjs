// Save linear irradiance as square-root encoded bytes. Decorrelation between
// adjacent cells improves lossless compression. The runtime uses native
// DecompressionStream and reverses the predictor before the first frame.
import {readFileSync,writeFileSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
const [,,source,dest,ny,spp,bounces]=process.argv
const height=Number(ny),volume=height**3*1.5,bed=480*320
if(!bounces)throw new Error('Usage: node tools/cache.mjs input.raw output.bin height samples bounces')
const raw=readFileSync(source)
if(raw.length!==4*(6*volume+bed))throw new Error('The probe file does not match the mesh dimensions')
const header=Buffer.alloc(16)
header.write('BENT')
header.writeUInt16LE(height,4)
header.writeUInt16LE(Number(spp),6)
header.writeUInt16LE(Number(bounces),8)
header.writeUInt16LE(480,10)
header.writeUInt16LE(320,12)
header.writeUInt16LE(1,14)
for(let i=raw.length-1;i>=4;i--)raw[i]-=raw[i-4]
const output=gzipSync(Buffer.concat([header,raw]),{level:7})
writeFileSync(dest,output)
console.log((output.length/1048576).toFixed(2)+' MiB, '+height+' cells high, '+spp+' rays/probe, '+bounces+' bounces')
