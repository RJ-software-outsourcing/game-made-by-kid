import {vec,min,abs,sqrt} from './core.js'

// A superellipsoid, rounded across the short axes. The long axis has
// the straighter sides of a water-worn slab. The same shear and radius
// convention is used by the surface sampler and the collision field.
export function stoneExtent({r,sx=0,sz=0}){
  return vec(r.x,r.y+abs(sx)*r.x+abs(sz)*r.z,r.z)
}
export function stonePoint(q,{r,jade,sx=0,sz=0}){
  if(jade){
    const x=q.x/r.x,y=q.y/r.y,z=q.z/r.z
    const a=r.z>r.x?z*z:x*x
    const b=y*y+(r.z>r.x?x*x:z*z)
    q.multiplyScalar(1/sqrt(sqrt(a*a+b*b)))
  }
  q.y+=sx*q.x+sz*q.z
  return q
}
export function stoneDistance(p,rock,n){
  const {r,jade,sx=0,sz=0}=rock
  n.subVectors(p,rock.p)
  n.y-=sx*n.x+sz*n.z
  n.divide(r)
  let w,scale
  if(jade){
    const along=r.z>r.x
    const x=n.x*n.x,y=n.y*n.y,z=n.z*n.z
    const a=along?z:x,b=y+(along?x:z)
    w=sqrt(sqrt(a*a+b*b))
    n.x*=along?b:a
    n.y*=b
    n.z*=along?a:b
    scale=w*w*w
  }else{
    w=n.length()
    scale=w
  }
  if(w<.0001){
    const h=min(r.x,r.y,r.z)
    n.setScalar(0).setComponent(h===r.y?1:h===r.x?0:2,1)
    return -h
  }
  n.divide(r)
  n.x-=n.y*sx
  n.z-=n.y*sz
  const norm=n.length()
  n.multiplyScalar(1/norm)
  return (w-1)*(scale/norm)
}
