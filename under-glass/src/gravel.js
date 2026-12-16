import {reliefGap} from './grain-ray.js'
import {THREE,vec,TAU,cos,sin,max,min,sqrt,smooth,sat,abs,rng,rgb,terrain} from './core.js'
import {pebbleSurface} from './shape.js'
import {warmPalette} from './landscape.js'

// A mobile, lighter layer rests over the packed grains. Positions are
// indexed independently of the bed so a stone never supports itself.
export class Gravel{
  constructor(world){
    this.world=world
    this.stones=[]
    this.bins=new Map()
    this.ceiling=0
    this.delta=vec()
    this.relative=vec()
    this.candidate=vec()
    this.best=vec()
    this.flow=vec()
    this.pulse=0
    this.live=new Set()
    this.stirred=0
    this.rand=rng(8965)
    const r=this.rand
    for(let n=0;n<1320;n++){
      const x=r(-14.77,14.77),z=r(-9.79,9.78)
      const radius=r(.064,.148)
      const p=vec(x,world.contactHeight(x,z,radius)+radius*.79,z)
      if(world.distance(p,false)<radius+.001)continue
      if(this.near(p).some(b=>b.p.distanceToSquared(p)<(b.r+radius)**2))continue
      const stone={p,r:radius,pos:p,radius,mass:(radius/.1)**3,vel:vec(),spin:new THREE.Quaternion(),id:this.stones.length,rest:0,cell:null}
      this.stones.push(stone)
      this.index(stone)
    }
  }
  key(x,z){return Math.floor(x*2)+128*Math.floor(z*2)}
  index(stone){
    this.ceiling=max(this.ceiling,stone.p.y+stone.r)
    const key=this.key(stone.p.x,stone.p.z)
    if(stone.cell===key)return
    if(stone.cell!==null)this.bins.get(stone.cell).delete(stone)
    stone.cell=key
    if(!this.bins.has(key))this.bins.set(key,new Set())
    this.bins.get(key).add(stone)
  }
  // Check the short rays to the animal's head against the rolling
  // layer too. No temporary bin lists are needed in the camera loop.
  crosses(start,end,margin=.03){
    return this.shade(start,end,margin,false)>0
  }
  shade(start,end,margin=.03,graded=true){
    if(min(start.y,end.y)>this.ceiling+margin+(graded?.056:0))return 0
    let cover=0
    const pad=(graded?.204:.15)+margin
    const x0=Math.floor(2*(min(start.x,end.x)-pad))
    const z0=Math.floor(2*(min(start.z,end.z)-pad))
    const x1=Math.floor(2*(max(start.x,end.x)+pad))
    const z1=Math.floor(2*(max(start.z,end.z)+pad))
    const dx=end.x-start.x,dy=end.y-start.y,dz=end.z-start.z
    const inv=1/max(.00001,dx*dx+dy*dy+dz*dz)
    for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++){
      const bin=this.bins.get(x+128*z)
      if(!bin)continue
      for(const s of bin){
        const u=s.p.x-start.x,v=s.p.y-start.y,w=s.p.z-start.z
        const t=sat((u*dx+v*dy+w*dz)*inv)
        const a=dx*t-u,b=dy*t-v,c=dz*t-w,d2=a*a+b*b+c*c
        if(!graded){
          if(d2<(s.r+margin)**2)return 1
          continue
        }
        if(d2>=(1.37*s.r+margin)**2)continue
        const geometry=this.mesh?.geometry
        const gap=geometry?reliefGap(geometry.attributes.position.array,this.mesh.instanceMatrix.array,16*s.id,a,b,c,d2):sqrt(d2)-s.r
        const loss=smooth(margin,-.024,gap)*(1-.53*smooth(.956,1,t))
        if(loss>=1)return 1
        cover=max(cover,loss)
      }
    }
    return cover
  }
  near(p,r=.36){
    const list=[]
    for(let i=Math.floor(2*(p.x-r));i<=2*(p.x+r);i++)
    for(let j=Math.floor(2*(p.z-r));j<=2*(p.z+r);j++){
      const bin=this.bins.get(i+128*j)
      if(bin)for(const b of bin)list.push(b)
    }
    return list
  }
  at(x,z){
    let y=this.world.contactHeight(x,z)
    for(let i=Math.floor(2*(x-.15));i<=2*(x+.15);i++)
    for(let j=Math.floor(2*(z-.15));j<=2*(z+.15);j++){
      const bin=this.bins.get(i+128*j)
      if(!bin)continue
      for(const stone of bin){
        const p=stone.p,rr=stone.r**2-(x-p.x)**2-(z-p.z)**2
        if(rr>0)y=max(y,p.y+.87*sqrt(rr))
      }
    }
    return y
  }
  // Check sleeping stones as well as those carried by a jet. Returning
  // the first overlap is enough to invoke the coupled contact solver.
  // During a solve supply an output list so turning the body does not
  // simply lodge another section in the next pebble.
  contacts(a,dt,near=null){
    const {x,y,z}=a.p
    const slack=near?.262:0
    const reach=a.size*1.072+.15+slack
    if(y>this.ceiling+a.size*1.072+slack)return false
    const i0=Math.floor(2*(x-reach)),i1=Math.floor(2*(x+reach))
    const j0=Math.floor(2*(z-reach)),j1=Math.floor(2*(z+reach))
    let touched=false
    for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
      const bin=this.bins.get(i+128*j)
      if(!bin)continue
      for(const s of bin){
        const extent=a.size*1.072+s.r+slack
        if(s.p.distanceToSquared(a.p)>extent*extent)continue
        if(near){near.push(s);continue}
        let depth=.0006,part=null
        for(const b of a.shell){
          const r=s.r+b.radius
          const d2=b.pos.distanceToSquared(s.p)
          if(d2<(r-depth)*(r-depth)){
            depth=r-Math.sqrt(d2)
            part=b
          }
        }
        if(!part)continue
        touched=true
        if(!dt)continue
        // Impart angular motion to the chip via its rolling velocity.
        // Heavier stones take less of the impulse. The bed absorbs the
        // downward component of a grazing contact.
        const n=this.delta.subVectors(s.p,part.pos).normalize()
        const speed=this.relative.subVectors(a.vel,s.vel).dot(n)
        const mass=.86*a.size**3
        const kick=(speed+min(.32,.19*depth/dt))*mass/(mass+s.mass)
        if(kick<.029)continue
        if(n.y<0&&s.p.y<this.world.contactHeight(s.p.x,s.p.z,s.r)+s.r)n.y=0
        if(n.lengthSq()*kick*kick<.00091)continue
        s.vel.addScaledVector(n,min(1.77,kick))
        this.wake(s)
      }
    }
    return touched
  }
  wake(s){
    if(!this.live.has(s))this.stirred++
    this.live.add(s)
    s.rest=0
  }
  impulse(p,power,r){
    for(const b of this.near(p,r)){
      const d=this.delta.subVectors(b.p,p)
      const strength=sat(1-d.length()/r)*power/(.55+.49*b.mass)
      if(strength<.012)continue
      this.wake(b)
      d.y=.1
      b.vel.addScaledVector(d.normalize(),strength)
      b.vel.y+=strength*this.rand(.43,1.2)
    }
  }
  unpin(s,body){
    // A chip caught between a boot and a rigid boundary cannot escape
    // along the contact normal. Search the tangent plane for a free gap.
    let trapped=false
    for(const b of body)if(s.p.distanceToSquared(b.pos)<(s.r+b.radius-.002)**2)trapped=true
    if(!trapped)return
    const trial=this.candidate
    let shortest=Infinity
    for(let i=0;i<30;i++){
      const a=i*2.3999632
      const u=cos(a),v=sin(a)
      for(let d=.023;d<min(.62,shortest);d+=.031){
        trial.copy(s.p)
        trial.x+=u*d;trial.z+=v*d
        trial.y=max(this.world.contactHeight(trial.x,trial.z,s.r)+.81*s.r,s.p.y-.32*d)
        if(body.some(b=>trial.distanceToSquared(b.pos)<(b.radius+s.r+.002)**2))continue
        if(this.world.distance(trial,false)<s.r)continue
        if(this.near(trial).some(b=>b!==s&&trial.distanceToSquared(b.p)<(b.r+s.r-.002)**2))continue
        const len=trial.distanceTo(s.p)
        if(len<shortest){
          this.best.copy(trial)
          shortest=len
        }
        break
      }
    }
    if(shortest===Infinity){
      // In a corner between two panes the free space can be above the
      // bed. Lift and roll over the edge of the boot.
      for(let i=0;i<80;i++){
        const a=i*2.3999632,q=i/80
        const u=cos(a)*sqrt(1-q*q),v=sin(a)*sqrt(1-q*q)
        for(let d=.032;d<min(.91,shortest);d+=.043){
          trial.set(s.p.x+u*d,s.p.y+q*d,s.p.z+v*d)
          if(body.some(b=>trial.distanceToSquared(b.pos)<(b.radius+s.r+.002)**2))continue
          if(this.world.distance(trial)<s.r)continue
          if(this.near(trial).some(b=>b!==s&&trial.distanceToSquared(b.p)<(b.r+s.r-.002)**2))continue
          this.best.copy(trial)
          shortest=d
          break
        }
      }
    }
    if(shortest<Infinity){
      s.vel.addScaledVector(this.delta.subVectors(this.best,s.p).normalize(),.32)
      s.p.copy(this.best)
      this.index(s)
      this.wake(s)
      this.changed?.(s,0)
    }
  }
  tick(dt,player,animals){
    const w=this.world,d=this.delta
    if(player.land>.5)this.impulse(player.body[0].pos,player.land*.85,1.34)
    if(player.thrust>.21){
      const q=this.relative.copy(player.jet).setY(player.jet.y-1.24*player.scale)
      this.impulse(q,4.3*player.thrust*dt,1.16)
    }
    for(const s of this.near(player.p,.68)){
      for(const b of player.touch){
        const length=d.subVectors(s.p,b.pos).length(),overlap=s.r+b.radius-length
        if(overlap<=0)continue
        this.wake(s)
        d.y=max(0,d.y)
        if(d.lengthSq()<1e-6)d.set(1,0,0)
        d.normalize()
        s.p.addScaledVector(d,min(overlap,.046))
        const force=max(.18,d.dot(player.vel))+overlap*12
        s.vel.addScaledVector(d,max(0,force-s.vel.dot(d)))
        s.vel.y+=min(.13,force*.14)
      }
    }
    for(const a of animals)if(a.startle>.22&&a.p.y<8){
      this.impulse(a.p,dt*16,.71*a.size)
    }
    // Drag can lift the lighter exposed chips after the jet itself has
    // moved on. A staggered scan avoids rechecking the whole dormant bed.
    if(w.currents){
      this.pulse=(this.pulse+1)%6
      for(let i=this.pulse;i<this.stones.length;i+=6){
        const s=this.stones[i]
        if(!this.live.has(s)){
          const wind=w.currents.sample(s.p,this.flow.setScalar(0))
          if(wind.lengthSq()>.28+s.mass*.32)this.wake(s)
        }
      }
    }
    for(const s of this.live){
      const p=s.p,v=s.vel,r=s.r
      if(w.currents){
        const water=w.currents.sample(p,this.flow.setScalar(0))
        v.addScaledVector(water,dt*2.01/(.79+.33*s.mass))
      }
      v.y-=9.21*dt
      v.multiplyScalar(Math.exp(-2.68*dt)).clampLength(0,4.64)
      p.addScaledVector(v,dt)
      const gap=w.distance(p,false)-r
      if(gap<0){
        p.addScaledVector(w.normal,-gap+.001)
        v.addScaledVector(w.normal,-1.29*min(0,w.normal.dot(v)))
      }
      const ground=w.contactHeight(p.x,p.z,r)+.8*r
      if(p.y<=ground+.004){
        p.y=ground
        if(v.y<0)v.y*=-.22
        if(v.y<.081)v.y=0
        const slopeX=terrain(p.x-.16,p.z)-terrain(p.x+.16,p.z)
        const slopeZ=terrain(p.x,p.z-.16)-terrain(p.x,p.z+.16)
        if(v.lengthSq()>.018){
          v.x+=slopeX*dt*12
          v.z+=slopeZ*dt*12
        }
        v.multiplyScalar(Math.exp(-6.94*dt))
      }
      for(const b of this.near(p)){
        if(b===s)continue
        const length=d.subVectors(p,b.p).length(),overlap=r+b.r-length
        if(overlap<.0005||length<1e-7)continue
        d.divideScalar(length)
        const ratio=b.mass/(s.mass+b.mass),speed=this.relative.subVectors(b.vel,v).dot(d)
        p.addScaledVector(d,ratio*overlap)
        b.p.addScaledVector(d,-(1-ratio)*overlap)
        if(speed>0){
          v.addScaledVector(d,1.25*speed*ratio)
          b.vel.addScaledVector(d,-1.25*speed*(1-ratio))
        }
        if(speed>.06||overlap>.006)this.wake(b)
        this.index(b)
      }
      this.index(s)
      if(v.lengthSq()<.0024)s.rest+=dt
      else s.rest=0
      if(s.rest>.13){
        v.setScalar(0)
        this.live.delete(s)
      }
      if(this.changed)this.changed(s,dt)
    }
    for(const s of this.near(player.p,.79)){
      this.unpin(s,player.touch)
    }
  }
  mount(scene,fx){
    const r=rng(441)
    const geo=pebbleSurface(1.78,.873,new THREE.Euler())
    geo.setAttribute('grainIndex',new THREE.InstancedBufferAttribute(new Uint16Array(this.stones.length),1))
    const inst=this.mesh=new THREE.InstancedMesh(geo,fx.aggregate,this.stones.length)
    inst.layers.enable(1)
    inst.userData.shadowRefresh='rolling'
    const transform=new THREE.Matrix4(),size=vec(),q=new THREE.Quaternion(),axis=vec()
    this.changed=(s,dt)=>{
      const l=axis.set(s.vel.z,0,-s.vel.x).length()
      if(l>0)s.spin.premultiply(q.setFromAxisAngle(axis.normalize(),dt*l/s.r))
      transform.compose(s.p,s.spin,size.set(s.r,s.r*.87,s.r))
      inst.setMatrixAt(s.id,transform)
      inst.instanceMatrix.needsUpdate=true
    }
    for(const s of this.stones){
      const c=rgb(r.pick(s.p.x>2&&s.p.z>1?warmPalette:[0x443930,0x5b5344,0x5f4637,0x624e38,0x8a734a]))
      inst.setColorAt(s.id,new THREE.Color(c[0]/255,c[1]/255,c[2]/255))
      this.changed(s,0)
    }
    inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    scene.add(inst)
  }
}
