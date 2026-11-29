// Materials and fabrication primitives shared by robot designs.
import * as T from '../vendor/three.module.js'
export const colors = {
  ivory: '#bfc6c8',
  trim: '#39495c',
  graphite: '#253237',
  rubber: '#263237',
  tread: '#394449',
  steel: '#a7b6b5',
  darkSteel: '#637878',
  cyan: '#78cfff',
  amber: '#ff8c38'
}
export const finishes = {
  porcelain: [0.41, 0.32, 0],
  lacquer: [0.31, 0.36, 0],
  metal: [0.29, 0.68, 0],
  soft: [0.83, 0.02, 0],
  glass: [0.13, 0.26, 0],
  lit: [0.32, 0.06, 0.9]
}
const { metal, soft, porcelain } = finishes
// Extruded sheet metal with a small rolled lip.
function badge(p, key, outline, thickness, at, tint, finish, rotation = [0, 0, 0], scale = [1, 1, 1]) {
  const g = p.template('badge ' + key, () => {
    const shape = new T.Shape()
    outline.forEach(([x, y], i) => (i === 0 ? shape.moveTo(x, y) : shape.lineTo(x, y)))
    shape.closePath()
    return new T.ExtrudeGeometry(shape, {
      depth: thickness,
      bevelEnabled: true,
      bevelThickness: 0.005,
      bevelSize: 0.005,
      bevelSegments: 1,
      curveSegments: 3
    })
  })
  p.add(g, tint, finish, at, scale, rotation)
}

// A closed, folded sheet-metal shell with eight clipped corners. The front
// and rear heights are independent so each chassis has a real raked roof.
export function armorCowl(p, key, at, width, depth, bottom, front, rear, cut, tint, finish) {
  const geometry = p.template('folded ' + key, () => {
    const x = width * 0.5,
      z = depth * 0.5,
      c = Math.min(cut, x * 0.8, z * 0.8)
    const edge = [
      [-x + c, z],
      [x - c, z],
      [x, z - c],
      [x, -z + c],
      [x - c, -z],
      [-x + c, -z],
      [-x, -z + c],
      [-x, z - c]
    ]
    const verts = [],
      indices = []
    for (let ring = 0; ring < 4; ring++)
      for (const [xx, zz] of edge) {
        const scale = [0.9, 1, 1, 0.9][ring],
          top = front + (rear - front) * (0.5 - zz / depth)
        const bevel = Math.min(0.041, (top - bottom) * 0.22)
        verts.push(xx * scale, [bottom, bottom + bevel, top - bevel, top][ring], zz * scale)
      }
    for (let ring = 0; ring < 3; ring++)
      for (let i = 0; i < 8; i++) {
        const a = ring * 8 + i,
          b = ring * 8 + ((i + 1) % 8)
        indices.push(a, b, b + 8, a, b + 8, a + 8)
      }
    for (let i = 1; i < 7; i++) indices.push(0, i + 1, i, 24, 24 + i, 25 + i)
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(verts, 3))
    geo.setIndex(indices)
    const flat = geo.toNonIndexed()
    flat.computeVertexNormals()
    // Mark the outside of the upper and lower rolled lips. The centers of
    // the roof, side panels and underside retain their unbroken powder coat.
    flat.userData.fold = Uint8Array.from(indices, (i, vertex) => {
      const band = Math.floor(vertex / 48),
        ring = Math.floor(i / 8)
      return (band === 0 && ring === 1) || (band === 2 && ring === 2) ? 255 : 0
    })
    geo.dispose()
    return flat
  })
  p.add(geometry, tint, finish, at)
}

export function facePlate(p, key, outline, at, depth, tint, finish = metal, rotation = [0, 0, 0]) {
  badge(p, key, outline, depth, at, tint, finish, rotation)
}

export function mountParts(p, at, build, scale = [1, 1, 1]) {
  const first = p.pieces.length
  build()
  const m = new T.Matrix4().makeScale(...scale).setPosition(...at)
  for (let i = first; i < p.pieces.length; i++) p.pieces[i].matrix.premultiply(m)
}

