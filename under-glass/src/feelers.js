import {THREE,vec,flow,sin,cos,min,max,exp,spline} from './core.js'

// All six flagella share the same rest curves in the mesh and contact
// solver. Nine knots per curve, with the first fixed to the head.
const branches=[
  [[.46,.081,.071],[.672,.115,.129],[1.008,.177,.261],[1.44,.157,.416],[1.871,.061,.549]],
  [[.474,.079,.048],[.758,.084,.089],[1.011,.033,.189],[1.297,-.138,.239]],
  [[.492,.095,.042],[.687,.131,.099],[.951,.239,.132],[1.214,.41,.164]],
]
export const filaments=[-1,1].flatMap(side=>branches.map((points,kind)=>{
  const path=points.map(([x,y,z])=>vec(x,y,z*side))
  const nodes=spline(path,8),length=nodes.map((p,i)=>i?p.distanceTo(nodes[i-1]):0)
  return {path,nodes,length,side,kind}
}))
export const knots=()=>Array.from({length:54},()=>vec())

// Project each flexible section onto nearby shells, terrain or equipment.
// Keep the reaction in local space so a turning animal carries it along.
export class Feelers{
  constructor(world){
    this.world=world
    this.point=vec();this.last=vec();this.wind=vec();this.delta=vec();this.aim=vec()
    this.shift=vec();this.inverse=new THREE.Quaternion()
    this.near=[]
  }
  solve(a,animals,diver,dt,t,bed){
    const {point,last,wind,delta,aim,shift,inverse,world,near}=this
    inverse.copy(a.q).invert()
    const s=a.size,g=a.gait
    flow(a.p,t,wind,world.currents).addScaledVector(a.vel,-.44).applyQuaternion(inverse).clampLength(0,1.2)
    const tip=aim.copy(a.p).addScaledVector(a.dir,s*1.13)
    near.length=0
    for(const b of animals){
      if(b!==a&&b.p.distanceToSquared(tip)<(1.13*s+b.size)**2)near.push(...b.shell)
    }
    if(diver.p.distanceToSquared(tip)<(1.07*s+1.17)**2)near.push(...diver.touch)
    const free=world.distance(tip)>.96*s+.3&&near.length===0
    a.sense.setScalar(0)
    const response=1-exp(-18*dt)
    for(let j=0;j<filaments.length;j++){
      const {side,kind,nodes,length}=filaments[j]
      const start=9*j
      last.copy(nodes[0]).multiplyScalar(s).applyQuaternion(a.q).add(a.p)
      const sweep=.111*sin(.45*g+kind*3.15+side)+side*a.fear*.28
      const lift=.066*cos(.37*g+.51*side+kind)+.077*a.fear
      for(let k=1;k<=8;k++){
        const u=k/8,w=u*u*(kind?.66:1)
        const bend=a.whiskers[start+k]
        aim.set(-.012*w,lift*w,sweep*w).addScaledVector(wind,.064*w)
        // Distribute a deflection along the rest of the chain.
        if(k>1)aim.lerp(a.whiskers[start+k-1],.37)
        bend.lerp(aim,response)
        if(free)continue
        const span=length[k]*s
        point.addVectors(nodes[k],bend).multiplyScalar(s).applyQuaternion(a.q).add(a.p)
        delta.subVectors(point,last).clampLength(span*.61,span*1.038)
        point.copy(last).add(delta)
        for(let attempt=0;attempt<3;attempt++){
          shift.setScalar(0)
          const low=bed&&point.y<7.5
          const gap=world.distance(point,'vertical',low?.373:.013)-.012
          if(gap<0){
            if(world.surface==='bed')shift.y-=gap
            else shift.addScaledVector(world.normal,-gap)
          }
          if(low&&gap<.36)shift.y=max(shift.y,bed.at(point.x,point.z)+.012-point.y)
          for(const sphere of near){
            const sq=point.distanceToSquared(sphere.pos)
            if(sq<(sphere.radius+.017)**2){
              delta.subVectors(point,sphere.pos).normalize()
              shift.addScaledVector(delta,sphere.radius+.017-Math.sqrt(sq))
            }
          }
          if(shift.lengthSq()<1e-9)break
          a.sense.addScaledVector(shift,kind===0?.44:.19)
          point.add(shift)
          if(attempt<2){
            delta.subVectors(point,last).clampLength(0,span*1.06)
            point.copy(last).add(delta)
          }
        }
        bend.subVectors(point,a.p).applyQuaternion(inverse).divideScalar(s).sub(nodes[k])
        last.copy(point)
      }
    }
    a.sense.clampLength(0,.27)
  }
}
