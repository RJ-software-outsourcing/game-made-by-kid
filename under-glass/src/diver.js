import {vec,up,flow,exp,hypot,min,max,abs,cos,sin,sat,damp,turn,PI,TOP} from './core.js'

export const BOOTS=.955
export const STRIDE_RATE=5.16
const reach=[.93,.67,.47,.04,-.42,-.84]
const supportHeights=[...reach,-.52,-.63,-.73]
const liftSpeed=3.89,glideSpeed=1.05
export class Diver {
  constructor(world,scale=1){
    this.scale=scale
    this.boots=BOOTS*scale
    this.world=world
    this.p=vec()
    this.vel=vec()
    this.axis=vec()
    this.aim=vec()
    this.jet=vec()
    this.wash=vec()
    this.intent=vec()
    this.pull=vec()
    this.force=vec()
    this.grip=vec()
    this.scratch=vec()
    this.wave=vec()
    this.prior=vec()
    this.body=[
      [0,-.744,0,.211],[0,-.422,0,.201],[0,-.088,0,.239],
      [0,.236,0,.279],[0,.474,0,.28],[0,.749,0,.209],
      [0,.299,-.259,.193],[-.225,.427,0,.123],[.225,.427,0,.123]
    ].map(([x,y,z,radius])=>({x:x*scale,y:y*scale,z:z*scale,radius:radius*scale,pos:vec()}))
    this.touch=this.body
    this.shoal=[]
    this.contactNormal=vec()
    this.reset()
  }
  reset(){
    this.place(-2.167,-1.366,2.482)
    this.steering=false
    this.flying=this.boosting=false
    this.pitch=-.22
    this.yaw=.294
    this.foliage=this.stride=this.kick=this.gait=this.thrust=this.fallTime=this.mantle=0
    this.climbing=this.underLip=false
    this.near=false
    this.impact=0
    this.land=0
    this.lastHit=''
    this.pose()
  }
  place(x,z,heading,y){
    const auto=y===undefined
    if(auto)y=this.world.height(x,z,this.world.support)+this.boots+.02
    this.p.set(x,y,z)
    this.yaw=this.heading=heading
    this.vel.setScalar(0)
    this.grounded=y<this.world.height(x,z,this.world.support)+this.boots+.07
    this.pose()
    if(auto){
      // A legal foot point may still leave the pack embedded in a
      // rock or the glass. Resolve it before the first timed step.
      for(let pass=0;pass<5;pass++){
        let depth=.0001
        for(const b of this.body){
          const e=b.radius-this.world.distance(b.pos)
          if(e>depth&&(this.world.surface==='stone'||this.world.surface==='glass')){
            depth=e
            this.scratch.copy(this.world.normal)
          }
        }
        if(depth<=.0001)break
        this.p.addScaledVector(this.scratch,depth+.00021)
        this.pose()
      }
    }
  }
  pose(){
    const s=sin(this.heading),c=cos(this.heading)
    this.axis.set(s,0,-c)
    this.aim.set(sin(this.yaw)*cos(this.pitch),sin(this.pitch),-cos(this.yaw)*cos(this.pitch))
    this.jet.copy(this.p).addScaledVector(this.axis,-.296*this.scale)
    this.wash.copy(this.vel).multiplyScalar(-.55).setY(-3.2-this.thrust*2)
    for(const b of this.body)b.pos.set(this.p.x+s*b.z+c*b.x,this.p.y+b.y,this.p.z-c*b.z+s*b.x)
  }
  scanGrip(){
    // The diver can reach forward and down to catch a lip. Smooth glass
    // and the water/soil boundaries have no handholds.
    const w=this.world
    let best=.72
    this.near=false
    this.gripType=null
    this.ledge=-1
    // Once the torso is above a rim, a foothold may lie entirely
    // between the two main leg probes. Sample the shin and ankle
    // before letting go of an established hold.
    for(let i=0;i<supportHeights.length;i++){
      if(i===reach.length&&(!this.climbing||this.near))break
      const rise=supportHeights[i]
      this.scratch.copy(this.p).addScaledVector(this.axis,.264*this.scale)
      this.scratch.y+=rise*this.scale
      const d=w.distance(this.scratch,false)/this.scale
      if(d>best||d>.43||w.normal.y>.77||w.normal.y<-.58||w.normal.dot(this.axis)>-.19||
        ['glass','surface','box'].includes(w.surface))continue
      this.near=true
      this.ledge=max(rise,this.ledge)
      this.gripType=w.surface
      best=d
      this.grip.copy(w.normal).setY(0).normalize()
    }
  }
  // Yield a fraction of a stroke if an animal is about to be caught
  // between the suit and solid scenery. Limit only closing motion,
  // leaving lateral travel and the way back free.
  giveWay(dt){
    const {world,vel,contactNormal:n}=this
    const sweep=vel.length()*dt
    if(sweep<.003)return
    for(const a of this.shoal){
      if(a.p.distanceToSquared(this.p)>(1.52+a.size)**2)continue
      for(const s of a.shell){
        for(const b of this.touch){
          const sum=s.radius+b.radius
          const ds=s.pos.distanceToSquared(b.pos)
          if(ds>(sum+.049+sweep)**2||ds<1e-8)continue
          const d=Math.sqrt(ds)
          n.subVectors(s.pos,b.pos).multiplyScalar(1/d)
          const closing=n.dot(vel),step=closing*dt
          if(step<=.001||d>sum+.039+step)continue
          const wall=world.distance(s.pos,'contact',s.radius+.117)-s.radius
          if(wall>.117||world.normal.dot(n)>-.123)continue
          const budget=max(.135,(d-sum-.042+max(0,wall-.018)*.51)/dt)
          if(closing>budget)vel.addScaledVector(n,budget-closing)
        }
      }
    }
  }
  integrate(dt,time,input,events){
    const {p,vel,world:w}=this
    this.light=!!input.light
    const oldHeading=this.heading
    const strafe=input.x||0,forward=input.z||0
    const moving=hypot(strafe,forward)
    const ascend=!!input.boost
    // Apply one velocity kick per press, even for a single-frame tap.
    // Repeated taps renew the stroke without stacking unbounded speed.
    if(ascend&&!this.boosting){
      vel.y=liftSpeed
      this.thrust=1
    }
    this.boosting=ascend
    if(ascend)this.flying=true
    const spin=(input.pan||0)*dt*(input.slow?.804:1.892)
    this.yaw+=spin
    this.pitch=sat(this.pitch+(input.tilt||0)*dt*1.4,-1.18,1.29)
    const s=sin(this.yaw),c=cos(this.yaw)
    const aim=this.intent.set(s*forward+c*strafe,0,-c*forward+s*strafe).clampLength(0,1)
    if(!this.climbing){
      if(input.light||spin||moving>.1||input.climb||this.flying)this.steering=true
      if(this.steering){
        this.heading=turn(this.heading,this.yaw,12,dt)
        if(cos(this.heading-this.yaw)>.999995){this.heading=this.yaw;this.steering=false}
      }
    }
    this.pose()
    this.scanGrip()
    this.underLip=false
    if(input.climb&&!ascend&&!input.down&&!this.near&&!this.climbing){
      // A soft projecting edge can be gripped from below as well.
      // The small suit may be under it before the climber reaches
      // for a hold. A flat tank roof never supplies an anchor.
      const head=this.body[5].pos
      if(w.distance(head,false)<.311*this.scale&&w.surface==='foam'&&w.normal.y<-.42){
        this.near=true
        this.gripType='foam'
        if(w.normal.dot(this.axis)<-.12)this.grip.copy(w.normal).setY(0).normalize()
        else this.grip.copy(this.axis).negate()
      }
    }
    if(input.climb && this.near&&!ascend){
      if(!this.climbing&&events)events('grip',p,.5)
      this.flying=false
      this.climbing=true
      this.mantle=.285
    }
    if(!input.climb||ascend){this.climbing=false;this.mantle=0}
    const drag=1-.34*this.foliage
    const wind=flow(p,time,this.wave,w.currents).clampLength(0,2.6)
    const target=this.force.setScalar(0)
    const wasGrounded=this.grounded
    const speed=input.slow?.83:2.93
    let thrust=0
    if(this.climbing){
      this.heading=turn(this.heading,Math.atan2(-this.grip.x,this.grip.z),14,dt)
      // A hand can shuffle along the underside of a projecting
      // ledge, even while the vertical face is out of reach. Keep
      // support only while the helmet is within an arm's reach.
      const clearance=this.scratch.copy(p).addScaledVector(up,.768*this.scale)
      const gap=w.distance(clearance,false)/this.scale
      const lip=gap<.351&&w.normal.y<-.231&&w.surface!=='surface'&&
        w.surface!=='box'&&w.surface!=='glass'&&!input.down
      const facing=sat((w.normal.dot(this.grip)-.27)*2.41)
      this.underLip=lip
      if(lip){
        this.mantle=.285
        this.gripType=w.surface
      }
      // Use the arms to keep the visor clear of the wall, leaving
      // the feet in reach of the next foothold.
      const standoff=sat((.436-gap)*9.7,-.83,1.292)
      const pull=-.83+facing*(standoff+.83)
      target.copy(this.grip).multiplyScalar(lip?1.744:this.near?pull:-1.99)
      target.x+=strafe*this.grip.z*1.19
      target.z-=strafe*this.grip.x*1.19
      target.y=input.down?-1.73:2.08
      vel.lerp(target,1-exp(-15*dt))
      if(!this.near){
        this.mantle-=dt
        if(this.mantle<=0)this.climbing=false
      }
    }else if(this.flying){
      // Glide under drag when released. Keep lateral steering independent
      // of the gentle downward terminal speed.
      const glide=!ascend&&!input.down
      target.copy(aim).multiplyScalar((input.slow?1.09:4.84)*drag)
      target.y=ascend?liftSpeed:input.down?-3.64:-glideSpeed
      target.clampLength(0,5.18)
      if(moving>.01)target.addScaledVector(wind,.137)
      const lateral=glide&&moving<.01?10.47:5.58
      vel.x=damp(vel.x,target.x,lateral,dt)
      vel.z=damp(vel.z,target.z,lateral,dt)
      vel.y=damp(vel.y,glide?-glideSpeed:target.y,glide?4.9:5.58,dt)
      thrust=ascend?1:0
    }else{
      target.copy(aim).multiplyScalar(speed*drag*(wasGrounded?1:.58)).addScaledVector(wind,wasGrounded?.0:1)
      vel.x=damp(vel.x,target.x,wasGrounded?11.4:3.41,dt)
      vel.z=damp(vel.z,target.z,wasGrounded?11.4:3.41,dt)
      vel.y=max(-4.34,vel.y-(input.down?13.3:7.41)*dt)
    }
    this.thrust=damp(this.thrust,thrust,16,dt)
    this.impact=damp(this.impact,0,5,dt)
    this.kick=damp(this.kick,0,8,dt)
    this.land=0
    this.giveWay(dt)
    const incoming=vel.y,planar=hypot(vel.x,vel.z)
    this.prior.copy(p)
    p.addScaledVector(vel,dt)
    this.grounded=false
    const speedLimit=7.25*dt
    let unresolved=0
    // The pack and the breastplate can touch opposite faces of a
    // shallow wedge. Their corrections converge much more slowly than
    // a single contact. Extend only a converging solve, never a squeeze
    // that is pushing the diver out of the allowed step.
    for(let pass=0;pass<28;pass++){
      const hx=sin(this.heading),hz=cos(this.heading)
      let deepest=0,shifted=false
      for(const b of this.body){
        b.pos.set(p.x+hx*b.z+hz*b.x,p.y+b.y,p.z-hz*b.z+hx*b.x)
        const gap=w.distance(b.pos,b.y<-.6*this.scale?'boot':true)-b.radius
        // A narrow support band lets the boots follow gravel between steps.
        if(gap<.039*this.scale&&b.y<-.6*this.scale&&w.normal.y>.52&&vel.y<=.26)this.grounded=true
        if(gap>=-.0001)continue
        deepest=max(deepest,-gap)
        const n=w.normal
        const normalSpeed=max(0,-n.dot(vel))
        if(w.surface==='bed'){
          p.y-=gap+.00001
          vel.y=max(vel.y,0)
        }else{
          p.addScaledVector(n,-gap+.0004)
          vel.addScaledVector(n,normalSpeed)
        }
        if(n.y>.51&&b.y<-.34*this.scale)this.grounded=true
        if(w.pad){
          const hit=this.scratch.copy(b.pos).addScaledVector(n,-b.radius)
          // Shifting a dent under the jet pack can lift the
          // material back into the waist or boots. Re-check earlier
          // body contacts even when this contact was only grazing.
          if(w.pad.press(hit,normalSpeed+(this.climbing?.81:0),n))shifted=true
          // If another rigid surface prevents separation, let the
          // sponge bear the extra load, including against the ceiling
          // under the lowest ring. Release it only after contact ceases.
          if(pass>3&&gap<-.001){
            const disc=w.pad
            if(disc.depth<.38)shifted=true
            disc.depth=min(.38,disc.depth-gap*.79)
            disc.rate=max(0,disc.rate)
            disc.load=max(disc.load,disc.depth)
          }
          if(w.pad.cool<=0&&normalSpeed>.26){
            w.pad.cool=.36
            events?.('foam',hit,max(.39,normalSpeed))
            vel.addScaledVector(n,normalSpeed*.21)
          }
        }
        if(w.surface!=='bed'&&normalSpeed>max(1,this.impact)){
          this.impact=normalSpeed
          this.lastHit=w.surface
          events?.(w.surface==='surface'?'surface':'touch',b.pos,normalSpeed)
        }
      }
      const closing=pass<11||deepest<unresolved&&p.distanceToSquared(this.prior)<=speedLimit*speedLimit
      unresolved=deepest
      if(!shifted&&deepest<.00023)break
      if(pass>=11&&(!closing||shifted))break
    }
    // An opposing pair of contacts can leave no room for the new
    // orientation (e.g. a riser against glass). Back off just this step.
    // Resolve opposing contacts against the actual grains. In a narrow
    // gap the effective boot support can compress. Reject a discontinuous
    // jump to the far side of a ledge, retaining feasible partial travel.
    const over=p.distanceToSquared(this.prior)>speedLimit*speedLimit
    if(over||unresolved>.00021){
      this.pose()
      const error=this.body.reduce((big,b)=>max(big,b.radius-w.distance(b.pos)),0)
      if(over||error>.00024){
        const poseX=p.x,poseY=p.y,poseZ=p.z,heading=this.heading
        p.copy(this.prior)
        this.heading=oldHeading
        this.pose()
        const startError=this.body.reduce((big,b)=>max(big,b.radius-w.distance(b.pos)),0)
        if(!over&&startError>error){
          p.set(poseX,poseY,poseZ);this.heading=heading
        }else{
          let low=0,high=1
          const delta=this.scratch.set(poseX,poseY,poseZ).sub(this.prior).clampLength(0,speedLimit)
          for(let i=0;i<7;i++){
            const mid=(low+high)*.5
            p.copy(this.prior).addScaledVector(delta,mid)
            this.heading=oldHeading+(heading-oldHeading)*mid
            this.pose()
            if(this.body.some(b=>b.radius-w.distance(b.pos)>max(.00011,startError)))high=mid
            else low=mid
          }
          p.copy(this.prior).addScaledVector(delta,low)
          this.heading=oldHeading+(heading-oldHeading)*low
        }
      }
    }
    // Step down small discontinuities smoothly. Let gravity handle drops.
    if(wasGrounded&&!this.grounded&&!this.flying&&!this.climbing&&vel.y<=0){
      const h=w.height(p.x,p.z,w.support)+this.boots
      if(p.y>=h&&p.y-h<.18*this.scale){
        const next=max(h,p.y-.98*dt)
        // A downward step also moves the shins, valves and shoulders.
        // Reject a step through a branch or the side of a pebble.
        const s=sin(this.heading),c=cos(this.heading)
        let free=true
        for(const b of this.body){
          const q=this.scratch.set(p.x+s*b.z+c*b.x,next+b.y,p.z-c*b.z+s*b.x)
          if(w.distance(q,true,b.radius+.01)<b.radius-.0001){free=false;break}
        }
        if(free){
          p.y=next
          this.grounded=true
        }
      }
    }
    if(this.grounded){
      if(!ascend)this.flying=false
      if(!wasGrounded&&this.fallTime>.094&&incoming<-.72){
        this.land=-incoming
        this.kick=sat(this.land/4.1)
        events?.('land',this.scratch.copy(p).setY(p.y-this.boots),this.land)
      }
      this.fallTime=0
    }else this.fallTime+=dt
    const travel=hypot(p.x-this.prior.x,p.z-this.prior.z)
    const effort=this.climbing?max(abs(p.y-this.prior.y),travel*.83):travel
    const gait=this.climbing?1:this.grounded?sat(effort/max(.00001,dt*2.54)):0
    this.gait=damp(this.gait,gait,13,dt)
    const prior=this.stride
    this.stride+=min(.22,effort*(this.climbing?6.52:STRIDE_RATE)/this.scale)*
      ((this.climbing?vel.y:this.axis.dot(vel))<-.03?-1:1)
    if(this.grounded&&planar>.3&&Math.floor(this.stride/PI)!==Math.floor(prior/PI))
      events?.('step',this.scratch.copy(p).setY(p.y-this.boots),planar*.27)
    this.pose()
    this.mode=this.climbing?'Climbing':this.flying?'Flying':this.grounded?this.gait>.3?'Walking':'Standing':'Sinking'
  }
}
