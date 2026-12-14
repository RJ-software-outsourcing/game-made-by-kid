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
  if (p >= keys[last][0]) return keys[last][1]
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
const fallAngle = [
  [0, 0],
  [0.17, 0.023],
  [0.36, -0.09],
  [0.55, -0.275],
  [0.8, -0.69],
  [1.03, -1.18],
  [1.15, -1.49],
  [1.25, -1.41],
  [1.43, -1.515],
  [1.64, -1.493],
  [1.86, -1.5],
]
export function shutdownFall(seconds) {
  return {
    angle: curve(fallAngle, seconds),
    buckle: smooth(0.17, 0.69, seconds),
    brace: pulse(0.32, 0.78, 0.99, 1.39, seconds),
    settled: smooth(1.05, 1.72, seconds),
    roll: 0.115 * smooth(0.24, 1.08, seconds) - 0.031 * smooth(1.12, 1.52, seconds),
    skid: -0.066 * smooth(0.54, 1.12, seconds) - 0.048 * smooth(1.13, 1.41, seconds),
  }
}
export const durations = {
  spring: 2.34,
  prism: 3.68,
  frost: 3.91,
  chime: 3.04,
  fan: 3.98,
  magnet: 3.54,
  seed: 4.16,
  bubble: 3.38,
  jet: 2.95,
  hammer: 3.95,
  board: 2.95,
  foam: 2.75,
  cell: 4.45,
  boots: 2.85,
  striker: 3.82,
}
export const gestures = {
  // Wrist height, reach, pitch, cross-body sweep, final accent
  prism: [1.13, 0.52, 0.18, 0.15, 0.49],
  frost: [1.27, 0.5, 1.26, 0.09, 0.48],
  chime: [1.12, 0.51, 0.23, 0.35, 0.39],
  fan: [1.19, 0.49, 0.07, 0.06, 0.605],
  magnet: [1.06, 0.49, 1.29, 0.36, 0.52],
  seed: [1.12, 0.46, 0.94, 0.11, 0.25],
  bubble: [1.28, 0.37, 0.19, 0.42, 0.35],
  spring: [0.83, 0.43, 0.9, 0.1, 0.21],
}
export function castPose(kind, p) {
  const [height, reach, pitch, sweep, accent] = gestures[kind]
  const aim = pulse(kind === 'fan' ? 0.18 : 0, kind === 'fan' ? 0.3 : 0.16, accent, accent + 0.16, p)
  const beat = smooth(0.1, accent, p)
  const reachUp = kind === 'magnet' ? Math.sin(beat * Math.PI) : 0
  const wave = kind === 'chime' ? Math.sin(p * 65) * 0.12 : 0
  return {
    aim,
    x: -0.46 + sweep * (0.5 - 0.5 * Math.cos(beat * Math.PI * 2)),
    y: height + 0.4 * reachUp + 0.12 * Math.sin(beat * Math.PI * 2),
    z: reach,
    pitch: pitch - 0.47 * reachUp + wave,
  }
}
const travelKeys = {
  spring: [
    [0, 0],
    [0.19, 0.08],
    [0.48, 0.48],
    [0.79, 0.91],
    [1, 1],
  ],
  bubble: [
    [0, 0],
    [0.21, 0.035],
    [0.43, 0.32],
    [0.76, 0.83],
    [1, 1],
  ],
  ...Object.fromEntries(
    ['prism', 'chime', 'frost', 'seed', 'magnet'].map((k) => [
      k,
      [
        [0, 0],
        [0.13, 0.058],
        [0.5, 0.068],
        [0.63, 0.23],
        [0.88, 0.78],
        [1, 1],
      ],
    ]),
  ),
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
    [0.18, 0.14],
    [0.265, 0.154],
    [0.737, 0.154],
    [0.81, 0.26],
    [0.92, 0.72],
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
export const cellCycle = { seat: 0.27, full: 0.65, open: 0.685, clear: 0.81, remove: 0.735 }
export function gateEnergy(p) {
  return clamp((p - cellCycle.seat) / (cellCycle.full - cellCycle.seat))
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
// The two windups rise outside the shoulder. The head falls through a steeper arc on the second blow.
const hammerPitch = [
  [0, 1.05],
  [0.173, 0.78],
  [0.249, -0.85],
  [0.29, -0.52],
  [firstBlow, 1.29],
  [0.356, 1.36],
  [0.42, 0.23],
  [0.477, -1.04],
  [0.505, -1.08],
  [0.533, -0.49],
  [lastBlow, 1.38],
  [0.59, 1.52],
  [0.69, 1.06],
  [1, 1.05],
]
const headHeight = [
  [0, -0.02],
  [0.17, 0.19],
  [0.25, 0.81],
  [0.286, 0.85],
  [0.309, 0.62],
  [firstBlow, 0],
  [0.357, 0.023],
  [0.41, 0.49],
  [0.476, 1.13],
  [0.505, 1.2],
  [0.533, 0.87],
  [lastBlow, 0],
  [0.595, -0.13],
  [0.7, -0.03],
  [1, -0.03],
]
const headDepth = [
  [0, -0.6],
  [0.17, -0.65],
  [0.25, -1.23],
  [0.284, -1.1],
  [0.31, -0.53],
  [firstBlow, 0],
  [0.355, -0.06],
  [0.425, -1.0],
  [0.486, -1.53],
  [0.516, -1.35],
  [0.541, -0.56],
  [lastBlow, 0],
  [0.596, 0.15],
  [0.71, -0.33],
  [1, -0.33],
]
const headOut = [
  [0, 0.09],
  [0.19, 0.18],
  [0.258, 0.3],
  [0.3, 0.23],
  [firstBlow, 0],
  [0.38, 0.12],
  [0.48, 0.34],
  [0.52, 0.3],
  [lastBlow, 0],
  [0.621, 0.24],
  [0.68, 0.24],
  [0.73, 0.1],
  [1, 0.1],
]

export function hammerEffort(p) {
  const load = 0.66 * pulse(0.1, 0.248, 0.265, firstBlow, p) + pulse(0.352, 0.473, 0.504, lastBlow, p)
  const drive = 0.68 * pulse(0.281, firstBlow, 0.346, 0.414, p) + pulse(0.507, lastBlow, 0.581, 0.705, p)
  return { load, drive }
}

// Grip coordinates in KIP's unscaled root frame. Both compartments have an outside-hand draw.
export function hammerCarry(mode, t, mouthX = 0) {
  const ready = { x: 0.72, y: 1.02, z: 0.25, pitch: 1.05 }
  if (mode === 'draw') {
    const out = smooth(0.1, 0.44, t),
      round = smooth(0.42, 0.78, t),
      settle = smooth(0.78, 1, t)
    return {
      x: mouthX + 0.1 + (0.94 - mouthX - 0.1) * out - 0.22 * settle,
      y: 1.64 + 0.12 * pulse(0.08, 0.24, 0.29, 0.45, t) - 0.41 * out - 0.21 * round,
      z: -0.55 - 0.12 * pulse(0, 0.23, 0.33, 0.51, t) + 0.8 * round,
      pitch: -1.46 + 2.51 * smooth(0.45, 0.83, t),
    }
  }
  if (mode === 'discard') {
    const wind = pulse(0, 0.15, 0.17, 0.36, t),
      flick = smooth(0.16, 0.36, t)
    return {
      x: ready.x + 0.08 * wind + 0.32 * flick,
      y: ready.y - 0.14 * wind + 0.25 * flick,
      z: ready.z - 0.17 * wind + 0.17 * flick,
      pitch: ready.pitch + 0.34 * wind - 0.48 * flick,
    }
  }
  return ready
}
// One drive curve for both the winding drum and the rider. Only the two
// short hops move the rider relative to the trolley deck.
export function trolleyRide(p) {
  const wind = smooth(0.29, 0.731, p)
  const board = smooth(0.049, 0.257, p),
    off = smooth(0.76, 0.97, p)
  const cart = -0.87 + 1.74 * wind
  const travel = (1.26 * board + 1.74 * wind + 1.26 * off) / 4.26
  const hop = (u) => 4 * u * (1 - u)
  const lift = 0.091 * (board - off) + 0.334 * (hop(board) + hop(off))
  const crouch =
    0.58 * pulse(0.012, 0.046, 0.057, 0.128, p) +
    0.51 * pulse(0.203, 0.259, 0.74, 0.82, p) +
    0.5 * pulse(0.885, 0.957, 0.963, 1, p)
  return { wind, cart, travel, lift, crouch, w: pulse(0, 0.071, 0.927, 1, p) }
}
export function actionAt(kind, p) {
  const release = { hammer: [0.6, 0.75], foam: [0.45, 0.64], cell: [0.74, 0.85], striker: [0.49, 0.67] }[
    kind
  ]
  if (kind === 'fan') return trolleyRide(p)
  const cast = gestures[kind] && !['spring', 'bubble'].includes(kind)
  const w = cast
    ? pulse(0, 0.12, 0.49, 0.63, p)
    : pulse(0, 0.17, release?.[0] ?? 0.85, release?.[1] ?? 1, p)
  let lift = 0,
    crouch = 0
  if (kind === 'jet') {
    lift = 0.98 * pulse(0.075, 0.32, 0.66, 0.94, p)
    crouch = 0.72 * pulse(0, 0.08, 0.09, 0.21, p) + 0.78 * pulse(0.84, 0.94, 0.95, 1, p)
  } else if (kind === 'hammer') {
    const { load, drive } = hammerEffort(p)
    crouch = 0.25 * w - 0.16 * load + 0.63 * drive
  } else if (kind === 'board') {
    lift =
      0.055 * pulse(0.19, 0.34, 0.73, 0.9, p) +
      0.47 * pulse(0.105, 0.217, 0.23, 0.35, p) +
      0.43 * pulse(0.7, 0.8, 0.82, 0.93, p)
    crouch = 0.58 * w
  } else if (kind === 'spring') {
    const u = clamp((p - 0.2) / 0.59)
    lift = 1.55 * 4 * u * (1 - u) + 0.131 * pulse(0.046, 0.134, 0.219, 0.299, p)
    crouch = 0.94 * pulse(0.035, 0.17, 0.195, 0.29, p) + 0.9 * pulse(0.72, 0.79, 0.81, 0.98, p)
  } else if (kind === 'bubble') {
    lift = (0.46 + 0.058 * Math.sin(12 * p)) * pulse(0.14, 0.34, 0.69, 0.92, p)
    crouch = 0.42 * pulse(0.02, 0.15, 0.17, 0.34, p) + 0.48 * pulse(0.83, 0.92, 0.94, 1, p)
  } else if (kind === 'boots') crouch = 0.49 * w
  else crouch = 0.42 * pulse(0.015, 0.18, 0.43, 0.63, p)
  return { travel: curve(travelKeys[kind], p), lift, crouch, w }
}
export const approach = 0.64
export const pickupSeconds = {
  ...Object.fromEntries(Object.keys(gestures).map((k) => [k, 0.64])),
  hammer: 1.08,
  board: 0.71,
  foam: 0.64,
  cell: 0.58,
  striker: 0.62,
}
export const throwTiming = { release: 0.36, landing: 0.9, settled: 1.04 }
export function gripPressure(kind, mode, hand, sourceBag, pickup, p, discardTime) {
  const rest = 0.2
  if (kind === 'hammer' && ['draw', 'hammer', 'discard'].includes(mode)) {
    if (hand !== sourceBag) return rest
    if (mode === 'draw') return rest + 0.78 * smooth(0.09, 0.21, pickup)
    if (mode === 'discard')
      return 0.98 - 0.96 * smooth(throwTiming.release - 0.035, throwTiming.release + 0.038, discardTime)
    return 0.98
  }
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
  if (mode === 'cell')
    return (
      0.98 -
      0.8 *
        pulse(
          cellCycle.seat - 0.014,
          cellCycle.seat + 0.025,
          cellCycle.remove - 0.021,
          cellCycle.remove + 0.018,
          p,
        )
    )
  return gestures[mode] || ['hammer', 'foam', 'striker'].includes(mode) ? 0.98 : rest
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
      weight: pulse(0.082, 0.193, 0.61, 0.716, p),
      out: curve(headOut, p),
      pitch,
      gripY: hammerGrip.y,
      y: curve(headHeight, p) - up * Math.cos(pitch) + tip * Math.sin(pitch),
      z: curve(headDepth, p) - up * Math.sin(pitch) - tip * Math.cos(pitch),
    }
  }
  if (kind === 'cell') {
    const weight = pulse(0.045, 0.22, 0.77, 0.84, p)
    const lift = 0.22 * (1 - smooth(0.16, cellCycle.seat, p)) + 0.19 * smooth(cellCycle.remove, 0.81, p)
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
