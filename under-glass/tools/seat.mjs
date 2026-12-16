// Fit a supported grazing pose to the rendered pebbles near each survey
// site. This offline search never runs in the game. The simulation can
// still leave a site, change gait, be dislodged or stir the bottom.
import {THREE,vec,up,rng,max,min,abs} from '../src/core.js'
import {Diver} from '../src/diver.js'
import {suitScale} from '../src/space.js'
import {Colony,shellPose} from '../src/colony.js'
import {Gravel} from '../src/gravel.js'
import {support,poseLegs,gait,joints} from '../src/tarsi.js'
import {toePosition} from '../src/forage.js'
import {Habitat} from '../src/habitat.js'
import {buildTank} from '../src/landscape.js'

const scene=new THREE.Scene(),world=new Habitat()
const mat=()=>new THREE.MeshBasicMaterial()
const fx={solid:mat(),clear:mat(),aggregate:mat()}
const solids=buildTank(scene,world,fx)
const bed=new Gravel(world)
bed.mount(scene,fx)
const suit=new Diver(world,suitScale)
const colony=new Colony(world,suit)
const footholds=support(scene,solids,world,bed)
const state=gait(),eye=vec(),toe=vec(),rotation=new THREE.Euler()
const foot=Array.from({length:6},(_,i)=>{
  const [root,,knee,,,end]=joints(i>>1,i%2?1:-1)
  return {root,reach:root.distanceTo(knee)+knee.distanceTo(end)}
})
const ids=process.argv.length>2?process.argv.slice(2).map(Number):[0,...Array.from({length:20},(_,i)=>i+30)]
const round=s=>s.map(x=>+x.toFixed(6))
for(const id of ids){
  const r=rng(329103+811*id)
  const a=colony.animals[id],p=a.p.clone(),q=a.q.clone(),size=a.size
  const phase=a.gait
  const near=colony.animals.filter(b=>b!==a&&a.p.distanceToSquared(b.p)<16)
  const initial=[...p.toArray(),a.baseYaw,a.pitch||0,a.roll||0]
  const fixed=.257*size
  const reach=id===30||id===31?1.67:id?.842:.286
  let best=Infinity,record,requests=0
  function fit(s,detail=false){
    const [x,y,z,yaw,pitch,roll]=s
    if(abs(pitch)>.531||abs(roll)>.466||abs(yaw-initial[3])>.69)return
    const shift=(x-p.x)**2+(z-p.z)**2
    if(shift>reach*reach||abs(y-p.y)>1.34||abs(x)>14.53||abs(z)>9.56)return
    a.p.set(x,y,z)
    if(a.p.distanceTo(suit.p)<1.39||near.some(b=>b.p.distanceTo(a.p)<.894*(size+b.size)))return
    a.q.setFromEuler(rotation.set(roll,yaw,pitch,'YZX'))
    a.gait=phase
    shellPose(a)
    let free=Infinity
    for(const part of a.shell){
      const radius=part.radius
      for(const mode of [true,'contact']){
        const gap=world.distance(part.pos,mode,radius+.032)-radius
        if(gap<.0018&&!detail)return
        free=min(free,gap)
      }
    }
    const hover=y-fixed-world.height(x,z)
    let energy=shift*(id?.065:.467)+.015*(yaw-initial[3])**2+.078*(y-p.y)**2+.093*(pitch*pitch+roll*roll)
    energy+=1.18*max(0,abs(hover)-.085)**2+max(0,-free)*42
    let root=0
    for(let k=0;k<6;k++){
      toePosition(a,k,toe,false,false)
      const gap=bed.at(toe.x,toe.z)-toe.y
      energy+=.035*gap*gap
      root+=gap
    }
    energy+=.021*root*root
    if(!detail&&energy>best)return
    eye.copy(a.p).addScaledVector(a.up,.81*size).addScaledVector(toe.crossVectors(a.dir,a.up),2.95*size)
    let count=0,peak=0,support=0,strain=0
    for(let k=0;k<(detail?8:3);k++){
      a.gait=phase+k*(detail?.482:1.28)
      poseLegs(a,state,footholds,eye,0)
      for(let j=0;j<6;j++){
        const leg=state.legs[j]
        const gap=leg.high-(-.257+leg.move.y)
        const {root,reach}=foot[j]
        const ext=toe.addVectors(leg.start,leg.move).distanceTo(root)/reach
        const cost=leg.contact?min(.12,leg.move.lengthSq()):.481
        energy+=max(0,ext-.972)**2*(detail?3:8)
        strain=max(strain,ext)
        if(leg.contact)count++
        peak=max(peak,gap)
        energy+=(cost+690*max(0,gap-.001)**2)*(detail?.074:.198)
        support+=Math.sqrt(cost)
      }
      if(!detail&&energy>best)return
    }
    if(detail)return [count,+peak.toFixed(4),+free.toFixed(4),+(support/48).toFixed(3),+strain.toFixed(4),+energy.toFixed(4)]
    if(energy<best){best=energy;record=s}
  }
  const before=fit(initial,true)
  fit(initial)
  for(let k=0;k<(reach>1?16200:4800);k++){
    const d=r(.056,reach)
    const x=p.x+r(-d,d),z=p.z+r(-d,d)
    const y=world.height(x,z)+fixed+r(-.132,.192)
    const u=r(-.41,.41)
    fit([x,y,z,initial[3]+u,r(-.41,.41),r(-.379,.379)])
  }
  if(!record)record=initial
  for(let pass=0;pass<8;pass++){
    const d=pass>5?.053:.129
    for(let k=0;k<168;k++){
      const amount=d*r(.073,1)
      const s=record.map((v,j)=>v+(r()<.33?0:r(-amount,amount)*(j===1?.673:j>=3?1.58:1)))
      fit(s)
    }
    for(const h of [.046,.021,.008,.003,.001]){
      for(let d=0;d<6;d++)for(const sign of [-1,1]){
        const s=record.slice()
        s[d]+=h*sign
        fit(s)
      }
    }
  }
  const s=round(record)
  const after=fit(s,true)
  a.gait=phase
  shellPose(a)
  console.log(JSON.stringify({id,pose:[...s.slice(0,4),size,...s.slice(4)],before,after}))
}
