// The tablet's light file already repeats six-byte light samples.
// Intern identical samples once per planting for GPU use. Exact outliers
// remain separate entries. No channel is rounded during indexing.
import {THREE} from './core.js'
import {retire} from './storage.js'

export const lightLimit=7*65536
export function leafLights(bound){
  if(!bound||bound>lightLimit)return null
  // Two adjacent RGBA8 texels hold the visibility and incident light.
  // Each leaf uses one of five material tags below 32, leaving the top
  // three bits free. Zero in those bits denotes ordinary vertex light.
  const width=1024
  const bytes=new Uint8Array(Math.ceil(bound/512)*4*width)
  let capacity=16
  while(capacity<2*bound)capacity*=2
  const slots=new Uint32Array(capacity)
  const records=new Uint32Array(bytes.buffer)
  let used=0
  function index(g,coating){
    const a=g.attributes
    if(!a.visibility||!a.bounce)return
    const light=a.visibility.array,color=a.pigment.array,raw=a.bounce.array
    const v=new Uint16Array(light.buffer,light.byteOffset,light.byteLength/2)
    const rgb=new Uint32Array(raw.buffer,raw.byteOffset,raw.byteLength/4)
    for(let i=0;i<rgb.length;i++){
      const b=rgb[i],s=v[i]
      const mix=Math.imul(b^(b>>>16),0x85ebca6b)^Math.imul(s,0xc2b2ae35)
      let bucket=(mix^(mix>>>16))&(capacity-1)
      let address=slots[bucket]-1
      while(address>=0&&(records[2*address]!==b||records[2*address+1]!==s)){
        bucket=(bucket+1)&(capacity-1)
        address=slots[bucket]-1
      }
      if(address<0){
        if(used===bound)throw Error('Too many distinct leaf samples')
        address=used++
        slots[bucket]=address+1
        records[2*address]=b
        records[2*address+1]=s
      }
      coating[4*i+2]=address
      coating[4*i+3]=address>>>8
      color[4*i+3]+=(1+(address>>>16))*32
    }
    retire(raw)
    g.deleteAttribute('bounce')
  }
  function finish(){
    retire(slots)
    if(!used)return null
    const height=Math.ceil(used/512)
    const light=new THREE.DataTexture(bytes.subarray(0,height*4*width),width,height,THREE.RGBAFormat)
    light.needsUpdate=true
    return light
  }
  return {index,finish}
}
