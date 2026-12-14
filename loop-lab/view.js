import { byJob } from './fieldwork.mjs'
const jobHeights = byJob((j) => j[7])
import { gestures, castPose } from './motion.mjs'
import { outtake } from './outtakes.mjs'
import { pratfall } from './stagecraft.js'
import {
  T,
  PI,
  V,
  M,
  group,
  mesh,
  box,
  plate,
  cyl,
  tube,
  print,
  bake,
  studioEnvironment,
  studioFloorY,
  lights,
} from './model-kit.js'
import { fieldInput } from './field-input.js'
import { buildRobot } from './robot.js'
import { buildCourse } from './course.js'
import { gear, spaceUsed } from './rules.mjs'
import { hammerRig } from './hammer.js'
import { effects } from './effects.js'
import {
  clamp,
  smooth,
  actionAt,
  boardRide,
  flightBypass,
  approach,
  toolContact,
  crashTiming,
  shutdownFall,
  foamAim,
  pulse,
  pickupSeconds,
} from './motion.mjs'

const ease = (dt, k) => 1 - Math.exp(-dt * k)
const angleDelta = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b))
function contactTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const ctx = c.getContext('2d'),
    g = ctx.createRadialGradient(64, 64, 3, 64, 64, 63)
  g.addColorStop(0, '#000')
  g.addColorStop(0.48, 'rgba(0,0,0,.72)')
  g.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 128)
  return new T.CanvasTexture(c)
}
function shadow(parent, texture, w, h, opacity) {
  const material = new T.MeshBasicMaterial({
    map: texture,
    transparent: true,
    opacity,
    depthWrite: false,
  })
  const geometry = new T.PlaneGeometry(w, h, 2, 12)
  geometry.rotateX(-PI / 2)
  geometry.attributes.position.setUsage(T.DynamicDrawUsage)
  const o = mesh(parent, geometry, material)
  o.castShadow = o.receiveShadow = false
  return o
}
function packShell(body, side) {
  const mount = group(body)
  const shell = group(mount),
    color = side ? M.teal : M.orange
  plate(shell, 0, 0, 0, 0.39, 0.57, 0.38, 0.069, M.gun)
  plate(shell, 0, 0.008, -0.178, 0.36, 0.45, 0.09, 0.052, color)
  plate(shell, 0, 0.28, 0, 0.36, 0.024, 0.34, 0.045, M.rubber, 0.004)
  for (const x of [-0.14, 0.14]) box(shell, x, 0.004, -0.226, 0.018, 0.28, 0.017, M.steel)
  for (const sign of [-1, 1]) {
    const panel = group(shell, sign * 0.198, 0.044, 0.003)
    panel.rotation.y = (sign * PI) / 2
    box(panel, 0, 0, 0, 0.24, 0.22, 0.01, color)
    print(panel, side ? 'B' : 'A', 0, 0, 0.011, 0.15, 0.14, '#18231e')
  }
  bake(shell)
  const lid = group(mount, 0, 0.287, 0.151)
  plate(lid, 0, 0.011, -0.158, 0.403, 0.078, 0.4, 0.058, M.pearl)
  box(lid, 0, 0.054, -0.195, 0.174, 0.008, 0.123, color)
  bake(lid)
  mount.userData.lid = lid
  mount.userData.indicators = Array.from({ length: 5 }, (_, i) =>
    box(mount, (i - 2) * 0.054, 0.105, -0.234, 0.043, 0.025, 0.012, M.rubber),
  )
  return mount
}
function pinLayer(host, svg) {
  let entries = []
  function clear() {
    entries = []
    host.replaceChildren()
    svg.replaceChildren()
  }
  function add(type, html, button = false) {
    const el = document.createElement(button ? 'button' : 'div')
    el.className = 'pin ' + type
    el.innerHTML = html
    host.append(el)
    const line = document.createElementNS('http://www.w3.org/2000/svg', 'line')
    if (type === 'ground') line.setAttribute('class', 'gear-line')
    svg.append(line)
    const pin = {
      type,
      el,
      line,
      anchor: V(),
      dx: 0,
      dy: 0,
      visible: true,
      width: 0,
      height: 0,
      px: 0,
      py: 0,
    }
    entries.push(pin)
    return pin
  }
  function arrange(camera, width, height, keepouts, dt) {
    const placed = keepouts.slice(),
      screen = V()
    for (const p of entries) {
      p.el.hidden = !p.visible
      p.line.style.display = p.visible ? '' : 'none'
      if (!p.visible) continue
      screen.copy(p.anchor).project(camera)
      const ax = ((screen.x + 1) * width) / 2,
        ay = ((1 - screen.y) * height) / 2
      if (ax < -16 || ay < -16 || ax > width + 16 || ay > height + 16) {
        p.el.hidden = true
        p.line.style.display = 'none'
        continue
      }
      if (!p.width) {
        p.width = p.el.offsetWidth || 72
        p.height = p.el.offsetHeight || 26
      }
      const w = p.width,
        h = p.height
      let best,
        score = Infinity
      for (const [dx, dy] of [
        [0, 0],
        [0, -23],
        [0, 24],
        [-33, 0],
        [33, 0],
        [-49, -22],
        [49, 23],
        [0, -48],
        [0, 49],
        [-65, 26],
        [65, -26],
        [0, 72],
        [0, -74],
      ]) {
        const x = clamp(ax + p.dx + dx, w / 2 + 4, width - w / 2 - 4),
          y = clamp(ay + p.dy + dy, h / 2 + 3, height - h / 2 - 3)
        const r = { l: x - w / 2 - 3, r: x + w / 2 + 3, t: y - h / 2 - 3, b: y + h / 2 + 3 }
        let cost = Math.hypot(dx, dy) * 0.6
        for (const q of placed)
          cost +=
            Math.max(0, Math.min(r.r, q.r) - Math.max(r.l, q.l)) *
            Math.max(0, Math.min(r.b, q.b) - Math.max(r.t, q.t)) *
            2
        if (cost < score) {
          best = { x, y, r }
          score = cost
          if (cost === 0) break
        }
      }
      const k = p.biasX === undefined ? 1 : ease(dt, 20)
      p.biasX = (p.biasX ?? 0) + (best.x - ax - (p.biasX ?? 0)) * k
      p.biasY = (p.biasY ?? 0) + (best.y - ay - (p.biasY ?? 0)) * k
      p.px = clamp(ax + p.biasX, w / 2 + 4, width - w / 2 - 4)
      p.py = clamp(ay + p.biasY, h / 2 + 3, height - h / 2 - 3)
      placed.push(best.r)
      p.el.style.transform =
        'translate(' + Math.round(p.px - w / 2) + 'px,' + Math.round(p.py - h / 2) + 'px)'
      p.line.setAttribute('x1', ax)
      p.line.setAttribute('y1', ay)
      p.line.setAttribute('x2', p.px)
      p.line.setAttribute('y2', p.py)
    }
  }
  return { clear, add, arrange }
}
export function createView({ wrap, pins, leaders, callbacks }) {
  const renderer = new T.WebGLRenderer({
    antialias: true,
    alpha: true,
    powerPreference: 'low-power',
  })
  renderer.outputColorSpace = T.SRGBColorSpace
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.05
  renderer.setClearColor(0xffffff, 0)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFSoftShadowMap
  renderer.shadowMap.autoUpdate = false
  let maxRatio = 1
  const canvas = renderer.domElement
  canvas.setAttribute('aria-label', 'KIP and the obstacle course')
  wrap.append(canvas)
  const scene = new T.Scene()
  let environment = studioEnvironment(renderer)
  scene.environment = environment.texture
  lights(scene, true)
  const robot = buildRobot(scene),
    packs = [packShell(robot.body, 0), packShell(robot.body, 1)],
    divider = group(robot.body, 0, 0.47, -0.368),
    fx = effects(scene, robot, callbacks.thump)
  plate(divider, 0, -0.22, 0.004, 0.89, 0.13, 0.38, 0.05, M.gun)
  plate(divider, 0, 0.03, -0.08, 0.23, 0.49, 0.23, 0.052, M.gun)
  tube(
    divider,
    [
      [-0.14, 0.26, 0.08],
      [-0.12, 0.38, 0.08],
      [0, 0.4, 0.08],
      [0.12, 0.38, 0.08],
      [0.14, 0.26, 0.08],
    ],
    0.025,
    M.rubber,
  )
  bake(divider)
  const floor = mesh(
    scene,
    new T.PlaneGeometry(190, 190),
    new T.ShadowMaterial({ color: 0x5a6154, opacity: 0.24 }),
    0,
    studioFloorY,
    0,
  )
  floor.rotation.x = -PI / 2
  floor.castShadow = false
  const texture = contactTexture(),
    footprint = shadow(scene, texture, 1.46, 1.11, 0.37)
  const camera = new T.OrthographicCamera(-12, 12, 8, -8, 0.05, 160),
    ray = new T.Raycaster(),
    ndc = new T.Vector2()
  const target = V(),
    look = V(),
    eye = V(),
    right = V(),
    up = V(),
    gripTarget = V()
  const hammerHand = hammerRig(robot)
  const layer = pinLayer(pins, leaders),
    stationPins = [],
    bounds = [],
    hitMeshes = []
  const hitGeo = new T.BoxGeometry(),
    hitMat = new T.MeshBasicMaterial()
  let state,
    course,
    track,
    shadowPlane,
    width = 0,
    height = 0,
    angle = -0.41,
    elevation = 0.66,
    zoom = 1,
    frustum = 15,
    first = true
  let lastD = 0,
    span = 15,
    offsetX = 0,
    offsetY = 0,
    restYaw = 0,
    junctionGaze = 0,
    yaw = 1.47,
    walk = 0,
    fault = 0,
    celebration = 0,
    ratio = maxRatio,
    keepouts = [],
    headerHeight = 0,
    packEdge = 0,
    packTop = 0,
    shiftX = 0,
    frameOffset = 0,
    nextShadow = 0,
    interactionUntil = 0,
    framedAngle,
    framedElevation,
    worldX = 0,
    worldY = 0
  function measure() {
    const nextWidth = wrap.clientWidth,
      nextHeight = wrap.clientHeight
    if (!nextWidth || !nextHeight) return
    const ceiling = Math.min(devicePixelRatio || 1, 2, Math.sqrt(3_200_000 / (nextWidth * nextHeight)))
    if (nextWidth !== width || nextHeight !== height || ceiling !== maxRatio) {
      width = nextWidth
      height = nextHeight
      ratio = maxRatio = ceiling
      renderer.setDrawingBufferSize(width, height, ratio)
    }
    const w = wrap.getBoundingClientRect()
    const header = document.querySelector('header'),
      pack = document.getElementById('packs')
    headerHeight = Math.max(0, header.getBoundingClientRect().bottom - w.top)
    const bagRect = pack.getBoundingClientRect()
    packEdge = Math.max(0, bagRect.right - w.left + 10)
    packTop = bagRect.top - w.top - 8
    shiftX = Math.min(width * 0.045, packEdge * 0.25)
    frameOffset = Math.min(12, height * 0.016)
    keepouts = [header, pack, document.getElementById('fit'), document.getElementById('readout')]
      .filter((el) => !el.hidden)
      .map((el) => {
        const b = el.getBoundingClientRect()
        return {
          l: b.left - w.left - 4,
          r: b.right - w.left + 4,
          t: b.top - w.top - 2,
          b: b.bottom - w.top + 3,
        }
      })
    framedAngle = undefined
    stationPins.forEach((p) => (p.width = 0))
  }
  const observer = new ResizeObserver(measure)
  observer.observe(wrap)
  for (const el of document.querySelectorAll('header, #packs, #readout')) observer.observe(el)
  measure()
  // Sample the deck once per fall, including the raised lip near a fork. Only meshes
  // close enough to touch need vertex tests. The resting pose reuses its settled height.
  const bedHeights = new Float32Array(193)
  let fallPath,
    restHeight = null,
    bedTop = null,
    bedBottom = 0
  function seatOnDeck(distance, base, x, z, dx, dz, fall) {
    const root = robot.root
    if (restHeight !== null) {
      root.position.y = base + restHeight
      return
    }
    if (bedTop === null) {
      for (let i = 0; i < bedHeights.length; i++)
        bedHeights[i] = track.walkHeight(distance + (i - 96) / 32) - base
      bedTop = Math.max(...bedHeights)
      bedBottom = Math.min(...bedHeights)
    }
    root.updateWorldMatrix(true, true)
    // Release the last point of support at the rim before falling under gravity.
    const surface = (studioFloorY - base) * fall.drop
    let lowest = Infinity
    root.traverseVisible((part) => {
      if (!part.isMesh) return
      const g = part.geometry,
        e = part.matrixWorld.elements
      if (!g.boundingBox) g.computeBoundingBox()
      const a = e[1],
        b = e[5],
        c = e[9],
        h = e[13] - base
      const { min, max } = g.boundingBox
      if (
        h +
          a * (a < 0 ? max.x : min.x) +
          b * (b < 0 ? max.y : min.y) +
          c * (c < 0 ? max.z : min.z) -
          (bedTop + 0.03) >=
        lowest
      )
        return
      const rx = dx * e[0] + dz * e[2],
        ry = dx * e[4] + dz * e[6],
        rz = dx * e[8] + dz * e[10],
        origin = dx * (e[12] - x) + dz * (e[14] - z)
      const sx = dz * e[0] - dx * e[2],
        sy = dz * e[4] - dx * e[6],
        sz = dz * e[8] - dx * e[10]
      const lateral = dz * (e[12] - x) - dx * (e[14] - z)
      const pos = g.attributes.position
      for (let i = 0; i < pos.count; i++) {
        const px = pos.getX(i),
          py = pos.getY(i),
          pz = pos.getZ(i),
          y = h + a * px + b * py + c * pz
        if (y - bedTop - 0.03 >= lowest) continue
        const across = Math.abs(lateral + sx * px + sy * py + sz * pz)
        const supported = across <= 1.117
        let floor = supported ? bedTop : surface
        if (supported && bedTop - bedBottom > 0.0001) {
          const u = clamp(96 + 32 * (origin + rx * px + ry * py + rz * pz), 0, 191.999)
          const j = Math.floor(u)
          floor = bedHeights[j] + (bedHeights[j + 1] - bedHeights[j]) * (u - j)
        }
        if (supported && across > 0.94) floor += 0.028
        lowest = Math.min(lowest, y - floor)
      }
    })
    root.position.y += 0.002 - lowest + fall.bounce
    if (fault >= crashTiming.rest) restHeight = root.position.y - base
  }
  function setState(next) {
    state = next
    if (!course) return
    packs.forEach((bag, i) =>
      bag.userData.indicators.forEach((led, j) => {
        led.visible = j < (state.level.capacities[i] ?? 0)
        led.material = j < (state.stacks[i] ? spaceUsed(state, i) : 0) ? M.cyan : M.rubber
      }),
    )
    for (const pin of stationPins) {
      const { stop, index, branch, route } = pin.sign
      const used = state.stops.slice(0, state.station).some((s) => s.edge === stop.edge)
      pin.el.classList.toggle('done', used)
      const suffix = branch ? String.fromCharCode(65 + route) : ''
      pin.el.querySelector('b').textContent = used ? '✓' : String(index + 1).padStart(2, '0') + suffix
    }
    measure()
  }
  function newCourse(next) {
    fx.reset()
    if (course && state.level === next.level) {
      resetRun(next)
      return
    }
    course?.dispose()
    if (shadowPlane) {
      scene.remove(shadowPlane)
      shadowPlane.geometry.dispose()
      shadowPlane.material.map.dispose()
      shadowPlane.material.dispose()
    }
    state = next
    course = buildCourse(scene, state.level, callbacks.patrolAlert)
    track = course.tracks[0]
    layer.clear()
    stationPins.length = hitMeshes.length = bounds.length = 0
    const stamp = document.createElement('canvas')
    stamp.width = stamp.height = 512
    const ctx = stamp.getContext('2d'),
      scale = 512 / 46,
      seen = new Set()
    for (const route of course.tracks)
      for (
        let d = -course.apron;
        d < (state.level.demo ? route.edges.home[1] : route.length);
        d += 0.46
      ) {
        const [x, z, dx, dz] = route.point(d),
          y = route.heightAt(d)
        for (const side of [-1, 1]) bounds.push(V(x - side * 1.13 * dz, y, z + side * 1.13 * dx))
        const key = Math.round(x * 1.8) + ',' + Math.round(z * 1.8)
        if (seen.has(key)) continue
        seen.add(key)
        const cx = (x + 23.12) * scale,
          cy = (z + 22.91) * scale,
          r = 1.67 * scale,
          g = ctx.createRadialGradient(cx, cy, 0.25 * scale, cx, cy, r)
        g.addColorStop(0, 'rgba(38,46,37,.13)')
        g.addColorStop(1, 'rgba(38,46,37,0)')
        ctx.fillStyle = g
        ctx.fillRect(cx - r, cy - r, 2 * r, 2 * r)
      }
    shadowPlane = mesh(
      scene,
      new T.PlaneGeometry(46, 46),
      new T.MeshBasicMaterial({
        map: new T.CanvasTexture(stamp),
        transparent: true,
        depthWrite: false,
      }),
      0,
      studioFloorY + 0.009,
      0,
    )
    shadowPlane.rotation.x = -PI / 2
    shadowPlane.castShadow = shadowPlane.receiveShadow = false
    for (const sign of course.signs) {
      const { stop, track: road, branch, route } = sign,
        [x, z, dx, dz] = road.point(stop.center),
        y = road.heightAt(stop.center)
      const h = {
        ...jobHeights,
        pump: 1.31,
        signal: 2.05,
        frost: 3.47,
        snips: 1.84,
        fan: 2.21,
        magnet: 1.31,
        carrot: 1.84,
        umbrella: 5.15,
        hammer: 1.65,
        cell: 2.9,
        boots: 1.68,
        foam: 0.39,
        striker: 0.7,
        board: 0.15,
        jet: -0.3,
      }[stop.kind]
      const pin = layer.add(
        'station' + (branch && route ? ' alternate' : ''),
        '<b></b>' + gear[stop.kind].obstacle,
        true,
      )
      pin.sign = sign
      pin.anchor.set(x, y + h, z)
      pin.dy = -12
      pin.el.dataset.station = stop.edge
      pin.el.onclick = () => callbacks.hint(stop.kind)
      pin.el.setAttribute(
        'aria-label',
        gear[stop.kind].obstacle + ' clue' + (branch ? ' · ' + state.level.branches[route].name : ''),
      )
      stationPins.push(pin)
      bounds.push(pin.anchor.clone())
      if (stop.kind === 'jet') {
        for (const u of [0.25, 0.5, 0.75]) {
          const [bx, bz, tx, tz] = road.point(stop.center + (2 * u - 1) * (stop.half + approach))
          const { side } = flightBypass(u, stop.half)
          bounds.push(V(bx - tz * side, y + 3.05, bz + tx * side))
        }
      }
      const box = new T.Mesh(hitGeo, hitMat)
      box.position.set(x, y + h / 2, z)
      box.rotation.y = Math.atan2(dx, dz)
      box.scale.set(2.28, Math.max(0.4, h), 2 * stop.half)
      box.updateMatrixWorld()
      box.userData.kind = stop.kind
      hitMeshes.push(box)
    }
    divider.visible = state.stacks.length > 1
    packs.forEach((mount, i) => {
      mount.visible = i < state.stacks.length
      mount.position.set(state.stacks.length === 1 ? 0 : i === 0 ? -0.256 : 0.256, 0.47, -0.368)
    })
    resetRun(next)
  }
  function resetRun(next) {
    if (ratio !== maxRatio) {
      ratio = maxRatio
      renderer.setPixelRatio(ratio)
    }
    track = course.tracks[0]
    fitCourse()
    restHeight = bedTop = null
    robot.root.rotation.x = 0
    nextShadow = 0
    first = true
    lastD = walk = fault = celebration = 0
    restYaw = yaw = angle + 0.43
    junctionGaze = 0
    input.reset()
    stationPins.forEach((p) => {
      p.biasX = p.biasY = undefined
    })
    setState(next)
  }
  function setRoute(choice) {
    track = course.tracks[choice]
    lastD = track.atNode.fork
    return track
  }
  const fit = document.getElementById('fit')
  function fitCourse() {
    angle = width < height * 0.83 ? -0.64 : -0.53
    elevation = width < height * 0.83 ? 0.67 : 0.55
    if (state?.level.demo) {
      const kind = state.level.stops[0].kind
      angle =
        {
          screw: -0.74,
          key: -0.8,
          water: -0.62,
          drain: -0.58,
          pin: -0.41,
          crank: -0.786,
          tape: -0.69,
          torch: -1.024,
          clock: -0.63,
          broom: -0.52,
          bat: -0.937,
          magnet: -0.58,
          signal: 0.79,
          pump: -0.897,
          snips: -0.517,
          cell: -0.524,
          fan: -0.593,
          frost: -1.012,
          hammer: -0.33,
          boots: 0.801,
          striker: -0.57,
          umbrella: 0.531,
          carrot: -0.463,
        }[kind] ?? 0.41
      elevation =
        {
          bat: 0.34,
          drain: 0.59,
          fan: 0.55,
          signal: 0.524,
          umbrella: 0.277,
          striker: 0.587,
          frost: 0.29,
          carrot: 0.391,
        }[kind] ?? 0.385
    }
    zoom = 1
    offsetX = offsetY = 0
    fit.hidden = true
  }
  fit.onclick = () => {
    fitCourse()
    interactionUntil = performance.now() + 600
    measure()
  }
  const input = fieldInput(canvas, {
    orbit(dx, dy) {
      interactionUntil = performance.now() + 450
      fit.hidden = false
      angle -= dx * 0.006
      elevation = clamp(elevation + dy * 0.005, 0.27, 1.19)
    },
    inspect(factor, from, to) {
      interactionUntil = performance.now() + 450
      if (!height) return
      const b = wrap.getBoundingClientRect(),
        old = zoom
      zoom = clamp(old * factor, 0.33, 1.45)
      // Preserve the projected point beneath the cursor or the midpoint between the two fingers.
      const midX = b.left + width / 2 + shiftX,
        midY = b.top + height / 2 - frameOffset
      const room = Math.max(0, 1 - zoom) * span * 0.64
      offsetX = clamp(
        offsetX + (((from.x - midX) * old - (to.x - midX) * zoom) * span) / height,
        (-room * width) / height,
        (room * width) / height,
      )
      offsetY = clamp(
        offsetY + (((midY - from.y) * old - (midY - to.y) * zoom) * span) / height,
        -room,
        room,
      )
      fit.hidden = Math.abs(zoom - 1) < 0.022 && Math.hypot(offsetX, offsetY) < 0.1
    },
    tap({ x, y }) {
      const b = wrap.getBoundingClientRect()
      ndc.set(((x - b.left) / width) * 2 - 1, 1 - ((y - b.top) / height) * 2)
      ray.setFromCamera(ndc, camera)
      const hit = ray.intersectObjects(hitMeshes, false)[0]
      if (hit) callbacks.hint(hit.object.userData.kind)
    },
  })
  function draw({ distance, p, time, dt, discardTime, departure = 1, pickup = 1 }) {
    if (!course || !width || !height) return
    const { phase, station } = state,
      stop = track.stations[station],
      planning = phase === 'pack',
      wrong = phase === 'mishap',
      id = wrong ? state.mistake : phase === 'cross' ? stop.kind : null,
      gag = wrong ? pratfall(outtake(id, stop.kind).beat, p) : null,
      getting = id && pickup < 1
    const motion = id ? actionAt(id, p) : { lift: 0, w: 0, crouch: 0 },
      [x, z, dx, dz] = track.point(distance),
      base = track.walkHeight(distance)
    if (wrong) {
      motion.lift = (id === 'jet' ? 0.83 * pulse(0.08, 0.23, 0.37, 0.54, p) : 0) + gag.jump
      motion.w = pulse(0.025, 0.15, 0.55, 0.88, p)
      motion.crouch = 0.48 * pulse(0.1, 0.17, 0.3, 0.43, p) + 0.5 * gag.hit
    }
    const flight = !wrong && id === 'jet' ? flightBypass(motion.travel, stop.half) : null
    const [, , nx, nz] = track.point(distance + 0.39),
      turn = clamp((dx * nz - dz * nx) * 3, -1, 1),
      forward = Math.atan2(dx, dz),
      pivot = !planning && departure < 1,
      newYaw = planning ? restYaw : forward + (flight?.heading ?? 0)
    yaw = pivot
      ? restYaw + angleDelta(forward, restYaw) * smooth(0.06, 0.93, departure)
      : yaw + angleDelta(newYaw, yaw) * ease(dt, 12)
    let glance = 0
    if (phase === 'junction') {
      const [a, b] = course.tracks.map((r) => {
        const [, , tx, tz] = r.point(r.atNode.fork + 0.48)
        return clamp(angleDelta(Math.atan2(tx, tz), yaw), -0.81, 0.81)
      })
      glance = a + (b - a) * smooth(-0.72, 0.72, Math.sin(time * 1.48))
    }
    junctionGaze += (glance - junctionGaze) * ease(dt, 5)
    walk +=
      ((phase === 'run' ? smooth(0.66, 1, departure) : id && !getting ? 1 : 0) - walk) * ease(dt, 10)
    const carved = !wrong && id === 'board' ? boardRide(distance, stop.center, stop.half, p) : null
    const side = flight?.side ?? (carved?.wet ?? 0) * 0.07 * Math.sin(p * 6.28)
    if (phase === 'failed' && !fault) {
      const visibleSide = Math.sin(angle) * dz - Math.cos(angle) * dx
      fallPath = course.rollSite(distance, track, visibleSide > 0 ? 1 : -1)
    }
    fault = phase === 'failed' ? fault + dt : 0
    celebration = phase === 'won' ? celebration + dt : 0
    const fall = phase === 'failed' ? shutdownFall(fault) : null
    if (fall) {
      const roll = smooth(1.61, 2.67, fault)
      fall.sign = fallPath.sign
      fall.steer = roll * fallPath.steer
      fall.skid += roll * fallPath.shift
      fall.side += roll * (fallPath.range - 2.75)
    }
    const skid = fall?.skid ?? 0
    const lateral = fall ? fall.sign * fall.side : -side
    robot.root.position.set(
      x + dz * lateral + dx * skid,
      base + motion.lift + (carved?.heave ?? 0),
      z - dx * lateral + dz * skid,
    )
    robot.root.rotation.order = 'YXZ'
    robot.root.rotation.y = yaw + (gag?.spin ?? 0)
    robot.root.rotation.z = flight?.bank ?? carved?.roll ?? 0
    const slope = (track.walkHeight(distance + 0.06) - track.walkHeight(distance - 0.06)) / 0.12
    if (fall) {
      robot.root.rotation.y += fall.steer
      robot.root.rotation.x = fall.angle - Math.atan(slope) * (1 - fall.drop)
      robot.root.rotateY(fall.sign * fall.spin)
    } else robot.root.rotation.x += (-Math.atan(slope) - robot.root.rotation.x) * ease(dt, 10)
    const onRamp =
      (id === 'signal' && !wrong) ||
      (phase === 'run' && distance > track.rise[0] - 0.7 && distance < track.rise[1] + 0.7)
    robot.pose(time, {
      mode: getting ? 'draw' : (id ?? (planning ? 'idle' : phase)),
      tool: state.active?.kind,
      sourceBag: state.active?.bag,
      pickup,
      p,
      distance,
      walk,
      turn,
      departure: pivot ? departure : 1,
      glance: junctionGaze,
      crouch:
        motion.crouch +
        (fall ? 0.8 * fall.buckle - 0.5 * fall.brace - 0.63 * fall.tuck - 0.69 * fall.settled : 0),
      fall,
      w: motion.w,
      discardTime,
      faultTime: fault,
      ground: onRamp
        ? {
            heightAt: id === 'signal' ? track.walkHeight : track.heightAt,
            distance,
            base,
            tilt: robot.root.rotation.x,
            forward: dx * Math.sin(yaw) + dz * Math.cos(yaw),
            sideways: dx * Math.cos(yaw) - dz * Math.sin(yaw),
          }
        : null,
      celebration: smooth(0, 0.46, celebration),
    })
    if (fall) seatOnDeck(distance, base, x, z, dx, dz, fall)
    if (gag) {
      robot.body.rotation.x += gag.lean
      robot.body.rotation.z += 0.21 * gag.wobble + gag.shake
      robot.head.rotation.x -= 0.32 * gag.hit
      robot.head.rotation.z += 0.19 * gag.wobble
      for (const [i, arm] of robot.arms.entries()) {
        arm.shoulder.rotation.z += (i ? 1 : -1) * gag.hit * (1.12 + 0.35 * Math.sin(p * 47 + i))
        arm.elbow.rotation.x -= 0.41 * gag.hit
      }
    }
    const usingHammer = state.active?.kind === 'hammer'
    if (getting && !usingHammer) {
      const bag = state.active.bag,
        s = bag === 1 ? 1 : -1
      const rise = smooth(0.17, 0.4, pickup),
        around = smooth(0.38, 0.66, pickup),
        handoff = smooth(0.63, 0.82, pickup)
      const x = packs[bag].position.x + (s * 0.62 - packs[bag].position.x) * rise
      const y = 0.8 + 0.16 * rise - 0.4 * around
      const z = -0.37 + 0.66 * around
      const weight = pulse(0, 0.18, 0.79, 1, pickup)
      robot.body.localToWorld(
        gripTarget.set(x * (1 - handoff) - 0.16 * handoff, y - 0.12 * handoff, z + 0.07 * handoff),
      )
      robot.reachArm(bag === 1 ? 1 : 0, gripTarget, weight)
      if (bag === 1) robot.reachArm(0, gripTarget, pulse(0.5, 0.73, 0.8, 1, pickup))
      robot.head.rotation.y += s * 0.38 * pulse(0.02, 0.26, 0.49, 0.78, pickup)
    }
    const fixture = !state.mistake && stop ? course.sockets.get(stop.edge) : null
    const socket = usingHammer && state.active.bag === 1 ? fixture?.userData.otherHand : fixture
    const contact = toolContact(id, p)
    if (wrong && usingHammer) {
      const pitch =
        0.9 - 1.98 * pulse(0.04, 0.19, 0.22, 0.31, p) + 0.78 * pulse(0.22, 0.31, 0.35, 0.46, p)
      hammerHand.pose(
        state.active.bag,
        Math.abs(packs[state.active.bag].position.x),
        'cross',
        pickup,
        0,
        null,
        null,
        pitch,
      )
    } else if (usingHammer) {
      const bag = state.active.bag
      hammerHand.pose(bag, Math.abs(packs[bag].position.x), phase, pickup, discardTime, socket, contact)
    } else if (socket && contact?.weight) {
      socket.localToWorld(gripTarget.set(0, contact.y, contact.z))
      robot.reachArm(0, gripTarget, contact.weight)
      robot.head.rotation.x += contact.weight * (id === 'cell' ? 0.14 : 0.22)
      robot.head.rotation.y -= contact.weight * 0.23
    }
    if (gestures[id] && !getting) {
      const cast = castPose(id, p)
      robot.root.localToWorld(gripTarget.set(cast.x, cast.y, cast.z))
      robot.reachArm(0, gripTarget, cast.aim)
      if (id === 'bat') {
        // Bottom hand trails the top knuckles as the barrel accelerates.
        const gap = 0.139
        robot.root.localToWorld(
          gripTarget.set(
            cast.x - gap * Math.sin(cast.yaw) * Math.sin(cast.pitch),
            cast.y - gap * Math.cos(cast.pitch),
            cast.z - gap * Math.cos(cast.yaw) * Math.sin(cast.pitch),
          ),
        )
        robot.reachArm(1, gripTarget, cast.aim)
        robot.head.rotation.y += cast.aim * (0.34 * smooth(0.29, 0.485, p) - 0.23)
        robot.head.rotation.x -= 0.48 * cast.aim * smooth(0.335, 0.49, p)
      }
      if (id === 'pump') {
        robot.root.localToWorld(gripTarget.set(-0.138, cast.y, 0.43))
        robot.reachArm(1, gripTarget, cast.aim)
      }
      robot.head.rotation.y += cast.x * cast.aim * 0.37
      robot.head.rotation.x += (1.35 - cast.y) * cast.aim * 0.49
    }
    if (wrong && !getting && ['cell', 'striker'].includes(id)) {
      const push = pulse(0.09, 0.287, 0.345, 0.52, p)
      robot.root.localToWorld(gripTarget.set(-0.38, 1.23 - 0.22 * push, 0.28 + 0.44 * push))
      robot.reachArm(0, gripTarget, push)
    }
    if (id === 'foam') {
      const aim = foamAim(p),
        weight = pulse(0.025, 0.11, 0.5, 0.64, p)
      robot.root.localToWorld(gripTarget.set(0.27 + aim.x * 0.26, 1.15 + aim.z * 0.075, 0.48))
      robot.reachArm(1, gripTarget, weight)
      robot.head.rotation.y += weight * aim.x * 0.35
      robot.head.rotation.x += weight * 0.16
    }
    footprint.visible = !['board', 'foam', 'jet'].includes(id)
    footprint.position.set(x, base + 0.012, z)
    if (fall) {
      const back = 1.28 * Math.sin(-fall.angle)
      footprint.position.set(
        robot.root.position.x - Math.sin(forward + fall.steer) * back,
        fall.side > 1.14 ? studioFloorY + 0.014 : base + 0.012,
        robot.root.position.z - Math.cos(forward + fall.steer) * back,
      )
    }
    footprint.scale.z = fall ? 1 + 1.93 * Math.abs(Math.sin(fall.angle)) : 1
    footprint.rotation.y = forward + (fall?.steer ?? 0)
    footprint.material.opacity = fall
      ? (0.31 - 0.9 * fall.bounce) * (1 - smooth(0.48, 1.14, fall.side) + fall.drop)
      : 0.37 / (1 + 1.9 * motion.lift)
    if (
      footprint.visible &&
      (footprint.userData.track !== track ||
        footprint.userData.d !== distance ||
        !!fall !== footprint.userData.flat)
    ) {
      const vertices = footprint.geometry.attributes.position
      for (let i = 0; i < vertices.count; i += 3) {
        const y = fall ? 0 : track.walkHeight(distance + vertices.getZ(i)) - base
        for (let j = i; j < i + 3; j++) vertices.setY(j, y)
      }
      vertices.needsUpdate = true
      footprint.userData.flat = !!fall
      footprint.userData.d = distance
      footprint.userData.track = track
    }
    packs.forEach((bag, i) => {
      bag.userData.lid.rotation.x +=
        ((state.active?.bag === i && id
          ? getting
            ? 1.05 * pulse(0, 0.15, 0.51, 0.79, pickup)
            : !pickupSeconds[id] && p < 0.18
              ? 0.85
              : 0
          : 0) -
          bag.userData.lid.rotation.x) *
        ease(dt, 12)
    })
    const { wake } = fx.update({
      state,
      p,
      time,
      dt,
      distance,
      track,
      discardTime,
      socket,
      contact,
      hammerHand: usingHammer ? hammerHand : null,
      pickup,
      bagMount: state.active ? packs[state.active.bag] : null,
      pixels: (ratio * height) / frustum,
      dropSite: course.dropSite,
      fall,
    })
    course.update(time, state, p, wake)
    if (!input.active() && distance > lastD) angle += (distance - lastD) * 0.009
    lastD = distance
    eye.set(
      Math.sin(angle) * Math.cos(elevation),
      Math.sin(elevation),
      Math.cos(angle) * Math.cos(elevation),
    )
    right.set(Math.cos(angle), 0, -Math.sin(angle))
    up.crossVectors(eye, right)
    const aspect = width / height
    if (first || framedAngle !== angle || framedElevation !== elevation) {
      framedAngle = angle
      framedElevation = elevation
      let minX = Infinity,
        maxX = -Infinity,
        minY = Infinity,
        maxY = -Infinity
      for (const v of bounds) {
        const a = v.dot(right),
          b = v.dot(up)
        minX = Math.min(a, minX)
        maxX = Math.max(a, maxX)
        minY = Math.min(b, minY)
        maxY = Math.max(b, maxY)
      }
      worldX = (minX + maxX) / 2
      worldY = (minY + maxY) / 2
      const centerX = width / 2 + shiftX,
        centerY = height / 2 - frameOffset,
        sideRoom = Math.max(width * 0.3, width - centerX - 14),
        topRoom = Math.max(height * 0.24, centerY - headerHeight - 9),
        bottomRoom = Math.max(height * 0.24, height - centerY - 24)
      span = Math.max(
        ((maxX - minX + 0.95) * height) / (2 * sideRoom),
        ((maxY - minY + 1.6) * height) / (2 * Math.min(topRoom, bottomRoom)),
      )
      // Only the near-left corner loses space to the bag. Let the rest of the track use the full field.
      if (packEdge > 10 && centerX > packEdge) {
        for (const v of bounds) {
          const left = worldX - v.dot(right) + 0.45,
            down = worldY - v.dot(up) + 0.45
          if (left <= 0 || (down <= 0 && packTop >= centerY)) continue
          const across = left / (centerX - packEdge)
          const above = packTop > centerY ? down / (packTop - centerY) : Infinity
          span = Math.max(span, height * Math.min(across, above))
        }
      }
    }
    if (state.level.demo) {
      const jet = state.level.stock[0] === 'jet'
      const apronShift = -course.apron * 0.46
      worldX = apronShift * right.x
      const rain = state.level.stops[0].kind === 'umbrella'
      worldY = (rain ? 2.756 : jet ? 1.53 : 1.685) * up.y + apronShift * up.x
      // Keep the closer presentation centred even after rotating a long diorama.
      const projectedDepth =
        (3.6 - apronShift) * Math.abs(Math.sin(angle)) + 1.14 * Math.abs(Math.cos(angle))
      span = Math.max(
        rain ? 7.633 : jet ? 6.32 : 5.78,
        (8.74 + course.apron) / aspect,
        2.14 * (projectedDepth * Math.sin(elevation) + 1.51 * Math.cos(elevation)),
      )
      // Keep the ground clear of the persistent pair selectors during the toss.
      const landing = smooth(0.08, 0.81, discardTime)
      worldY -= landing * (rain ? 0.92 : 0.58)
      span += landing * 0.4
      if (fall) {
        const focus = smooth(0.19, 1.31, fault)
        worldX += (footprint.position.dot(right) - worldX) * focus * 0.72
        worldY += (footprint.position.dot(up) + 0.55 * up.y - worldY) * focus * 0.74
      }
      shiftX = 0
      frameOffset = (-0.024 + 0.057 * landing) * height
    }
    const desired = span * zoom,
      k = first ? 1 : ease(dt, 8)
    frustum += (desired - frustum) * k
    look
      .copy(right)
      .multiplyScalar(worldX + offsetX - (frustum * shiftX) / height)
      .addScaledVector(up, worldY + offsetY - (frustum * frameOffset) / height)
    if (fall && !state.level.demo && zoom >= 0.98) {
      // Only move the wide view if the roll would leave the playable frame.
      const inset = frustum * 0.14 + 1.16
      const limitX = Math.max(0, (frustum * aspect) / 2 - inset)
      const limitY = Math.max(0, frustum / 2 - inset)
      const x = footprint.position.dot(right) - look.dot(right)
      const y = footprint.position.dot(up) - look.dot(up)
      look
        .addScaledVector(right, x - clamp(x, -limitX, limitX))
        .addScaledVector(up, y - clamp(y, -limitY, limitY))
    }
    target.lerp(look, k)
    camera.position.copy(target).addScaledVector(eye, 45)
    camera.lookAt(target)
    camera.left = (-frustum * aspect) / 2
    camera.right = -camera.left
    camera.top = frustum / 2
    camera.bottom = -camera.top
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    for (const pin of stationPins) {
      const { index, branch, route } = pin.sign
      pin.visible =
        (planning || phase === 'junction' || index >= state.station) &&
        (state.choice === null || !branch || route === state.choice)
      if (phase === 'won') pin.visible = false
    }
    // Keep the runner and the working tool clear of station labels as the camera orbits.
    const feet = look.copy(robot.root.position).project(camera)
    const sx = ((1 + feet.x) * width) / 2,
      sy = ((1 - feet.y) * height) / 2,
      unit = height / frustum
    const occupied = keepouts.concat({
      l: sx - 0.6 * unit,
      r: sx + 0.6 * unit,
      t: sy - 2.58 * unit,
      b: sy + 0.13 * unit,
    })
    layer.arrange(camera, width, height, occupied, dt)
    if (first || time >= nextShadow) {
      renderer.shadowMap.needsUpdate = true
      nextShadow = time + (planning || celebration > 4.5 || fault > 4.5 ? 0.4 : 1 / 15)
    }
    renderer.render(scene, camera)
    first = false
  }
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault()
    input.reset()
    callbacks.graphics(false)
  })
  canvas.addEventListener('webglcontextrestored', () => {
    // The light probe is a render target. Its contents must be rendered again after GPU loss.
    environment.dispose()
    environment = studioEnvironment(renderer)
    scene.environment = environment.texture
    renderer.shadowMap.needsUpdate = true
    measure()
    callbacks.graphics(true)
  })
  function adapt(frameMs) {
    const next =
      frameMs > 41
        ? Math.max(Math.min(maxRatio, 1), ratio - 0.11)
        : frameMs < 34.4
          ? Math.min(maxRatio, ratio + 0.06)
          : ratio
    if (Math.abs(ratio - next) > 0.02) {
      ratio = next
      renderer.setPixelRatio(ratio)
    }
  }
  return {
    newCourse,
    setState,
    setRoute,
    draw,
    beginDiscard: fx.beginDiscard,
    adapt,
    inspecting: () => input.active() || performance.now() < interactionUntil,
  }
}
