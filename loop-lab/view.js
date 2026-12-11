import { T, PI, V, M, group, mesh, box, plate, cyl, print, bake, studio, lights } from './model-kit.js'
import { buildRobot } from './robot.js'
import { buildCourse } from './course.js'
import { gear, spaceUsed } from './rules.mjs'
import { effects } from './effects.js'
import { clamp, smooth, actionAt, boardRide } from './motion.mjs'

const ease = (dt, k) => 1 - Math.exp(-dt * k)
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
  const o = mesh(parent, new T.PlaneGeometry(w, h), material)
  o.rotation.x = -PI / 2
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
  mount.userData.indicators = Array.from({ length: 4 }, (_, i) =>
    box(mount, (i - 1.5) * 0.062, 0.105, -0.234, 0.043, 0.025, 0.012, M.rubber),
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
    powerPreference: 'high-performance',
  })
  renderer.outputColorSpace = T.SRGBColorSpace
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.05
  renderer.setClearColor(0xffffff, 0)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFSoftShadowMap
  const maxRatio = Math.min(devicePixelRatio || 1, 1.65)
  renderer.setPixelRatio(maxRatio)
  const canvas = renderer.domElement
  canvas.setAttribute('aria-label', 'KIP and the obstacle course')
  wrap.append(canvas)
  const scene = studio(renderer)
  lights(scene, true)
  const robot = buildRobot(scene),
    packs = [packShell(robot.body, 0), packShell(robot.body, 1)],
    fx = effects(scene, robot)
  const floor = mesh(
    scene,
    new T.PlaneGeometry(190, 190),
    new T.ShadowMaterial({ color: 0x5a6154, opacity: 0.24 }),
    0,
    -0.077,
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
    up = V()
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
  let drag = null,
    lastD = 0,
    yaw = 1.47,
    walk = 0,
    fault = 0,
    celebration = 0,
    ratio = maxRatio,
    keepouts = []
  function measure() {
    width = wrap.clientWidth
    height = wrap.clientHeight
    if (!width || !height) return
    renderer.setSize(width, height, false)
    const w = wrap.getBoundingClientRect()
    keepouts = ['readout', 'fork-choice']
      .map((k) => document.getElementById(k))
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
    stationPins.forEach((p) => (p.width = 0))
  }
  const observer = new ResizeObserver(measure)
  observer.observe(wrap)
  observer.observe(document.getElementById('readout'))
  measure()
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
    course = buildCourse(scene, state.level)
    track = course.tracks[0]
    layer.clear()
    stationPins.length = hitMeshes.length = bounds.length = 0
    const stamp = document.createElement('canvas')
    stamp.width = stamp.height = 512
    const ctx = stamp.getContext('2d'),
      scale = 512 / 46,
      seen = new Set()
    for (const route of course.tracks)
      for (let d = 0; d < route.length; d += 0.46) {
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
      -0.068,
      0,
    )
    shadowPlane.rotation.x = -PI / 2
    shadowPlane.castShadow = shadowPlane.receiveShadow = false
    for (const sign of course.signs) {
      const { stop, track: road, branch, route } = sign,
        [x, z, dx, dz] = road.point(stop.center),
        y = road.heightAt(stop.center)
      const h = {
        rope: 1.65,
        cell: 2.9,
        boots: 1.68,
        foam: 1.23,
        striker: 0.7,
        board: 0.15,
        jet: 0.15,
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
      const box = new T.Mesh(hitGeo, hitMat)
      box.position.set(x, y + h / 2, z)
      box.rotation.y = Math.atan2(dx, dz)
      box.scale.set(2.28, Math.max(0.4, h), 2 * stop.half)
      box.updateMatrixWorld()
      box.userData.kind = stop.kind
      hitMeshes.push(box)
    }
    packs.forEach((mount, i) => {
      mount.visible = i < state.stacks.length
      mount.position.set(state.stacks.length === 1 ? -0.095 : i === 0 ? -0.256 : 0.256, 0.47, -0.368)
    })
    resetRun(next)
  }
  function resetRun(next) {
    track = course.tracks[0]
    angle = width < height * 0.76 ? -0.68 : -0.38
    elevation = width < height * 0.76 ? 0.84 : 0.65
    zoom = 1
    first = true
    lastD = walk = fault = celebration = 0
    yaw = 1.47
    drag = null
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
  canvas.addEventListener('pointerdown', (e) => {
    if (drag || e.button > 0) return
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, angle, elevation, moved: false }
    canvas.setPointerCapture?.(e.pointerId)
  })
  window.addEventListener('pointermove', (e) => {
    if (!drag || drag.id !== e.pointerId) return
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y
    if (Math.hypot(dx, dy) > 4) drag.moved = true
    if (drag.moved) {
      angle = drag.angle - dx * 0.006
      elevation = clamp(drag.elevation + dy * 0.005, 0.27, 1.19)
    }
  })
  window.addEventListener('pointerup', (e) => {
    if (!drag || drag.id !== e.pointerId) return
    if (!drag.moved) {
      const b = wrap.getBoundingClientRect()
      ndc.set(((e.clientX - b.left) / width) * 2 - 1, 1 - ((e.clientY - b.top) / height) * 2)
      ray.setFromCamera(ndc, camera)
      const hit = ray.intersectObjects(hitMeshes, false)[0]
      if (hit) callbacks.hint(hit.object.userData.kind)
    }
    drag = null
  })
  window.addEventListener('pointercancel', () => (drag = null))
  window.addEventListener('blur', () => (drag = null))
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault()
      zoom = clamp(zoom * Math.exp(e.deltaY * 0.001), 0.62, 1.55)
    },
    { passive: false },
  )
  function draw({ distance, p, time, dt, discardTime }) {
    if (!course || !width || !height) return
    const { phase, station } = state,
      stop = track.stations[station],
      planning = phase === 'pack',
      id = phase === 'cross' ? stop.kind : null
    const motion = id ? actionAt(id, p) : { lift: 0, w: 0, crouch: 0 },
      [x, z, dx, dz] = track.point(distance),
      base = track.walkHeight(distance)
    const [, , nx, nz] = track.point(distance + 0.39),
      turn = clamp((dx * nz - dz * nx) * 3, -1, 1),
      newYaw = planning ? 1.47 : Math.atan2(dx, dz)
    yaw += Math.atan2(Math.sin(newYaw - yaw), Math.cos(newYaw - yaw)) * ease(dt, 12)
    walk += ((phase === 'run' || id ? 1 : 0) - walk) * ease(dt, 10)
    const carved = id === 'board' ? boardRide(distance, stop.center, stop.half, p) : null
    const side = carved?.wet * 0.07 * Math.sin(p * 6.28) || 0
    fault = phase === 'failed' ? fault + dt : 0
    celebration = phase === 'won' ? celebration + dt : 0
    robot.root.position.set(x - dz * side, base + motion.lift + (carved?.heave ?? 0), z + dx * side)
    robot.root.rotation.order = 'YXZ'
    robot.root.rotation.y = yaw
    robot.root.rotation.z = carved?.roll ?? 0
    robot.root.rotation.x +=
      (-Math.atan((track.walkHeight(distance + 0.06) - track.walkHeight(distance - 0.06)) / 0.12) -
        robot.root.rotation.x) *
      ease(dt, 10)
    robot.pose(time, {
      mode: id ?? (planning ? 'idle' : phase),
      p,
      distance,
      walk,
      turn,
      crouch: motion.crouch + (phase === 'failed' ? 0.6 * smooth(0.1, 0.85, fault) : 0),
      w: motion.w,
      wallAhead: stop ? stop.center - distance : 0,
      lift: motion.lift,
      discardTime,
      faultTime: fault,
      celebration: smooth(0, 0.46, celebration),
    })
    footprint.visible = !['board', 'foam', 'jet'].includes(id)
    footprint.position.set(x, base + 0.012, z)
    packs.forEach((bag, i) => {
      bag.userData.lid.rotation.x +=
        ((state.active?.bag === i && id && p < 0.18 ? 0.85 : 0) - bag.userData.lid.rotation.x) *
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
      socket: stop ? course.sockets.get(stop.edge) : null,
      pixels: (ratio * height) / frustum,
      dropSite: course.dropSite,
    })
    course.update(time, state, p, wake, distance)
    if (!drag && distance > lastD) angle += (distance - lastD) * 0.022
    lastD = distance
    eye.set(
      Math.sin(angle) * Math.cos(elevation),
      Math.sin(elevation),
      Math.cos(angle) * Math.cos(elevation),
    )
    right.set(Math.cos(angle), 0, -Math.sin(angle))
    up.crossVectors(eye, right)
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
    const aspect = width / height,
      margin = height < 360 ? 1.2 : 1.85
    const desired =
        Math.max(
          (maxX - minX + margin) / aspect,
          ((maxY - minY + 1.8) * height) / Math.max(height * 0.66, height - 56),
        ) * zoom,
      k = first ? 1 : ease(dt, 6)
    frustum += (desired - frustum) * k
    look
      .copy(right)
      .multiplyScalar((minX + maxX) / 2)
      .addScaledVector(up, (minY + maxY) / 2 - (frustum * 16) / height)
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
    renderer.render(scene, camera)
    first = false
  }
  function adapt(frameMs) {
    const next =
      frameMs > 30
        ? Math.max(0.85, ratio - 0.13)
        : frameMs < 17
          ? Math.min(maxRatio, ratio + 0.06)
          : ratio
    if (Math.abs(ratio - next) > 0.02) {
      ratio = next
      renderer.setPixelRatio(ratio)
    }
  }
  return { newCourse, setState, setRoute, draw, beginDiscard: fx.beginDiscard, adapt }
}
