import * as T from '../robot-rally/vendor/three.module.js'

export { T }
export const PI = Math.PI
export const studioFloorY = -0.077
export const V = (x, y, z) => new T.Vector3(x, y, z)
export function mat(color, metalness = 0, roughness = 0.55, extra = {}) {
  return new T.MeshStandardMaterial({ color, metalness, roughness, ...extra })
}
export const M = {
  white: mat(0xe8e7db, 0.48, 0.29),
  pearl: mat(0xc4c7bd, 0.64, 0.34),
  ceramic: mat(0xf4f3e9, 0.31, 0.28),
  dark: mat(0x242c30, 0.77, 0.31),
  joint: mat(0x13191a, 0.48, 0.37),
  rubber: mat(0x202527, 0.04, 0.85),
  steel: mat(0xa8b3b0, 0.94, 0.24),
  gun: mat(0x505c60, 0.86, 0.29),
  brass: mat(0xc4975e, 0.77, 0.31),
  orange: mat(0xf76a31, 0.34, 0.37),
  gold: mat(0xd79d45, 0.57, 0.37),
  teal: mat(0x5baba8, 0.48, 0.35),
  red: mat(0xca4837, 0.48, 0.29),
  ink: mat(0x293139, 0.22, 0.58),
  glass: mat(0x102932, 0.84, 0.1),
  cyan: mat(0x8ce8ed, 0.33, 0.15, { emissive: 0x2a9aaf, emissiveIntensity: 0.62 }),
  light: mat(0xfdf2d8, 0.12, 0.22, { emissive: 0xffdf98, emissiveIntensity: 0.5 }),
}
// Fine variations in the lacquer catch the studio boxes in close-ups.
function lacquerFinish() {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const ctx = c.getContext('2d'),
    pixels = ctx.createImageData(256, 256)
  let seed = 1741
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  for (let i = 0; i < pixels.data.length; i += 4) {
    const v = 196 + Math.floor(random() * 28)
    pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = v
    pixels.data[i + 3] = 255
  }
  ctx.putImageData(pixels, 0, 0)
  ctx.lineWidth = 0.7
  for (let i = 0; i < 52; i++) {
    const x = random() * 256,
      y = random() * 256
    ctx.strokeStyle = i % 3 ? '#dcdcdc' : '#a5a5a5'
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x + 2 + random() * 17, y + random() * 3)
    ctx.stroke()
  }
  const tex = new T.CanvasTexture(c)
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  return tex
}
const lacquer = lacquerFinish()
for (const m of [
  M.white,
  M.pearl,
  M.ceramic,
  M.gun,
  M.steel,
  M.teal,
  M.orange,
  M.red,
  M.brass,
  M.gold,
  M.ink,
  M.rubber,
  M.dark,
])
  m.roughnessMap = lacquer
