import {THREE,vec,sat,mix} from './core.js'
import {poles,takeField} from './relief.js'
export {poles}

// The net, smooth joints and plants share a signed-distance field. Keep
// analytical rods in the broad-phase tree for fast distant queries.
let field=null,texture=null
export function mould(){
  return field??=takeField(0)
}
// Derivative of the trilinear field averaged over a symmetric,
// one-cell interval. The two one-sided slopes agree at cell centres,
// and their average at grid nodes equals the normal in the GPU texture.
function slope(a,l,axis,across,depth,t,u,v){
  const side=t<.5?-axis:axis
  const w=Math.abs(t-.5)
  const i=l+across,j=l+depth,k=j+across
  const here=mix(mix(a[l+axis]-a[l],a[i+axis]-a[i],u),
    mix(a[j+axis]-a[j],a[k+axis]-a[k],u),v)
  const there=mix(mix(a[l+axis+side]-a[l+side],a[i+axis+side]-a[i+side],u),
    mix(a[j+axis+side]-a[j+side],a[k+axis+side]-a[k+side],u),v)
  return mix(here,there,w)
}
export function weaveDistance(p,normal){
  const g=mould(),a=g.data
  const x=(p.x-g.low.x)/g.h,y=(p.y-g.low.y)/g.h,z=(p.z-g.low.z)/g.h
  if(x<0||y<0||z<0||x>=g.size[0]-1||y>=g.size[1]-1||z>=g.size[2]-1)return 1
  const i=x|0,j=y|0,k=z|0,u=x-i,v=y-j,w=z-k
  const r=g.stride[1],s=g.stride[2],l=i+j*r+k*s
  if(a[l]>.181)return 1
  const h00=mix(a[l],a[l+1],u),h01=mix(a[l+r],a[l+r+1],u)
  const h10=mix(a[l+s],a[l+s+1],u),h11=mix(a[l+s+r],a[l+s+r+1],u)
  const d0=mix(h00,h01,v),d1=mix(h10,h11,v)
  if(normal&&i>0&&j>0&&k>0&&i<g.size[0]-2&&j<g.size[1]-2&&k<g.size[2]-2){
    normal.set(slope(a,l,1,r,s,u,v,w),slope(a,l,r,1,s,v,u,w),slope(a,l,s,1,r,w,u,v)).normalize()
  }else if(normal){
    const x0=mix(a[l+1]-a[l],a[l+r+1]-a[l+r],v)
    const x1=mix(a[l+s+1]-a[l+s],a[l+s+r+1]-a[l+s+r],v)
    normal.set(mix(x0,x1,w),mix(h01-h00,h11-h10,w),d1-d0).normalize()
  }
  return mix(d0,d1,w)
}
const n=vec()
export function growAroundWeave(p){
  if(p.x<=9.32||p.y>8.61||p.y<2.2||p.z<=3.61)return
  for(let i=0;i<7;i++){
    const d=weaveDistance(p,n)
    if(d>=.014)return
    p.x+=n.x*(.017-d)
    p.y+=n.y*(.017-d)
    p.z+=n.z*(.017-d)
  }
  // Normals cancel in a narrow fork. Check the open directions and use
  // the closest free recess rather than oscillating across the joint.
  if(weaveDistance(p)<.006){
    const centre=p.clone(),q=vec()
    for(let radius=.021;radius<=.25;radius*=1.47){
      let best=-Infinity
      for(const axis of escape){
        q.copy(centre).addScaledVector(axis,radius)
        const gap=weaveDistance(q)
        if(gap>best){best=gap;p.copy(q)}
      }
      if(best>=.014)return
    }
  }
}
const escape=Array.from({length:42},(_,i)=>{
  const c=2*(i+.5)/42-1,a=2.39996322972865*i,r=Math.sqrt(1-c*c)
  return vec(Math.cos(a)*r,c,Math.sin(a)*r)
})
// Eight bits store the distance to the actual implicit surface. Using the
// mesh grid at full resolution keeps the sign between the narrowest ribs.
// The movement shader follows the segment from each clear resting vertex.
export function weaveTexture(){
  if(texture?.image?.data)return texture
  const grid=mould(),a=grid.data
  const data=new Uint8Array(a.length)
  for(let i=0;i<a.length;i++)data[i]=a[i]>.1734?255:Math.round(255*sat(.5+a[i]/.348))
  texture=new THREE.Data3DTexture(data,...grid.size)
  texture.format=THREE.RedFormat
  texture.minFilter=texture.magFilter=THREE.LinearFilter
  texture.unpackAlignment=1
  texture.needsUpdate=true
  return texture
}
