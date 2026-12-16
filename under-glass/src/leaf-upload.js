import {retire,release} from './storage.js'
import {THREE} from './core.js'

// Upload format for touch devices. Coordinates, stem identifiers, pigment
// and lighting bytes remain exact. The normal is stored on an octahedron
// and the longitudinal coordinates have 10 bits each. Keep strides even
// multiples of four for Metal. Only the final GPU copy uses this format.
export function interleaveLeaves(g,drop=true,lights=null){
  const a=g.attributes
  const count=a.position.count
  const point=a.position.array,normal=a.normal.array,uv=a.params.array,light=a.visibility?.array
  // Each signed UV record has the exact width of the new position
  // and stem record. Finish reading it before replacing it in place.
  const base=drop?uv:new Int16Array(count*4)
  const params=new Uint16Array(count*2),coating=new Uint8Array(count*4)
  for(let i=0,k=0,j=0;i<count;i++,k+=4,j+=3){
    const x=normal[j],y=normal[j+1],z=normal[j+2]
    const nx=Math.abs(x),ny=Math.abs(y)
    const l=127/Math.max(1,nx+ny+Math.abs(z))
    coating[k]=128+Math.round(z>=0?x*l:(127-ny*l)*(x<0?-1:1))
    coating[k+1]=128+Math.round(z>=0?y*l:(127-nx*l)*(y<0?-1:1))
    coating[k+2]=light?light[i*2]:255
    coating[k+3]=light?light[i*2+1]:46
    const marking=2048+Math.round(uv[k]*.09375)
    params[2*i]=(Math.round(uv[k+1]*(1023/32767))<<6)|(marking&63)
    params[2*i+1]=(Math.round(uv[k+3]*(1023/32767))<<6)|(marking>>6)
    base[k+3]=uv[k+2]
    base[k]=point[j]
    base[k+1]=point[j+1]
    base[k+2]=point[j+2]
  }
  if(lights)lights.index(g,coating)
  if(drop){retire(point);retire(normal);retire(light)}
  const shared=new THREE.InterleavedBuffer(base,4)
  const film=new THREE.BufferAttribute(coating,4,false)
  const chart=new THREE.BufferAttribute(params,2,false)
  if(drop){shared.onUpload(release);film.onUpload(release);chart.onUpload(release)}
  g.setAttribute('position',new THREE.InterleavedBufferAttribute(shared,3,0))
  g.setAttribute('shoot',new THREE.InterleavedBufferAttribute(shared,1,3))
  g.setAttribute('coating',film)
  g.setAttribute('params',chart)
  g.deleteAttribute('normal')
  g.deleteAttribute('visibility')
}