// Different finishes under the same light, even on small flat panels.
for (const m of [M.brass, M.steel, M.gun, M.rubber]) {
  m.bumpMap = lacquer
  m.bumpScale = m === M.rubber ? 0.008 : 0.0026
}
const cache = new Map()
function geometry(key, create) {
  if (!cache.has(key)) cache.set(key, create())
  return cache.get(key)
}
export function group(parent, x = 0, y = 0, z = 0) {
  const g = new T.Group()
  g.position.set(x, y, z)
  parent?.add(g)
  return g
}
export function mesh(parent, geometry, material, x = 0, y = 0, z = 0) {
  const o = new T.Mesh(geometry, material)
  o.position.set(x, y, z)
  o.castShadow = o.receiveShadow = true
  parent.add(o)
  return o
}
export function box(p, x, y, z, w, h, d, m) {
  const o = mesh(
    p,
    geometry('box', () => new T.BoxGeometry()),
    m,
    x,
    y,
    z,
  )
  o.scale.set(w, h, d)
  return o
}
export function oval(p, x, y, z, rx, ry, rz, m) {
  const o = mesh(
    p,
    geometry('sphere', () => new T.SphereGeometry(1, 32, 20)),
    m,
    x,
    y,
    z,
  )
  o.scale.set(rx, ry, rz)
  return o
}
export function cyl(p, x, y, z, rt, rb, h, m, n = 32) {
  return mesh(
    p,
    geometry('c' + [rt, rb, h, n], () => new T.CylinderGeometry(rt, rb, h, n)),
    m,
    x,
    y,
    z,
  )
}
export function axle(p, x, y, z, r, len, m, axis = 'x', n = 32) {
  const o = cyl(p, x, y, z, r, r, len, m, n)
  if (axis === 'x') o.rotation.z = PI / 2
  if (axis === 'z') o.rotation.x = PI / 2
  return o
}
export function torus(p, x, y, z, r, tube, m, axis = 'z') {
  const o = mesh(
    p,
    geometry('t' + [r, tube], () => new T.TorusGeometry(r, tube, 8, 40)),
    m,
    x,
    y,
    z,
  )
  if (axis === 'x') o.rotation.y = PI / 2
  if (axis === 'y') o.rotation.x = PI / 2
  return o
}
// A rounded footprint extruded vertically, with actual bevels to catch the studio lights.
export function plate(p, x, y, z, w, h, d, r, m, b = Math.min(0.035, h * 0.16)) {
  const geo = geometry('p' + [w, h, d, r, b], () => {
    const s = new T.Shape(),
      a = w / 2 - b,
      e = d / 2 - b
    const q = Math.min(r, a * 0.9, e * 0.9)
    s.moveTo(-a + q, -e)
    s.lineTo(a - q, -e)
    s.quadraticCurveTo(a, -e, a, -e + q)
    s.lineTo(a, e - q)
    s.quadraticCurveTo(a, e, a - q, e)
    s.lineTo(-a + q, e)
    s.quadraticCurveTo(-a, e, -a, e - q)
    s.lineTo(-a, -e + q)
    s.quadraticCurveTo(-a, -e, -a + q, -e)
    const g = new T.ExtrudeGeometry(s, {
      depth: h - 2 * b,
      bevelEnabled: true,
      bevelThickness: b,
      bevelSize: b,
      bevelSegments: 2,
      curveSegments: 5,
    })
    g.rotateX(-PI / 2)
    g.translate(0, -h / 2 + b, 0)
    return g
  })
  return mesh(p, geo, m, x, y, z)
}
export function tube(p, points, r, m, n = 24) {
  const c = new T.CatmullRomCurve3(points.map((a) => V(...a)))
  const piece = mesh(p, new T.TubeGeometry(c, n, r, 7, false), m)
  piece.userData.ownGeometry = true
  return piece
}
export function rod(p, a, b, r, m, r2 = r) {
  const start = V(...a),
    end = V(...b),
    dir = end.clone().sub(start)
  const mid = start.add(end).multiplyScalar(0.5)
  const o = cyl(p, mid.x, mid.y, mid.z, r2, r, dir.length(), m, 12)
  o.quaternion.setFromUnitVectors(V(0, 1, 0), dir.normalize())
  return o
}
export function print(p, txt, x, y, z, w, h, color = '#e5e7de', bg = null, flat = false) {
  const key = 'label' + [txt, color, bg, w / h]
  let material = cache.get(key)
  if (!material) {
    const c = document.createElement('canvas')
    c.width = 640
    c.height = Math.min(640, Math.max(64, Math.round((640 * h) / w)))
    const ctx = c.getContext('2d')
    if (bg) {
      ctx.fillStyle = bg
      ctx.fillRect(0, 0, c.width, c.height)
    }
    ctx.fillStyle = color
    ctx.font = 'bold ' + Math.floor(c.height * 0.8) + 'px Arial'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(txt, c.width / 2, c.height * 0.54, c.width * 0.96)
    const map = new T.CanvasTexture(c)
    map.colorSpace = T.SRGBColorSpace
    material = new T.MeshBasicMaterial({
      map,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    })
    cache.set(key, material)
  }
  const o = mesh(p, new T.PlaneGeometry(w, h), material, x, y, z)
  o.castShadow = false
  if (flat) o.rotation.x = -PI / 2
  return o
}
// Bake rigid components by material; joints and effects retain independent transforms.
export function bake(root) {
  root.updateWorldMatrix(true, true)
  const inverse = root.matrixWorld.clone().invert(),
    batches = new Map()
  root.traverse((o) => {
    if (!o.isMesh) return
    const g = o.geometry,
      m = o.material
    if (!batches.has(m)) batches.set(m, { pos: [], norm: [], uv: [], idx: [] })
    const data = batches.get(m),
      offset = data.pos.length / 3
    const matrix = new T.Matrix4().multiplyMatrices(inverse, o.matrixWorld),
      normal = new T.Matrix3().getNormalMatrix(matrix),
      v = V()
    for (let i = 0; i < g.attributes.position.count; i++) {
      v.fromBufferAttribute(g.attributes.position, i).applyMatrix4(matrix)
      data.pos.push(v.x, v.y, v.z)
      v.fromBufferAttribute(g.attributes.normal, i).applyNormalMatrix(normal)
      data.norm.push(v.x, v.y, v.z)
      data.uv.push(g.attributes.uv?.getX(i) || 0, g.attributes.uv?.getY(i) || 0)
    }
    const idx = g.index
    for (let i = 0; i < (idx ? idx.count : g.attributes.position.count); i++)
      data.idx.push(offset + (idx ? idx.getX(i) : i))
  })
  root.clear()
  for (const [m, d] of batches) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(d.pos, 3))
    g.setAttribute('normal', new T.Float32BufferAttribute(d.norm, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(d.uv, 2))
    g.setIndex(d.idx)
    const o = mesh(root, g, m)
    o.userData.rigidBatch = true
    o.castShadow = !m.transparent
  }
  return root
}
export function studioEnvironment(renderer) {
  const w = 256,
    h = 128,
    data = new Float32Array(w * h * 4)
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const u = i / w,
        v = j / h
      let l = 0.22 + 0.22 * v
      if (v > 0.48 && v < 0.88 && ((u > 0.07 && u < 0.23) || (u > 0.57 && u < 0.69))) l = 3.8
      if (v > 0.63 && v < 0.9 && u > 0.84 && u < 0.98) l = 2.7
      if (v > 0.94) l = 1.8
      data.set([l * 0.99, l, l * 1.035, 1], (j * w + i) * 4)
    }
  const env = new T.DataTexture(data, w, h, T.RGBAFormat, T.FloatType)
  env.mapping = T.EquirectangularReflectionMapping
  env.needsUpdate = true
  const pmrem = new T.PMREMGenerator(renderer)
  const target = pmrem.fromEquirectangular(env)
  env.dispose()
  pmrem.dispose()
  return target
}
export function lights(scene, shadow = false) {
  scene.add(new T.HemisphereLight(0xe9f2ff, 0xa6947a, 1.12))
  const sun = new T.DirectionalLight(0xfff2dd, 2.05)
  sun.position.set(-9, 18, 9)
  sun.castShadow = shadow
  if (shadow) {
    Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15, near: 0.1, far: 55 })
    sun.shadow.mapSize.set(1024, 1024)
    sun.shadow.bias = -0.00035
    sun.shadow.normalBias = 0.018
  }
  scene.add(sun)
  const rim = new T.DirectionalLight(0xd0e9ff, 1.12)
  rim.position.set(8, 5, -7)
  scene.add(rim)
}
