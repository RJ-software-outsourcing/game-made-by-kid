import {vec,min,max} from './core.js'

// Surface nets. Each crossed cell contributes one vertex shared between
// its incident quads. Combining rods in a distance field gives the fired
// lattice genuinely smooth, tapering joints without a bead at each node.
export class Volume{
  constructor(low,high,step,data=null){
    this.low=vec(...low)
    this.h=step
    const [nx,ny,nz]=this.size=high.map((x,i)=>1+Math.ceil((x-low[i])/step))
    this.data=data||new Float32Array(nx*ny*nz).fill(10)
    this.stride=[1,nx,nx*ny]
  }
  fill(fn){
    const {low,h,size:[nx,ny,nz]}=this
    let i=0
    for(let z=0;z<nz;z++)for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){
      this.data[i++]=fn(low.x+h*x,low.y+h*y,low.z+h*z)
    }
    return this
  }
  // Blend once per complete strut. Blending truncated capsules at
  // every bend would leave a line of visible beads along the taper.
  weave(bars,blend){
    const {low,h,size:[nx,ny,nz]}=this
    for(let j=0;j<bars.length;){
      const id=bars[j][4],path=[]
      const start=bars[j][0].clone(),end=start.clone()
      let reach=0
      while(j<bars.length&&bars[j][4]===id){
        const [a,b,r0,r1]=bars[j++]
        start.min(a).min(b);end.max(a).max(b)
        reach=max(reach,r0,r1)
        const axis=b.clone().sub(a)
        const length=axis.lengthSq(),dr=r1-r0
        path.push({x:a.x,y:a.y,z:a.z,dx:axis.x,dy:axis.y,dz:axis.z,length,
          r:r0,dr,cone:max(1e-16,length-dr*dr),radius:max(r0,r1)})
      }
      // Keep the difference stencil and both corners of the last
      // interpolated cell inside the computed narrow band.
      reach+=.106
      start.subScalar(reach+blend+h).sub(low).divideScalar(h).floor().max(vec())
      end.addScalar(reach+blend+h).sub(low).divideScalar(h).ceil().min(vec(nx-1,ny-1,nz-1))
      for(let z=start.z;z<=end.z;z++)for(let y=start.y;y<=end.y;y++)for(let x=start.x;x<=end.x;x++){
        const px=low.x+h*x,py=low.y+h*y,pz=low.z+h*z
        let d=10
        for(let i=0;i<path.length;i++){
          // Same tangent cone as taperDistance. An ordinary segment
          // with the larger radius bounds the entire tapered sweep.
          const s=path[i]
          let u=px-s.x,v=py-s.y,w=pz-s.z
          const a=u*s.dx+v*s.dy+w*s.dz
          const q=u*u+v*v+w*w
          const reach=d+s.radius
          const b=min(s.length,max(a,0))
          if(reach<0||(q-reach*reach)*s.length>b*(2*a-b)+1e-12)continue
          const adj=s.dr*Math.sqrt(max(0,q*s.length-a*a)/s.cone)
          const t=min(1,max(0,(a+adj)/s.length))
          u-=t*s.dx;v-=t*s.dy;w-=t*s.dz
          d=min(d,Math.sqrt(u*u+v*v+w*w)-(s.r+s.dr*t))
        }
        const k=x+nx*(y+ny*z),c=this.data[k]
        const f=max(0,blend-Math.abs(c-d))
        this.data[k]=min(c,d)-f*f/(4*blend)
      }
    }
    return this
  }
  emit(mesh,pigment){
    const {size:[nx,ny,nz],stride,low,h,data}=this
    const vertices=new Int32Array(data.length)
    const corners=[0,1,nx,nx+1,nx*ny,nx*ny+1,nx*ny+nx,nx*ny+nx+1]
    const segments=[]
    for(let k=0;k<8;k++)for(let a=0;a<3;a++){
      if((k&(1<<a))===0)segments.push([corners[k],corners[k]+stride[a],k&1,k>>1&1,k>>2,a])
    }
    const p=vec()
    for(let z=0;z<nz-1;z++)for(let y=0;y<ny-1;y++)for(let x=0;x<nx-1;x++){
      const i=x+nx*(y+ny*z)
      const sign=data[i]<0
      let k=1
      while(k<8&&(data[i+corners[k]]<0)===sign)k++
      if(k===8)continue
      let sx=0,sy=0,sz=0,n=0
      for(let j=0;j<segments.length;j++){
        const e=segments[j],a=data[i+e[0]],b=data[i+e[1]]
        if((a<0)===(b<0))continue
        const t=a/(a-b)
        sx+=e[2]+(e[5]===0?t:0)
        sy+=e[3]+(e[5]===1?t:0)
        sz+=e[4]+(e[5]===2?t:0)
        n++
      }
      p.set(low.x+h*(x+sx/n),low.y+h*(y+sy/n),low.z+h*(z+sz/n))
      const m=mesh.point(p,typeof pigment==='function'?pigment(p):pigment)
      vertices[i]=m
      if(!x||!y||!z)continue
      for(let a=0;a<3;a++){
        if((data[i+stride[a]]<0)===sign)continue
        const u=stride[(a+1)%3],v=stride[(a+2)%3]
        const l=vertices[i-u],r=vertices[i-v],b=vertices[i-u-v]
        if(sign)mesh.index.push(m,l,b,b,r,m)
        else mesh.index.push(m,r,b,b,l,m)
      }
    }
  }
}
