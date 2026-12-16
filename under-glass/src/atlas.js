import {THREE} from './core.js'
import {asset,discardAsset,table} from './archive.js'
import {immutable,loadLighting} from './transport.js'

const blockSize=(width,height,depth)=>Math.ceil(width/4)*Math.ceil(height/4)*depth*16
function header(view){
  if(view.byteLength<16||view.getUint32(0)!==0x42454e54||view.getUint16(14,true)!==2)
    throw Error('Invalid native field header')
  const read=i=>view.getUint16(i,true)
  const size=read(4),samples=read(6),bounces=read(8),w=read(10),h=read(12)
  if(!size||size%4||!w||!h||!samples||!bounces)throw Error('Invalid light field dimensions')
  const start=32+blockSize(1.5*size,size,6*size)
  return {size,samples,bounces,w,h,start,length:start+w*h*4}
}

// Each ASTC slice contains whole 4 × 4 blocks. The end of a row may
// be padded. The lighting under the stones remains a plain RGBA texture.
export function readVolume(bytes){
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
  const {size,samples,bounces,w,h,start,length}=header(view)
  if(bytes.length!==length||view.getUint32(16,true)!==0x5ca1ab13||
     view.getUint8(20)!==4||view.getUint8(21)!==4||view.getUint8(22)!==1)
    throw Error('Invalid native field payload')
  const read=i=>view.getUint16(i,true)+65536*view.getUint8(i+2)
  const width=read(23),height=read(26),depth=read(29)
  if(width*2!==size*3||depth!==6*size||height!==size)throw Error('Inconsistent light field sizes')
  const entry={width,height,depth,data:bytes.subarray(32,start)}
  return {size,samples,bounces,entry,w,h,pixels:bytes.slice(start)}
}

// The bundled WebGL renderer supports compressed arrays but only uploads
// plain bytes to sampler3D. Install this read-only volume once, preserving
// the binding cached by Three. This avoids an extra texture fetch per Z
// neighbour and keeps fixed-function trilinear interpolation.
function texture3D(renderer,{width,height,depth,data}){
  const gl=renderer.getContext(),max=gl.getParameter(gl.MAX_3D_TEXTURE_SIZE)
  if(depth>max||width>max||height>max)throw Error('Field exceeds device limit')
  const object=gl.createTexture()
  if(!object)throw Error('Could not allocate volume')
  const target=gl.TEXTURE_3D,last=gl.getParameter(gl.TEXTURE_BINDING_3D)
  try{
    gl.bindTexture(target,object)
    for(const name of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T,gl.TEXTURE_WRAP_R])
      gl.texParameteri(target,name,gl.CLAMP_TO_EDGE)
    gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
    gl.texParameteri(target,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
    gl.compressedTexImage3D(target,0,THREE.RGBA_ASTC_4x4_Format,width,height,depth,0,data)
    if(gl.getError()!==gl.NO_ERROR)throw Error('Compressed 3D textures unavailable')
  }catch(error){
    gl.deleteTexture(object)
    throw error
  }finally{
    gl.bindTexture(target,last)
  }
  const texture=new THREE.Data3DTexture(null,width,height,depth)
  texture.minFilter=texture.magFilter=THREE.LinearFilter
  const record=renderer.properties.get(texture)
  record.__webglTexture=object
  record.__version=texture.version
  renderer.info.memory.textures++
  function dispose(){
    texture.removeEventListener('dispose',dispose)
    renderer.properties.remove(texture)
    gl.deleteTexture(object)
    renderer.info.memory.textures--
  }
  texture.addEventListener('dispose',dispose)
  return texture
}

export function canUseBlocks(renderer){
  const gl=renderer.getContext()
  try{
    const extension=gl.getExtension('WEBGL_compressed_texture_astc')
    if(!extension?.getSupportedProfiles().includes('ldr')||
       gl.getParameter(gl.MAX_3D_TEXTURE_SIZE)<504)return false
    // A device can advertise ASTC but reject the 3D target. Probe once,
    // before starting either fetch. Use a constant-colour LDR block.
    const data=Uint8Array.of(0xfc,0xfd,255,255,255,255,255,255,0,0,0,0,0,0,255,255)
    texture3D(renderer,{width:4,height:4,depth:1,data}).dispose()
    return true
  }catch{return false}
}
async function fieldMap(renderer,url){
  const response=await asset(url)
  if(!response.ok)throw Error('Could not read the native light field')
  const bytes=await table(response.body,view=>header(view).length)
  const {size,samples,bounces,entry,w,h,pixels}=readVolume(bytes)
  const volume=texture3D(renderer,entry)
  const bed=new THREE.DataTexture(pixels,w,h)
  bed.magFilter=bed.minFilter=THREE.LinearFilter
  bed.needsUpdate=true
  immutable(bed)
  return {size,samples,bounces,volume,bed}
}

export async function lightingFor(renderer,preferNative,file,nativeFile){
  if(preferNative&&nativeFile){
    try{
      const field=await fieldMap(renderer,nativeFile)
      discardAsset(file)
      return field
    }catch{
      // Older caches, partial downloads and driver allocation failures
      // can use the same grid and directional interpolation in RGBA8.
    }
  }
  if(nativeFile)discardAsset(nativeFile)
  return loadLighting(file)
}
