import {withdraw} from './cornea.js'
import {THREE,vec,min,max,sat,sin,cos} from './core.js'

const lateral=[[0,1,0],[0,0,1],[1,0,0],[-1,0,0],[0,0,-1],[0,-1,0],[1,1,1],[-1,1,-1]].map(axis=>vec(...axis).normalize())

// A rigid translation alone cannot free a long animal when the tail,
// head and thorax are pressed by opposing surfaces. Project both the
// centre of mass and the rotation about it, using the contact lever arm.
// Only used for the few residual contacts after the ordinary solver.
export class Release{
  constructor(world,update){
    this.world=world
    this.update=update
    this.normal=vec();this.arm=vec();this.torque=vec()
    this.caudal=vec();this.hinge=vec()
    this.origin=vec();this.rest=new THREE.Quaternion()
    this.best=vec();this.rotation=new THREE.Quaternion()
    this.bestQ=new THREE.Quaternion()
    this.near=[]
  }
  neighbours(a,animals,player){
    this.near.length=0
    if(a.p.distanceToSquared(player.p)<(a.size+2.24)**2)this.near.push(...player.touch)
    for(const b of animals)if(b!==a&&b.p.distanceToSquared(a.p)<(a.size+b.size+.81)**2){
      this.near.push(...b.shell)
    }
    this.bed?.contacts?.(a,0,this.near)
    return this.near
  }
  contact(a){
    const {normal,world,near}=this
    let deepest=0
    for(const part of a.shell){
      const gap=world.distance(part.pos,'contact',part.radius+.001,part.radius)-part.radius
      if(-gap>deepest){
        deepest=-gap
        this.part=part
        normal.copy(world.normal)
        // The height field stores vertical distances. Along the contact
        // normal, the required translation is shorter on a bank.
        this.cosine=world.surface==='bed'?max(.012,normal.y):1
      }
      for(const other of near){
        const span=part.radius+other.radius
        if(span<=deepest)continue
        const d2=part.pos.distanceToSquared(other.pos)
        if(d2>=(span-deepest)**2)continue
        const d=Math.sqrt(d2)
        deepest=span-d
        this.cosine=1
        this.part=part
        if(d>.00001)normal.subVectors(part.pos,other.pos).divideScalar(d)
        else normal.copy(a.up)
      }
    }
    return deepest
  }
  // A shrimp near a pane may have no water behind it for a second
  // backwards tail flick. Check where the suit will be after the next
  // few frames. Aim the follow-through along the bank or the glass,
  // using clearance at the swimmerets, thorax and the tail fan.
  veer(a,player,dt){
    const {arm,normal,hinge,torque,caudal,world}=this
    const horizon=.078
    let closest=.104,pressure=null
    for(const s of a.shell)for(const b of player.touch){
      const r=s.radius+b.radius
      const delta=arm.subVectors(s.pos,b.pos)
      if(delta.lengthSq()>(r+.79)**2)continue
      delta.addScaledVector(a.vel,horizon*.68).addScaledVector(player.vel,-horizon)
      const gap=delta.length()-r
      if(gap<closest){closest=gap;pressure=b}
    }
    if(!pressure)return
    const scale=max(.61,a.vel.length())
    const swim=normal.subVectors(a.p,pressure.pos).normalize()
    // A lateral move into open water beats accelerating straight
    // into the glass. Reject a direction if either end is obstructed.
    let best=-Infinity
    caudal.copy(a.vel).divideScalar(scale)
    for(let i=0;i<18;i++){
      const y=1.-(i+.5)/9,r=Math.sqrt(1-y*y)
      arm.set(r*Math.cos(2.399963*i),y,r*Math.sin(2.399963*i))
      arm.addScaledVector(caudal,.361).addScaledVector(swim,.261).normalize()
      const travel=.413
      let ease=.27
      for(const j of [6,0,4,10]){
        const seg=a.shell[j]
        hinge.copy(seg.pos).addScaledVector(arm,travel)
        const wall=world.distance(hinge,'contact',seg.radius+.27,seg.radius)-seg.radius
        ease=min(ease,wall)
        if(ease<-.04)break
        hinge.addScaledVector(player.vel,-horizon)
        for(const b of player.touch){
          const rad=b.radius+seg.radius
          const gap=hinge.distanceToSquared(b.pos)
          if(gap<(rad+ease)**2)ease=min(ease,Math.sqrt(gap)-rad)
        }
      }
      const score=3.1*ease+.167*arm.dot(caudal)+.258*arm.dot(swim)
              -.083*arm.dot(a.dir)+.072*arm.y+.112*arm.dot(a.up)
      if(score>best){best=score;torque.copy(arm)}
    }
    const thrust=sat(3.53+.91*player.vel.length(),3.64,6.21)
    a.vel.lerp(torque.multiplyScalar(thrust),1.-Math.exp(-52*dt))
  }
  // Opposed contact normals can cancel at a perfectly flat panel. In
  // that singular case, take a small tangent step and project again.
  tangent(a){
    const {origin,rest}=this
    origin.copy(a.p);rest.copy(a.q)
    const curl=a.curl
    for(let i=0;i<8;i++){
      a.p.copy(origin).addScaledVector(lateral[i],.076*a.size)
      a.q.copy(rest)
      a.curl=curl
      this.update(a)
      if(this.turn(a,104,curl)&&a.p.distanceToSquared(a.old)<.052&&a.q.angleTo(a.prior)<.324)return true
    }
    a.p.copy(origin);a.q.copy(rest);a.curl=curl
    this.update(a)
    return false
  }
  // The tail pivots just behind the thorax. If rigid separation fails,
  // include this degree of freedom in the contact Jacobian instead of
  // translating the animal through the next opening of a lattice.
  flex(a,passes=92){
    const {origin,rest}=this
    origin.copy(a.p);rest.copy(a.q)
    const curl=a.curl
    // A rib of the nursery cone can lie exactly across a joint. The
    // nearest feasible pose may be around the rib on either side.
    for(const angle of [0,-.18,.18]){
      for(const offset of angle?[0,.182,-.182]:[0,-.061,.084]){
        a.p.copy(origin);a.q.copy(rest)
        if(angle)a.q.multiply(this.rotation.setFromAxisAngle(this.arm.set(0,1,0),angle))
        a.curl=sat(curl+offset)
        this.update(a)
        if(this.turn(a,passes,curl)&&a.p.distanceToSquared(origin)<.024)return true
      }
    }
    a.p.copy(origin);a.q.copy(rest);a.curl=curl
    this.update(a)
    return false
  }
  // Deep wedge contacts can create two competing pivot points. Try a
  // short set of rotations around the trapped pose, then project each
  // one. The objective uses both distance and angular travel. A missing
  // or distant previous pose must not attract the animal to the origin.
  unpin(a,origin,rotation,curl,velocity){
    const prior=origin.distanceToSquared(a.old)<.49
    const anchor=prior?a.old:origin,rest=prior?a.prior:rotation
    const bestPoint=vec(),bestVelocity=vec(),bestPose=new THREE.Quaternion()
    let score=Infinity,flex=curl
    for(let i=0;i<20;i++){
      const guide=prior&&i%2===0
      const turn=i===0?0:.376*sin(1.497*i)
      const axis=this.torque.set(sin(1.17*i),cos(.879*i),sin(2.359*i)).normalize()
      a.p.copy(guide?anchor:origin)
      a.q.copy(guide?rest:rotation)
      a.q.multiply(this.rotation.setFromAxisAngle(axis,turn))
      if(i>0){
        const shift=i%3===0?.131:.077
        this.arm.set(cos(i*2.172),sin(i*3.916),cos(i*.741)).normalize()
        a.p.addScaledVector(this.arm,shift*a.size)
      }
      a.curl=curl
      a.vel.copy(velocity)
      this.update(a)
      if(!this.turn(a,114,curl))continue
      const cost=anchor.distanceTo(a.p)+a.size*(.228*rest.angleTo(a.q)+.181*Math.abs(curl-a.curl))
      if(cost>=score)continue
      bestPoint.copy(a.p)
      bestPose.copy(a.q)
      bestVelocity.copy(a.vel)
      flex=a.curl
      score=cost
      if(score<.114)break
    }
    const found=Number.isFinite(score)
    a.p.copy(found?bestPoint:origin)
    a.q.copy(found?bestPose:rotation)
    a.vel.copy(found?bestVelocity:velocity)
    a.curl=flex
    this.update(a)
    return found
  }
  turn(a,passes=192,curl=null){
    const {arm,torque,rotation,normal,update}=this
    const inertia=3.9/(a.size*a.size)
    let best=Infinity,bestFlex=a.curl
    let head=false,tail=false
    for(let pass=0;pass<passes;pass++){
      const distance=this.contact(a)
      if(distance<.0006)return true
      if(distance<best){
        best=distance
        this.best.copy(a.p)
        this.bestQ.copy(a.q)
        bestFlex=a.curl
      }
      if(withdraw(a,this.part,normal,distance,arm)){
        // With the head pinned, keep the abdominal hinge free. The
        // tail can straighten a little instead of moving the entire body.
        if(curl===null)curl=a.curl
        continue
      }
      // At a steep bank the snout can catch while the end of the
      // abdomen is still pressed against the diver. Let that joint
      // straighten slightly past rest under load. At the last segment
      // the extension limit corresponds to about seven degrees. The
      // regular swimming spring returns it to neutral on release.
      if(this.part.x>.51)head=true
      if(this.part.x<-.53)tail=true
      const pinned=head&&tail
      if(pinned&&curl===null)curl=a.curl
      arm.subVectors(this.part.pos,a.p)
      torque.crossVectors(arm,normal)
      // At the narrow end of the rostrum a steep gravel bank can give
      // a large vertical overlap. Use the longer lever arm and refresh
      // the contact normal before applying the next small correction.
      const angular=this.part.x>.75?inertia*2.62:inertia
      const leverage=torque.lengthSq()*angular
      let impulse=distance*this.cosine+.002
      if(curl!==null&&this.part.x<-.12){
        const axis=this.caudal.crossVectors(a.dir,a.up)
        const lever=this.hinge.copy(arm).addScaledVector(a.dir,.12*a.size)
        const derivative=1.86*(-this.part.x-.12)*lever.crossVectors(axis,lever).dot(normal)
        const flex=derivative*inertia*(pinned?2.4:.81)
        const next=a.curl+impulse*flex/(1+leverage+derivative*flex)
        const limit=pinned?-.085:min(0,curl)
        const clipped=sat(next,max(limit,curl-.186),min(1,curl+.186))
        impulse-=derivative*(clipped-a.curl)
        a.curl=clipped
      }
      const move=(this.part.x>.51?min(.019*a.size,impulse):impulse)/(1+leverage)
      const l=torque.length()
      if(l>.00001){
        rotation.setFromAxisAngle(torque.multiplyScalar(1/l),min(.091,l*move*angular))
        a.q.premultiply(rotation).normalize()
      }
      a.p.addScaledVector(normal,move)
      a.vel.addScaledVector(normal,-min(0,a.vel.dot(normal)))
      update(a)
    }
    a.p.copy(this.best)
    a.q.copy(this.bestQ);a.curl=bestFlex
    update(a)
    return best<.002
  }
}
