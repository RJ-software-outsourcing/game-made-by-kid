// Local +Z is the walking direction. One straight is at grade, the other
// drops into a cutting under the raised section. Distance grows in one direction.
const reach = 1.55,
  radius = 0.89,
  turn = Math.PI * radius,
  straight = 2 * reach
export const circuit = 2 * (straight + turn)
const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x))
export function bridgeHeight(z) {
  if (z <= -0.86 || z >= 1.9) return 0
  return 0.565 * ease(Math.min((z + 0.86) / 0.96, (1.9 - z) / 0.98))
}
export function railPoint(distance) {
  let d = ((distance % circuit) + circuit) % circuit
  let x, z, yaw, depth
  if (d < straight) {
    x = reach - d
    z = -1.28
    yaw = Math.PI
    depth = 0
  } else if (d < straight + turn) {
    const u = (d - straight) / radius
    x = -reach - radius * Math.sin(u)
    z = -0.39 - radius * Math.cos(u)
    yaw = Math.PI + u
    depth = u / Math.PI
  } else if (d < 2 * straight + turn) {
    x = -reach + (d - straight - turn)
    z = 0.5
    yaw = 0
    depth = 1
  } else {
    const u = (d - 2 * straight - turn) / radius
    x = reach + radius * Math.sin(u)
    z = -0.39 + radius * Math.cos(u)
    yaw = u
    depth = 1 - u / Math.PI
  }
  return { x, y: 0.044 - 0.435 * ease(depth), z, yaw }
}
export const trainSpeed = 3.55
export function driveTrain(train, dt, p) {
  // Choose a stopping point before braking. If the engine is already
  // committed to the crossing it clears it first. Never reverse onto KIP.
  const hold = p >= 0.135 && p < 0.79
  if (hold && train.stop == null) {
    const brake = 0.62
    train.stop = train.d + brake
    const phase = train.stop % circuit
    // Park on a visible bend rather than under the bridge.
    if (phase < 3.47) train.stop += 3.47 - phase
    else if (phase > 4.97 && phase < 9.55) train.stop += 9.55 - phase
    else if (phase > circuit - 0.15) train.stop += circuit + 3.47 - phase
  }
  if (!hold) train.stop = null
  const remaining = hold ? train.stop - train.d : Infinity
  const v = hold
    ? Math.min(trainSpeed, Math.sqrt(Math.max(0, remaining) * 12))
    : Math.min(trainSpeed, train.v + dt * 6.7)
  train.d += Math.min(remaining, dt * v)
  train.v = v
  return hold && remaining < 0.005
}
