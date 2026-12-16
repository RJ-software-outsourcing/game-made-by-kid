import {min,max,abs} from './core.js'

// Use the opaque top of the bed as a continuous occluder, even at
// the cutaway sides. These samples are the very first patch of
// tankGeometry(). A triangle never dips below its lowest vertex.
const nx=118,nz=78,dx=14.788,dz=9.788
const col=nx/(2*dx),row=nz/(2*dz)
const floor=Math.floor,ceil=Math.ceil

export function bedScreen(points){
  const h=new Float32Array((nx+1)*(nz+1))
  for(let i=0;i<h.length;i++)h[i]=points.getY(i)
  function clear(camera){
    // The entire near plane, including jitter and asymmetric projections,
    // must be above the bed and inside the footprint. In particular,
    // disable this test while looking through a gap at the outer rim.
    const m=camera.projectionMatrixInverse.elements
    const c=camera.near*Math.hypot(1,abs(m[0])+abs(m[12])+abs(m[8]),abs(m[5])+abs(m[13])+abs(m[9]))+.007
    const {x,y,z}=camera.position
    if(abs(x)+c>=dx||abs(z)+c>=dz)return false
    const left=floor((x+dx-c)*col),right=ceil((x+dx+c)*col)
    const first=floor((dz-z-c)*row),last=ceil((dz-z+c)*row)
    for(let j=first;j<=last;j++)for(let i=left;i<=right;i++)
      if(y-c<=h[i+j*(nx+1)])return false
    return true
  }

  // Walk from every point on an enclosing box towards the eye by
  // the SAME fraction. As soon as this smaller box fits inside the
  // footprint, test its ceiling against every overlapping bed cell.
  // If it lies below all of them, every ray to it crosses the bed.
  function hidden(eye,p,a,b,c){
    let t=0
    // The vertex program clips fixed stones at the four glass walls.
    const px=min(14.999,max(-14.999,p.x)),pz=min(9.999,max(-9.999,p.z))
    const x=abs(px)+a-dx,z=abs(pz)+c-dz
    if(x>0)t=x/(x+dx-(p.x>0?eye.x:-eye.x))
    if(z>0)t=max(t,z/(z+dz-(p.z>0?eye.z:-eye.z)))
    const s=1-t
    const y=max(.015,p.y+b)*s+eye.y*t+.007
    const u=(dx+px*s+eye.x*t)*col,v=(dz-pz*s-eye.z*t)*row
    const rx=a*s*col+.0001,rz=c*s*row+.0001
    const left=max(0,floor(u-rx)),right=min(nx,ceil(u+rx))
    const first=max(0,floor(v-rz)),last=min(nz,ceil(v+rz))
    for(let j=first;j<=last;j++)for(let i=left;i<=right;i++)
      if(y>=h[i+j*(nx+1)])return false
    return true
  }
  return {clear,hidden}
}

// Bound both ends of the continuous change of detail. The three rows
// of the affine transform include shear on the steeper banks. A sphere
// centred on the local origin supports a point in each row direction.
export function stoneBounds(coarse,fine,matrices){
  let extent=0
  for(const m of [coarse,fine]){
    const a=m.attributes.position.array
    for(let i=0;i<a.length;i+=3)
      extent=max(extent,a[i]*a[i]+a[i+1]*a[i+1]+a[i+2]*a[i+2])
  }
  const reach=Math.sqrt(extent)
  const result=new Float32Array(matrices.length/16*3)
  for(let i=0,j=0;i<matrices.length;i+=16){
    for(let k=i;k<i+3;k++){
      const a=matrices[k],b=matrices[k+4],c=matrices[k+8]
      result[j++]=reach*Math.sqrt(a*a+b*b+c*c)+.0004
    }
  }
  return result
}
