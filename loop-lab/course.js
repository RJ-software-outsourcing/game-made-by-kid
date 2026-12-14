import { bowling } from './machines.js'
import { buildInvention } from './inventions.js'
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
  tube,
  print,
  bake,
  mat,
} from './model-kit.js'
import { breakawayWall, liveField, serviceRovers } from './workshop.js'
import { buildGear } from './gear.js'
import { makeTrack, deckY, rollPath } from './track.mjs'
import { waterBath, flameBank, junctionHalo, burnerBed, chargeDisplay, windPennants } from './optics.js'
import { pulse, cellCycle, gateEnergy, smooth, burnerPorts, quenchTime } from './motion.mjs'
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
const alternateTread = mat(0x788988, 0.13, 0.77, { map: surface.map })
const arrowPaint = mat(0xf29432, 0.16, 0.52)
function buildRoadKit(track, passive = false) {
  const { point, heightAt } = track
  // Cut each lane to the circular socket. The shoulders end further in than
  // the tread so the cast rim covers the seam without an exposed square cap.
  const joints = track.atNode.fork ? [track.atNode.fork, track.atNode.merge] : []
  function socketDistance(d, w) {
    for (const joint of joints) {
      const delta = d - joint
      if (Math.abs(delta) < 2.4) {
        const edge = Math.sqrt(1.465 ** 2 - w * w)
        return d + Math.sign(delta) * (edge - 1.47) * (1 - smooth(1.47, 2.4, Math.abs(delta)))
      }
    }
    return d
  }
  function strip(p, start, end, left, right, offLeft, offRight, material) {
    const n = Math.max(1, Math.ceil((end - start) / 0.18)),
      pos = [],
      uv = [],
      idx = []
    for (let i = 0; i <= n; i++) {
      const d = start + ((end - start) * i) / n,
        y = heightAt(d)
      for (const [w, h] of [
        [left, offLeft],
        [right, offRight],
      ]) {
        const [x, z, dx, dz] = point(socketDistance(d, w))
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
    return mesh(p, g, material)
  }
  function frame(p, d, tilt = false) {
    const [x, z, dx, dz] = point(d)
    const g = group(p, x, heightAt(d), z)
    g.rotation.order = 'YXZ'
    g.rotation.y = Math.atan2(dx, dz)
    if (tilt) g.rotation.x = -Math.atan((heightAt(d + 0.03) - heightAt(d - 0.03)) / 0.06)
    return g
  }

  const ray = new T.Raycaster(),
    down = V(0, -1, 0)
  function onDeck(top, d, w) {
    const [x, z, dx, dz] = point(d)
    ray.set(V(x - dz * w, 4, z + dx * w), down)
    return ray.intersectObject(top, false)[0]
  }
  function paintArrow(p, top, center) {
    const pos = [],
      idx = []
    for (const step of [-0.13, 0.13])
      for (const side of [-1, 1]) {
        for (let k = 0; k < 4; k++) {
          const u = k / 4,
            v = (k + 1) / 4,
            base = pos.length / 3
          const hits = [
            [u, -0.038],
            [u, 0.038],
            [v, -0.038],
            [v, 0.038],
          ].map(([t, off]) =>
            onDeck(top, center + step + 0.1 - 0.2 * t + off, side * (0.008 + 0.18 * t)),
          )
          if (hits.some((h) => !h)) continue
          for (const h of hits) pos.push(h.point.x, h.point.y + 0.0025, h.point.z)
          if (side > 0) idx.push(base, base + 2, base + 1, base + 1, base + 2, base + 3)
          else idx.push(base, base + 1, base + 2, base + 1, base + 3, base + 2)
        }
      }
    if (!idx.length) return
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    g.setIndex(idx)
    g.computeVertexNormals()
    mesh(p, g, arrowPaint).castShadow = false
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
    for (const at of joints)
      if (start < at && end > at) {
        road(p, start, at - 1.47)
        road(p, at + 1.47, end)
        return
      }
    if (end - start < 0.04) return
    const count = Math.max(1, Math.round((end - start) / 1.6))
    for (let i = 0; i < count; i++) {
      const s = start + ((end - start) * i) / count + 0.01,
        e = start + ((end - start) * (i + 1)) / count - 0.01
      const top = strip(p, s, e, -0.875, 0.875, 0, 0, passive ? alternateTread : surface)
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
      if (i % 2 === 0 && e - s > 0.6) paintArrow(p, top, (s + e) / 2)
      const f = frame(p, (s + e) / 2, true)
      for (const side of [-1, 1]) {
        for (const offset of [-0.35, 0.35]) {
          const hit = onDeck(top, (s + e) / 2 + (e - s) * offset, side * 0.813)
          if (!hit) continue
          const mount = group(p, hit.point.x, hit.point.y, hit.point.z)
          mount.quaternion.setFromUnitVectors(V(0, 1, 0), hit.face.normal)
          cyl(mount, 0, 0.002, 0, 0.035, 0.035, 0.012, M.gun, 12)
          cyl(mount, 0, 0.0085, 0, 0.014, 0.014, 0.002, M.rubber, 6)
        }
        const body = box(f, side * 1.108, -0.194, 0, 0.054, 0.108, Math.min(0.61, (e - s) * 0.5), M.gun)
        if (i % 3 === 0) box(f, side * 1.138, -0.184, 0, 0.015, 0.05, body.scale.z * 0.65, M.gold)
      }
    }
    // The end castings are visible from below on the raised section.
    for (const d of [start + 0.012, end - 0.012]) {
      if (joints.some((at) => Math.abs(d - at) < 1.55)) continue
      const cap = frame(p, d, true)
      plate(cap, 0, -0.218, 0, 2.17, 0.42, 0.055, 0.024, base, 0.007)
      box(cap, 0, -0.264, 0, 1.64, 0.17, 0.061, graphite)
    }
  }
  function exitLights(fixed, moving, at, lamp) {
    const first = track.stations.find((s) => s.center > at)
    const end = Math.min(at + 2.58, first.center - first.half - 0.19)
    for (const side of [-1, 1]) {
      const x = side * 0.981
      strip(fixed, at + 1.57, end, x - 0.092, x + 0.092, 0.036, 0.036, M.gun)
      const lens = strip(moving, at + 1.61, end - 0.041, x - 0.063, x + 0.063, 0.044, 0.044, lamp)
      lens.userData.ownGeometry = true
      lens.castShadow = lens.receiveShadow = false
    }
  }
  return { frame, road, foot, exitLights }
}
function hazardStripe(g, z) {
  box(g, 0, 0.014, z, 1.98, 0.026, 0.165, M.ink)
  for (let j = -4; j <= 4; j++) box(g, j * 0.216, 0.03, z, 0.11, 0.009, 0.132, M.gold).rotation.y = -0.39
}
export function buildStation(fixed, moving, kit, stop, level) {
  const { kind, center, half: h } = stop,
    f = kit.frame(fixed, center),
    anim = kit.frame(moving, center)
  const fans = [],
    tiles = []
  let bowl, wall, field, door, beacon, socket, dockedCell, water, fire, bed, firelight, display, pennants
  for (const side of [-1, 1]) hazardStripe(f, side * (h + 0.075))
  const machine = buildInvention(kind, f, anim, h)
  if (machine) return { animate: machine }
  if (kind === 'hammer') {
    // Rubber dampers and guide tracks catch the wall halves.
    for (const side of [-1, 1]) {
      plate(f, side * 0.979, -0.164, 0, 0.251, 0.382, 2 * h, 0.048, M.pearl)
      box(f, side * 0.98, 0.039, 0, 0.071, 0.021, h * 1.75, M.gun)
    }
    box(f, 0, -0.13, 0, 2.02, 0.25, 2 * h, surface)
    wall = breakawayWall(f, anim)
    socket = wall.socket
  }
  if (kind === 'jet') {
    field = liveField(f, anim)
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
    plate(f, 0, -0.515, 0, 2.1, 0.06, 2 * h + 0.045, 0.15, M.teal)
    water = waterBath(anim, h)
    for (const s of [-1, 1]) {
      plate(f, s * 1.051, -0.22, 0, 0.137, 0.554, 2 * h, 0.045, base)
      // Inlaid scale marks on the sides of the lock.
      for (let i = -6; i <= 6; i++)
        box(f, s * 1.054, 0.062, i * 0.174, i % 3 ? 0.064 : 0.119, 0.006, 0.026, i % 3 ? M.gun : M.teal)
      for (const z of [-h + 0.16, h - 0.16]) {
        plate(f, s * 1.061, 0.092, z, 0.16, 0.12, 0.23, 0.04, M.gun)
        box(f, s * 1.061, 0.16, z, 0.104, 0.022, 0.116, M.gold)
      }
    }
  }
  if (kind === 'foam') {
    box(f, 0, -0.124, 0, 2.02, 0.24, 2 * h, M.joint)
    for (let j = 0; j < 13; j++)
      box(f, 0, 0, -h + 0.09 + (j * (2 * h - 0.16)) / 12, 1.96, 0.073, 0.076, M.gun)
    for (const s of [-1, 1]) box(f, s * 1.012, 0.038, 0, 0.093, 0.095, 2 * h, M.brass)
    for (const s of [-1, 1]) {
      plate(f, s * 1.033, -0.17, 0, 0.161, 0.351, h * 2, 0.039, M.gun)
      for (let j = -3; j <= 3; j++) box(f, s * 1.12, -0.169, j * 0.251, 0.018, 0.138, 0.113, M.rubber)
    }
    const burners = burnerPorts.map(({ x, z }, i) => {
      torus(f, x, 0.045, z, 0.135, 0.024, M.brass, 'y')
      return {
        x,
        y: 0.047,
        z,
        width: 0.235,
        height: 0.32 + 0.044 * Math.cos(x * 9 + z * 4),
        quench: quenchTime(i),
      }
    })
    fire = flameBank(anim, burners)
    bed = burnerBed(anim, h)
    firelight = new T.PointLight(0xff8c42, 0, 4.2, 2)
    firelight.name = 'Grate firelight'
    anim.add(firelight)
  }
  if (kind === 'cell') {
    plate(f, 0, -0.15, 0, 2.1, 0.3, 2 * h, 0.08, base)
    for (const side of [-1, 1]) {
      plate(f, side * 1.0, 1.42, 0, 0.2, 2.84, 0.39, 0.05, M.gun)
      for (const face of [-1, 1]) box(f, side * 1.0, 1.4, face * 0.206, 0.12, 2.35, 0.024, M.rubber)
      plate(f, side * 1.0, 0.22, 0, 0.35, 0.43, 0.53, 0.065, M.white)
    }
    plate(f, 0, 2.81, 0, 2.22, 0.37, 0.46, 0.06, M.white)

    door = group(anim)
    door.name = 'Power shutter'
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
    socket.name = 'Cell socket'
    display = chargeDisplay(anim, door)
    dockedCell = buildGear('cell')
    socket.add(dockedCell)
    dockedCell.scale.setScalar(0.54)
    beacon = oval(anim, -0.66, 0.85, -0.81, 0.044, 0.044, 0.044, M.gold)
  }
  if (kind === 'boots') {
    for (const z of [-0.7, 0.7]) {
      plate(f, 1.07, 0.065, z, 0.22, 0.13, 0.19, 0.032, M.gun)
      cyl(f, 1.105, 0.58, z, 0.025, 0.032, 1.09, M.steel, 12)
      oval(f, 1.105, 1.125, z, 0.041, 0.041, 0.041, M.brass)
    }
    pennants = windPennants(anim)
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
    socket = group(anim, -0.55, 0.425, -h + 0.25 - 0.146)
    socket.name = 'Relay impact'
    plate(f, 0, -0.144, 0, 2.15, 0.29, 2 * h, 0.065, graphite)
    // A quarter-circle of dominoes turns the impulse towards the side lane.
    for (let i = 0; i < 11; i++) {
      const u = (Math.max(0, i - 7) * PI) / 6
      const x = -0.55 + 0.566 * (1 - Math.cos(u)),
        z = -h + 0.25 + Math.min(7, i) * 0.274 + 0.566 * Math.sin(u)
      const frame = group(anim, x, 0.036, z)
      frame.rotation.y = u
      const pivot = group(frame)
      cyl(f, x, 0.013, z, 0.16, 0.16, 0.026, M.brass, 14)
      plate(pivot, 0, 0.265, 0, 0.254, 0.525, 0.096, 0.027, i % 3 === 0 ? M.orange : M.ceramic)
      box(pivot, 0, 0.265, -0.05, 0.226, 0.018, 0.008, M.gun)
      for (const b of [-1, 1]) oval(pivot, b * 0.06, 0.392, -0.054, 0.021, 0.021, 0.01, M.ink)
      bake(pivot)
      tiles.push(pivot)
    }
    bowl = bowling(f, anim, h)
  }
  function animate(t, p, wake, miss) {
    const kick = pulse(0.25, 0.33, 0.37, 0.61, miss)
    const shake = Math.sin(59 * miss) * kick
    if (wall) wall.update(p, shake)
    if (field) field(t, kick)
    if (kind === 'cell') {
      const energy = gateEnergy(p),
        open = smooth(cellCycle.open, cellCycle.clear, p)
      display(energy, t)
      dockedCell.visible = p >= cellCycle.seat && p < cellCycle.remove
      door.position.y =
        2.67 * open + kick * (0.16 + 0.07 * shake) + 0.037 * pulse(0.809, 0.83, 0.835, 0.87, p)
      door.scale.y = 1 - 0.965 * open
      beacon.material = energy === 1 ? M.cyan : energy > 0 ? M.gold : M.red
    }
    if (bowl) bowl(t, p, kick)
    if (pennants) pennants(t)
    for (const fan of fans) fan.rotation.x = t * 12.4 + 0.45 * Math.sin(t * 2.2) - kick * PI * 1.73
    for (const [i, tile] of tiles.entries())
      tile.rotation.x =
        0.34 * kick * Math.sin(35 * miss - i * 0.58) +
        (i === 10 ? 1.49 : 1.16) * smooth(0.16 + i * 0.035, 0.246 + i * 0.035, p)
    if (fire) {
      fire(t, p < quenchTime(8) + 0.065 ? 1 + 0.19 * kick : 0, p)
      bed(t, p)
      // The reflected light recedes toward the ports that are still burning.
      let heat = 0,
        x = 0,
        z = 0
      for (const [index, port] of burnerPorts.entries()) {
        const quench = quenchTime(index)
        const intensity = 1 - T.MathUtils.smoothstep(p, quench - 0.018, quench + 0.062)
        heat += intensity
        x += port.x * intensity
        z += port.z * intensity
      }
      const flicker = 1 + 0.067 * Math.sin(t * 12.4) + 0.032 * Math.sin(t * 26.1 + 2.5)
      if (heat > 0.001) firelight.position.set(x / heat, 0.2, z / heat)
      firelight.intensity = (heat / burnerPorts.length) * (3.5 + kick * 4) * flicker
    }
    if (water) water(t, kick > 0.1 ? { x: 0.27 * shake, z: -0.65, strength: kick, hit: 0 } : wake, p)
  }
  return { animate, socket }
}
export function buildCourse(scene, level, patrolAlert) {
  const root = group(scene),
    fixed = group(root),
    moving = group(root)
  const tracks = level.branches ? [makeTrack(level, 0), makeTrack(level, 1)] : [makeTrack(level)],
    track = tracks[0],
    roadKits = tracks.map((route, i) => buildRoadKit(route, i > 0)),
    kit = roadKits[0],
    updates = [],
    sockets = new Map()
  const updateRover = level.demo ? () => {} : serviceRovers(moving, level, patrolAlert)
  let halo, exits
  function lay(roadKit, from, to, stops) {
    let last = from
    for (const stop of stops) {
      roadKit.road(fixed, last, stop.center - stop.half)
      const { animate, socket } = buildStation(fixed, moving, roadKit, stop, level)
      if (socket) sockets.set(stop.edge, socket)
      updates.push({ animate, edge: stop.edge })
      last = stop.center + stop.half
    }
    roadKit.road(fixed, last, to)
  }
  if (level.branches) {
    const alt = tracks[1],
      altKit = roadKits[1]
    const branchStops = alt.stations.filter((s) => level.branches[1].via.includes(s.edge))
    lay(altKit, alt.atNode.fork + 1.47, alt.atNode.merge - 1.47, branchStops)
  }
  // A wrong-pair preview needs a full body length of deck behind the robot.
  const apron = level.demo && level.stock[0] !== level.stops[0].kind ? 1.83 : 0
  lay(kit, -apron, level.demo ? track.edges.home[1] : track.length, track.stations)
  if (level.branches) {
    for (const key of ['fork', 'merge']) {
      const [x, z] = level.nodes[key],
        j = group(fixed, x, 0, z)
      cyl(j, 0, 0.24, 0, 1.495, 1.52, 0.44, M.gun, 64)
      cyl(j, 0, 0.49, 0, 1.57, 1.5, 0.15, base, 64)
      cyl(j, 0, 0.57, 0, 1.47, 1.51, 0.075, M.pearl, 64)
      cyl(j, 0, 0.619, 0, 1.24, 1.27, 0.045, graphite, 64)
      torus(j, 0, 0.616, 0, 1.285, 0.024, M.steel, 'y')
      torus(j, 0, 0.641, 0, 0.73, 0.012, M.gun, 'y')
      cyl(j, 0, 0.644, 0, 0.49, 0.52, 0.009, M.gun, 48)
      cyl(j, 0, 0.651, 0, 0.39, 0.41, 0.009, graphite, 48)
      for (let k = 0; k < 12; k++) {
        const a = (k * PI) / 6 + PI / 12
        cyl(j, Math.cos(a) * 1.37, 0.614, Math.sin(a) * 1.37, 0.042, 0.042, 0.011, M.gun, 8)
      }
      if (key === 'merge') continue
      const dial = group(moving, x, 0.646, z)
      halo = junctionHalo(dial)
      exits = tracks.map((route, i) => {
        const [tx, tz] = route.point(route.atNode.fork + 2)
        const sector = new T.Shape()
        const a = -PI / 2 - 0.3,
          b = -PI / 2 + 0.3
        sector.absarc(0, 0, 1.47, a, b, false)
        sector.absarc(0, 0, 1.34, b, a, true)
        sector.closePath()
        const arrow = new T.Shape()
        arrow.moveTo(-0.3, -0.91)
        arrow.lineTo(0, -1.23)
        arrow.lineTo(0.3, -0.91)
        arrow.lineTo(0.2, -0.83)
        arrow.lineTo(0, -1.02)
        arrow.lineTo(-0.2, -0.83)
        arrow.closePath()
        const exit = group(dial)
        exit.rotation.y = Math.atan2(tx - x, tz - z)
        const lamp = new T.MeshBasicMaterial({ color: 0x454c49, toneMapped: false })
        const lens = mesh(exit, new T.ShapeGeometry([sector, arrow]), lamp)
        lens.rotation.x = -PI / 2
        lens.castShadow = lens.receiveShadow = false
        lens.userData.ownFx = true
        // The fork disc can sit behind KIP. Repeat the signal in both kerbs of this exit.
        roadKits[i].exitLights(fixed, moving, route.atNode.fork, lamp)
        return lamp
      })
    }
  }
  if (!level.demo) {
    for (const u of track.rise[1] - track.rise[0] < 3.7 ? [0.5] : [0.24, 0.51, 0.77])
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
  }
  bake(fixed)
  const signs = [],
    seen = new Set()
  for (const [route, t] of tracks.entries())
    for (const [index, stop] of t.stations.entries()) {
      if (seen.has(stop.edge)) continue
      seen.add(stop.edge)
      signs.push({
        route,
        index,
        stop,
        track: t,
        branch: level.branches?.[route].via.includes(stop.edge) ?? false,
      })
    }
  const occupied = []
  for (const route of tracks)
    for (let d = 0; d < route.length; d += 0.4) occupied.push(route.point(d).slice(0, 2))
  function rollSite(d, route, preferred) {
    return rollPath(level.demo ? [] : occupied, route.point(d), preferred)
  }
  function dropSite(d, route, radius, throwSide = null, failed = false) {
    const [x, z, dx, dz] = route.point(d)
    let best,
      clearance = -1
    for (const side of throwSide ? [throwSide, -throwSide] : [-1, 1])
      for (const offset of [2.14, 2.62, 3.12, 3.6])
        for (const ahead of failed ? [1.18, 1.67, 0.83, 2.16] : [0.3, -0.45, 0.85]) {
          const px = x + side * dz * offset + dx * ahead,
            pz = z - side * dx * offset + dz * ahead
          let nearest = Infinity
          for (const [rx, rz] of occupied) nearest = Math.min(nearest, (rx - px) ** 2 + (rz - pz) ** 2)
          if (nearest > (1.28 + radius) ** 2) return V(px, 0, pz)
          if (nearest > clearance) {
            best = V(px, 0, pz)
            clearance = nearest
          }
        }
    return best
  }
  return {
    root,
    tracks,
    signs,
    sockets,
    dropSite,
    rollSite,
    apron,
    update(t, state, p, wake) {
      updateRover(t)
      const active = tracks[state.choice ?? 0],
        stops = active.stations
      for (const { animate, edge } of updates) {
        const i = stops.findIndex((s) => s.edge === edge)
        const progress =
          i < 0
            ? 0
            : i < state.station
              ? 1
              : i === state.station
                ? state.phase === 'cross'
                  ? p
                  : state.phase === 'discard' && !state.mistake
                    ? 1
                    : 0
                : 0
        const current = i === state.station
        animate(t, progress, current ? wake : null, current && state.phase === 'mishap' ? p : 0)
      }
      if (halo) {
        halo(t, state.choice === null)
        exits.forEach((lamp, i) => lamp.color.setHex(i === state.choice ? 0x13de73 : 0x454c49))
      }
    },
    dispose() {
      scene.remove(root)
      const batches = new Set()
      root.traverse((o) => {
        if (o.userData.rigidBatch || o.userData.ownGeometry || o.userData.ownFx) batches.add(o.geometry)
        if (o.isInstancedMesh) o.dispose()
        if (o.userData.ownFx || o.userData.ownMaterial) o.material.dispose()
      })
      for (const g of batches) g.dispose()
    },
  }
}
