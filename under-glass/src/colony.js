import {THREE,vec,up,flow,damp,turn,rng,sat,mix,TAU,PI,min,max,hypot,sin,cos,sqrt,abs,smooth,pumps,filterZ,foamR} from './core.js'
import {cornea,eyeAt,withdraw} from './cornea.js'
import {section} from './shrimp.js'
import {Passage,inWater} from './passage.js'
import {Release} from './release.js'
import {knots,Feelers} from './feelers.js'
import {foamCenter,foamTop,archRoof} from './habitat.js'
import {moor,browse,restFeet,toePosition} from './forage.js'

import {grazers} from './grazers.js'

// Initial grazing sites, ordered around the arch, undercut, river
// stones, split wood, upper filter, then both short panes. These are
// world points, directions and lengths. They are never screen sprites.
const forage=[
  [-6.164,10.558,9.181,.044,.911,'plant',.179],
  [-4.66,.469,3.24,-.17,0,'roof'],
  [-3.98,.507,6.84,.14,0,'roof'],
  [-1.79,.698,5.93,-.08,0,'roof',-.251],
  [.63,.949,1.551,-.21,0,'roof',-.397],
  [-12.631,1.952,9.648,.075,1.12,'plant',.125],
  [11.801,4.089,9.781,3.146,.913,'ledge',.089,'adult',.175],
  [-2.8616,11.0805,-4.6622,-0.0589,1.056,'wood',0.0235,'adult',0.0117],
  [10.567,foamTop+.286,-7.77,3.113,1.121,'foam'],
  [-8.2442,4.7244,-9.499,3.0626,.917,'bed',.4997,'adult',.5087],
  [-14.711,14.331,-7.207,-1.821,.831,'plant',.492,'adult'],
  [-8.9579,12.4626,2.0129,-2.0035,.866,'plant',-.4493,'adult',-.1606],
  [-14.795,9.111,-4.676,-1.547,.627,'plant',-.321,'adult'],
  [-14.69,2.612,7.612,1.52,1.114,'plant',.357],
  [14.747,3.298,6.824,1.563,1.081,'plant',.091],
  [-9.866,9.609,1.52,1.59,.532,'plant',.422,'juvenile'],
  [9.25,3.969,-7.62,.035,.832,'ledge',-.051,'adult',-.368],
  ...grazers.map(([x,y,z,bearing,size,pitch,bank])=>[x,y,z,bearing,size,'bed',pitch,'',bank])
]

