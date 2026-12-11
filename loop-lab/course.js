import {
  T,
  PI,
  V,
  M,
  group,
  mesh,
  box,
  cyl,
  oval,
  plate,
  rod,
  torus,
  print,
  bake,
  mat,
} from './model-kit.js'
import { buildGear } from './gear.js'
import { makeTrack, deckY } from './track.mjs'
import { bagName } from './rules.mjs'
const edge = mat(0xe2dfd3, 0.45, 0.4),
  base = mat(0xd1cdbf, 0.43, 0.42)
const graphite = mat(0x383c3a, 0.58, 0.41)
function treadMaterial() {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const ctx = c.getContext('2d')
  ctx.fillStyle = '#85837d'
  ctx.fillRect(0, 0, 128, 128)
  // A repeating cast-rubber tread, with raised lozenges and a fine stipple.
  for (let y = -8; y < 138; y += 12)
    for (let x = -12; x < 140; x += 15) {
      const xx = x + ((y + 8) % 24 === 0 ? 0 : 7.5)
      ctx.fillStyle = '#74756f'
      ctx.beginPath()
      ctx.moveTo(xx - 4, y)
      ctx.lineTo(xx, y - 3)
      ctx.lineTo(xx + 4, y)
      ctx.lineTo(xx, y + 3)
      ctx.closePath()
      ctx.fill()
      ctx.fillStyle = '#96948c'
      ctx.fillRect(xx - 2, y + 2, 4, 1)
    }
  const map = new T.CanvasTexture(c)
  map.colorSpace = T.SRGBColorSpace
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.anisotropy = 4
  return mat(0xaeb1aa, 0.13, 0.84, { map, bumpMap: map, bumpScale: 0.012 })
}
const surface = treadMaterial()
const aqua = mat(0x4fbcc3, 0.52, 0.19),
  whitewater = mat(0x9ee1df, 0.3, 0.24)
const hot = mat(0xff7740, 0.08, 0.34, { emissive: 0xff521e, emissiveIntensity: 0.6 }),
  yellow = mat(0xffce68, 0.04, 0.44, { emissive: 0xffa134, emissiveIntensity: 0.7 })
