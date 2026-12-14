import { T, PI, group, mesh, mat, tube, bake, oval, rod, M } from './model-kit.js'

// Shared material swatches. The small maps are generated once, not per level.
function swatch(paint, seed = 213) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const c = canvas.getContext('2d')
  const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  paint(c, rnd)
  const texture = new T.CanvasTexture(canvas)
  texture.wrapS = texture.wrapT = T.RepeatWrapping
  return texture
}
const shadowMap = swatch((c) => {
  const im = c.createImageData(256, 256)
  for (let i = 0; i < 256 * 256; i++) {
    const r = Math.hypot((i % 256) - 127.5, Math.floor(i / 256) - 127.5) / 128
    im.data[i * 4 + 3] = Math.round(201 * Math.max(0, 1 - r * r) ** 3)
  }
  c.putImageData(im, 0, 0)
})
const shade = new T.MeshBasicMaterial({
  map: shadowMap,
  transparent: true,
  opacity: 0.76,
  depthWrite: false,
  polygonOffset: true,
  polygonOffsetFactor: -2,
})
const shadowGeo = new T.PlaneGeometry(1, 1).rotateX(-PI / 2)
export function contact(parent, x, z, w, d, h = 0.009) {
  const o = mesh(parent, shadowGeo, shade, x, h, z)
  o.scale.set(w, 1, d)
  o.castShadow = o.receiveShadow = false
  return o
}
const nap = swatch((c, r) => {
  c.fillStyle = '#dcc8af'
  c.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 14900; i++) {
    const x = r() * 256,
      y = r() * 256,
      a = 0.8 * Math.sin(x * 0.065 + y * 0.013) + r() * 0.76 - 0.38
    c.strokeStyle = r() < 0.53 ? '#59321c70' : '#fff8eda6'
    c.lineWidth = 0.48 + r()
    c.beginPath()
    c.moveTo(x, y)
    c.quadraticCurveTo(x + a * 2, y + 1, x + 5 * a, y + 2 + r() * 4)
    c.stroke()
  }
})
nap.repeat.set(3, 2)
export const plush = (color) => mat(color, 0, 0.99, { map: nap, bumpMap: nap, bumpScale: 0.009 })
const fleck = swatch((c, r) => {
  c.fillStyle = '#d8d5ce'
  c.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 12600; i++) {
    c.fillStyle = r() < 0.43 ? '#ffffff78' : '#31291a47'
    c.fillRect(r() * 256, r() * 256, r() * 2.5, r() * 2)
  }
})
export const grain = (color) =>
  mat(color, 0.028, 0.834, { map: fleck, bumpMap: fleck, bumpScale: 0.009 })
const veins = swatch((c, r) => {
  const g = c.createLinearGradient(0, 0, 256, 0)
  ;['#d7c8a8', '#faf2d6', '#e9d8a6', '#bd9a6b', '#eddea2'].forEach((k, i) => g.addColorStop(i * 0.25, k))
  c.fillStyle = g
  c.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 1500; i++) {
    c.fillStyle = r() > 0.6 ? '#ffffea58' : '#5c381231'
    c.fillRect(r() * 256, r() * 256, 1 + r() * 3, 1 + r() * 3)
  }
  c.lineWidth = 3.1
  c.strokeStyle = '#ffffdb'
  c.beginPath()
  c.moveTo(128, 256)
  c.lineTo(128, 0)
  c.stroke()
  for (let s of [-1, 1])
    for (let y = 238; y > 0; y -= 27) {
      c.lineWidth = 1.81
      c.strokeStyle = '#fff5b2bb'
      c.beginPath()
      c.moveTo(128, y)
      c.quadraticCurveTo(128 + s * 77, y - 16, 128 + s * 130, y - 59)
      c.stroke()
      for (let j = 1; j <= 4; j++) {
        const x = 128 + s * 24 * j
        c.lineWidth = 0.87
        c.beginPath()
        c.moveTo(x, y - j * 8)
        c.lineTo(x + 8 * s, y - 38 - j * 8)
        c.stroke()
      }
    }
})
const blade = (color) =>
  mat(color, 0.008, 0.703, { map: veins, bumpMap: veins, bumpScale: 0.004, side: T.DoubleSide })
const petals = [0xffc529, 0xffe54b, 0xff940c].map(blade)
const autumn = [0xe69a15, 0x9f2409, 0xdc590a, 0x92471f, 0x819633, 0xc13911].map(blade)
const foliage = [0x5a9826, 0x93bb31].map(blade)
const stemSkin = grain(0x91b438),
  leafStalk = grain(0x91472c)
