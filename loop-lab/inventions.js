import { stations } from './jobs.js'
import { crossing, steamPress } from './machines.js'
import { flatTyre, cardHouse, ribbon, rain, bunny } from './encounters.js'
import { PI, M, mat, group, box, cyl, torus, axle, plate, tube, bake } from './model-kit.js'
import { smooth, pulse, castPose, clamp } from './motion.mjs'
const azure = mat(0x3874c3, 0.4, 0.24)
const sides = [-1, 1]
export function invention(g, k) {
  if (k !== 'magnet') return
  const accent = M.red
  cyl(g, 0, 0.195, 0, 0.069, 0.08, 0.36, M.rubber, 16)
  for (let i = 0; i < 4; i++)
    torus(g, 0, 0.065 + i * 0.068, 0, 0.074, 0.011, i === 0 ? accent : M.gun, 'y')
  cyl(g, 0, 0.348, 0, 0.105, 0.083, 0.108, accent)
  torus(g, 0, 0.39, 0, 0.1, 0.013, M.brass, 'y')
  if (k === 'magnet') {
    const w = 0.21
    tube(
      g,
      [
        [-w, 0.72, 0],
        [-w, 0.52, 0],
        [0, 0.39, 0],
        [w, 0.52, 0],
        [w, 0.72, 0],
      ],
      0.087,
      M.red,
    )
    for (const s of sides) {
      plate(g, s * w, 0.7, 0, 0.17, 0.26, 0.18, 0.038, s < 0 ? azure : accent)
      plate(g, s * w, 0.871, 0, 0.174, 0.13, 0.18, 0.022, M.steel)
      box(g, s * w, 0.724, 0.091, 0.093, 0.02, 0.01, M.white)
      if (s > 0) box(g, s * w, 0.724, 0.091, 0.02, 0.093, 0.01, M.white)
    }
  }
}

const deck = mat(0x363b40, 0.158, 0.829, {
  map: M.gun.roughnessMap,
  bumpMap: M.gun.roughnessMap,
  bumpScale: 0.004,
})
function rail(f, h) {
  plate(f, 0, -0.29, 0, 2.19, 0.42, h * 2, 0.09, M.gun)
  plate(f, 0, -0.064, 0, 1.96, 0.126, h * 2, 0.06, deck)
  for (const side of sides) {
    plate(f, side * 1.009, -0.22, 0, 0.208, 0.51, h * 2, 0.052, M.white)
    box(f, side * 0.882, 0.001, 0, 0.017, 0.004, 2 * h - 0.12, M.steel)
    for (let i = -3; i <= 3; i++) {
      box(f, side * 0.838, 0.003, i * h * 0.258, i % 3 ? 0.037 : 0.068, 0.004, 0.018, M.pearl)
    }
    for (const z of [-h + 0.147, h - 0.147]) {
      cyl(f, side * 1.01, 0.041, z, 0.053, 0.055, 0.018, M.gun, 8)
      cyl(f, side * 1.01, 0.052, z, 0.023, 0.023, 0.009, M.brass, 6)
    }
    plate(f, side * 1.119, -0.21, 0, 0.03, 0.15, h * 1.29, 0.012, M.dark)
    for (let i = -2; i <= 2; i++) box(f, side * 1.14, -0.21, i * 0.211, 0.014, 0.068, 0.135, M.gold)
  }
}
function scrap(f, a) {
  const pieces = Array.from({ length: 12 }, (_, i) => {
    const g = group(a)
    const m = i % 3 === 0 ? M.brass : i % 2 ? M.gun : M.steel
    if (i % 3 === 1) {
      torus(g, 0, 0, 0, 0.127, 0.045, m)
      for (let j = 0; j < 9; j++)
        box(
          g,
          0.156 * Math.cos(0.698 * j),
          0.156 * Math.sin(0.698 * j),
          0,
          0.083,
          0.056,
          0.072,
          m,
        ).rotation.z = 0.698 * j
    } else if (i % 3 === 2) {
      axle(g, 0, 0, 0, 0.074, 0.298, m, 'x', 8)
      axle(g, -0.106, 0, 0, 0.141, 0.106, M.steel, 'x', 6)
      for (let j = 0; j < 4; j++) torus(g, 0.045 * j, 0, 0, 0.079, 0.009, M.gun, 'x')
    } else {
      plate(g, 0, 0, 0, 0.312, 0.287, 0.271, 0.033, m)
      axle(g, 0, 0, -0.141, 0.105, 0.038, M.steel, 'z', 6)
    }
    return bake(g)
  })
  return (t, p, kick) => {
    const cast = castPose('magnet', Math.min(0.413, p))
    const r = 0.58 * Math.sin(cast.pitch)
    const x = cast.x + r * Math.sin(cast.yaw),
      y = cast.y + 0.58 * Math.cos(cast.pitch),
      z = -1.728 + cast.z + r * Math.cos(cast.yaw)
    pieces.forEach((o, i) => {
      const n = i % 4,
        j = i >> 2
      const u = smooth(0.106 + 0.006 * i, 0.274 + 0.006 * i, p)
      const fly = clamp((p - 0.413) / (0.219 + 0.031 * Math.cos(i * 5)))
      const loose = clamp((p - 0.413) / (0.219 + 0.031 * Math.cos(i * 5)) - 1)
      const lift = 0.46 * Math.sin(u * PI)
      const bounce = 0.159 * Math.abs(Math.sin(PI * 2 * loose)) * (1 - loose)
      const startX = (n - 1.5) * 0.381,
        startY = 0.158 + j * 0.312
      const dx = -1.72 - 0.622 * ((i * 1.67) % 1) - 0.234 * j
      const dz = -0.914 + 1.99 * ((i * 0.61) % 1)
      const gy = [-0.406, -0.429, -0.428][i % 3]
      o.position.set(
        (startX * (1 - u) + (x + 0.172 * Math.sin(i * 2.41)) * u) * (1 - fly) + dx * fly - 0.143 * loose,
        (startY * (1 - u) + (y - 0.126 + j * 0.136) * u) * (1 - fly) +
          lift +
          fly * gy +
          3.2 * fly * (1 - fly) +
          bounce +
          kick * 0.169,
        (0.177 - j * 0.083) * (1 - u) +
          (z + 0.205 * Math.cos(i * 2.4)) * u * (1 - fly) +
          dz * fly +
          0.106 * Math.sin(i) * loose,
      )
      o.rotation.set(
        u * PI * 0.57 + fly * PI * (2 + j) + loose * 0.29,
        0.21 * i + fly * (3 + n),
        0.079 * Math.cos(i) + fly * PI * 2 + u * 0.614 + bounce * 1.88,
      )
    })
  }
}
const machines = {
  ...stations,
  pump: flatTyre,
  signal: crossing,
  frost: steamPress,
  snips: ribbon,
  fan: cardHouse,
  magnet: scrap,
  carrot: bunny,
  umbrella: rain,
}
export function buildInvention(k, f, a, h) {
  if (!machines[k]) return
  if (k !== 'signal' && k !== 'crank') rail(f, h)
  const animate = machines[k](f, a, h)
  return (t, p, wake, miss) => animate(t, p, pulse(0.249, 0.337, 0.38, 0.613, miss))
}
