import {vec,cos,sin,exp,sat,max,damp} from './core.js'

// Find a real point on the plant or wood where the walking legs can reach.
// The shoot id and longitudinal weight are those carried by the vertices,
// so a feeding animal rides the same spring, ripples and filter plume.
const q=vec(),toe=vec(),delta=vec(),shift=vec()
export function moor(a,plants,clear){
  if(!plants||!a.forages)return
  const target=toe.copy(a.p).addScaledVector(a.up,-.257*a.size)
  const reach=.617*a.size
  let best=reach*reach
  const anchor=vec()
  for(const g of plants.shapes){
    if(g.boundingBox?.distanceToPoint(target)>reach||g.boundingSphere.distanceToPoint(target)>reach)continue
    const {position,params,pigment}=g.attributes
    for(let k=0;k<position.count;k++){
      q.fromBufferAttribute(position,k)
      const gap=q.distanceToSquared(target)
      if(gap>=best||pigment.getW(k)===11)continue
      // Some of the nearest roots are behind a solid lip or just under
      // a filter ring. Find the closest twig that also fits the tail.
      if(clear&&!clear(delta.subVectors(q,target)))continue
      best=gap
      anchor.copy(q)
      a.perch={geometry:g,stem:(plants.byID||plants.plants)[params.getZ(k)],weight:params.getW(k),anchor}
    }
  }
  if(a.perch)a.p.copy(anchor).addScaledVector(a.up,.257*a.size)
}
export function springPoint(perch,t,out){
  const {stem,weight,anchor}=perch,{x,y,z}=anchor
  const sway=sin(1.28*t+.73*x+.30*z+.34*y)
  const plume=exp(-.24*(x-7.55)**2-.37*(y-18)**2)
  return out.set(.053*sway,.017*cos(x+t),.025*cos(.73*t+z)+plume*(.32+.15*sway))
    .add(stem.bend).multiplyScalar(weight).add(anchor)
}
// A small coordinated search with the front pair of legs; the rear ones
// keep their grip on the plant rather than walking across open water.
export function toePosition(a,k,out,deform=true,step=false){
  const leg=k>>1
  const phase=leg*.91+(k%2?Math.PI+.001:0)+1.63*a.gait
  const x=.403-leg*.287+(step?.073*cos(phase)*a.beat:0)
  const y=-.257+(deform?a.foot[k]:0)+(step?.084*max(0,sin(phase))*a.beat:0)
  const z=(k%2?1:-1)*(.178+.028*leg)
  return out.set(x,y,z)
    .multiplyScalar(a.size).applyQuaternion(a.q).add(a.p)
}
export function browse(a,world,dt,t){
  const age=t*(1.13+.016*a.id)+a.id*1.82
  if(a.perch){
    springPoint(a.perch,t,a.goal).addScaledVector(a.up,.257*a.size)
    a.goal.addScaledVector(a.dir,.087*sin(age)*a.size)
  }
  if(a.foam){
    const disc=world.pads[a.foam.stack].rings[8]
    a.goal.y=a.home.y-disc.dent(toe.copy(a.goal).setY(a.foam.top))*disc.axis.y
  }
  if(a.ledge)a.goal.copy(a.home).addScaledVector(a.dir,.021*sin(1.23*age)*a.size)
  const moving=!!a.perch||!!a.foam||a.ledge
  if(moving){
    // Follow moving support directly. Contact projection after the step
    // decides whether a stroke can still be completed at this point.
    delta.subVectors(a.goal,a.p).clampLength(0,dt*3.6)
    a.p.addScaledVector(delta,1-exp(-41*dt))
  }
  return moving
}
// Re-evaluate after the tail fan has cleared the rim of a depression.
// Shins can stretch or flex slightly; the rigid shell cannot.
export function restFeet(a,world,dt,t){
  const age=t*(1.13+.016*a.id)+a.id*1.82
  for(let k=0;k<6;k++){
    const leg=k>>1
    toePosition(a,k,toe,false,true)
    const gap=world.distance(toe,true,.125)
    const slope=world.normal.dot(a.up)
    let contact=gap<.116&&slope>.36?sat(-gap/(a.size*slope),-.091,.115):0
    if(a.perch&&contact===0){
      const distance=shift.subVectors(toe,a.goal).dot(a.up)/a.size+.257
      contact=sat(-distance,-.065,.082)
    }
    if(leg===0)contact+=.038*max(0,sin(age*4.6+k*2.32))
    a.foot[k]=damp(a.foot[k],contact,39,dt)
  }
}
