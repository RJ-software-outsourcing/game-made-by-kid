export const clamp = (x, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, x))
export function smooth(lo, hi, x) {
  const t = clamp((x - lo) / (hi - lo))
  return t * t * (3 - 2 * t)
}
export function pulse(a, b, c, d, p) {
  return smooth(a, b, p) * (1 - smooth(c, d, p))
}
// Monotone cubic interpolation preserves planted pauses and carries velocity through moving keys.
function curve(keys, p) {
  if (p <= 0) return keys[0][1]
  const last = keys.length - 1
  if (p >= 1) return keys[last][1]
  const slope = (i) => (keys[i + 1][1] - keys[i][1]) / (keys[i + 1][0] - keys[i][0])
  function tangent(i) {
    if (i === 0) return slope(0)
    if (i === last) return slope(last - 1)
    const a = slope(i - 1),
      b = slope(i)
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b)
  }
  let i = 0
  while (i < last - 1 && keys[i + 1][0] < p) i++
  const [x, y] = keys[i],
    [nx, ny] = keys[i + 1],
    h = nx - x,
    t = (p - x) / h
  return (
    (1 + 2 * t) * (1 - t) ** 2 * y +
    t * (1 - t) ** 2 * h * tangent(i) +
    t * t * (3 - 2 * t) * ny +
    t * t * (t - 1) * h * tangent(i + 1)
  )
}
export const durations = {
  jet: 2.95,
  hammer: 3.6,
  board: 2.95,
  foam: 2.75,
  cell: 2.68,
  boots: 2.85,
  striker: 3.14,
}
const travelKeys = {
  jet: [
    [0, 0],
    [0.16, 0.07],
    [0.26, 0.17],
    [0.75, 0.81],
    [0.85, 0.91],
    [1, 1],
  ],
  hammer: [
    [0, 0],
    [0.18, 0.265],
    [0.61, 0.265],
    [0.7, 0.34],
    [0.91, 0.81],
    [1, 1],
  ],
  board: [
    [0, 0],
    [0.13, 0.025],
    [0.22, 0.12],
    [0.35, 0.295],
    [0.7, 0.705],
    [0.86, 0.9],
    [1, 1],
  ],
  foam: [
    [0, 0],
    [0.14, 0.065],
    [0.45, 0.07],
    [0.56, 0.16],
    [0.87, 0.78],
    [1, 1],
  ],
  cell: [
    [0, 0],
    [0.2, 0.13],
    [0.37, 0.14],
    [0.5, 0.21],
    [0.85, 0.78],
    [1, 1],
  ],
  boots: [
    [0, 0],
    [0.19, 0.12],
    [0.42, 0.34],
    [0.63, 0.55],
    [0.85, 0.82],
    [1, 1],
  ],
  striker: [
    [0, 0],
    [0.14, 0.078],
    [0.48, 0.085],
    [0.63, 0.19],
    [0.88, 0.78],
    [1, 1],
  ],
}
export const hammerHits = [0.33, 0.56]
export const hammerGrip = { y: 0.18, scale: 0.87, headY: 0.88, faceZ: 0.267 }

// Offset from the centerline toward the outside edge. The slope also steers the jets along the curve.
export function flightBypass(travel, half) {
  const span = 0.39,
    depth = 2.52
  const v = clamp(Math.min(travel, 1 - travel) / span)
  const direction = travel < 0.5 ? 1 : -1
  const rate = (direction * depth * 6 * v * (1 - v)) / (span * 2 * (half + approach))
  return {
    side: depth * v * v * (3 - 2 * v),
    heading: -Math.atan(rate),
    bank: 0.25 * Math.sin(2 * Math.PI * travel) * Math.sin(Math.PI * travel),
  }
}
const firstBlow = hammerHits[0],
  lastBlow = hammerHits[1]
