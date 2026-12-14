import { crossing, steamPress } from './machines.js'
import { flatTyre, cardHouse, ribbon, rain, bunny } from './encounters.js'
import { PI, M, mat, group, box, cyl, torus, axle, plate, tube, bake } from './model-kit.js'
import { smooth, pulse } from './motion.mjs'
const azure = mat(0x3874c3, 0.4, 0.24),
  ice = mat(0x90dcfd, 0.23, 0.14, { emissive: 0x065c97, emissiveIntensity: 0.4 })
const sides = [-1, 1]
export function invention(g, k) {
  if (k !== 'magnet' && k !== 'frost') return
  const accent = k === 'magnet' ? M.red : azure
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
  if (k === 'frost') {
    cyl(g, 0, 0.63, 0, 0.166, 0.17, 0.49, azure)
    for (let i = 0; i < 5; i++)
      torus(g, 0, 0.456 + i * 0.078, 0, 0.17, 0.032, i % 2 ? M.steel : M.cyan, 'y')
    cyl(g, 0, 0.832, 0, 0.096, 0.207, 0.123, M.ceramic)
    cyl(g, 0, 0.923, 0, 0.107, 0.098, 0.082, M.gun)
    torus(g, 0, 0.963, 0, 0.09, 0.019, ice, 'y')
  }
}

function rail(f, h) {
  plate(f, 0, -0.29, 0, 2.19, 0.42, h * 2, 0.09, M.gun)
  plate(f, 0, -0.064, 0, 1.96, 0.126, h * 2, 0.06, M.ink)
  for (const side of sides) {
    plate(f, side * 1.009, -0.22, 0, 0.208, 0.51, h * 2, 0.052, M.white)
    for (const z of [-h + 0.147, h - 0.147]) {
      cyl(f, side * 1.01, 0.041, z, 0.053, 0.055, 0.018, M.gun, 8)
      cyl(f, side * 1.01, 0.052, z, 0.023, 0.023, 0.009, M.brass, 6)
    }
    plate(f, side * 1.119, -0.21, 0, 0.03, 0.15, h * 1.29, 0.012, M.dark)
    for (let i = -2; i <= 2; i++) box(f, side * 1.14, -0.21, i * 0.211, 0.014, 0.068, 0.135, M.gold)
  }
}
function scrap(f, a) {
  for (const s of sides) {
    plate(f, 1.21 * s, 0.103, 0, 0.56, 0.402, 1.41, 0.073, M.rubber)
    plate(f, 1.21 * s, 0.247, 0, 0.579, 0.117, 1.433, 0.071, M.orange)
  }
  const chunks = Array.from({ length: 12 }, (_, i) => {
    const g = group(a)
    plate(g, 0, 0, 0, 0.409, 0.382, 0.389, 0.045, i % 3 ? M.gun : M.brass)
    axle(g, 0, 0, -0.2, 0.123, 0.036, M.steel, 'z', 6)
    axle(g, 0, 0, -0.22, 0.064, 0.048, M.ink, 'z', 6)
    return bake(g)
  })
  return (t, p, kick) =>
    chunks.forEach((g, i) => {
      const u = smooth(0.14 + 0.015 * i, 0.427 + 0.015 * i, p),
        s = i % 2 ? 1 : -1,
        lift = Math.sin(PI * u)
      g.position.set(
        s * ((0.223 + 0.427 * (i % 4 > 1)) * (1 - u) + 1.208 * u),
        kick * (0.195 + 0.119 * Math.sin(31 * t + i)) +
          0.196 +
          0.395 * Math.floor(i / 4) * (1 - u) +
          (0.32 + 0.391 * (i % 4 > 1)) * u +
          1.14 * lift,
        Math.floor(i / 4) * 0.457 * u - 0.46 * u - 0.39 * lift,
      )
      g.rotation.set(PI * 2 * u, s * 0.35 * lift, s * lift)
    })
}
const machines = {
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
  if (k !== 'signal') rail(f, h)
  const animate = machines[k](f, a, h)
  return (t, p, wake, miss) => animate(t, p, pulse(0.249, 0.337, 0.38, 0.613, miss))
}
