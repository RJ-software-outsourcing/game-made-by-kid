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
// The locomotive faces -X at the crossing. Its nose is 0.45 ahead of
// its centre. Keep the buffer beam behind the right-hand stop line.
export const trainSpeed = 4.72
export const stopPhase = circuit - 0.304
export function driveTrain(train, dt, p) {
  const hold = p >= 0.094 && p < 0.79
  if (hold && train.stop == null) {
    const margin = trainSpeed ** 2 / 26
    train.stop = stopPhase + circuit * Math.ceil((train.d + margin - stopPhase) / circuit)
  }
  if (!hold) train.stop = null
  const remaining = hold ? Math.max(0, train.stop - train.d) : Infinity
  // Finite braking distance. Clamp the last step to the mark at any tick rate.
  const v = Math.min(trainSpeed, train.v + dt * 7.8, Math.sqrt(remaining * 26))
  train.d += Math.min(remaining, dt * v)
  const arrived = hold && train.stop - train.d < 1e-6
  train.v = arrived ? 0 : v
  return arrived
}
