// Each shoe only needs the outline of its side profile to find its lowest
// point as the shin rotates. Build the convex hull once per fitted leg.
export function shoeProfile(geometry) {
  const points = geometry.attributes.position
  const unique = new Map()
  for (let i=0; i<points.count; i++) {
    const y = points.getY(i), z = points.getZ(i)
    unique.set(y + ',' + z,[y,z])
  }
  const sorted = [...unique.values()].sort((a,b) => a[0]-b[0] || a[1]-b[1])
  function edge(list) {
    const hull = []
    for (const p of list) {
      while (hull.length > 1) {
        const a=hull.at(-2), b=hull.at(-1)
        if ((b[0]-a[0])*(p[1]-a[1]) > (b[1]-a[1])*(p[0]-a[0])) break
        hull.pop()
      }
      hull.push(p)
    }
    return hull.slice(0,-1)
  }
  return edge(sorted).concat(edge(sorted.reverse()))
}

export function walkLeg(hip, shin, knee, sole, profile, height, distance, side, motion, pathX=0, pathZ=1) {
  const cycle = distance / .82 + (side > 0 ? .5 : 0)
  const t = cycle - Math.floor(cycle)
  // The planted foot travels back at track speed. The other foot clears
  // the floor and eases into its next plant with a bent knee.
  const swing = Math.max(0,(t-.55)/.45)
  const stride = t < .55 ? .2255 - .82*t : -.2255 + .451*swing*swing*(3-2*swing)
  const lift = Math.sin(Math.PI*swing)**2 * .205 * motion
  const z = knee[2] + sole[2] + motion*stride*pathZ
  const drop = height - lift - .055*motion
  const upper = Math.hypot(knee[1],knee[2]), lower = Math.hypot(sole[1]-.016,sole[2])
  const span = Math.min(upper+lower-.0001, Math.hypot(drop,z))
  const bend = Math.acos(Math.min(1,Math.max(-1,(upper*upper+span*span-lower*lower)/(2*upper*span))))
  const thigh = Math.atan2(z,drop) + bend
  const pitch = Math.atan2(knee[2],-knee[1]) - thigh
  const kneeZ = Math.sin(thigh)*upper, kneeDrop = Math.cos(thigh)*upper
  const shinPitch = Math.atan2(sole[2],.016-sole[1]) - Math.atan2(z-kneeZ,drop-kneeDrop)
  const c=Math.cos(shinPitch), s=Math.sin(shinPitch)
  let floor=Infinity
  for (const [y,z] of profile) floor=Math.min(floor,y*c-z*s)
  shin.rotation.x=shinPitch
  const roll=Math.atan2(motion*stride*pathX,kneeDrop)
  const lateral=knee[0]*Math.cos(roll)+kneeDrop*Math.sin(roll)
  shin.position.set(hip.position.x+lateral,lift+.003-floor,kneeZ)
  hip.rotation.set(pitch,0,roll,'ZXY')
  hip.position.y=shin.position.y+kneeDrop*Math.cos(roll)-knee[0]*Math.sin(roll)
}