export const alloy = '#a9b9bc',
  bright = '#d1d9d6',
  gun = '#48545b',
  black = '#222b30',
  copper = '#b58a65',
  oil = '#303a42'
export const tau = Math.PI * 2
export const lerp = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t)
export function hose(p, points, r = 0.022) {
  const g = p.template(
    'rig hose ' + JSON.stringify([points, r]),
    () =>
      new T.TubeGeometry(
        new T.CatmullRomCurve3(points.map((x) => new T.Vector3(...x))),
        p.compact ? 10 : 17,
        r,
        p.compact ? 5 : 8,
        false
      )
  )
  p.add(g, black, soft, [0, 0, 0])
}
export function rivet(p, x, y, z, r = 0.019) {
  p.cylinder([x, y, z], r, 0.017, gun, 'z', metal, 8)
  p.cylinder([x, y, z + 0.011], r * 0.6, 0.008, bright, 'z', metal, 6)
}
// A shallow convex folded plate: facets rise from the tapered bottom to a
// ridge near the brow. Its front, cut bevel and dark backing are separate.
export function shield(p, key, outline, at, depth, peak, color, finish = porcelain, stripeSide = 0) {
  const g = p.template('rig panel ' + key + JSON.stringify([outline, depth, peak]), () => {
    const vertices = [],
      inds = [],
      count = outline.length
    for (const z of [-depth, -0.012, 0])
      for (const [x, y] of outline) {
        const lip = z === -depth ? 0.85 : z === 0 ? 0.925 : 1
        vertices.push(x * lip, y * lip, z)
      }
    vertices.push(...peak)
    const center = new T.Vector2()
    for (const v of outline) center.add(new T.Vector2(...v))
    center.divideScalar(count)
    const sides =
      outline.reduce((sum, a, i) => {
        const b = outline[(i + 1) % count]
        return sum + a[0] * b[1] - b[0] * a[1]
      }, 0) > 0
    function tri(a, b, c) {
      if (sides) inds.push(a, b, c)
      else inds.push(a, c, b)
    }
    for (let i = 0; i < count; i++) {
      const j = (i + 1) % count
      tri(2 * count + i, 2 * count + j, 3 * count)
      for (let ring = 0; ring < 2; ring++) {
        const n = ring * count
        tri(n + i, n + j, n + count + i)
        tri(n + j, n + count + j, n + count + i)
      }
    }
    for (let i = 1; i < count - 1; i++) tri(0, i + 1, i)
    const indexed = new T.BufferGeometry()
    indexed.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
    indexed.setIndex(inds)
    const flat = indexed.toNonIndexed()
    flat.computeVertexNormals()
    // The outer lip is where a pressed plate rubs against the boards.
    // Preserve this edge even though every face has its own flat normal.
    flat.userData.fold = Uint8Array.from(inds, (i) => (i >= count && i < 2 * count ? 255 : 0))
    indexed.dispose()
    return flat
  })
  p.add(g, color, finish, at)
  if (stripeSide) {
    const stripe = p.template('pressed stripe ' + key, () => stripeGeometry(outline, peak, stripeSide))
    p.add(stripe, '#e2e4dc', porcelain, at)
  }
}
export function ram(p, a, b, r, tint = gun) {
  p.rod(a, b, r * 0.57, bright, metal, 12)
  p.rod(a, lerp(a, b, 0.51), r, tint, metal, 16)
  p.rod(lerp(a, b, 0.39), lerp(a, b, 0.46), r * 1.06, oil, soft, 12)
  p.rod(lerp(a, b, 0.47), lerp(a, b, 0.56), r * 1.09, alloy, metal, 12)
  p.rod(lerp(a, b, 0.82), lerp(a, b, 0.91), r * 0.72, copper, metal, 12)
}
// Clip a printed line to each fold so it follows the steel even edge-on.
function clipStripe(polygon, distance) {
  const clipped = []
  for (let i = 0; i < polygon.length; i++) {
    const a = polygon[i],
      b = polygon[(i + 1) % polygon.length]
    const da = distance(a),
      db = distance(b)
    if (da >= 0) clipped.push(a)
    if (da < 0 !== db < 0) clipped.push(lerp(a, b, da / (da - db)))
  }
  return clipped
}

