// Optional GPU copy of the small, six-direction light field. Rebuild
// after compact-field.mjs with a local copy of Arm's astcenc (5.7.0).
// Run from under-glass with node tools/atlas.mjs /path/to/astcenc [threads] [asset-directory]
import {readFileSync,writeFileSync,mkdtempSync,unlinkSync,rmdirSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {execFileSync} from 'node:child_process'
import {gunzipSync} from 'node:zlib'
import {decodeLighting} from '../src/transport.js'

const [codec,workers='1',directory='assets']=process.argv.slice(2)
if(!codec)throw Error('usage: node tools/atlas.mjs /path/to/astcenc [threads] [asset-directory]')
const work=mkdtempSync(join(tmpdir(),'aquarium-'))
function compress(rgba,width,height,name){
  // Rows are already in texture coordinates. An uncompressed TGA avoids
  // colour-space metadata and any additional conversion by the encoder.
  const input=join(work,name+'.tga'),output=join(work,name+'.astc')
  const tga=Buffer.alloc(rgba.length+18)
  tga[2]=2;tga.writeUInt16LE(width,12);tga.writeUInt16LE(height,14)
  tga[16]=32;tga[17]=40
  for(let j=0;j<rgba.length;j+=4){
    tga[18+j]=rgba[j+2];tga[19+j]=rgba[j+1];tga[20+j]=rgba[j];tga[21+j]=rgba[j+3]
  }
  writeFileSync(input,tga)
  execFileSync(codec,['-cl',input,output,'4x4','-thorough','-silent','-j',workers])
  const data=readFileSync(output)
  if(data.readUInt32LE(0)!==0x5ca1ab13||data.length!==16+16*Math.ceil(width/4)*Math.ceil(height/4))
    throw Error('Unexpected ASTC payload size')
  unlinkSync(input);unlinkSync(output)
  return data
}

// 84 is divisible by four, so bricks never share a block across
// adjacent Z slices. The directional order stays exactly the same.
for(const key of ['transport','open-transport']){
  const plain=gunzipSync(readFileSync(join(directory,'mobile-'+key+'.bin')))
  const {volume,bed}=decodeLighting(plain)
  const {width,height,depth,data}=volume.image
  if(height%4!==0||height*depth>=65536||depth!==6*height)throw Error('Unexpected volume dimensions')
  const blocks=compress(data,width,height*depth,key)
  blocks.writeUIntLE(height,10,3)
  blocks.writeUIntLE(depth,13,3)
  plain.writeUInt16LE(2,14)
  const result=Buffer.concat([plain.subarray(0,16),blocks,bed.image.data])
  writeFileSync(join(directory,'gpu-'+key+'.bin'),result)
  console.log(key,result.length,process.uptime().toFixed(1))
}

rmdirSync(work)