const alternateTread = mat(0x788988, 0.13, 0.77, { map: surface.map })
const arrowPaint = mat(0xf29432, 0.16, 0.52)
function buildRoadKit(track, passive = false) {
  const { point, heightAt } = track
  function strip(p, start, end, left, right, offLeft, offRight, material) {
    const n = Math.max(1, Math.ceil((end - start) / 0.18)),
      pos = [],
      uv = [],
      idx = []
    for (let i = 0; i <= n; i++) {
      const d = start + ((end - start) * i) / n,
        [x, z, dx, dz] = point(d),
        y = heightAt(d)
      for (const [w, h] of [
        [left, offLeft],
        [right, offRight],
      ]) {
        pos.push(x - dz * w, y + h, z + dx * w)
        uv.push(d * 1.12, w * 1.12)
      }
    }
    for (let i = 0; i < n; i++) {
      const j = i * 2
      idx.push(j, j + 1, j + 2, j + 1, j + 3, j + 2)
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    g.setIndex(idx)
    g.computeVertexNormals()
    mesh(p, g, material)
  }
  function frame(p, d, tilt = false) {
    const [x, z, dx, dz] = point(d)
    const g = group(p, x, heightAt(d), z)
    g.rotation.order = 'YXZ'
    g.rotation.y = Math.atan2(dx, dz)
    if (tilt) g.rotation.x = -Math.atan((heightAt(d + 0.03) - heightAt(d - 0.03)) / 0.06)
    return g
  }

  function arrow(p, d) {
    const g = frame(p, d, true)
    for (const step of [-0.1, 0.12])
      for (const side of [-1, 1]) {
        const bar = box(
          g,
          side * 0.088,
          0.016,
          step,
          0.095,
          0.014,
          0.265,
          passive ? M.teal : arrowPaint,
        )
        bar.rotation.y = -side * 0.86
      }
  }
  function foot(p, d) {
    const o = frame(p, d),
      h = heightAt(d)
    for (const s of [-1, 1]) {
      const x = s * 0.71
      plate(o, x, -h + 0.064, 0, 0.59, 0.128, 0.64, 0.11, M.gun)
      plate(o, x, -h + 0.155, 0, 0.45, 0.098, 0.49, 0.072, M.pearl)
      plate(o, x, (-h + 0.2 - 0.22) / 2, 0, 0.255, h - 0.42, 0.322, 0.06, M.gun)
      cyl(o, x, -h * 0.5, 0, 0.1, 0.12, h * 0.55, M.steel)
      box(o, x + s * 0.148, -h * 0.5, 0, 0.055, Math.min(0.53, h * 0.43), 0.115, M.gold)
      plate(o, x, -0.255, 0, 0.47, 0.195, 0.51, 0.065, base)
    }
  }
  function road(p, start, end) {
    const count = Math.max(1, Math.round((end - start) / 1.6))
    for (let i = 0; i < count; i++) {
      const s = start + ((end - start) * i) / count + 0.01,
        e = start + ((end - start) * (i + 1)) / count - 0.01
      strip(p, s, e, -0.875, 0.875, 0, 0, passive ? alternateTread : surface)
      for (const side of [-1, 1]) {
        // Bevelled ivory shoulders wrap over graphite undercuts on each modular section.
        const profile = [
          [0.876, -0.008],
          [0.9, 0.03],
          [1.074, 0.03],
          [1.117, -0.013],
          [1.117, -0.294],
          [1.056, -0.37],
          [1.012, -0.382],
          [1.012, -0.509],
        ]
        for (let k = 0; k < profile.length - 1; k++) {
          let [[w0, y0], [w1, y1]] = [profile[k], profile[k + 1]]
          if (side < 0) {
            ;[w0, w1] = [w1, w0]
            ;[y0, y1] = [y1, y0]
          }
          strip(p, s, e, side * w0, side * w1, y0, y1, k > 4 ? graphite : k === 4 ? base : edge)
        }
      }
      const f = frame(p, (s + e) / 2, true)
      for (const side of [-1, 1]) {
        for (const offset of [-0.35, 0.35]) {
          const bolt = cyl(f, side * 0.813, 0.007, (e - s) * offset, 0.035, 0.035, 0.016, M.gun, 12)
          cyl(f, bolt.position.x, 0.018, bolt.position.z, 0.014, 0.014, 0.003, M.rubber, 6)
        }
        const body = box(f, side * 1.108, -0.194, 0, 0.054, 0.108, Math.min(0.61, (e - s) * 0.5), M.gun)
        if (i % 3 === 0) box(f, side * 1.138, -0.184, 0, 0.015, 0.05, body.scale.z * 0.65, M.gold)
      }
    }
    // The end castings are visible from below on the raised section.
    for (const d of [start + 0.012, end - 0.012]) {
      const cap = frame(p, d, true)
      plate(cap, 0, -0.218, 0, 2.17, 0.42, 0.055, 0.024, base, 0.007)
      box(cap, 0, -0.264, 0, 1.64, 0.17, 0.061, graphite)
    }
    for (let d = start + 0.72; d < end - 0.25; d += 3.2) arrow(p, d)
  }
  return { frame, road, foot }
}
function hazardStripe(g, z) {
  box(g, 0, 0.014, z, 1.98, 0.026, 0.165, M.ink)
  for (let j = -4; j <= 4; j++)
    box(g, j * 0.216, 0.03, z, 0.11, 0.009, 0.132, M.gold).rotation.y = -0.39
}
function fireShape() {
  const v = [],
    idx = [],
    ring = 10,
    levels = [
      [0, 0.17, 0],
      [0.16, 0.23, 0],
      [0.4, 0.17, 0.06],
      [0.63, 0.096, 0.01],
      [0.92, 0.008, -0.08],
    ]
  levels.forEach(([y, r, x], j) => {
    for (let i = 0; i < ring; i++) {
      const a = (i * 2 * PI) / ring
      v.push(x + Math.cos(a) * r, y, Math.sin(a) * r * 0.83)
      if (j) {
        const k = (j - 1) * ring + i,
          l = (j - 1) * ring + ((i + 1) % ring)
        idx.push(k, k + ring, l, l, k + ring, l + ring)
      }
    }
  })
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(v, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}
const flameGeometry = fireShape()
function buildStation(fixed, moving, kit, stop, level) {
  const { kind, center, half: h } = stop,
    f = kit.frame(fixed, center),
    anim = kit.frame(moving, center)
  const flames = [],
    waves = [],
    fans = [],
    tiles = []
  let door, beacon, socket, dockedCell
  for (const side of [-1, 1]) hazardStripe(f, side * (h + 0.075))
  if (level.capacities.length > 1) {
    const sign = group(f, -1.21, 0.27, -h + 0.13)
    cyl(sign, 0, -0.12, 0, 0.038, 0.055, 0.3, M.gun)
    plate(sign, 0, 0.12, 0, 0.35, 0.31, 0.115, 0.045, stop.bag ? M.teal : M.orange)
    for (const face of [-1, 1])
      print(sign, bagName(stop.bag), 0, 0.126, face * 0.061, 0.24, 0.23, '#17252a').rotation.y =
        face === 1 ? 0 : PI
  }
  if (kind === 'rope') {
    box(f, 0, -0.13, 0, 2.02, 0.25, 2 * h, surface)
    for (const s of [-1, 1]) {
      plate(f, s * 0.93, 0.78, 0, 0.2, 1.6, 0.47, 0.053, M.gun)
      plate(f, s * 0.93, 1.58, 0, 0.22, 0.12, 0.5, 0.05, M.orange)
      rod(f, [s * 0.91, 0.06, -0.62], [s * 0.91, 1.0, -0.15], 0.067, M.steel)
    }
    plate(f, 0, 0.78, 0, 1.77, 1.52, 0.26, 0.04, graphite)
    for (const face of [-1, 1]) {
      for (let j = 0; j < 5; j++)
        box(f, 0, 0.21 + j * 0.28, face * 0.148, 1.7, 0.21, 0.04, j % 2 ? M.pearl : edge)
      for (let j = 0; j < 7; j++)
        box(f, -0.72 + j * 0.24, 1.48, face * 0.155, 0.132, 0.13, 0.036, M.gold).rotation.z = -0.43
    }
    for (let j = 0; j < 4; j++)
      box(f, (j % 2 ? 1 : -1) * 0.31, 0.27 + j * 0.31, -0.214, 0.29, 0.072, 0.13, M.orange).rotation.z =
        j % 2 ? 0.14 : -0.14
    box(f, 0, 1.58, 0, 2.05, 0.08, 0.32, M.steel)
  }
  if (kind === 'jet') {
    // Open air underneath the launch. A narrow outboard cable tray joins the two ends.
    plate(f, 1.045, -deckY + 0.105, 0, 0.15, 0.14, 2 * h + 0.12, 0.048, base)
    for (const side of [-1, 1]) {
      const z = side * (h + 0.075)
      plate(f, 0, -0.26, z, 2.22, 0.49, 0.22, 0.08, base)
      box(f, 0, -0.25, z - side * 0.114, 1.44, 0.19, 0.033, M.gun)
      for (const x of [-0.93, 0.93]) {
        plate(f, x, -0.18, z - side * 0.132, 0.23, 0.134, 0.043, 0.024, M.gun)
        box(f, x, -0.18, z - side * 0.155, 0.133, 0.066, 0.014, M.gold)
      }
    }
  }
  if (kind === 'board') {
    plate(f, 0, -0.224, 0, 2.1, 0.1, 2 * h + 0.045, 0.15, M.teal)
    plate(f, 0, -0.131, 0, 2.02, 0.079, 2 * h, 0.13, aqua)
    for (const s of [-1, 1]) {
      plate(f, s * 1.051, -0.098, 0, 0.137, 0.31, 2 * h, 0.045, base)
      for (const z of [-h + 0.16, h - 0.16]) {
        plate(f, s * 1.061, 0.092, z, 0.16, 0.12, 0.23, 0.04, M.gun)
        box(f, s * 1.061, 0.16, z, 0.104, 0.022, 0.116, M.gold)
      }
    }
    for (let j = 0; j < 10; j++) {
      const x = Math.sin(j * 34) * 0.56,
        z = -1.38 + (j + 0.2) * 0.271
      const w = oval(anim, x, -0.083, z, 0.22 + (j % 4) * 0.041, 0.006, 0.016, whitewater)
      waves.push(w)
    }
  }
  if (kind === 'foam') {
    box(f, 0, -0.124, 0, 2.02, 0.24, 2 * h, M.joint)
    for (let j = 0; j < 13; j++)
      box(f, 0, 0, -h + 0.09 + (j * (2 * h - 0.16)) / 12, 1.96, 0.073, 0.076, M.gun)
    for (const s of [-1, 1]) box(f, s * 1.012, 0.038, 0, 0.093, 0.095, 2 * h, M.brass)
    const flameGroup = group(anim)
    for (let j = 0; j < 15; j++) {
      const x = Math.sin(j * 12.92) * 0.77,
        z = Math.cos(j * 4.54) * 0.67,
        sy = 0.56 + (j % 5) * 0.12
      const flame = mesh(flameGroup, flameGeometry, hot, x, 0.055, z)
      flame.scale.set(1, sy, 1)
      flame.castShadow = false
      const core = mesh(flameGroup, flameGeometry, yellow, x, 0.047, z + 0.056)
      core.scale.set(0.68, sy * 0.59, 0.65)
      core.castShadow = false
      flames.push({ flame, core, sy, i: j })
    }
  }
  if (kind === 'cell') {
    plate(f, 0, -0.15, 0, 2.1, 0.3, 2 * h, 0.08, base)
    for (const side of [-1, 1]) {
      plate(f, side * 1.0, 1.42, 0, 0.2, 2.84, 0.39, 0.05, M.gun)
      box(f, side * 1.0, 1.62, 0.206, 0.075, 1.03, 0.024, M.teal)
      plate(f, side * 1.0, 0.22, 0, 0.35, 0.43, 0.53, 0.065, M.white)
    }
    plate(f, 0, 2.81, 0, 2.22, 0.24, 0.46, 0.06, M.white)
    box(f, 0, 2.78, -0.242, 1.79, 0.065, 0.022, M.gun)
    door = group(anim)
    plate(door, 0, 1.35, 0, 1.82, 2.56, 0.165, 0.065, M.pearl)
    for (const face of [-1, 1]) {
      for (let i = 0; i < 11; i++) box(door, 0, 0.24 + i * 0.22, face * 0.09, 1.68, 0.024, 0.021, M.gun)
      for (let i = 0; i < 5; i++)
        box(door, -0.61 + i * 0.3, 0.24, face * 0.104, 0.15, 0.16, 0.022, M.gold).rotation.z = -0.42
    }
    plate(f, -0.66, 0.06, -0.61, 0.41, 0.12, 0.48, 0.06, M.gun)
    cyl(f, -0.66, 0.38, -0.61, 0.096, 0.13, 0.67, M.steel)
    plate(f, -0.66, 0.82, -0.61, 0.34, 0.4, 0.37, 0.05, M.dark)
    torus(f, -0.66, 1.023, -0.61, 0.126, 0.017, M.brass, 'y')
    socket = group(anim, -0.66, 0.988, -0.61)
    dockedCell = buildGear('cell')
    socket.add(dockedCell)
    dockedCell.scale.setScalar(0.54)
    beacon = oval(anim, -0.66, 0.85, -0.81, 0.044, 0.044, 0.044, M.gold)
  }
  if (kind === 'boots') {
    plate(f, 0, -0.13, 0, 2.12, 0.25, 2 * h, 0.07, M.gun)
    for (let i = 0; i < 12; i++)
      box(f, 0, 0.009, -h + 0.15 + (i * (2 * h - 0.3)) / 11, 1.91, 0.024, 0.072, M.steel)
    for (const z of [-0.73, 0.73]) {
      const post = group(f, -1.16, 0.92, z)
      plate(post, 0, -0.48, 0, 0.39, 0.94, 0.36, 0.055, M.pearl)
      const housing = mesh(
        post,
        new T.CylinderGeometry(0.525, 0.525, 0.27, 40, 1, true),
        M.gun,
        0,
        0.14,
        0,
      )
      housing.rotation.z = PI / 2
      for (const side of [-1, 1]) {
        torus(post, side * 0.145, 0.14, 0, 0.5, 0.043, M.pearl, 'x')
        torus(post, side * 0.162, 0.14, 0, 0.355, 0.014, M.steel, 'x')
        for (let j = 0; j < 4; j++) {
          const a = (j * PI) / 2 + 0.3
          rod(
            post,
            [side * 0.165, 0.14 + Math.cos(a) * 0.1, Math.sin(a) * 0.1],
            [side * 0.166, 0.14 + Math.cos(a) * 0.475, Math.sin(a) * 0.475],
            0.017,
            M.gun,
          )
        }
      }
      const fan = group(anim, -1.16, 1.06, z)
      for (let j = 0; j < 7; j++) {
        const hub = group(fan)
        hub.rotation.x = (j * PI * 2) / 7
        const blade = oval(hub, 0, 0.24, 0.055, 0.037, 0.205, 0.111, M.teal)
        blade.rotation.x = 0.47
      }
      const hub = cyl(fan, 0, 0, 0, 0.111, 0.111, 0.123, M.orange)
      hub.rotation.z = PI / 2
      bake(fan)
      fans.push(fan)
    }
  }
  if (kind === 'striker') {
    plate(f, 0, -0.144, 0, 2.15, 0.29, 2 * h, 0.065, graphite)
    box(f, -0.55, 0.02, 0, 0.52, 0.05, 2 * h - 0.13, M.pearl)
    for (let i = 0; i < 8; i++) {
      const pivot = group(anim, -0.55, 0.055, -h + 0.25 + i * 0.335)
      plate(pivot, 0, 0.29, 0, 0.346, 0.57, 0.103, 0.037, i % 3 === 0 ? M.orange : M.white)
      box(pivot, 0, 0.29, -0.055, 0.268, 0.021, 0.009, M.gun)
      for (const x of [-0.084, 0.084]) oval(pivot, x, 0.44, -0.061, 0.025, 0.025, 0.01, M.ink)
      bake(pivot)
      tiles.push(pivot)
    }
    door = group(anim, 0.96, 0.57, h - 0.1)
    box(door, -0.94, 0, 0, 1.88, 0.14, 0.13, M.gold)
    for (const sign of [-1, 1]) plate(f, sign * 0.98, 0.38, h - 0.1, 0.19, 0.78, 0.27, 0.045, M.gun)
  }
  function animate(t, p) {
    const active = p > 0
    const open = T.MathUtils.smoothstep(
      p,
      kind === 'striker' ? 0.49 : 0.33,
      kind === 'striker' ? 0.7 : 0.55,
    )
    if (kind === 'cell') {
      dockedCell.visible = p >= 0.4
      door.position.y = 2.67 * open
      door.scale.y = 1 - 0.965 * open
    }
    if (kind === 'striker') door.rotation.z = -open * 1.54
    if (beacon) {
      beacon.scale.setScalar(0.067 + (active ? 0.013 * Math.sin(t * 7) : 0.004 * Math.sin(t * 2)))
      beacon.material = p >= 0.36 ? M.cyan : M.gold
    }
    for (const fan of fans) fan.rotation.x = t * 9.2
    for (const [i, tile] of tiles.entries())
      tile.rotation.x = 1.17 * T.MathUtils.smoothstep(p, 0.16 + i * 0.045, 0.27 + i * 0.045)
    const fire = 1 - T.MathUtils.smoothstep(p, 0.16, 0.53)
    for (const { flame, core, sy, i } of flames) {
      flame.scale.y = sy * (0.83 + 0.18 * Math.sin(t * 6.4 + i * 1.7)) * fire
      core.scale.y = flame.scale.y * 0.63
      flame.rotation.z = 0.14 * Math.sin(t * 4 + i)
      flame.visible = core.visible = fire > 0.012
    }
    waves.forEach((w, i) => {
      w.scale.x = 0.19 + 0.09 * Math.sin(t * 2 + i)
      w.position.x = Math.sin(i * 34) * 0.56 + 0.1 * Math.sin(t + i)
    })
  }
  return { animate, socket }
}
export function buildCourse(scene, level, choice = 0) {
  const root = group(scene),
    fixed = group(root),
    moving = group(root)
  const track = makeTrack(level, choice),
    kit = buildRoadKit(track),
    updates = [],
    sockets = []
  function lay(roadKit, from, to, stops, live) {
    let last = from
    for (const [i, stop] of stops.entries()) {
      roadKit.road(fixed, last, stop.center - stop.half)
      const { animate, socket } = buildStation(fixed, moving, roadKit, stop, level)
      if (live && socket) sockets[i] = socket
      updates.push({ animate, index: live ? i : -1 })
      last = stop.center + stop.half
    }
    roadKit.road(fixed, last, to)
  }
  if (level.branches) {
    const alt = makeTrack(level, 1 - choice),
      altKit = buildRoadKit(alt, true)
    const branchStops = alt.stations.filter((s) => level.branches[1 - choice].via.includes(s.edge))
    lay(altKit, alt.atNode.fork + 0.2, alt.atNode.merge - 0.2, branchStops, false)
  }
  lay(kit, 0, track.length, track.stations, true)
  if (level.branches) {
    for (const key of ['fork', 'merge']) {
      const [x, z] = level.nodes[key],
        j = group(fixed, x, 0, z)
      cyl(j, 0, 0.24, 0, 1.44, 1.52, 0.44, M.gun, 64)
      cyl(j, 0, 0.49, 0, 1.57, 1.5, 0.15, base, 64)
      cyl(j, 0, 0.57, 0, 1.47, 1.51, 0.075, M.pearl, 64)
      cyl(j, 0, 0.619, 0, 1.24, 1.27, 0.045, graphite, 64)
      for (let k = 0; k < 12; k++) {
        const a = (k * PI) / 6
        cyl(j, Math.cos(a) * 1.37, 0.614, Math.sin(a) * 1.37, 0.042, 0.042, 0.011, M.gun, 8)
      }
      const [, , dx, dz] = track.point(track.atNode[key] + 1.42),
        indicator = group(j, 0, 0.646, 0)
      indicator.rotation.y = Math.atan2(dx, dz)
      for (const side of [-1, 1])
        box(indicator, side * 0.154, 0, 0.04, 0.106, 0.012, 0.43, arrowPaint).rotation.y = -side * 0.8
    }
  }
  for (const u of [0.24, 0.51, 0.77])
    kit.foot(fixed, track.rise[0] + (track.rise[1] - track.rise[0]) * u)
  const start = kit.frame(fixed, 0)
  for (let i = 0; i < 8; i++)
    for (let j = 0; j < 2; j++)
      box(
        start,
        (i - 3.5) * 0.235,
        0.008,
        (j - 0.5) * 0.19,
        0.235,
        0.016,
        0.19,
        (i + j) % 2 ? M.ink : M.white,
      )
  for (const s of [-1, 1]) {
    plate(start, s * 1.105, 0.12, 0, 0.17, 0.24, 0.31, 0.045, M.pearl)
    plate(start, s * 1.105, 0.264, 0, 0.16, 0.058, 0.27, 0.035, M.orange)
  }
  print(start, 'START', 0, 0.016, -0.36, 0.68, 0.18, '#deded6', null, true)
  const assets = new Map()
  const items = level.stock.map((kind, i) => {
    if (!assets.has(kind)) assets.set(kind, buildGear(kind))
    const item = assets.get(kind).clone(),
      [x, z] = level.pads[i]
    moving.add(item)
    item.scale.setScalar(1.59)
    item.position.set(x, 0.035, z)
    item.rotation.y = -0.35 + (i % 3) * 0.28
    return { id: i, kind, item, home: item.position.clone(), baseScale: 1.59 }
  })
  bake(fixed)
  return {
    root,
    track,
    items,
    sockets,
    update(t, state, p) {
      for (const { animate, index } of updates)
        animate(
          t,
          index < 0
            ? 0
            : state.station > index
              ? 1
              : state.station === index && state.phase === 'cross'
                ? p
                : 0,
        )
    },
    dispose() {
      scene.remove(root)
      const batches = new Set()
      root.traverse((o) => {
        if (o.userData.rigidBatch) batches.add(o.geometry)
      })
      for (const g of batches) g.dispose()
    },
  }
}