// A parametric two-sided mesh keeps curled silhouettes visible even edge-on.
function sheet(g, n, m, fn, material) {
  const pos = [],
    uv = [],
    idx = []
  for (let j = 0; j <= m; j++)
    for (let i = 0; i <= n; i++) {
      const u = i / n,
        v = j / m
      pos.push(...fn(u, v))
      uv.push(u, v)
      if (i < n && j < m) {
        const k = i + j * (n + 1)
        idx.push(k, k + 1, k + n + 1, k + 1, k + n + 2, k + n + 1)
      }
    }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  const o = mesh(g, geo, material)
  o.userData.ownGeometry = true
  return o
}
export function maple(parent, i) {
  const g = group(parent)
  const hue = autumn[i % autumn.length],
    curl = Math.sin(i * 2.372)
  // Deep cuts between lobes, a folded midrib and serrated edges.
  sheet(
    g,
    8,
    32,
    (u, v) => {
      const x = 2 * u - 1
      const w = 0.169 * Math.sin(PI * v) ** 0.64 * (0.99 - 0.44 * v)
      const lobe =
        i % 3 === 0 ? 0.92 : Math.min(1, 0.45 + Math.abs(Math.sin(v * PI * 3.28 + 0.344)) ** 1.65 * 0.72)
      return [
        x * w * lobe * (1 + 0.145 * Math.cos(v * 32 * PI)),
        0.031 * x * x + 0.035 * v * v * curl + 0.016 * Math.sin(6 * v + x),
        -0.124 + 0.372 * v + 0.077 * v * Math.abs(x),
      ]
    },
    hue,
  )
  rod(g, [0, 0.001, -0.207], [0, 0, -0.114], 0.007, leafStalk, 0.004)
  g.scale.setScalar(1.03 + 0.26 * Math.sin(i * 3.18) + 0.091 * Math.cos(2 * i))
  return g
}
export function plant(stem) {
  const stalk = group(stem)
  tube(
    stalk,
    [
      [0, 0, 0],
      [-0.032, 0.38, 0.045],
      [0.041, 0.925, 0.068],
      [0.015, 1.251, 0.045],
      [0, 1.382, 0],
    ],
    0.046,
    stemSkin,
  )
  for (const s of [-1, 1]) {
    const y = 0.643 + s * 0.167
    rod(stalk, [0, y, 0.043], [s * 0.165, y + 0.104, 0.028], 0.024, stemSkin, 0.012)
    sheet(
      stalk,
      8,
      20,
      (u, v) => {
        const w =
          (2 * u - 1) *
          Math.sin(PI * v) ** 0.58 *
          0.184 *
          (1.19 - 0.63 * v) *
          (1 + 0.06 * Math.cos(v * PI * 20))
        return [
          s * (0.127 + 0.491 * v),
          y + 0.067 + 0.167 * Math.sin(3.8 * v) - w * 0.57 - 0.12 * w * w,
          0.039 + w + 0.09 * v * v,
        ]
      },
      foliage[s > 0 ? 1 : 0],
    )
  }
  bake(stalk)
  const face = group(stem, 0, 1.34, 0),
    core = group(face)
  oval(core, 0, 0, 0.041, 0.282, 0.282, 0.13, stemSkin)
  oval(core, 0, 0, -0.055, 0.243, 0.243, 0.093, grain(0x71341a))
  const seedM = seedInk
  // The disk has two interleaved seed spirals with pollen on the perimeter.
  for (let i = 0; i < 191; i++) {
    const r = 0.233 * Math.sqrt(i / 191),
      a = i * 2.39996323
    const s = mesh(
      core,
      seedGeo,
      seedM[i > 163 ? 3 : i > 122 ? 2 : i % 2],
      r * Math.sin(a),
      r * Math.cos(a),
      -0.056 - 0.089 * Math.sqrt(1 - (r / 0.246) ** 2),
    )
    s.scale.set(0.013, 0.019, 0.017)
    s.rotation.z = -a
  }
  bake(core)
  const rings = []
  for (let j = 0; j < 2; j++) {
    const ring = group(face)
    for (let i = 0; i < 21; i++) {
      const g = group(ring)
      g.rotation.z = ((i + 0.5 * j) * 2 * PI) / 21
      const n = Math.sin(i * 19.4 + j * 7)
      sheet(
        g,
        6,
        10,
        (u, v) => {
          const x = u * 2 - 1,
            w = 0.073 * (0.91 + 0.14 * n) * Math.sin(v * PI) ** 0.62
          return [
            x * w + 0.031 * n * v * v,
            0.173 + (0.346 - 0.049 * j + 0.038 * n) * v,
            0.026 -
              0.061 * j -
              0.082 * Math.sin(v * 2.87) +
              0.063 * v * v * n -
              0.045 * x * x * Math.sin(PI * v),
          ]
        },
        petals[j === 0 ? 2 : i % 2],
      )
    }
    rings.push(bake(ring))
  }
  return { face, rings }
}
const seedInk = [0x5a2810, 0x412011, 0x9a4614, 0xd58919].map((c) => mat(c, 0, 0.84))
const seedGeo = new T.IcosahedronGeometry(1, 0)
const wingSkin = mat(0x593f5a, 0.044, 0.59, {
  side: T.DoubleSide,
  map: fleck,
  bumpMap: fleck,
  bumpScale: 0.003,
})
const spar = mat(0x2b1e31, 0.11, 0.46)
const belly = plush(0xb99a8f)
const mantle = plush(0x574455)
const earSkin = mat(0xc17878, 0.01, 0.79)
export function flyingFox(a, i) {
  const g = group(a),
    body = group(g)
  oval(body, 0, -0.023, 0, 0.086, 0.135, 0.082, mantle)
  oval(body, 0, -0.031, -0.048, 0.064, 0.105, 0.048, belly)
  oval(body, 0, 0.074, -0.047, 0.103, 0.09, 0.083, mantle)
  oval(body, 0, 0.056, -0.121, 0.049, 0.037, 0.036, belly)
  oval(body, 0, 0.069, -0.153, 0.023, 0.016, 0.009, M.ink)
  const wings = [-1, 1].map((s) => {
    const ear = group(body, 0.069 * s, 0.117, -0.036)
    ear.rotation.z = -s * 0.37
    sheet(
      ear,
      6,
      7,
      (u, v) => [
        (u - 0.5) * 0.095 * (1 - v * v),
        0.142 * v,
        0.021 * Math.sin(4 * v) - 0.033 * (2 * u - 1) ** 2,
      ],
      wingSkin,
    )
    oval(ear, 0, 0.043, -0.015, 0.028, 0.057, 0.017, earSkin)
    oval(body, 0.048 * s, 0.089, -0.117, 0.018, 0.022, 0.012, M.glass)
    oval(body, 0.048 * s - 0.004, 0.096, -0.127, 0.006, 0.006, 0.006, M.light)
    rod(body, [s * 0.015, -0.08, 0], [s * 0.092, -0.159, 0.021], 0.014, spar, 0.008)
    const wing = group(g, s * 0.046, 0.023, 0)
    // Tensioned membrane fans from the wrist to four separate fingers.
    const points = [
      [0.023, -0.161],
      [0.131, -0.111],
      [0.253, -0.062],
      [0.389, 0.004],
      [0.497, 0.116],
    ]
    const wrist = [0.185, 0.213, 0.023]
    for (let k = 0; k < 4; k++) {
      const edge = (u, v) => {
        const x = points[k][0] * (1 - u) + points[k + 1][0] * u
        const y = points[k][1] * (1 - u) + points[k + 1][1] * u + 0.052 * Math.sin(u * PI)
        return [
          s * (x * v + wrist[0] * (1 - v)),
          y * v + wrist[1] * (1 - v),
          wrist[2] + v * (0.04 - 0.002 * u) + Math.sin(v * PI) * (0.029 + 0.021 * Math.sin(u * PI)),
        ]
      }
      sheet(wing, 6, 5, edge, wingSkin)
      tube(wing, [edge(0, 0), edge(0, 0.5), edge(0, 1)], 0.007, spar, 6)
      if (k === 3) tube(wing, [edge(1, 0), edge(1, 0.47), edge(1, 1)], 0.011, spar, 8)
    }
    const elbow = [s * 0.074, 0.053, 0.005]
    sheet(
      wing,
      6,
      6,
      (u, v) => [
        s * (0.023 * v + (1 - v) * 0.185 * u),
        -0.161 * v + (1 - v) * (0.213 * u - 0.052 * Math.sin(PI * u)),
        0.06 * v + 0.024 * u,
      ],
      wingSkin,
    )
    tube(wing, [[0, 0, 0], elbow, [s * 0.185, 0.213, 0.023]], 0.012, spar, 8)
    rod(wing, [s * 0.185, 0.209, 0.023], [s * 0.193, 0.251, -0.022], 0.011, spar, 0.001)
    return bake(wing)
  })
  bake(body)
  g.scale.setScalar(0.85 + 0.103 * Math.sin(i))
  return { g, wings }
}
