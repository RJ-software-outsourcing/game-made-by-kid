import {vec,THREE,max,min,sat} from './core.js'

const base=vec(),crook=vec(),palm=vec(),joint=vec(),target=vec(),normal=vec()
const axis=vec(),bend=vec(),from=vec(),to=vec()
const parent=new THREE.Quaternion(),lower=new THREE.Quaternion(),delta=new THREE.Quaternion()

const contact=vec(),toe=vec(),heel=vec(),tip=vec(),anklePos=vec()
const soleQ=new THREE.Quaternion()

function obstacle(world,p,offset,r){
  const q=contact.addVectors(p,offset)
  const d=world.distance(q,'vertical',r+.004)-r
  if(d>=-.00007)return false
  p.addScaledVector(world.normal,.00015-d)
  return true
}
function segment(world,a,b,r){
  let touched=false
  for(let k=1;k<4;k++){
    const t=k*.25
    contact.lerpVectors(a,b,t)
    const d=world.distance(contact,'vertical',r+.004)-r
    if(d<-.00007){
      // Least displacement compatible with the contact along the link.
      const factor=(.00021-d)/((1.-t)*(1.-t)+t*t)
      a.addScaledVector(world.normal,(1.-t)*factor)
      b.addScaledVector(world.normal,t*factor)
      touched=true
    }
  }
  return touched
}
function upperSegment(world,r){
  let touched=false
  for(let k=1;k<4;k++){
    const t=k*.25
    contact.lerpVectors(base,joint,t)
    const d=world.distance(contact,'vertical',r+.004)-r
    if(d<-.00007){
      const correction=(.00019-d)/max(.36,t)
      joint.addScaledVector(world.normal,correction)
      target.addScaledVector(world.normal,.69*correction)
      touched=true
    }
  }
  return touched
}
function offset(v,m,y,z){
  const a=m.elements
  v.set(a[4]*y+a[8]*z,a[5]*y+a[9]*z,a[6]*y+a[10]*z)
}
export function clearBoot(world,hip,knee,ankle,u){
  ankle.updateWorldMatrix(true,false)
  anklePos.setFromMatrixPosition(ankle.matrixWorld)
  offset(toe,ankle.matrixWorld,-.019,-.136)
  offset(heel,ankle.matrixWorld,-.029,.019)
  offset(tip,ankle.matrixWorld,-.042,-.203)
  // Retain the boot angle while solving the two links above it.
  soleQ.multiplyQuaternions(hip.quaternion,knee.quaternion).multiply(ankle.quaternion)
  if(clearChain(world,hip,knee,anklePos,u,.407,.389,.098,.068,true)){
    ankle.quaternion.multiplyQuaternions(hip.quaternion,knee.quaternion).invert().multiply(soleQ)
  }
}

// The tip of a blended pose describes an arc. Even with two valid
// endpoints the middle of that arc can cross a thin plate. Re-project
// the actual pose onto the obstacle and the elbow circle. Work in
// world space, preserving both bone lengths and the existing twist.
export function clearChain(world,a,b,end,scale,upperLen,lowerLen,midRadius,endRadius,boot=false){
  const r=midRadius*scale,s=endRadius*scale
  crook.setFromMatrixPosition(b.matrixWorld)
  base.setFromMatrixPosition(a.matrixWorld)
  palm.copy(end)
  target.copy(end)
  joint.copy(crook)
  const l1=upperLen*scale,l2=lowerLen*scale
  for(let pass=0;pass<22;pass++){
    let touched=segment(world,joint,target,(boot?.076:.069)*scale)
    if(upperSegment(world,(boot?.095:.074)*scale))touched=true
    if(boot){
      if(obstacle(world,target,toe,.081*scale))touched=true
      if(obstacle(world,target,tip,.024*scale))touched=true
      if(obstacle(world,target,heel,.072*scale))touched=true
    }
    let d=world.distance(target,'vertical',s+.004)-s
    const clear=!touched&&d>=-.00012
    if(d<0)target.addScaledVector(world.normal,.00014-d)
    d=world.distance(joint,'vertical',r+.004)-r
    if(d<0){
      normal.copy(world.normal)
      joint.addScaledVector(normal,.00015-1.31*d)
      // The elbow can be pinned against the rim with the entire
      // circle on the wrong side. Let the wrist move off the hold.
      target.addScaledVector(normal,-d*(pass===0?.37:1.14))
    }
    if(clear&&d>=-.00012){
      if(pass===0)return false
      break
    }
    const span=sat(axis.subVectors(target,base).length(),l2-l1+.012*scale,l1+l2-.002*scale)
    if(axis.lengthSq()<1e-12)axis.subVectors(palm,base)
    if(axis.lengthSq()<1e-12)axis.set(0,-1,0)
    axis.normalize()
    target.copy(base).addScaledVector(axis,span)
    const along=(span*span+l1*l1-l2*l2)/(2*span)
    bend.subVectors(joint,base)
    bend.addScaledVector(axis,-bend.dot(axis))
    if(bend.lengthSq()<1e-11){
      bend.set(Math.abs(axis.x)<.78?1:0,0,Math.abs(axis.x)<.78?0:1)
      bend.addScaledVector(axis,-bend.dot(axis))
    }
    bend.normalize()
    joint.copy(base).addScaledVector(axis,along).addScaledVector(bend,Math.sqrt(max(0,l1*l1-along*along)))
  }
  // The model's uniform survey scale must be removed before
  // decomposing the rotation.
  a.parent.getWorldQuaternion(parent).invert()
  lower.multiplyQuaternions(a.quaternion,b.quaternion)
  from.subVectors(crook,base).normalize().applyQuaternion(parent)
  to.subVectors(joint,base).normalize().applyQuaternion(parent)
  a.quaternion.premultiply(delta.setFromUnitVectors(from,to))
  from.subVectors(palm,crook).normalize().applyQuaternion(parent)
  to.subVectors(target,joint).normalize().applyQuaternion(parent)
  lower.premultiply(delta.setFromUnitVectors(from,to))
  b.quaternion.copy(a.quaternion).invert().multiply(lower)
  end.copy(target)
  return true
}

