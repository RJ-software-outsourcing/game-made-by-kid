import {THREE,vec,min,max,sat,X,Z,TOP} from './core.js'

const options=Array.from({length:18},(_,i)=>{
  const y=(i+.5)/11.2-.61,r=Math.sqrt(1-y*y),v=i*2.39996323
  return vec(r*Math.sin(v),y,r*Math.cos(v))
})
const checkpoints=[5,10,0,3,8]
const reverse=vec(),towards=vec(),sample=vec()

// In the space between a pane and the lattice a turn can take more
// room than is available, even when the centreline to a perch is free.
// Keep a short record of body clearances during a feeding excursion.
// It supplies steering targets only. Every stroke is collision tested,
// including on the way back. Abandon a route if it has since closed.
export class Passage{
  constructor(){
    this.slow=0
    this.anchor=vec()
    this.course=vec()
    this.last=vec()
    this.remaining=0
    this.marks=[]
    this.count=0
    this.wait=0
    this.best=Infinity
  }
  leave(a){
    this.count=this.slow=this.remaining=this.wait=0
    this.anchor.copy(a.p)
    this.best=Infinity
    this.save(a)
  }
  save(a){
    const marks=this.marks
    if(this.count){
      const last=marks[this.count-1]
      if(last.p.distanceToSquared(a.p)<.055**2&&Math.abs(last.q.dot(a.q))>.9988)return
      // Trim small loops while hovering at the outer end of the route.
      const start=max(0,this.count-16)
      for(let i=start;i<this.count-1;i++){
        const m=marks[i]
        if(m.p.distanceToSquared(a.p)<.06**2&&Math.abs(m.q.dot(a.q))>.998){
          this.count=i+1
          return
        }
      }
    }
    if(this.count>=384){this.count=0;return}
    const mark=marks[this.count]??(marks[this.count]={p:vec(),q:new THREE.Quaternion()})
    mark.p.copy(a.p)
    mark.q.copy(a.q)
    this.count++
  }

  // The bed is sometimes under a rock shelf. A vertical descent, or
  // a direct return after being startled, can slide into a closed end.
  // Test escape strokes along the full body before asking it to turn.
  exit(a,world){
    const v=this.course
    let best=-Infinity
    towards.subVectors(a.goal,a.p).normalize()
    for(let i=-2;i<options.length;i++){
      const d=i===-2?reverse.copy(a.dir).negate():i===-1?a.dir:options[i]
      let gap=.281,room=0
      for(const step of [.139,.41,.77]){
        for(const j of checkpoints){
          const b=a.shell[j]
          const dest=sample.copy(b.pos).addScaledVector(d,step*a.size)
          const r=world.distance(dest,'contact',b.radius+.282,b.radius)-b.radius
          gap=min(gap,r)
          if(gap<-.043)break
        }
        room+=sat((gap+.046)/.188)
        if(gap<-.043)break
      }
      const score=gap+.412*room+.084*towards.dot(d)+.061*d.y-.057*a.dir.dot(d)-.135*d.dot(this.last)
      if(score>best){best=score;v.copy(d)}
    }
    this.last.copy(v)
    this.remaining=.68*a.size
  }
  bypass(a,dt,world){
    if(a.mode!=='swim'&&a.mode!=='return'&&a.mode!=='settle'){
      this.slow=this.remaining=0
      return false
    }
    if(this.remaining>0){
      this.remaining-=dt
      a.vel.lerp(this.course,1-Math.exp(-12.7*dt))
      return true
    }
    const dist=a.p.distanceToSquared(a.goal)
    if(dist<.265**2||a.p.distanceToSquared(this.anchor)>.058**2){
      this.anchor.copy(a.p)
      this.slow=0
      return false
    }
    this.slow+=dt
    if(this.slow<.741)return false
    this.slow=0
    if(this.count){
      if(a.mode==='swim'&&a.delay>.21)a.delay=.21
      return false
    }
    this.exit(a,world)
    return false
  }
  steer(a,dt){
    if(!this.count||dt<=0)return false
    if(a.mode==='swim'||a.mode==='escape'){
      this.save(a)
      return false
    }
    if(a.mode!=='return'){this.count=0;return false}
    // Back out along the last open tangent. Maintain the yaw of the
    // carapace as the tail travels first through an opening.
    while(this.count){
      const m=this.marks[this.count-1]
      const span=a.p.distanceTo(m.p),arc=a.q.angleTo(m.q)
      if(span<.017&&arc<.046){
        this.count--
        this.wait=0
        this.best=Infinity
        continue
      }
      const cost=span+arc*.29
      if(cost<this.best-.006){
        this.best=cost
        this.wait=0
      }else if((this.wait+=dt)>.289){
        this.count=0
        return false
      }
      const portion=min(1,dt/max(span/1.23,arc/3.16))
      a.vel.subVectors(m.p,a.p).multiplyScalar(portion/dt)
      a.q.slerp(m.q,portion)
      return true
    }
    return false
  }
}

// Keep a target inside the water with room for the abdomen. Feeding
// sites themselves may legitimately sit closer to the pane.
export function inWater(a){
  const pad=.433*a.size
  a.goal.x=sat(a.goal.x,pad-X,X-pad)
  a.goal.y=sat(a.goal.y,pad,TOP-pad)
  a.goal.z=sat(a.goal.z,pad-Z,Z-pad)
}
