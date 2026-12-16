// Local coordinates shared by the shell, eye mesh and close-up camera.
// Each stalk folds back toward its own socket and can recover separately.
export const foldX=-.017,foldY=.021,foldZ=-.036
export function cornea(p,side,t=0){
  return p.set(.546+foldX*t,.134+foldY*t,side*(.097+foldZ*t))
}
export function eyeAt(p,a,side){
  const t=side>0?a.stalks?.y:a.stalks?.x
  return cornea(p,side,t).multiplyScalar(a.size).applyQuaternion(a.q).add(a.p)
}
export function nearEye(p,a,from){
  eyeAt(p,a,-1)
  const d=p.distanceToSquared(from)
  eyeAt(p,a,1)
  return d<p.distanceToSquared(from)?eyeAt(p,a,-1):p
}

// Fold only when the movement is along the local contact normal. The
// spring cannot pull an eye through the head to clear a distant obstacle.
export function withdraw(a,part,normal,depth,delta){
  if(!part.side||!a.stalks)return false
  const sign=part.side,key=sign>0?'y':'x'
  const old=a.stalks[key]
  if(old>=1)return false
  delta.set(foldX,foldY,sign*foldZ).applyQuaternion(a.q).multiplyScalar(a.size)
  const reach=delta.dot(normal)
  if(reach<.006*a.size)return false
  const step=Math.min(1-old,(depth+.002)/reach)
  a.stalks[key]+=step
  part.pos.addScaledVector(delta,step)
  return true
}