// Limit the rotation of each link in the same parent space. In a
// folded arm, smoothing the two local rotations separately can make
// the wrist swing the long way round a nearly straight elbow.
const nextLower=new THREE.Quaternion()
export function stroke(){
  return {upper:new THREE.Quaternion(),lower:new THREE.Quaternion(),ready:false}
}
export function followStroke(pose,a,b,dt,upperRate,lowerRate,constrain){
  if(pose.ready&&constrain){
    nextLower.multiplyQuaternions(a.quaternion,b.quaternion)
    pose.upper.rotateTowards(a.quaternion,upperRate*dt)
    pose.lower.rotateTowards(nextLower,lowerRate*dt)
    a.quaternion.copy(pose.upper)
    b.quaternion.copy(pose.upper).invert().multiply(pose.lower)
  }
}
export function rememberStroke(pose,a,b){
  pose.upper.copy(a.quaternion)
  pose.lower.multiplyQuaternions(a.quaternion,b.quaternion)
  pose.ready=true
}

// The visor and regulator project in front of the head collider,
// especially when walking uphill. Lean back at a rim or duck under it.
// Probe the outer seal too, since a narrow lip can miss the lens centre.
const helmet=vec(),hinge=vec(),lever=vec()
const probes=[
  [0,.748,-.019,.211],[0,.744,-.113,.127],[0,.629,-.216,.049],
  [0,.899,-.148,.039],[0,.594,-.148,.031],
  [-.166,.749,-.151,.048],[.166,.749,-.151,.048],
  [-.133,.859,-.144,.044],[.133,.859,-.144,.044]
]
export function guardHelmet(pose,d,side,chest,mask,dt,cut){
  const {world:w,body}=d,u=d.scale??1
  pose.pitch*=cut?0:Math.exp(-12*dt)
  pose.duck*=cut?0:Math.exp(-10*dt)
  chest.rotation.x+=pose.pitch
  chest.position.y=-pose.duck
  if(w.distance(body[5].pos,false,.59*u)>.582*u)return
  for(let step=0;step<3;step++){
    mask.updateWorldMatrix(true,false)
    hinge.setFromMatrixPosition(chest.matrixWorld)
    let pitch=0,duck=0,height=0
    for(const [x,y,z,r] of probes){
      helmet.set(x,y,z).applyMatrix4(mask.matrixWorld)
      const need=r+.016-w.distance(helmet,false,(r+.03)*u)/u
      if(need<.001)continue
      const n=w.normal
      const rate=n.dot(lever.subVectors(helmet,hinge).crossVectors(side,lever))/u
      if(-n.y>.58)duck=max(duck,need/-n.y)
      else if(Math.abs(rate)>.26&&need>height){height=need;pitch=need/rate}
    }
    if(!pitch&&!duck)break
    const offset=sat(pose.pitch+pitch,-.289,.326)-pose.pitch
    chest.rotation.x+=offset
    pose.pitch+=offset
    pose.duck=min(.108,pose.duck+duck)
    chest.position.y=-pose.duck
  }
}
