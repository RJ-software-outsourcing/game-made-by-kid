import {asset,unpack} from './archive.js'
import {min,max,mix,sat} from './core.js'

// Four sampled spherical offsets of the actual rock surfaces. A larva's
// rostrum can enter a crevice that an Amano's carapace must span.
export const radii=[.016,.052,.119,.229]
export const rate=32,cols=30*rate+1,rows=20*rate+1,area=cols*rows
const levels=Float32Array.from({length:256},(_,i)=>(i/151)**3)
export const quantize=h=>min(255,Math.ceil(151*Math.cbrt(max(0,h))))
const size=()=>16+radii.length*area

export function grainHash(beds){
  let state=0x811c9dc5
  for(const mesh of beds){
    const values=mesh.instanceMatrix.array
    state=Math.imul(state^mesh.count,16777619)
    for(let j=3;j<values.length;j+=31)
      state=Math.imul(state^Math.round(values[j]*2048),16777619)
    const p=mesh.geometry.attributes.position.array
    for(let i=1;i<p.length;i+=7)
      state=Math.imul(state^Math.round(p[i]*8192),16777619)
  }
  return state>>>0
}
export function readStrata(bytes){
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
  if(bytes.length!==size()||view.getUint32(0)!==0x42414e4b||
     view.getUint16(8,true)!==cols||view.getUint16(10,true)!==rows||
     view.getUint16(12,true)!==radii.length||view.getUint16(14,true)!==1)
    throw Error('Invalid bed contact chart')
  const data=bytes.subarray(16)
  function sample(x,z,r,normal=null){
    const u=sat(rate*(x+15),0,cols-1.00001),v=sat(rate*(z+10),0,rows-1.00001)
    const i=u|0,j=v|0
    const lo=r<=radii[1]?0:r<=radii[2]?1:2
    const t=sat((r-radii[lo])/(radii[lo+1]-radii[lo]))
    // Support increases most rapidly when a sphere first spans a gap.
    const s=t*(1.78-.78*t)
    const k=i+cols*j+area*lo
    const a=mix(levels[data[k]],levels[data[k+area]],s)
    const b=mix(levels[data[k+1]],levels[data[k+area+1]],s)
    const c=mix(levels[data[k+cols]],levels[data[k+area+cols]],s)
    const d=mix(levels[data[k+cols+1]],levels[data[k+area+cols+1]],s)
    if(normal){
      // The old bed normal already contains the coarse derivatives.
      // Combine slopes before normalizing the contact direction.
      const dx=rate*mix(a-b,c-d,v-j),dz=rate*mix(a-c,b-d,u-i)
      normal.x+=normal.y*dx;normal.z+=normal.y*dz
      normal.normalize()
    }
    return mix(mix(a,b,u-i),mix(c,d,u-i),v-j)
  }
  return {sample,key:view.getUint32(4,true)}
}
export async function loadStrata(file='assets/strata.bin'){
  if(!globalThis.DecompressionStream)return null
  const response=await asset(file)
  if(!response.ok)return null
  return readStrata(await unpack(response,size))
}
