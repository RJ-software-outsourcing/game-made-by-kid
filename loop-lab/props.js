import {
  T,
  PI,
  M,
  mat,
  group,
  mesh,
  box,
  cyl,
  axle,
  rod,
  tube,
  torus,
  oval,
  print,
  plate,
  bake,
} from './model-kit.js'
import { pulse, smooth, pumpStroke } from './motion.mjs'

const sides = [-1, 1]
const rootSkin = mat(0xf8770e, 0, 0.69),
  tip = mat(0xec6212, 0, 0.75),
  leaf = mat(0x509527, 0, 0.66),
  leafTip = mat(0x8db936, 0, 0.69)
const red = mat(0xe72f23, 0.16, 0.37),
  jade = mat(0x197477, 0.25, 0.32)
const canopyColors = [0x187caa, 0x43bdbd, 0xf4bd36, 0xfa7540].map((c) =>
  mat(c, 0.09, 0.51, { side: T.DoubleSide }),
)
function joint(parent, name, x = 0, y = 0, z = 0) {
  const part = group(parent, x, y, z)
  part.name = name
  return part
}
export function carrot(g, edible = false) {
  const profile = [
    [0.005, 0],
    [0.027, 0.06],
    [0.064, 0.203],
    [0.113, 0.367],
    [0.128, 0.525],
    [0.123, 0.62],
    [0.094, 0.66],
    [0.02, 0.678],
  ]
  // Expose the cut faces one at a time. Neither the root nor its leaves
  // change diameter as the rabbit pulls each mouthful in.
  const bites = edible ? Array.from({ length: 4 }, () => group(g)) : [g]
  const cuts = edible ? [0, 2, 3, 4, 7] : [0, 7]
  bites.forEach((piece, i) => {
    const segment = profile.slice(cuts[i], cuts[i + 1] + 1)
    mesh(
      piece,
      new T.LatheGeometry(
        segment.map(([x, y]) => new T.Vector2(x, y)),
        22,
      ),
      rootSkin,
    )
    if (i) {
      const [r, y] = segment[0]
      cyl(piece, 0, y, 0, r, r * 0.94, 0.006, M.orange, 16)
      for (const s of sides) oval(piece, s * r * 0.317, y - 0.011, r * 0.17, 0.024, 0.015, 0.021, tip)
    }
  })
  for (let i = 0; i < 8; i++) {
    const y = 0.131 + i * 0.062,
      r = Math.min(0.126, 0.004 + y * 0.282)
    const pts = []
    for (let j = 0; j <= 6; j++) {
      const theta = i * 2.387 + j * 0.18
      pts.push([Math.cos(theta) * r, y + 0.006 * Math.sin(j), Math.sin(theta) * r])
    }
    tube(
      bites.find((_, n) => profile[cuts[n + 1]][1] >= y),
      pts,
      0.005,
      tip,
      8,
    )
  }
  for (let i = -2; i <= 2; i++) {
    const stem = group(g, 0, 0.65, 0)
    stem.rotation.set(0.28 * Math.sin(7 * i), i * 0.51, -i * 0.39)
    rod(stem, [0, 0, 0], [0, 0.262, 0], 0.013, leaf, 0.007)
    for (let j = 0; j < 3; j++)
      for (const s of sides)
        oval(
          stem,
          s * 0.027,
          0.155 + j * 0.056,
          0,
          0.028,
          0.072,
          0.014,
          j === 1 ? leaf : leafTip,
        ).rotation.z = -s * 0.61
  }
  if (edible) {
    for (let i = 0; i < bites.length; i++) {
      bake(bites[i])
      bites[i].name = 'bite' + i
    }
    return g
  }
  return bake(g)
}
function umbrella(g) {
  const hook = group(g)
  tube(
    hook,
    [
      [0.175, 0.137, 0],
      [0.174, 0.073, 0],
      [0.096, 0.018, 0],
      [0.012, 0.074, 0],
      [0, 0.205, 0],
      [0, 0.354, 0],
    ],
    0.037,
    M.brass,
  )
  cyl(hook, 0, 0.245, 0, 0.057, 0.057, 0.257, jade)
  bake(hook)
  const shaft = joint(g, 'shaft', 0, 0.313, 0)
  cyl(shaft, 0, 0.5, 0, 0.019, 0.019, 1, M.steel, 12)
  const link = joint(g, 'link')
  cyl(link, 0, 0.5, 0, 0.024, 0.024, 1, M.steel, 10)
  link.visible = false
  const dome = joint(g, 'canopy', 0, 1.31, 0)
  for (let i = 0; i < 8; i++) {
    const positions = [],
      uv = [],
      ind = []
    for (let j = 0; j <= 7; j++)
      for (let k = 0; k <= 6; k++) {
        const r = j / 7,
          u = k / 6,
          theta = ((i + u) * PI) / 4
        const y = -0.379 * r * r + 0.057 * r * r * Math.sin(u * PI)
        positions.push(r * Math.cos(theta), y, r * Math.sin(theta))
        uv.push(r, u)
        const n = j * 7 + k
        if (j && k) ind.push(n - 8, n - 7, n, n - 8, n, n - 1)
      }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    geo.setIndex(ind)
    geo.computeVertexNormals()
    mesh(dome, geo, canopyColors[i % 4])
    const axis = group(dome)
    axis.rotation.y = (-i * PI) / 4
    tube(
      axis,
      [
        [0, 0, 0],
        [0.4, -0.064, 0],
        [0.76, -0.222, 0],
        [1, -0.379, 0],
      ],
      0.01,
      M.white,
      12,
    )
    oval(axis, 1, -0.379, 0, 0.023, 0.023, 0.023, M.brass)
  }
  oval(dome, 0, 0.039, 0, 0.051, 0.067, 0.051, M.gold)
  bake(dome)
  dome.scale.setScalar(0.83)
}
export function makeProp(g, kind) {
  if (kind === 'carrot') return carrot(g)
  if (kind === 'signal') {
    cyl(g, 0, 0.374, 0, 0.046, 0.054, 0.689, M.steel, 14)
    cyl(g, 0, 0.185, 0, 0.068, 0.068, 0.349, M.ink, 14)
    for (const i of [-1, 0, 1]) torus(g, 0, 0.186 + i * 0.097, 0, 0.069, 0.008, M.gold, 'y')
    axle(g, 0, 0.819, 0, 0.374, 0.103, M.white, 'z', 8).rotation.y = PI / 8
    for (const s of sides) {
      const face = group(g, 0, 0.819, s * 0.056)
      if (s === -1) face.rotation.y = PI
      axle(face, 0, 0, 0, 0.337, 0.019, red, 'z', 8).rotation.y = PI / 8
      print(face, 'STOP', 0, 0, 0.012, 0.536, 0.183, '#ffffff')
    }
    return bake(g)
  }
  if (kind === 'snips') {
    for (const side of sides) {
      const half = joint(g, 'snip' + side, 0, 0.454, 0.023 * side)
      torus(half, side * 0.064, -0.259, 0, 0.127, 0.037, side < 0 ? M.orange : red).scale.y = 1.24
      rod(half, [side * 0.035, -0.151, 0], [0, 0.062, 0], 0.04, M.gun)
      plate(half, 0, 0.241, 0, 0.087, 0.493, 0.037, 0.017, M.steel, 0.008)
      box(half, side * 0.003, 0.191, 0.019, 0.049, 0.286, 0.007, M.pearl)
      oval(half, 0, 0.489, 0, 0.045, 0.048, 0.017, M.steel)
      axle(half, 0, 0, 0, 0.067, 0.051, M.brass, 'z')
      bake(half)
      half.rotation.z = side * 0.394
    }
    return g
  }
  if (kind === 'pump') {
    const barrel = group(g)
    plate(barrel, 0, 0.043, 0, 0.521, 0.089, 0.246, 0.047, M.gun)
    cyl(barrel, 0, 0.383, 0, 0.114, 0.111, 0.674, M.red)
    for (const y of [0.104, 0.547, 0.683]) cyl(barrel, 0, y, 0, 0.127, 0.127, 0.063, M.brass)
    axle(barrel, 0, 0.491, 0.115, 0.107, 0.081, M.ink, 'z')
    axle(barrel, 0, 0.491, 0.162, 0.086, 0.017, M.white, 'z')
    box(barrel, 0, 0.518, 0.174, 0.013, 0.066, 0.014, red).rotation.z = -0.65
    bake(barrel)
    const handle = joint(g, 'plunger')
    cyl(handle, 0, 0.86, 0, 0.043, 0.043, 0.492, M.steel)
    axle(handle, 0, 1.096, 0, 0.068, 0.642, M.ink)
    for (const s of sides) axle(handle, s * 0.311, 1.096, 0, 0.074, 0.05, M.gold)
    bake(handle)
    const hose = joint(g, 'hose')
    tube(
      hose,
      [
        [0.102, 0.14, 0],
        [0.338, 0.11, 0.021],
        [0.368, 0.4, 0.004],
        [0.28, 0.74, 0],
        [0.139, 0.736, 0],
      ],
      0.023,
      M.rubber,
    )
    axle(hose, 0.149, 0.736, 0, 0.042, 0.107, M.brass)
    bake(hose)
    return g
  }
  if (kind === 'umbrella') {
    umbrella(g)
    return g
  }
  if (kind === 'fan') {
    const casing = group(g)
    cyl(casing, 0, 0.233, 0, 0.08, 0.072, 0.462, jade)
    torus(casing, 0, 0.678, 0, 0.325, 0.054, jade)
    for (const s of sides) {
      torus(casing, 0, 0.678, s * 0.076, 0.311, 0.019, M.teal)
      for (let i = 0; i < 4; i++)
        box(casing, 0, 0.678, s * 0.081, 0.632, 0.011, 0.012, M.brass).rotation.z = (i * PI) / 4
    }
    axle(casing, 0, 0.678, 0, 0.102, 0.201, M.orange, 'z')
    for (const y of [0.21, 0.296]) axle(casing, 0, y, 0.077, 0.031, 0.014, M.white, 'z')
    bake(casing)
    const rotor = joint(g, 'rotor', 0, 0.678, 0)
    for (let i = 0; i < 5; i++) {
      const blade = group(rotor)
      blade.rotation.z = i * PI * 0.4
      oval(blade, 0.045, 0.168, 0, 0.081, 0.139, 0.026, M.ceramic).rotation.y = 0.29
    }
    bake(rotor)
    return g
  }
}
export function animateProp(o, id, p, wrong) {
  if (id === 'fan') o.getObjectByName('rotor').rotation.z = -78 * smooth(0.095, 0.552, p)
  if (id === 'snips')
    for (const s of sides)
      o.getObjectByName('snip' + s).rotation.z =
        s * (0.397 - 0.384 * pulse(0.239, 0.319, 0.46, 0.573, p))
  if (id === 'pump') {
    o.getObjectByName('plunger').position.y = -0.32 * pumpStroke(p)
    o.getObjectByName('hose').visible = wrong || p < 0.133 || p > 0.486
  }
  if (id === 'umbrella') {
    const k = pulse(0.049, 0.21, wrong ? 0.32 : 0.795, wrong ? 0.467 : 0.968, p)
    const dome = o.getObjectByName('canopy')
    dome.scale.set(0.125 + 1.18 * k, 1.32 - 0.12 * k, 0.125 + 1.18 * k)
    dome.position.set(0.605 * k, 1.03 + 1.04 * k, -0.249 * k)
    o.getObjectByName('shaft').scale.y = dome.position.y - 0.313 - 0.233 * k
    const link = o.getObjectByName('link')
    link.visible = k > 0
    link.position.set(0, dome.position.y - 0.233 * k, 0)
    link.scale.y = 0.69 * k
    link.rotation.set(0, 0.39, -1.228, 'YXZ')
  }
}