function stripeGeometry(outline, peak, side) {
  const rim = outline.map(([x, y]) => [x * 0.925, y * 0.925, 0])
  const width = Math.max(...rim.map(([x]) => Math.abs(x)))
  const height = Math.max(...rim.map(([, y]) => Math.abs(y)))
  const vertices = []
  const across = ([x]) => (side * x) / width
  for (let i = 0; i < rim.length; i++) {
    const a = rim[i],
      b = rim[(i + 1) % rim.length]
    const front = (b[0] - a[0]) * (peak[1] - a[1]) > (b[1] - a[1]) * (peak[0] - a[0]) ? [a, b, peak] : [b, a, peak]
    // An angled inner stripe meets a level band toward the outside of the
    // shoulder. Each line has a short unpainted margin at its ends.
    for (const [start, end, slope] of [
      [-0.85, 0.12, 0.48],
      [0.12, 0.88, 0]
    ]) {
      let facet = clipStripe(front, (v) => across(v) - start)
      facet = clipStripe(facet, (v) => end - across(v))
      const above = (v) => v[1] / height - slope * (across(v) - 0.12)
      for (const [bottom, top] of [
        [0.04, 0.25],
        [-0.2, -0.12]
      ]) {
        const band = clipStripe(
          clipStripe(facet, (v) => above(v) - bottom),
          (v) => top - above(v)
        )
        for (let j = 1; j + 1 < band.length; j++)
          for (const [x, y, z] of [band[0], band[j], band[j + 1]]) vertices.push(x, y, z + 0.001)
      }
    }
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geometry.computeVertexNormals()
  return geometry
}
export function ringSection(p, key, rOut, rIn, low, high, start, end, tint, finish) {
  const g = p.template('turntable ' + key + JSON.stringify([rOut, rIn, low, high, start, end]), () => {
    const pos = [],
      idx = [],
      seg = Math.max(3, Math.round((end - start) / (p.compact ? 0.24 : 0.15)))
    for (let j = 0; j <= seg; j++) {
      const a = start + ((end - start) * j) / seg,
        x = Math.sin(a),
        z = Math.cos(a)
      for (const [r, y] of [
        [rIn, low],
        [rOut - 0.018, low],
        [rOut, low + 0.019],
        [rOut, high - 0.014],
        [rOut - 0.024, high],
        [rIn + 0.014, high],
        [rIn, high - 0.014]
      ])
        pos.push(r * x, y, r * z)
    }
    for (let j = 0; j < seg; j++)
      for (let k = 0; k < 7; k++) {
        const a = 7 * j + k,
          b = 7 * j + ((k + 1) % 7)
        idx.push(a, a + 7, b, b, a + 7, b + 7)
      }
    for (let k = 1; k < 6; k++) {
      idx.push(0, k, k + 1, seg * 7, seg * 7 + k + 1, seg * 7 + k)
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    g.setIndex(idx)
    const flat = g.toNonIndexed()
    flat.computeVertexNormals()
    g.dispose()
    return flat
  })
  p.add(g, tint, finish, [0, 0, 0])
}
export function spring(p, a, b, r, turns = 4.7, finishColor = bright) {
  const start = new T.Vector3(...a),
    axis = new T.Vector3(...b).sub(start),
    length = axis.length()
  axis.normalize()
  const u = new T.Vector3().crossVectors(axis, new T.Vector3(1, 0, 0)).normalize(),
    v = new T.Vector3().crossVectors(axis, u)
  const pts = [],
    n = p.compact ? 40 : 62
  for (let i = 0; i <= n; i++) {
    const t = i / n
    pts.push(
      start
        .clone()
        .addScaledVector(axis, t * length)
        .addScaledVector(u, r * Math.cos(t * tau * turns))
        .addScaledVector(v, r * Math.sin(t * tau * turns))
    )
  }
  const key = 'rig coil ' + [...a, ...b, r, turns].join(',')
  p.add(
    p.template(key, () => new T.TubeGeometry(new T.CatmullRomCurve3(pts), n, 0.012, p.compact ? 4 : 6, false)),
    finishColor,
    metal,
    [0, 0, 0]
  )
}
