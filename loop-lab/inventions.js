import { crossing, steamPress, trolley, bunny, bees } from './machines.js'
import { PI, M, mat, group, box, oval, cyl, torus, axle, rod, plate, tube, bake } from './model-kit.js'
import { smooth, pulse } from './motion.mjs'

const violet = mat(0x9562ce, 0.41, 0.29),
  mint = mat(0x5bbc83, 0.34, 0.28),
  azure = mat(0x3874c3, 0.4, 0.24),
  rose = mat(0xed668b, 0.39, 0.25),
  ice = mat(0x90dcfd, 0.23, 0.14, { emissive: 0x065c97, emissiveIntensity: 0.4 }),
  leaf = mat(0x89c438, 0.23, 0.42),
  spectrum = [rose, M.gold, mint, ice, violet]
const sides = [-1, 1]
function crank(g, x, y, z, r, m) {
  axle(g, x, y, z, r, 0.12, M.gun, 'z')
  axle(g, x, y, z + 0.071, r * 0.82, 0.045, m, 'z')
  axle(g, x, y, z + 0.1, r * 0.39, 0.03, M.brass, 'z', 6)
}
function flower(g, x, y, z, col) {
  for (let i = 0; i < 6; i++) {
    const a = (i * PI) / 3
    oval(g, x + 0.09 * Math.cos(a), y, z + 0.09 * Math.sin(a), 0.074, 0.045, 0.069, col)
  }
  oval(g, x, y + 0.035, z, 0.074, 0.06, 0.074, M.gold)
}
export function invention(g, k) {
  const accent = {
    spring: M.orange,
    prism: violet,
    frost: azure,
    chime: violet,
    fan: M.teal,
    magnet: M.red,
    seed: leaf,
    bubble: rose,
  }[k]
  if (!accent) return
  if (k === 'spring') {
    for (const y of [0.12, 0.64]) {
      cyl(g, 0, y, 0, 0.36, 0.31, 0.106, M.gun)
      torus(g, 0, y + 0.025, 0, 0.34, 0.04, accent, 'y')
      cyl(g, 0, y + 0.062, 0, 0.28, 0.29, 0.025, M.rubber)
    }
    cyl(g, 0, 0.38, 0, 0.071, 0.095, 0.41, M.steel)
    tube(
      g,
      Array.from({ length: 49 }, (_, i) => [
        0.223 * Math.cos((i * PI) / 6),
        0.18 + i * 0.009,
        0.223 * Math.sin((i * PI) / 6),
      ]),
      0.038,
      M.brass,
      80,
    )
    for (let i = -2; i < 3; i++) box(g, i * 0.082, 0.722, 0, 0.045, 0.022, 0.31, M.gold)
    return
  }
  cyl(g, 0, 0.195, 0, 0.069, 0.08, 0.36, M.rubber, 16)
  for (let i = 0; i < 4; i++)
    torus(g, 0, 0.065 + i * 0.068, 0, 0.074, 0.011, i === 0 ? accent : M.gun, 'y')
  cyl(g, 0, 0.348, 0, 0.105, 0.083, 0.108, accent)
  torus(g, 0, 0.39, 0, 0.1, 0.013, M.brass, 'y')
  if (k === 'chime' || k === 'magnet') {
    const w = k === 'magnet' ? 0.21 : 0.147
    tube(
      g,
      [
        [-w, 0.72, 0],
        [-w, 0.52, 0],
        [0, 0.39, 0],
        [w, 0.52, 0],
        [w, 0.72, 0],
      ],
      k === 'magnet' ? 0.087 : 0.042,
      k === 'magnet' ? M.red : M.brass,
    )
    for (const s of sides) {
      if (k === 'magnet') {
        plate(g, s * w, 0.7, 0, 0.17, 0.26, 0.18, 0.038, s < 0 ? azure : accent)
        plate(g, s * w, 0.871, 0, 0.174, 0.13, 0.18, 0.022, M.steel)
        box(g, s * w, 0.724, 0.091, 0.093, 0.02, 0.01, M.white)
        if (s > 0) box(g, s * w, 0.724, 0.091, 0.02, 0.093, 0.01, M.white)
      } else {
        cyl(g, s * w, 0.86, 0, 0.04, 0.043, 0.34, M.steel, 12)
        cyl(g, s * w, 0.955, 0, 0.071, 0.071, 0.095, violet, 12)
        torus(g, s * w, 1.008, 0, 0.056, 0.01, M.gold, 'y')
      }
    }
  }
  if (k === 'fan') {
    torus(g, 0, 0.67, 0, 0.31, 0.045, M.teal)
    torus(g, 0, 0.67, 0.041, 0.303, 0.012, M.brass)
    for (let i = 0; i < 6; i++) {
      const blade = group(g, 0, 0.67, 0)
      blade.rotation.z = (i * PI) / 3
      oval(blade, 0.044, 0.147, 0, 0.077, 0.134, 0.035, M.pearl).rotation.y = 0.42
    }
    crank(g, 0, 0.67, 0, 0.11, M.orange)
  }
  if (k === 'bubble') {
    torus(g, 0, 0.675, 0, 0.279, 0.043, rose)
    for (let i = 0; i < 10; i++) {
      const a = (i * PI) / 5
      oval(
        g,
        0.279 * Math.cos(a),
        0.675 + 0.279 * Math.sin(a),
        0.03,
        0.035,
        0.035,
        0.035,
        spectrum[i % 5],
      )
    }
    oval(g, 0.045, 0.571, 0, 0.107, 0.107, 0.107, ice)
    oval(g, -0.094, 0.723, 0, 0.056, 0.056, 0.056, M.cyan)
  }
  if (k === 'seed') {
    oval(g, 0, 0.535, 0, 0.212, 0.217, 0.207, M.brass)
    cyl(g, 0, 0.573, 0, 0.24, 0.18, 0.233, mint)
    torus(g, 0, 0.68, 0, 0.228, 0.035, M.gold, 'y')
    for (const s of sides)
      oval(g, 0.105 * s, 0.806, 0, 0.102, 0.195, 0.064, s < 0 ? mint : leaf).rotation.z = -s * 0.76
    flower(group(g, 0, 0.54, 0.193), 0, 0, 0, M.white)
  }
  if (k === 'prism') {
    torus(g, 0, 0.653, 0, 0.29, 0.028, M.brass)
    for (const s of sides) {
      cyl(
        g,
        0,
        0.65 + s * 0.128,
        0,
        s < 0 ? 0.206 : 0,
        s < 0 ? 0 : 0.206,
        0.256,
        s < 0 ? violet : ice,
        5,
      )
      oval(g, s * 0.28, 0.655, 0, 0.068, 0.068, 0.066, M.gold)
    }
    torus(g, 0, 0.652, 0, 0.206, 0.014, M.cyan, 'y')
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

function rail(f, h, well) {
  plate(f, 0, well ? -0.454 : -0.29, 0, 2.19, well ? 0.139 : 0.42, h * 2, 0.09, M.gun)
  if (!well) plate(f, 0, -0.064, 0, 1.96, 0.126, h * 2, 0.06, M.ink)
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
function tower(f, x, y, z) {
  plate(f, x, 0.13, z, 0.412, 0.26, 0.455, 0.073, M.gun)
  plate(f, x, y / 2, z, 0.282, y, 0.303, 0.06, M.ceramic)
  plate(f, x, y, z, 0.36, 0.167, 0.36, 0.063, M.brass)
  box(f, x, y * 0.54, z - 0.154, 0.077, y * 0.64, 0.023, M.ink)
}
function turnstile(f, a) {
  const rotor = group(a, 0, 0.466, 0)
  for (const s of sides) {
    tower(f, s, 0.54, 0)
    axle(f, s, 0.46, 0, 0.175, 0.373, M.gun)
    axle(f, s * 1.201, 0.46, 0, 0.094, 0.054, M.gold, 'x', 8)
    rod(rotor, [0.76 * s, 0, 0], [0.76 * s, 0, 0.385], 0.067, M.steel)
  }
  axle(rotor, 0, 0, 0.372, 0.119, 1.74, M.orange)
  for (let i = -3; i <= 3; i++) axle(rotor, i * 0.212, 0, 0.372, 0.122, 0.09, M.white)
  bake(rotor)
  return (t, p, kick) => {
    rotor.rotation.x = t * 4.37 + kick * PI * 1.8
  }
}
function choir(f, a) {
  const gems = Array.from({ length: 7 }, (_, i) => {
    const x = (i - 3) * 0.26,
      z = 0.35 * Math.sin(i * 2),
      y = 1.12 + 0.42 * Math.cos(i * 2.3)
    const g = group(a, x, 0, z)
    const c = [violet, ice, rose][i % 3]
    cyl(g, 0, y / 2, 0, 0.138, 0.187, y, c, 6)
    cyl(g, 0, y + 0.167, 0, 0, 0.138, 0.334, c, 6)
    cyl(g, 0, 0.185, 0, 0.167, 0.175, 0.046, M.brass, 6)
    cyl(f, x, 0.016, z, 0.204, 0.21, 0.043, M.gun, 12)
    return bake(g)
  })
  return (t, p, kick) =>
    gems.forEach((g, i) => {
      const crack = smooth(0.28 + 0.025 * i, 0.4 + 0.025 * i, p)
      g.rotation.z = 0.153 * Math.sin(t * 52 + i) * (pulse(0.14, 0.27, 0.45, 0.59, p) + kick * 1.76)
      g.scale.y = 1 - 0.995 * crack
      g.visible = crack < 1
    })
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
  spring: turnstile,
  prism: crossing,
  frost: steamPress,
  chime: choir,
  fan: trolley,
  magnet: scrap,
  seed: bunny,
  bubble: bees,
}
export function buildInvention(k, f, a, h) {
  if (!machines[k]) return
  rail(f, h, k === 'fan')
  const animate = machines[k](f, a, h)
  return (t, p, wake, miss) => animate(t, p, pulse(0.249, 0.337, 0.38, 0.613, miss))
}