const hammerPitch = [
  [0, 0.42],
  [0.17, -0.14],
  [0.245, -0.85],
  [firstBlow, 0.47],
  [0.37, 0.25],
  [0.475, -1.03],
  [lastBlow, 0.52],
  [0.6, 0.63],
  [0.7, 0.13],
  [1, 0.42],
]
const headHeight = [
  [0, -0.12],
  [0.24, 0.24],
  [firstBlow, 0],
  [0.46, 0.33],
  [lastBlow, 0],
  [0.6, -0.07],
  [0.72, -0.16],
  [1, -0.16],
]
const headDepth = [
  [0, -0.86],
  [0.235, -0.94],
  [firstBlow, 0],
  [0.37, -0.18],
  [0.475, -1.09],
  [lastBlow, 0],
  [0.6, 0.1],
  [0.72, -0.52],
  [1, -0.52],
]
export function actionAt(kind, p) {
  const release = { hammer: [0.6, 0.75], foam: [0.45, 0.64], cell: [0.4, 0.6], striker: [0.49, 0.67] }[
    kind
  ]
  const w = pulse(0, 0.17, release?.[0] ?? 0.85, release?.[1] ?? 1, p)
  let lift = 0,
    crouch = 0
  if (kind === 'jet') {
    lift = 0.98 * pulse(0.075, 0.32, 0.66, 0.94, p)
    crouch = 0.72 * pulse(0, 0.08, 0.09, 0.21, p) + 0.78 * pulse(0.84, 0.94, 0.95, 1, p)
  } else if (kind === 'hammer') {
    crouch = 0.37 * w + 0.49 * pulse(0.46, lastBlow, 0.58, 0.7, p)
  } else if (kind === 'board') {
    lift =
      0.055 * pulse(0.19, 0.34, 0.73, 0.9, p) +
      0.47 * pulse(0.105, 0.217, 0.23, 0.35, p) +
      0.43 * pulse(0.7, 0.8, 0.82, 0.93, p)
    crouch = 0.58 * w
  } else if (kind === 'boots') crouch = 0.49 * w
  else crouch = 0.42 * pulse(0.015, 0.18, 0.43, 0.63, p)
  return { travel: curve(travelKeys[kind], p), lift, crouch, w }
}
export const approach = 0.64
export const pickupSeconds = { hammer: 0.61, board: 0.71, foam: 0.64, cell: 0.58, striker: 0.62 }
export const throwTiming = { release: 0.36, landing: 0.9, settled: 1.04 }
export function gripPressure(kind, mode, hand, sourceBag, pickup, p, discardTime) {
  const rest = 0.2
  if (mode === 'draw') {
    const grasp = hand === sourceBag ? smooth(0.16, 0.32, pickup) : 0
    const handoff = smooth(0.61, 0.79, pickup)
    return rest + 0.78 * (sourceBag === 1 ? (hand === 1 ? grasp * (1 - handoff) : handoff) : grasp)
  }
  if (mode === 'discard') {
    if (hand === 1) return rest
    const reach =
      kind === 'board' || kind === 'jet' || kind === 'boots' ? smooth(0.08, 0.25, discardTime) : 1
    const open = smooth(throwTiming.release - 0.035, throwTiming.release + 0.038, discardTime)
    return (rest + 0.78 * reach) * (1 - open) + rest * smooth(0.54, 0.83, discardTime)
  }
  if (hand === 1) {
    if (mode === 'foam') return rest + 0.76 * pulse(0.015, 0.085, 0.56, 0.67, p)
    return mode === 'won' ? 0.01 : rest
  }
  if (mode === 'board') return rest + 0.78 * (1 - smooth(0.053, 0.17, p))
  if (mode === 'cell') return 0.98 - 0.8 * pulse(0.38, 0.413, 0.477, 0.511, p)
  return ['hammer', 'foam', 'striker'].includes(mode) ? 0.98 : rest
}
// Place the rubber outsole on the ramp in world space, then solve back into the tilted hip frame.
export function rampAnkle(ground, lateral, stride, toe, lift) {
  const { heightAt, distance, base, forward, sideways, tilt } = ground
  const ct = Math.cos(tilt),
    st = Math.sin(tilt)
  const at = distance + lateral * sideways + stride * ct * forward
  const grade = (heightAt(at + 0.12) - heightAt(at - 0.12)) / 0.24
  const pitch = toe - Math.atan(grade * forward)
  const cp = Math.cos(pitch),
    sp = Math.sin(pitch)
  let below = -0.63,
    above = 1.02
  for (let pass = 0; pass < 12; pass++) {
    const y = (below + above) * 0.5
    const center = at + y * st * forward
    let support = -Infinity
    for (const z of [-0.113, -0.025, 0.062, 0.148, 0.235]) {
      const soleD = center + (z * cp - 0.1555 * sp) * forward
      const floor = Math.max(heightAt(soleD + 0.065 * sideways), heightAt(soleD - 0.065 * sideways))
      support = Math.max(support, floor + 0.1555 * cp + z * sp)
    }
    if (base + y * ct - stride * st < support + lift) below = y
    else above = y
  }
  return { y: above, pitch: pitch - tilt }
}
export function legAngles(z, ankleY, hipY) {
  const a = 0.438 * 0.88,
    b = 0.432 * 0.88,
    dy = hipY - ankleY,
    d = clamp(Math.hypot(dy, z), 0.04, a + b - 0.0001)
  const hip = -Math.atan2(z, dy) - Math.acos(clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1))
  const knee = Math.PI - Math.acos(clamp((a * a + b * b - d * d) / (2 * a * b), -1, 1))
  return { hip, knee }
}

