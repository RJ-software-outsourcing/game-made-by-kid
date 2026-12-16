import {readFileSync,writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'

// Portable probes start at mip level one. Use the same arithmetic
// average as the RGBA8 hardware mip chain used for the full atlas.
// Every latitude, longitude and array layer is reduced independently.
export function firstMip(bytes){
  if(bytes.length<16)throw Error('Invalid reflection atlas')
  const b=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
  const h=b.getUint32(4,true),layers=b.getUint32(12,true)
  const head=16+12*layers,sourceStride=8*h
  if(b.getUint32(0,true)!==0x53534c47||h<2||h%2||layers!==12||head+sourceStride*h*layers!==bytes.length)
    throw Error('Invalid reflection atlas')
  const result=new Uint8Array(head+2*h*h*layers)
  result.set(bytes.subarray(0,head))
  new DataView(result.buffer).setUint32(4,h/2,true)
  let write=head
  for(let base=head;base<bytes.length;base+=sourceStride*2){
    for(let k=base;k<base+sourceStride;k+=8){
      for(let j=k;j<k+4;j++){
        result[write++]=(bytes[j]+bytes[j+4]+bytes[j+sourceStride]+bytes[j+sourceStride+4]+2)>>2
      }
    }
  }
  return result
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const [,,src,dest]=process.argv
  if(!dest)throw Error('Usage: node tools/compact-gloss.mjs assets/gloss.bin assets/mobile-gloss.bin')
  writeFileSync(dest,firstMip(readFileSync(src)))
}
