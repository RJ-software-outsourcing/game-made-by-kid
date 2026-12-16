import {asset,unpack} from './archive.js'
import {retire} from './storage.js'
import {THREE} from './core.js'

export function decodeLighting(bytes){
  const meta=new DataView(bytes.buffer,bytes.byteOffset)
  const size=meta.getUint16(4,true),width=1.5*size,samples=meta.getUint16(6,true)
  const bounces=meta.getUint16(8,true)
  const bedWidth=meta.getUint16(10,true),bedHeight=meta.getUint16(12,true)
  const length=width*size*size*24
  if(meta.getUint32(0)!==0x42454e54||meta.getUint16(14,true)!==1||length+16+4*bedWidth*bedHeight!==bytes.length)
    throw Error('Invalid light field')
  const data=bytes.subarray(16)
  for(let i=4;i<data.length;i++)data[i]+=data[i-4]
  const volume=new THREE.Data3DTexture(data.subarray(0,length),width,size,size*6)
  const bed=new THREE.DataTexture(data.subarray(length),bedWidth,bedHeight)
  for(const tex of [volume,bed]){
    tex.magFilter=tex.minFilter=THREE.LinearFilter
    tex.format=THREE.RGBAFormat
    tex.needsUpdate=true
  }
  return {volume,bed,size,samples,bounces}
}
export async function loadLighting(file){
  if(!globalThis.DecompressionStream)return null
  const response=await asset(file)
  if(!response.ok)throw new Error('Could not load the light field')
  const light=decodeLighting(await unpack(response,h=>16+
    36*h.getUint16(4,true)**3+4*h.getUint16(10,true)*h.getUint16(12,true)))
  immutable(light.bed);immutable(light.volume)
  return light
}

export function decodeGloss(bytes){
  const meta=new DataView(bytes.buffer,bytes.byteOffset)
  const h=meta.getUint32(4,true),samples=meta.getUint32(8,true),depth=meta.getUint32(12,true)
  const offset=16+12*depth
  if(meta.getUint32(0,true)!==0x53534c47||depth!==12||offset+8*h*h*depth!==bytes.length)
    throw Error('Invalid specular cache')
  const centres=Array.from({length:depth},(_,i)=>{
    const k=16+i*12
    return new THREE.Vector3(meta.getFloat32(k,true),meta.getFloat32(k+4,true),meta.getFloat32(k+8,true))
  })
  const map=new THREE.DataArrayTexture(bytes.subarray(offset),2*h,h,depth)
  map.wrapS=THREE.RepeatWrapping
  map.magFilter=THREE.LinearFilter
  map.minFilter=THREE.LinearMipmapLinearFilter
  map.generateMipmaps=true
  map.needsUpdate=true
  return {map,centres,samples}
}
export async function loadGloss(file='assets/gloss.bin'){
  const response=await asset(file)
  if(!response.ok)throw Error('Could not load the local reflection atlas')
  const gloss=decodeGloss(new Uint8Array(await response.arrayBuffer()))
  immutable(gloss.map)
  return gloss
}

// These maps never change after upload. Keep the GPU copies while
// playing. Context restoration rebuilds the scene and its light tables.
export function immutable(texture){
  if(texture)texture.onUpdate=()=>{
    retire(texture.image.data)
    texture.image.data=null
    // The context-loss handler rebuilds all maps before resuming.
    texture.onUpdate=null
  }
  return texture
}

// Retain all six lighting directions on devices whose 3D texture
// depth cannot take the tall atlas. Stack two rows of three instead.
// Only if that is still too large, resample the Z axis in linear light.
export function fitField(light,limit){
  if(!light||light.volume.image.depth<=limit)return
  const {size:h,volume}=light,{data,width:w}=volume.image
  const z=Math.min(h,Math.floor(limit/3))
  if(w>limit||2*h>limit||!z)throw Error('3D light texture limit is too small')
  const sheet=new Uint8Array(w*h*z*24)
  const row=4*w*h
  for(let face=0;face<6;face++)for(let k=0;k<z;k++){
    const src=(k+.5)*h/z-.5
    const a=Math.floor(src),b=Math.min(h-1,a+1),t=src-a
    const first=row*(h*face+a)
    const out=row*((face&1)+2*(z*(face>>1)+k))
    if(h===z){
      sheet.set(data.subarray(first,first+row),out)
    }else{
      const last=row*(h*face+b)
      for(let i=0;i<row;i++){
        const x=data[first+i],y=data[last+i]
        sheet[out+i]=Math.round(Math.sqrt((1-t)*x*x+t*y*y))
      }
    }
  }
  // The small soil chart shares its source ArrayBuffer with the volume.
  light.bed.image.data=light.bed.image.data.slice()
  volume.image={data:sheet,width:w,height:2*h,depth:3*z}
  light.stackDepth=z
  volume.needsUpdate=true
}
