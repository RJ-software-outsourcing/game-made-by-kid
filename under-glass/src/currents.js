import {THREE,vec,TOP,X,Z,outlet,filterZ,min,max,sat,exp} from './core.js'

// Local disturbances are transported on a staggered grid. Each entry stores
// the velocities through the positive X, Y and Z faces of a fluid cell,
// in cell widths per second. The border is one solid cell thick.
const W=36,H=24,D=24
const row=W+2,plane=row*(H+2),n=plane*(D+2)
const sx=W/(2*X),sy=H/TOP,sz=D/(2*Z)
const step=1/30
const key=(x,y,z)=>x+y*row+z*plane

function trilinear(f,x,y,z){
  x=sat(x,0,W+.999);y=sat(y,0,H+.999);z=sat(z,0,D+.999)
  const i=x|0,j=y|0,k=z|0,a=key(i,j,k),b=a+plane
  x-=i;y-=j;z-=k
  const p=(1-x)*(1-y),q=x*(1-y),r=(1-x)*y,s=x*y
  return (1-z)*(p*f[a]+q*f[a+1]+r*f[a+row]+s*f[a+row+1])+
    z*(p*f[b]+q*f[b+1]+r*f[b+row]+s*f[b+row+1])
}

const field=()=>new Float32Array(n)
export class Currents{
  constructor(world){
    this.pads=world.pads
    this.open=new Uint8Array(n)
    this.alert=new Uint8Array(n)
    this.ready=false
    this.fraction=field()
    this.pressure=field()
    this.div=field()
    this.u=field();this.v=field();this.w=field()
    this.a=field();this.b=field();this.c=field()
    this.time=0
    this.p=vec();this.force=vec()
    const fluid=[]
    for(let z=1;z<=D;z++)for(let y=1;y<=H;y++)for(let x=1;x<=W;x++){
      const p=this.p.set((x-.5)/sx-X,(y-.5)/sy,(z-.5)/sz-Z)
      if(world.distance(p)<.029)continue
      const id=key(x,y,z)
      this.open[id]=1
      fluid.push(id)
    }
    this.fluid=new Uint32Array(fluid)
    // Points on x+y+z = k have no common faces. Their lower neighbours
    // have already been visited, the upper ones have not. This preserves
    // the Gauss-Seidel result without a long dependency on the last store.
    const sweep=[]
    for(let sum=3;sum<=W+H+D;sum++){
      for(let z=Math.max(1,sum-W-H);z<=Math.min(D,sum-2);z++)
      for(let y=Math.max(1,sum-W-z);y<=Math.min(H,sum-z-1);y++){
        const i=key(sum-y-z,y,z)
        if(this.open[i])sweep.push(i)
      }
    }
    this.sweep=new Uint32Array(sweep)
    const m=this.open
    for(const i of fluid){
      this.fraction[i]=1/max(1,m[i-1]+m[i+1]+m[i-row]+m[i+row]+m[i-plane]+m[i+plane])
    }
    this.surface=new THREE.DataTexture(new Uint8Array(W*D*4).fill(128),W,D)
    this.surface.magFilter=this.surface.minFilter=THREE.LinearFilter
    this.surface.needsUpdate=true
  }
  sample(p,out,weight=1){
    const x=(p.x+X)*sx+.5,y=p.y*sy+.5,z=(p.z+Z)*sz+.5
    out.x+=weight*trilinear(this.u,x-.5,y,z)/sx
    out.y+=weight*trilinear(this.v,x,y-.5,z)/sy
    out.z+=weight*trilinear(this.w,x,y,z-.5)/sz
    return out
  }
  // For a stationary plant, this is the lowest cell centre of the
  // interpolation cube. One staggered component can extend to the
  // preceding face. All the faces together fit in a 3x3x3 box.
  bin(p){
    return key(sat((p.x+X)*sx+.5,0,W)|0,sat(p.y*sy+.5,0,H)|0,sat((p.z+Z)*sz+.5,0,D)|0)
  }
  impulse(p,force,radius){
    this.ready=false
    const x=(p.x+X)*sx+.5,y=p.y*sy+.5,z=(p.z+Z)*sz+.5
    const rad=radius*sx,rr=1/(rad*rad)
    for(let k=max(1,Math.floor(z-rad));k<=min(D,z+rad);k++)
    for(let j=max(1,Math.floor(y-rad));j<=min(H,y+rad);j++)
    for(let i=max(1,Math.floor(x-rad));i<=min(W,x+rad);i++){
      const id=key(i,j,k)
      if(!this.open[id])continue
      const amount=1-((x-i)**2+(y-j)**2+(z-k)**2)*rr
      if(amount<=0)continue
      const f=amount*amount*.5
      this.u[id]+=force.x*f*sx
      this.v[id]+=force.y*f*sy
      this.w[id]+=force.z*f*sz
      this.u[id-1]+=force.x*f*sx*this.open[id-1]
      this.v[id-row]+=force.y*f*sy*this.open[id-row]
      this.w[id-plane]+=force.z*f*sz*this.open[id-plane]
    }
  }
  advect(){
    const {u,v,w,a,b,c,fluid}=this
    const damping=exp(-1.29*step)
    for(let j=0;j<fluid.length;j++){
      const i=fluid[j],z=(i/plane)|0,y=((i-plane*z)/row)|0,x=i-z*plane-y*row
      // Reconstruct transverse velocity on the face being advected,
      // then backtrace that face in its own staggered coordinates.
      const k=.25*step
      const uv=(u[i]+u[i-1])*k,vv=(v[i]+v[i-row])*k,wv=(w[i]+w[i-plane])*k
      a[i]=trilinear(u,x-u[i]*step,y-vv-(v[i+1]+v[i+1-row])*k,z-wv-(w[i+1]+w[i+1-plane])*k)*damping
      b[i]=trilinear(v,x-uv-(u[i+row]+u[i+row-1])*k,y-v[i]*step,z-wv-(w[i+row]+w[i+row-plane])*k)*damping
      c[i]=trilinear(w,x-uv-(u[i+plane]+u[i+plane-1])*k,y-vv-(v[i+plane]+v[i+plane-row])*k,z-w[i]*step)*damping
    }
    this.u=a;this.v=b;this.w=c
    this.a=u;this.b=v;this.c=w
  }
  project(){
    // Close every solid face. Solve the discrete Poisson problem with
    // Gauss-Seidel sweeps, then remove the pressure gradient.
    const {fluid,u,v,w,pressure:p,div,open:m,fraction,sweep}=this
    for(let j=0;j<fluid.length;j++){
      const i=fluid[j]
      u[i]*=m[i+1];v[i]*=m[i+row];w[i]*=m[i+plane]
      div[i]=u[i]-u[i-1]+v[i]-v[i-row]+w[i]-w[i-plane]
      p[i]=0
    }
    for(let pass=0;pass<10;pass++){
      for(let j=0;j<sweep.length;j++){
        const i=sweep[j]
        p[i]=(p[i-1]+p[i+1]+p[i-row]+p[i+row]+p[i-plane]+p[i+plane]-div[i])*fraction[i]
      }
    }
    // A trilinear sample cannot exceed the extrema on its faces.
    // If each component is <= .108, speed squared is below .035.
    // Flag every potentially active cube, including its neighbours.
    const alert=this.alert
    alert.fill(0)
    for(let j=0;j<fluid.length;j++){
      const i=fluid[j]
      u[i]+=m[i+1]*(p[i]-p[i+1])
      v[i]+=m[i+row]*(p[i]-p[i+row])
      w[i]+=m[i+plane]*(p[i]-p[i+plane])
      if(Math.abs(u[i])>.108*sx||Math.abs(v[i])>.108*sy||Math.abs(w[i])>.108*sz){
        for(let a=i-plane;a<=i+plane;a+=plane)
        for(let b=a-row;b<=a+row;b+=row)alert[b-1]=alert[b]=alert[b+1]=1
      }
    }
    this.ready=true
  }
  surfaceFlow(){
    const bytes=this.surface.image.data
    for(let z=1;z<=D;z++)for(let x=1;x<=W;x++){
      const i=key(x,H,z),k=4*((z-1)*W+x-1)
      bytes[k]=128+sat((this.u[i]+this.u[i-1])*32,-127,127)
      bytes[k+1]=128+sat((this.w[i]+this.w[i-plane])*32,-127,127)
      bytes[k+2]=128+sat(this.v[i-row]*79,-127,127)
    }
    this.surface.needsUpdate=true
  }
  tick(dt,t,diver,animals){
    if(!dt)return false
    if(diver.land>.4)this.impulse(diver.body[0].pos,this.force.set(0,-diver.land*1.25,0),1.48)
    this.time+=dt
    if(this.time+1e-8<step)return false
    while(this.time+1e-8>=step){
      this.time-=step
      this.advect()
      this.impulse(this.p.copy(outlet).setZ(outlet.z+.68),this.force.set(.051*Math.sin(t*3),.053,.26),1.32)
      this.impulse(diver.p,this.force.copy(diver.vel).multiplyScalar(.114),1.27)
      if(diver.thrust>.015){
        this.impulse(this.p.copy(diver.jet).setY(diver.jet.y-.62*diver.scale),
          this.force.copy(diver.wash).multiplyScalar(.213*diver.thrust),1.21)
      }
      // Rising and falling foam expels or draws water at the contact.
      for(const stack of this.pads)for(const ring of stack.rings){
        if(Math.abs(ring.rate)<.037)continue
        this.force.set(ring.hit.x-ring.cx,0,ring.hit.z-filterZ).normalize()
        this.p.copy(ring.hit).addScaledVector(this.force,.274)
        this.impulse(this.p,this.force.multiplyScalar(.26*ring.rate),1.13)
      }
      for(const a of animals){
        if(a.startle>.098){
          this.impulse(a.p,this.force.copy(a.vel).multiplyScalar(-.162),1.04*a.size)
        }else if(a.vel.lengthSq()>.29){
          this.impulse(a.p,this.force.copy(a.vel).multiplyScalar(.042),.97*a.size)
        }
      }
      this.project()
    }
    this.surfaceFlow()
    return true
  }
}