const levels=[-.91,-.774,-.651,-.498,-.337,-.137,.061,.246,.418,.546,.688]
const bearings=Array.from({length:48},(_,i)=>{
  const y=1-(i+.5)/24,k=sqrt(1-y*y)
  return vec(k*cos(2.3999632*i),y,k*sin(2.3999632*i))
})
function individual(index,size,rand){
  const a={
    id:index,amano:index===50,old:vec(),prior:new THREE.Quaternion(),p:vec(),vel:vec(),q:new THREE.Quaternion(),dir:vec(),up:up.clone(),
    size,gait:rand(0,6),beat:.24,fear:0,curl:0,delay:rand(.7,3.5),
    home:vec(),goal:vec(),away:vec(),avoid:vec(),sense:vec(),whiskers:knots(),mode:'graze',brush:0,cool:0,startle:0,
    pass:new Passage(),stalks:new THREE.Vector2(),unsupported:0,overGap:false,foot:new Float32Array(6),shell:[]
  }
  return a
}
export function shellSegments(size,mature=false){
  // Enlarging a spherical hit volume with the deeper adult
  // abdomen would make the flanks too wide for the lattice.
  // Keep the original centre line for sensing. The two smaller
  // overlapping lobes fit the dorsal arch and ventral skirt.
  const shell=[],skirt=[]
  for(const x of levels){
    const [,y,h,w]=section(x,mature)
    const r=max(.044,h*1.055,w)
    const side=max(.044,w*1.035)
    const oval=mature&&r-side>=.004
    shell.push({x,y,radius:(oval?side:r)*size,pos:vec()})
    if(oval){
      const lobe=side*.818
      for(const sign of [-1,1]){
        skirt.push({x,y:y+sign*(r-lobe),radius:lobe*size,pos:vec()})
      }
    }
  }
  shell.push(...skirt)
  // The stalks extend beyond the lateral faces of the carapace.
  // Keep the first eleven centreline samples in their original order
  // for footwork, release torques, perching and lens queries.
  for(const sign of [-1,1]){
    const {x,y,z}=cornea(vec(),sign)
    shell.push({x,y,z,side:sign,radius:.032*size,pos:vec()})
  }
  shell.push({x:.79,y:.163,radius:.013*size,pos:vec()})
  return shell
}
export function shellPose(a){
  for(const seg of a.shell){
    if(seg.side){
      eyeAt(seg.pos,a,seg.side)
      continue
    }
    const theta=max(0,-seg.x-.12)*(1.86*a.curl+.027*sin(a.gait))
    const x=seg.x+.12
    seg.pos.set(x*cos(theta)-seg.y*sin(theta)-.12,x*sin(theta)+seg.y*cos(theta),0)
      .multiplyScalar(a.size).applyQuaternion(a.q).add(a.p)
  }
  a.dir.set(1,0,0).applyQuaternion(a.q)
  a.up.copy(up).applyQuaternion(a.q)
}
export class Colony{
  constructor(world,player,plants=null,bed=null){
    this.world=world
    this.rand=rng(937)
    this.animals=[]
    this.intended=vec();this.velocity=vec();this.rotation=new THREE.Quaternion()
    this.turnQ=new THREE.Quaternion()
    this.rot=new THREE.Matrix4()
    this.n=vec();this.b=vec();this.d=vec();this.wind=vec()
    this.axis=vec();this.steer=vec();this.desiredUp=vec()
    this.feelers=new Feelers(world)
    this.release=new Release(world,shellPose)
    this.pressed=new Set()
    this.startles=0
    const r=this.rand
    for(let i=0;i<51;i++){
      const a=individual(i,i===50?1.48:i===0?1.03:r(.69,1.016),r)
      const site=forage[i-13]
      if(i===0){
        a.p.set(-0.64691,5.95538,-1.046828)
        a.baseYaw=3.418314
        a.pitch=0.176267
        a.roll=-0.225599
        a.delay=22
      }else if(i<=12){
        const cx=pumps[i%2],row=[0,2,3,5,6,8][Math.floor((i-1)/2)]
        const angle=[0,.13,-.49,-.82,-1.47,1.05,1.052,-.89,1.06,-1.077,.463,-1.12,1.16][i]
        a.pad={cx,row,angle}
        a.mode='filter'
        this.filterTarget(a,0,a.p)
      }else if(site){
        const [x,y,z,angle,scale,type,pitch=0]=site
        if(scale)a.size=scale
        a.p.set(x,type==='roof'?archRoof(x,z)+y:y,z)
        a.baseYaw=type==='roof'?r(-.26,.26):angle
        a.pitch=pitch
        a.roll=site[8]
        a.wood=type==='wood'
        a.ledge=type==='ledge'||a.wood
        a.mode=type==='bed'?'graze':'moss'
        a.delay=type==='roof'||i>=30?a.delay:16
        a.forages=type==='plant'||type==='roof'
        if(type==='foam')a.foam={stack:1,top:foamTop}
      }else if(i===50){
        a.p.set(8.048,5.765,3.559)
        a.baseYaw=3.207
        a.pitch=.0735
        a.roll=-.071
        a.mode='swim'
        a.delay=4
      }
      a.mature=!a.amano&&(a.size>=.98||site?.[7]==='adult')
      a.shell=shellSegments(a.size,a.mature)
      let good=false
      for(let trial=0;trial<300&&!good;trial++){
        if(trial&&a.pad&&trial<10){
          a.pad.angle+=.279*trial*(trial%2?1:-1)
          this.filterTarget(a,0,a.p)
        }else if((i>12&&!site&&!a.amano)||trial){
          a.pitch=a.roll=0;a.wood=false;a.ledge=false;a.perch=null;a.foam=null;a.forages=false
          a.p.set(r(-13.45,13.5),0,r(-8.75,9.05))
          a.baseYaw=r(0,TAU)
          a.mode='graze';a.pad=null
        }
        if(!a.p.y)a.p.y=world.height(a.p.x,a.p.z)+a.size*.257+.014
        a.q.setFromAxisAngle(up,a.baseYaw??r(0,TAU))
        if(a.pitch)a.q.multiply(this.turnQ.setFromAxisAngle(this.axis.set(0,0,1),a.pitch))
        if(a.roll)a.q.multiply(this.turnQ.setFromAxisAngle(this.axis.set(1,0,0),a.roll))
        if(a.pad)this.attach(a,a.pad.angle,1)
        a.up.copy(up).applyQuaternion(a.q)
        if(!trial&&a.forages&&plants){
          shellPose(a)
          moor(a,plants,move=>{
            for(const segment of a.shell){
              const q=this.d.copy(segment.pos).add(move)
              if(world.distance(q,'contact',segment.radius+.016,segment.radius)<segment.radius+.012)return false
            }
            return true
          })
        }
        shellPose(a)
        good=a.p.distanceTo(player.p)>1.34&&this.animals.every(b=>
          b.p.distanceTo(a.p)>.87*(a.size+b.size)||
          (a.amano||a.pad)&&b.shell.every(s=>a.shell.every(h=>s.pos.distanceTo(h.pos)>.178+s.radius+h.radius))
        )
        if(good){
          // When seeding an animal into the bank use the broad slope to
          // choose a stable feeding site, before fine contacts take over.
          this.resolve(a,true)
          good=this.clearance(a)>-.022 && a.p.distanceTo(player.p)>1.27
        }
      }
      a.home.copy(a.p);a.goal.copy(a.p)
      a.homeQ=a.q.clone()
      this.animals.push(a)
    }
    this.release.bed=bed
    if(bed)for(const a of this.animals){
      if(!bed.contacts(a,0))continue
      this.slip(a,player)
      a.home.copy(a.p);a.goal.copy(a.p);a.homeQ.copy(a.q)
    }
    this.amano=this.animals[50]
    player.shoal=this.animals
  }
  filterTarget(a,offset,out){
    const {cx,row,angle}=a.pad
    const d=foamR+.249*a.size
    return out.set(cx+d*sin(angle+offset),foamCenter(row),filterZ+d*cos(angle+offset))
  }
  orient(a,forward,sky,k){
    this.b.crossVectors(forward,sky)
    if(this.b.lengthSq()<1e-7)return
    this.b.normalize()
    this.n.crossVectors(this.b,forward).normalize()
    this.rot.makeBasis(forward,this.n,this.b)
    this.turnQ.setFromRotationMatrix(this.rot)
    if(k===1)a.q.copy(this.turnQ)
    else{
      const angle=a.q.angleTo(this.turnQ)
      a.q.slerp(this.turnQ,k*min(1,1.162/max(.001,angle)))
    }
  }
  attach(a,angle,k){
    this.desiredUp.set(sin(angle),0,cos(angle))
    const sign=a.id%2===0?1:-1
    this.axis.set(cos(angle)*sign,.124*sin(a.id)+.48*sin(a.id*23.84),-sin(angle)*sign).normalize()
    this.orient(a,this.axis,this.desiredUp,k)
  }
  clearance(a,limit=Infinity){
    let d=limit
    for(const part of a.shell)d=min(d,this.world.distance(part.pos,'contact',limit+part.radius,part.radius)-part.radius)
    return d
  }
  resolve(a,seeding=false){
    const w=this.world
    for(let pass=0;pass<9;pass++){
      let push=0
      for(const part of a.shell){
        const gap=w.distance(part.pos,seeding?true:'contact',part.radius+.001,part.radius)-part.radius
        if(gap<-.0005){
          let n=w.normal
          let depth=.001-gap
          if(!seeding&&w.surface==='bed'){
            // The clearance along an inclined normal is shorter than
            // the sampled vertical overlap by the cosine of the slope.
            depth*=n.y
          }
          if(!seeding&&withdraw(a,part,n,depth,this.d)){
            push=max(push,-gap)
            continue
          }
          this.d.copy(n).multiplyScalar(depth)
          a.p.add(this.d)
          for(const s of a.shell)s.pos.add(this.d)
          a.vel.addScaledVector(n,-min(0,a.vel.dot(n)))
          push=max(push,-gap)
        }
      }
      if(push<.001)break
      if(pass===8)return false
    }
    return true
  }
  moveShell(a,dt,before,phase){
    // A tail can cross a steep side of a grain with very little body
    // motion. Limit the change of pose at contact. Retry progressively
    // shorter strokes, retaining the tangential velocity on each attempt.
    this.intended.copy(a.p)
    this.rotation.copy(a.q)
    this.velocity.copy(a.vel)
    const flex=a.curl,cycle=a.gait
    const rate=a.mode==='escape'?2.86:a.mode==='moss'?3.52:a.mode==='graze'?1.81:2.01
    const allowed=.003+dt*(rate+1.096*a.vel.length())
    for(let step=0;step<=6;step++){
      if(step){
        const weight=step===6?0:1/(1<<step)
        a.p.copy(a.old).lerp(this.intended,weight)
        a.q.copy(a.prior).slerp(this.rotation,weight)
        a.curl=mix(before,flex,weight)
        a.gait=mix(phase,cycle,weight)
        a.vel.copy(this.velocity)
      }
      shellPose(a)
      if(step===0&&a.pass.remaining>0){
        // A plate caught between the glass and a rib needs a small
        // rotation about its contact point, as well as translation.
        this.release.near.length=0
        if(this.release.turn(a,11,before)&&a.p.distanceToSquared(a.old)<allowed*allowed&&a.q.angleTo(a.prior)<.143)return
        continue
      }
      const stable=this.resolve(a)
      if(a.p.distanceToSquared(a.old)>allowed*allowed)continue
      if(stable||this.clearance(a)>=-.002)return
    }
    if(a.mode!=='filter'&&a.mode!=='escape')a.delay=0
  }
  flee(a,from,power){
    if(a.cool>.01)return
    if(a.mode==='moss'&&(a.perch||a.ledge||a.foam))a.pass.leave(a)
    a.mode='escape'
    a.unsupported=0
    a.overGap=false
    a.cool=1.77
    a.fear=1
    a.startle=.29
    this.startles++
    // Prefer a backward tail stroke but compare the available water on
    // either flank. Never tail-flip directly into the substrate or glass.
    const danger=this.steer.subVectors(a.p,from).normalize()
    let best=-Infinity
    for(let k=0;k<8;k++){
      const angle=k*PI*.25
      this.axis.set(cos(angle),k%2?.83:.23,sin(angle))
      this.axis.addScaledVector(danger,.65).addScaledVector(a.up,.24).normalize()
      const space=this.world.ray(a.p,this.axis,2.15,.23)
      const score=space+.95*this.axis.dot(danger)-.58*this.axis.dot(a.dir)
      if(score>best){a.away.copy(this.axis);best=score}
    }
    a.vel.copy(a.away).multiplyScalar(3.78+min(2.25,power*.6))
    a.delay=.51
  }
  target(a){
    const r=this.rand
    if(a.overGap&&a.mode==='swim'){
      a.overGap=false
      a.mode='graze'
      a.goal.copy(a.p).lerp(a.home,.413)
      a.goal.y=this.world.height(a.goal.x,a.goal.z)+.257*a.size
      a.delay=2.1
    }else if(a.amano){
      const places=[[7.36,6.33,5.13],[10.37,8.61,-2.93],[5.04,10.1,-4.21],[1.7,11.44,1.72],[4.87,7.28,7.22],[8.92,6.49,3.62]]
      a.route=((a.route??0)+1)%places.length
      a.goal.set(...places[a.route])
      a.delay=r(6.2,9.6)
      a.mode='swim'
    }else if(a.pad){
      this.filterTarget(a,0,a.goal)
      a.mode='return'
      a.delay=2
    }else if(a.mode==='moss'){
      if(a.perch||a.foam||a.ledge){
        if(r()<.093){
          a.pass.leave(a)
          a.mode='swim'
          a.goal.copy(a.home).add(vec(r(-1.6,1.6),r(.21,1.34),r(-1.12,.94)))
          inWater(a)
        }
      }else{
        a.goal.copy(a.home).add(vec(r(-.36,.36),r(-.023,.048),r(-.24,.053)))
        inWater(a)
      }
      a.delay=r(3,6)
    }else if((a.perch||a.foam||a.ledge)&&(a.mode==='swim'||a.mode==='return')){
      a.goal.copy(a.home)
      a.mode='return'
      a.delay=4
    }else if(a.mode==='swim'||r()<.143){
      a.goal.copy(a.home).add(vec(r(-2.31,2.31),r(.14,2.31),r(-1.76,1.76)))
      a.goal.clamp(this.b.set(-13.76,2,-8.71),this.n.set(13.76,18.42,8.75))
      a.mode='swim'
      a.delay=r(4,8)
      if(a.home.y<8&&r()<.54){
        a.mode='graze'
        a.goal.y=this.world.height(a.goal.x,a.goal.z)+a.size*.257
      }
    }else{
      a.mode='graze'
      a.delay=r(2.1,5.42)
      a.goal.copy(a.p)
      if(r()<.75)a.goal.add(vec(r(-.88,.88),0,r(-.75,.75)))
      inWater(a)
      a.goal.y=this.world.height(a.goal.x,a.goal.z)+a.size*.257
    }
  }
  grounded(a,dt,bed){
    // Fit a local plane in the horizontal coordinates of all six feet.
    // A pitch-only estimate pitches the head toward a high grain, then
    // strands both legs on the low side of a cross slope. The small
    // prior on the existing normal keeps the fit stable at a sharp drop.
    const scale=a.size,inv=1/scale
    let x=0,y=0,z=0,xx=0,zz=0,xz=0,xy=0,zy=0,grips=0,gap=0
    for(let j=0;j<6;j++){
      toePosition(a,j,this.d,false,false)
      const h=bed?bed.at(this.d.x,this.d.z):this.world.height(this.d.x,this.d.z)
      const u=(this.d.x-a.p.x)*inv,v=(this.d.z-a.p.z)*inv
      const r=(h-this.d.y)*inv
      if(r>-.108&&r<.186)grips++
      gap-=r
      a.foot[j]=damp(a.foot[j],sat(r,-.11,.114),19,dt)
      const b=sat(r,-.217,.195)+(this.d.y-a.p.y)*inv
      x+=u;y+=b;z+=v
      xx+=u*u;zz+=v*v;xz+=u*v;xy+=u*b;zy+=v*b
    }
    // A shell hung on the crest cannot keep walking over open water.
    // Push off and scull back towards a nearby supported patch.
    a.unsupported=grips<2&&gap>1.02?a.unsupported+dt:0
    if(a.unsupported>.145){
      a.unsupported=0
      a.overGap=true
      a.mode='swim'
      a.goal.copy(a.home).addScaledVector(a.up,.53*a.size)
      inWater(a)
      a.delay=.946
      return
    }
    x/=6;y/=6;z/=6
    const weight=.051
    xx+=weight-6*x*x;zz+=weight-6*z*z;xz-=6*x*z
    xy-=6*x*y+weight*a.up.x/max(.6,a.up.y)
    zy-=6*z*y+weight*a.up.z/max(.6,a.up.y)
    const det=xx*zz-xz*xz
    const sky=this.desiredUp.set((xz*zy-zz*xy)/det,0,(xz*xy-xx*zy)/det)
    sky.clampLength(0,.739).setY(1)
    const delta=y+sky.x*x+sky.z*z+.257*sky.length()
    a.p.y+=sat((1-expRate(dt,11))*delta*scale,-1.13*dt,1.39*dt)
  }
  swim(a,dt,t,player,bed){
    const w=this.world
    a.old.copy(a.p)
    a.prior.copy(a.q)
    a.stalks.multiplyScalar(expRate(dt,7.8))
    if(a.stalks.lengthSq()<1e-8)a.stalks.set(0,0)
    const before=a.curl,phase=a.gait
    a.cool=max(0,a.cool-dt);a.startle=max(0,a.startle-dt)
    const toward=this.d.subVectors(a.p,player.p)
    const d=toward.length()
    const closing=player.vel.dot(toward)/max(.01,d)
    const alarm=max(0,closing)+player.thrust*1.67+player.land*.37
    const jet=player.thrust>.26&&a.p.y<player.p.y&&a.p.distanceToSquared(player.jet)<2.88
    // A second tail beat is possible when the obstacle keeps closing
    // after the first escape. Don't settle back to grazing under a boot.
    if(a.startle<=0&&a.cool<1.29&&d<1.17+.26*a.size&&(alarm>.49||d<1.08))a.cool=0
    if((d<1.18+.31*a.size+.31*alarm && (alarm>.35||d<1.06))||jet)this.flee(a,player.p,alarm)
    a.fear=damp(a.fear,sat(1.8-d),3.5,dt)
    a.curl+=sat(damp(a.curl,a.startle>.136?1:0,19,dt)-a.curl,-10.73*dt,9.9*dt)
    if(a.mode==='escape'&&a.startle<=0){
      a.mode=a.pad?'return':'swim'
      a.goal.copy(a.p).addScaledVector(a.vel,.32)
      inWater(a)
      a.delay=.79
    }
    if(a.mode==='filter'){
      const offset=.109*sin(t*.41+a.id)
      this.filterTarget(a,offset,a.goal)
      this.attach(a,a.pad.angle+offset,1-expRate(dt,7.1))
    }else if(a.mode!=='escape'){
      a.delay-=dt
      if(a.delay<=0)this.target(a)
      if(a.mode==='return'&&!a.pass.count&&a.p.distanceToSquared(a.goal)<(a.pad?.25:.0576)){
        a.mode=a.pad?'filter':'moss'
        a.delay=6
      }
    }
    // An animal choosing to graze while far above the bed must swim
    // down to it first. Never use foot IK to pull it across open water.
    if(a.mode==='graze'||a.mode==='settle'){
      const y=w.height(a.p.x,a.p.z)+.257*a.size
      if(a.mode==='graze'&&a.p.y-y>.368){
        a.mode='settle'
        a.delay=max(a.delay,3.1)
      }
      if(a.mode==='settle'){
        a.goal.y=y
        if(a.p.y-y<.145)a.mode='graze'
      }
    }
    const descending=a.mode==='settle'
    const aquatic=a.mode==='swim'||a.mode==='return'||descending
    const attached=a.mode==='moss'&&browse(a,w,dt,t)
    const backing=a.pass.steer(a,dt)||a.pass.bypass(a,dt,w)
    if(!backing&&a.mode!=='escape'){
      const rate=a.mode==='return'?1.36:descending?.968:a.amano?1.12:aquatic?.62:a.mode==='filter'?.37:.174
      const direct=this.steer.subVectors(a.goal,a.p)
      direct.clampLength(0,rate).multiplyScalar(1-.34*a.brush)
      if(a.mode==='graze'){
        direct.y=0
        this.grounded(a,dt,bed)
      }else if(aquatic){
        flow(a.p,t,this.wind,w.currents)
        direct.addScaledVector(this.wind,.57)
        direct.y+=.099*sin(1.84*t+a.id)
        if(descending)direct.y=-sat(2.3*(a.p.y-a.goal.y),.11,.784)
      }
      if(a.mode!=='filter'&&!attached){
        direct.addScaledVector(a.avoid,.75).addScaledVector(a.sense,aquatic?.77:.21)
        if(d<2.23)direct.addScaledVector(this.d.subVectors(a.p,player.p).normalize(),max(0,1.74-d)*.53)
        // Predict the leading edge, and divert around surfaces before a
        // shell segment must be resolved by contact.
        const ahead=this.d.copy(a.p).addScaledVector(a.dir,.75*a.size).addScaledVector(a.vel,.37)
        const gap=w.distance(ahead,true,.4)
        if(gap<.39&&((aquatic&&!descending)||w.surface!=='bed'&&!(a.mode==='moss'&&w.normal.y>.35))){
          direct.addScaledVector(w.normal,(.4-gap)*1.32)
          if(aquatic)direct.y+=.26
        }
      }
      a.vel.lerp(direct,1-expRate(dt,a.mode==='filter'?8:3.6))
      if(attached){
        a.q.slerp(a.homeQ,1-expRate(dt,5.7))
      }else if(a.mode!=='filter'&&(a.vel.lengthSq()>.002||a.mode==='graze')){
        this.axis.copy(a.vel)
        if(a.mode==='moss'){
          this.axis.y=sat(this.axis.y,-.22*hypot(this.axis.x,this.axis.z),.22*hypot(this.axis.x,this.axis.z))
        }
        if(descending){
          // A swimmer can descend while facing forwards. Fan the tail
          // and level the rostrum before the walking legs take the load.
          // Maintain the last heading when the descent is almost axial.
          const drop=this.axis.y
          const speed=hypot(this.axis.x,this.axis.z)
          if(speed<.174)this.axis.addScaledVector(a.dir,.193-speed)
          this.axis.y=0
          if(this.axis.lengthSq()<.00001)this.axis.z=1
          this.axis.normalize()
          const gap=(a.p.y-a.goal.y)/a.size
          const look=.58*a.size
          const x=a.p.x+this.axis.x*look,z=a.p.z+this.axis.z*look
          const shelf=bed?bed.at(x,z):w.height(x,z)
          const grade=sat((shelf+.231*a.size-a.p.y)/look,-.14,.519)
          const tilt=sat(drop/max(.24,speed),-.86,.431)
          this.axis.y=mix(grade,tilt,smooth(.157,.946,gap))
        }
        if(a.mode==='graze'){
          this.axis.y=0
          if(this.axis.lengthSq()<.002)this.axis.copy(a.dir).setY(0)
          this.axis.normalize()
          this.axis.y=-this.axis.dot(this.desiredUp)
        }
        this.axis.normalize()
        if(this.axis.dot(a.dir)<-.96)this.axis.z+=.26
        this.orient(a,this.axis.normalize(),a.mode==='graze'?this.desiredUp:up,1-expRate(dt,3.1))
      }
    }else if(!backing){
      a.vel.multiplyScalar(expRate(dt,3.75))
      if(d<1.61+a.size*.426)this.release.veer(a,player,dt)
    }
    a.p.addScaledVector(a.vel,dt)
    a.beat=damp(a.beat,sat(a.vel.length()*2.2,.026,1),11,dt)
    a.gait+=dt*(2.7+4.1*a.beat)
    this.moveShell(a,dt,before,phase)
    if(d<2.74)this.separate(a,player)
    if(a.mode==='moss'||a.mode==='filter')restFeet(a,w,dt,t)
    else if(a.mode!=='graze')for(let k=0;k<6;k++)a.foot[k]*=expRate(dt,13)
  }
  separate(a,player){
    for(let pass=0;pass<2;pass++){
      let moved=false
      for(const part of a.shell)for(const b of player.touch){
        const gap=this.d.subVectors(part.pos,b.pos).length()-part.radius-b.radius
        if(gap>=0)continue
        this.d.normalize()
        a.p.addScaledVector(this.d,.003-gap)
        for(const f of a.shell)f.pos.addScaledVector(this.d,.003-gap)
        moved=true
      }
      if(!moved)return
      this.flee(a,player.p,1.51)
      this.resolve(a)
    }
    this.slip(a,player)
  }
  slip(a,player){
    // A tail stroke can briefly trap several segments against the
    // diver and a rock with opposing normals. Find the nearest lateral
    // release that clears the whole shell, including adjacent shrimp.
    const near=this.release.neighbours(a,this.animals,player)
    this.intended.copy(a.p)
    this.rotation.copy(a.q)
    this.velocity.copy(a.vel)
    const curl=a.curl
    // A sequence of individually valid pushes can still send the shell
    // a whole segment away from the start of this stroke. Search around
    // the previous pose too, before accepting a new side of a tight gap.
    const travel=a.p.distanceToSquared(a.old)
    if(travel>.146**2&&travel<.49&&this.release.unpin(a,this.intended,this.rotation,curl,this.velocity))return
    if(this.release.turn(a)||this.release.flex(a)||this.release.tangent(a))return
    if(this.release.unpin(a,this.intended,this.rotation,curl,this.velocity))return
    for(const radius of [.006,.014,.026,.043,.061,.093,.127,.17,.23,.34,.48]){
      check:for(const direction of bearings){
        for(const seg of a.shell){
          const q=this.d.copy(seg.pos).addScaledVector(direction,radius)
          for(const peer of near)if(q.distanceToSquared(peer.pos)<(seg.radius+peer.radius+.001)**2)continue check
          if(this.world.distance(q,'contact',seg.radius+.001,seg.radius)<seg.radius)continue check
        }
        a.p.addScaledVector(direction,radius)
        a.vel.addScaledVector(direction,.45)
        shellPose(a)
        return
      }
    }
  }
  tick(dt,t,player,bed){
    this.clock=t
    this.release.bed=bed
    for(const a of this.animals){
      this.swim(a,dt,t,player,bed)
      a.avoid.setScalar(0)
    }
    this.pressed.clear()
    for(let i=0;i<this.animals.length;i++){
      const a=this.animals[i]
      for(let j=0;j<i;j++){
        const b=this.animals[j],sum=a.size+b.size
        if(b.p.distanceToSquared(a.p)>(sum*1.27)**2)continue
        const dist=this.d.subVectors(a.p,b.p).length()
        this.d.normalize().multiplyScalar(max(0,.81*sum-dist))
        a.avoid.add(this.d);b.avoid.sub(this.d)
        if(dist>sum)continue
        for(let pass=0;pass<6;pass++){
        let penetration=0
        for(const x of a.shell)for(const y of b.shell){
          const gap=this.d.subVectors(x.pos,y.pos).length()-x.radius-y.radius
          if(-gap>penetration){penetration=-gap;this.n.copy(this.d).normalize()}
        }
        if(penetration>0){
          this.pressed.add(a)
          this.pressed.add(b)
          const split=a.mode==='filter'?.09:b.mode==='filter'?.91:.5
          a.p.addScaledVector(this.n,split*(penetration+.002))
          b.p.addScaledVector(this.n,-(1-split)*(penetration+.002))
          shellPose(a);shellPose(b)
          this.resolve(a);this.resolve(b)
          if(a.p.distanceToSquared(player.p)<7.6)this.separate(a,player)
          if(b.p.distanceToSquared(player.p)<7.6)this.separate(b,player)
        }else break
        }
      }
    }
    // The last separation of a chain of animals may have closed an
    // earlier contact. Settle the connected set before solving feelers.
    for(const a of this.pressed)this.slip(a,player)
    for(const a of this.animals){
      const touching=bed?.contacts?.(a,dt)
      if(touching||this.clearance(a,.001)<-.003||a.p.distanceToSquared(a.old)>.156**2)this.slip(a,player)
      this.feelers.solve(a,this.animals,player,dt,t,bed)
    }
  }
}
function expRate(dt,rate){return Math.exp(-dt*rate)}
