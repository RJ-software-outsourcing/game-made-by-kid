import { finishes } from './metalwork.js'

// The turntable carries the breech around the outside of the hull. Telescoping
// rails shorten when the target is close enough to touch the muzzle.
export function carriageRails(p,reach) {
  const { metal }=finishes
  p.cylinder([0,-.042,0],.115,.086,'#384851','y',metal,16)
  for (const side of [-1,1]) {
    p.rod([side*.056,-.02,.016],[side*.056,-.02,reach*.68],.038,'#384851',metal)
    p.rod([side*.056,-.02,reach*.46],[side*.056,-.02,reach],.024,'#aebfc1',metal)
  }
  p.cylinder([0,0,reach],.065,.18,'#bd8b52','x',metal,12)
  return p.geometry()
}

export function aimCarriage(arm,socket,reach,point,fallback=0) {
  const at=arm.position
  const dx=point ? point.x-at.x : 0, dz=point ? point.z-at.z : 0
  const yaw=point ? Math.atan2(dx,dz) : fallback
  const extension=point ? Math.min(reach,Math.hypot(dx,dz)*.5) : reach
  arm.rotation.y=yaw
  arm.scale.z=extension/reach
  socket.position.set(at.x+extension*Math.sin(yaw),at.y,at.z+extension*Math.cos(yaw))
}
