import {release} from './storage.js'
import {THREE} from './core.js'

// Positions in a tank span 30 by 20 by 20 survey units. A signed 16-bit
// fixed point coordinate fits the entire volume with < 0.00025 unit
// rounding per axis. Preserve exact spring indices and local coordinates
// that label different parts of a leaf. The source used to derive the
// lighting and collisions stays in full precision.
const positionScale=2048
export function packFronds(g,compact=true,releaseCPU=true){
  const a=g.attributes
  if(compact){
    const raw=a.position.array
    const data=new Int16Array(raw.length)
    // Keep the unrounded survey signature for matching the visibility
    // table, which was generated before vertex compression.
    const signature=new Int32Array(Math.max(0,Math.ceil((raw.length-13)/451)))
    for(let j=13,i=0;j<raw.length;j+=451)signature[i++]=Math.round(raw[j]*1024)
    g.userData.samples=signature
    for(let i=0;i<raw.length;i+=3){
      data[i]=Math.round(raw[i]*positionScale)
      data[i+1]=Math.round((raw[i+1]-10)*positionScale)
      data[i+2]=Math.round(raw[i+2]*positionScale)
    }
    g.setAttribute('position',new THREE.BufferAttribute(data,3))
    const source=a.params.array,q=new Int16Array(source.length)
    for(let i=0;i<source.length;i+=4){
      q[i]=Math.round(source[i]*2048)
      q[i+1]=Math.round(source[i+1]*32767)
      q[i+2]=source[i+2]
      q[i+3]=Math.round(source[i+3]*32767)
    }
    g.setAttribute('params',new THREE.BufferAttribute(q,4))
    const normals=a.normal.array,vector=new Int8Array(normals.length)
    for(let i=0;i<normals.length;i++)vector[i]=Math.round(normals[i]*(127/32767))
    g.setAttribute('normal',new THREE.BufferAttribute(vector,3,true))
  }
  // The GL buffer is immutable. Collision, broad phase, shadow update
  // and picking have separate compact data. Release the attribute arrays
  // as soon as WebGL has taken ownership. Context loss reloads the scene.
  if(releaseCPU)for(const attribute of Object.values(a))attribute.onUpload(release)
}

// The 12 occupied feeding sprigs are emitted together in their own
// original batch. Keep the exact geometry for tarsal contacts, even if
// all other leaf data lives only on the GPU.
export function supports(dense){
  const shapes=dense.shapes.filter(g=>dense.byID[g.attributes.params.getZ(0)]?.perch)
  return {shapes,byID:dense.byID}
}
