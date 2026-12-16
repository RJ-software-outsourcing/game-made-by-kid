import {stripStep as width} from './strips.js'
import {THREE,vec,max,min} from './core.js'

// Immutable spans of the actual index stream, after the grazing leaves
// have been refined. Work within a single draw. No index copy, sorting,
// extra draw or change in the depth order of intersecting leaves.
const lo=vec(-14.992,.014,-9.992),hi=vec(14.992,19.398,9.992)
function compactBounds(positions,index){
  const regions=[]
  const vertices=positions.array,faces=index.array
  const packed=vertices instanceof Int16Array
  const scale=packed?1/2048:1,offset=packed?10:0
  for(let k=0;k<faces.length;k+=width){
    const end=min(k+width,faces.length)
    let x0=Infinity,y0=Infinity,z0=Infinity,x1=-Infinity,y1=-Infinity,z1=-Infinity
    for(let j=k;j<end;j++){
      const i=3*faces[j],x=vertices[i],y=vertices[i+1],z=vertices[i+2]
      x0=min(x0,x);x1=max(x1,x)
      y0=min(y0,y);y1=max(y1,y)
      z0=min(z0,z);z1=max(z1,z)
    }
    const box=new THREE.Box3(vec(x0*scale,y0*scale+offset,z0*scale),vec(x1*scale,y1*scale+offset,z1*scale))
    // The vertex stage clamps each component into the tank. Clamping
    // the endpoints first preserves the subsequent offset bound.
    box.min.clamp(lo,hi)
    box.max.clamp(lo,hi)
    regions.push(box)
  }
  return regions
}

// A flexible blade can move past the bound of its unloaded triangle.
// Include the spring and optional line-of-sight offset of the whole
// clump. Contact with the suit and airlift wake each have finite reach.
// Keep the complete span near the box or the compressible filter, where
// a second contact can project it to a different surface. Lattice contact
// only shortens the original displacement.
export function leafRanges(batches){
  for(const b of batches){
    const p=b.object.geometry.attributes.position
    b.primaryBounds=compactBounds(p,b.full)
    if(b.light)b.mirrorBounds=compactBounds(p,b.light)
  }
  const probe=new THREE.Box3()
  const a=probe.min,c=probe.max
  function visible(box,f,reach,suit){
    let r=.061+reach
    const {min:u,max:v}=box
    if(v.x+reach>2.7&&u.x-reach<12.4&&v.y+reach>14.25)r+=.45
    // Centre to crown is .59. The maximum radial displacement is .57.
    if(suit.x>u.x-r-1.2&&suit.x<v.x+r+1.2&&suit.y>u.y-r-1.2&&
       suit.y<v.y+r+1.2&&suit.z>u.z-r-1.2&&suit.z<v.z+r+1.2)r+=.58
    a.set(u.x-r,u.y-r,u.z-r)
    c.set(v.x+r,v.y+r,v.z+r)
    if(a.z< -4.95&&a.x<13.13&&c.x>1.97)return true
    if(a.x< -12.12&&c.y>12.29&&c.z>6.1)return true
    return f.intersectsBox(probe)
  }
  return function trim(b,f,suit){
    const g=b.object.geometry
    const chunks=g.index===b.full?b.primaryBounds:b.mirrorBounds
    if(!chunks){g.setDrawRange(0,Infinity);return true}
    const reach=b.object.userData.deflection||0
    let l=0,r=chunks.length
    while(l<r&&!visible(chunks[l],f,reach,suit))l++
    if(l===r)return false
    while(r>l+1&&!visible(chunks[r-1],f,reach,suit))r--
    g.setDrawRange(l*width,min(g.index.count,r*width)-l*width)
    return true
  }
}