// The hull stays inside the basin, including its rounded nose. The rider hops each jetty independently.
export function boardRide(d, center, half, p) {
  const z = clamp(d - center, -half + 0.68, half - 0.68),
    wet = smooth(0.15, 0.27, p) * (1 - smooth(0.83, 0.97, p))
  return { z, wet, roll: 0.038 * Math.sin(p * 11) * wet, heave: 0.013 * Math.sin(p * 16) * wet }
}

// Wrist targets are expressed in the station fixture's coordinates. Both the arm and the held tool
// use the same orientation, so docking and impact happen where the hand actually puts the object.
export function toolContact(kind, p) {
  if (kind === 'hammer') {
    const pitch = curve(hammerPitch, p)
    const up = (hammerGrip.headY - hammerGrip.y) * hammerGrip.scale
    const tip = hammerGrip.faceZ * hammerGrip.scale
    return {
      weight: pulse(0.06, 0.2, 0.64, 0.75, p),
      pitch,
      gripY: hammerGrip.y,
      y: curve(headHeight, p) - up * Math.cos(pitch) + tip * Math.sin(pitch),
      z: curve(headDepth, p) - up * Math.sin(pitch) - tip * Math.cos(pitch),
    }
  }
  if (kind === 'cell') {
    const weight = pulse(0.09, 0.32, 0.59, 0.72, p)
    const lift = 0.22 * (1 - smooth(0.25, 0.385, p)) + 0.19 * smooth(0.5, 0.6, p)
    return { weight, pitch: 0, gripY: 0.36, y: 0.36 * 0.54 + lift, z: 0 }
  }
  if (kind === 'striker') {
    const swing = smooth(0.097, 0.165, p),
      recoil = smooth(0.22, 0.37, p)
    const pitch = 1.23 + 0.77 * swing - 0.46 * recoil
    const headY = 0.34 * (1 - swing) - 0.068 * smooth(0.16, 0.226, p) + 0.24 * recoil
    const headZ = -0.27 * (1 - swing) + 0.15 * smooth(0.16, 0.226, p) - 0.21 * recoil
    const up = (0.66 - 0.135) * 0.72,
      forward = 0.25 * 0.72
    return {
      weight: pulse(0.018, 0.095, 0.33, 0.49, p),
      pitch,
      gripY: 0.135,
      y: headY - up * Math.cos(pitch) + forward * Math.sin(pitch),
      z: headZ - up * Math.sin(pitch) - forward * Math.cos(pitch),
    }
  }
  return null
}

export const burnerPorts = [-0.6, 0.04, 0.67].flatMap((z, row) =>
  (row === 1 ? [0.57, 0, -0.57] : [-0.57, 0, 0.57]).map((x) => ({ x, z })),
)
const sprayStart = 0.105,
  sprayDuration = 0.39
export const foamFlight = 0.2
export function quenchTime(index) {
  return sprayStart + (sprayDuration * index) / (burnerPorts.length - 1) + foamFlight / durations.foam
}
export function foamAim(p) {
  const along = clamp((p - sprayStart) / sprayDuration) * (burnerPorts.length - 1)
  const i = Math.min(burnerPorts.length - 2, Math.floor(along)),
    u = smooth(0, 1, along - i)
  const a = burnerPorts[i],
    b = burnerPorts[i + 1]
  return { x: a.x + (b.x - a.x) * u, z: a.z + (b.z - a.z) * u }
}
