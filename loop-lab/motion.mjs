import { byJob, jobGear } from './fieldwork.mjs'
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
export const crashTiming = { back: 1.13, lip: 1.97, floor: 2.28, rest: 2.98 }
const fallAngle = [
  [0, 0],
  [0.14, -0.09],
  [0.36, 0.13],
  [0.55, -0.16],
  [0.75, -0.38],
  [0.94, -0.81],
  [1.05, -1.164],
  [crashTiming.back, -1.56],
  [1.28, -1.337],
  [1.44, -1.54],
  [1.83, -1.48],
  [2.13, -1.64],
  [crashTiming.floor, -1.53],
  [2.44, -1.39],
  [2.68, -1.302],
  [2.86, -1.263],
  [crashTiming.rest, -1.277],
]
// Longitudinal rotation follows distance while supported. Carry the angular
// velocity past the lip, then rock back once as the pack hits the floor.
const tumble = [
  [0, 0],
  [1.03, 0],
  [1.19, 0.043],
  [1.38, 0.27],
  [1.61, 0.84],
  [1.81, 1.87],
  [crashTiming.lip, 2.87],
  [2.14, 4.19],
  [crashTiming.floor, 5.57],
  [2.47, 6.82],
  [2.698, 7.801],
  [2.871, 7.652],
  [crashTiming.rest, 7.713],
]
const lateral = [
  [0, 0],
  [1.02, 0],
  [1.2, 0.039],
  [1.4, 0.2],
  [1.61, 0.54],
  [1.81, 1.046],
  [crashTiming.lip, 1.54],
  [crashTiming.floor, 2.17],
  [2.51, 2.59],
  [2.7, 2.788],
  [2.86, 2.727],
  [crashTiming.rest, 2.75],
]
const rebound = (t, start, duration) => {
  const u = clamp((t - start) / duration)
  return 4 * u * (1 - u)
}
export function shutdownFall(seconds) {
  const t = Math.min(crashTiming.rest, seconds)
  const { back, lip, floor } = crashTiming
  return {
    angle: curve(fallAngle, t),
    buckle: smooth(0.13, 0.57, t),
    brace: pulse(0.31, 0.76, 0.95, 1.38, t),
    kick: pulse(0.98, 1.216, 1.28, 1.56, t) + 0.7 * pulse(2.06, 2.31, 2.36, 2.63, t),
    tuck: pulse(1.18, 1.69, 2.12, 2.44, t),
    settled: smooth(2.31, 2.739, t),
    spin: curve(tumble, t),
    side: curve(lateral, t),
    drop: clamp((t - lip) / (floor - lip)) ** 2,
    bounce:
      0.098 * rebound(t, back, 0.27) +
      0.119 * rebound(t, floor, 0.296) +
      0.021 * rebound(t, floor + 0.296, 0.146),
    skid: -0.19 * smooth(0.53, 1.23, t) - 0.105 * smooth(1.26, 2.36, t),
  }
}
export const durations = {
  ...byJob((j) => j[10]),
  pump: 4.54,
  signal: 7.56,
  frost: 3.91,
  snips: 3.26,
  fan: 3.98,
  magnet: 3.54,
  carrot: 4.16,
  umbrella: 3.85,
  jet: 2.95,
  hammer: 3.95,
  board: 2.95,
  foam: 2.75,
  cell: 4.45,
  boots: 2.85,
  striker: 3.82,
}
export const gestures = {
  ...byJob((j) => [1, 0.55, 0, 0, 0.508]),
  // Wrist height, reach, pitch, cross-body sweep, final accent
  signal: [1.366, 0.422, 0, 0, 0.57],
  frost: [1.076, 0.518, 0.494, 0.079, 0.474],
  snips: [1.052, 0.528, 1.571, 0, 0.392],
  fan: [1.06, 0.524, 0.05, 0.236, 0.474],
  magnet: [1.06, 0.49, 1.29, 0.36, 0.48],
  carrot: [1.113, 0.512, 1.141, 0.07, 0.244],
  umbrella: [1.342, 0.261, 0, 0, 0.852],
  pump: [1.104, 0.42, 0, 0, 0.526],
}
export function pumpStroke(p) {
  return 0.5 - 0.5 * Math.cos(6 * Math.PI * clamp((p - 0.137) / 0.339))
}
export function castPose(kind, p) {
  const [height, reach, pitch, sweep, accent] = gestures[kind]
  const aim = pulse(0, kind === 'pump' ? 0.119 : 0.142, accent, accent + 0.126, p)
  const beat = smooth(0.11, accent, p)
  const reachUp = kind === 'magnet' ? Math.sin(beat * Math.PI) : 0
  const pose = {
    aim,
    x: -0.46 + sweep * (0.5 - 0.5 * Math.cos(beat * Math.PI * 2)),
    y: height + 0.37 * reachUp,
    z: reach,
    pitch: pitch - 0.47 * reachUp,
  }
  if (kind === 'pump') {
    pose.x = -0.391
    pose.y = 1.105 - 0.32 * pumpStroke(p)
    pose.pitch = 0.85 * (1 - aim)
  }
  if (kind === 'signal') {
    pose.x = -0.664
    pose.pitch = 1.237 * (1 - aim)
  }
  if (kind === 'snips') {
    pose.x = -0.314
    pose.pitch = 1.571 - 0.851 * (1 - aim)
  }
  if (kind === 'umbrella') {
    pose.x = -0.688
    pose.pitch = 0.441 * (1 - aim)
  }
  if (kind === 'carrot') {
    pose.y += 0.124 * Math.sin(p * Math.PI * 6)
    pose.pitch += 0.423 * Math.sin(19 * p)
  }
  const turn = smooth(0.171, 0.466, p)
  const engage = pulse(0.075, 0.179, 0.468, 0.548, p)
  if (kind === 'screw' || kind === 'key') {
    pose.x = kind === 'key' ? -0.36 : -0.38
    pose.pitch = 1.571 * aim
    pose.roll = (kind === 'key' ? 1.62 : 4 * Math.PI) * turn
    pose.z = 0.437 + 0.096 * engage + (kind === 'screw' ? 0.096 * turn : 0)
  }
  if (kind === 'pin') {
    pose.x = -0.35
    pose.y = 1.16
    pose.pitch = 1.57 * aim
    pose.z = 0.43 + 0.272 * pulse(0.177, 0.277, 0.31, 0.418, p)
  }
  if (kind === 'water') {
    pose.x = -0.767
    pose.y = 1.196 + 0.292 * engage
    pose.pitch = 0.746 * engage
  }
  if (kind === 'crank') {
    pose.x = -0.812 + 0.182 * Math.cos(4 * Math.PI * turn)
    pose.y = 1.01 + 0.182 * Math.sin(4 * Math.PI * turn)
    pose.pitch = 1.571 * aim
    pose.roll = 4 * Math.PI * turn
    pose.z = 0.534
  }
  if (kind === 'broom') {
    const swing = Math.cos(4 * Math.PI * turn)
    pose.x = -0.244 + 0.339 * swing
    pose.y = 0.903 + 0.077 * Math.sin(8 * Math.PI * turn)
    pose.pitch = 2.598 * aim
    pose.yaw = 0.84 * swing
  }
  if (kind === 'drain') {
    pose.x = -0.38
    const plunge = 0.5 - 0.5 * Math.cos(4 * Math.PI * turn)
    pose.compression = 1 - 0.119 * plunge
    pose.y = 1.038 - 0.118 * plunge + 0.227 * pulse(0.444, 0.513, 0.548, 0.65, p)
    pose.pitch = 3.03 * aim
    pose.z = 0.689
  }
  if (kind === 'clock') {
    pose.y = 1.33 + 0.044 * engage * Math.sin(88 * p)
    pose.yaw = -2.22 * aim
  }
  if (kind === 'torch') {
    pose.y = 1.263
    pose.pitch = 1.313 * aim
    pose.yaw = 0.34 + 0.32 * Math.sin(25 * p)
  }
  if (kind === 'bat') {
    const hit = smooth(0.252, 0.448, p),
      ready = pulse(0.06, 0.207, 0.437, 0.613, p)
    const windup = pulse(0.071, 0.201, 0.267, batImpact, p)
    pose.x = -0.448 + 0.26 * ready + 0.242 * hit * ready - 0.153 * windup
    pose.y = 1.065 + 0.242 * ready - 0.208 * Math.sin(hit * Math.PI) + 0.113 * hit * ready
    pose.z = 0.42 + 0.235 * ready + 0.081 * Math.sin(hit * Math.PI)
    pose.pitch = 0.49 + ready * (0.23 + 0.826 * Math.sin(hit * Math.PI))
    pose.yaw = -1.8 + ready * (-0.76 + 3.36 * hit) + 0.247 * windup
  }
  if (kind === 'tape') {
    pose.y = 1 + 0.202 * Math.sin(6 * Math.PI * turn)
    pose.x = -0.789 + 0.185 * Math.cos(6 * Math.PI * turn)
    pose.pitch = 1.57 * aim
    pose.z = 0.685
  }
  if (kind === 'magnet') {
    const fling = smooth(0.292, 0.46, p)
    pose.x = -0.313 - 0.49 * fling
    pose.y = 1.11 + 0.293 * Math.sin(turn * Math.PI)
    pose.yaw = -1.35 * fling
    pose.pitch = 1.93 - 0.683 * fling
  }
  return pose
}
export const batImpact = 0.333
// The ball meets the side of the barrel, one radius ahead of its axis.
export function batContact() {
  const pose = castPose('bat', batImpact)
  const forward = 0.788 * Math.sin(pose.pitch)
  return [
    pose.x + forward * Math.sin(pose.yaw) + 0.276 * Math.cos(pose.yaw),
    pose.y + 0.788 * Math.cos(pose.pitch),
    -(jobGear.bat.span + approach) * (1 - 0.0775 * 2) +
      pose.z +
      forward * Math.cos(pose.yaw) -
      0.276 * Math.sin(pose.yaw),
  ]
}
const travelKeys = {
  ...byJob(() => [
    [0, 0],
    [0.135, 0.0775],
    [0.536, 0.0775],
    [0.691, 0.282],
    [0.926, 0.863],
    [1, 1],
  ]),
  signal: [
    [0, 0],
    [0.081, 0.037],
    [0.49, 0.037],
    [0.58, 0.24],
    [0.724, 0.547],
    [0.897, 0.889],
    [1, 1],
  ],
  pump: [
    [0, 0],
    [0.102, 0.045],
    [0.521, 0.045],
    [0.648, 0.174],
    [0.89, 0.765],
    [1, 1],
  ],
  snips: [
    [0, 0],
    [0.204, 0.17],
    [0.405, 0.17],
    [0.577, 0.328],
    [0.883, 0.806],
    [1, 1],
  ],
  umbrella: [
    [0, 0],
    [0.144, 0.031],
    [0.278, 0.113],
    [0.782, 0.866],
    [1, 1],
  ],
  ...Object.fromEntries(
    ['fan', 'frost', 'carrot', 'magnet'].map((k) => [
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
export function actionAt(kind, p) {
  const release = { hammer: [0.6, 0.75], foam: [0.45, 0.64], cell: [0.74, 0.85], striker: [0.49, 0.67] }[
    kind
  ]
  const cast = gestures[kind]
  const w = cast
    ? kind === 'umbrella'
      ? 0
      : pulse(0, 0.12, kind === 'snips' ? 0.352 : 0.469, kind === 'snips' ? 0.488 : 0.593, p)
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
  } else if (kind === 'pump') crouch = 0.15 * w + 0.51 * pumpStroke(p)
  else if (kind === 'umbrella') crouch = 0.19 * pulse(0.026, 0.072, 0.088, 0.157, p)
  else if (kind === 'bat')
    crouch = 0.56 * pulse(0.03, 0.207, 0.287, 0.408, p) + 0.16 * pulse(0.36, 0.46, 0.5, 0.59, p)
  else if (kind === 'signal') crouch = 0.124 * w
  else if (kind === 'snips') crouch = 0.235 * w
  else if (kind === 'boots') crouch = 0.49 * w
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
export const throwTiming = { release: 0.36, landing: 0.88, settled: 1.04, resting: 1.49 }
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
    if (mode === 'bat') return rest + 0.8 * pulse(0.052, 0.148, 0.5, 0.62, p)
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
