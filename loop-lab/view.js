import { T, PI, V, M, group, mesh, box, plate, cyl, print, bake, studio, lights } from './model-kit.js'
import { buildRobot } from './robot.js'
import { buildCourse } from './course.js'
import { gear, bagName, spaceUsed } from './rules.mjs'
import { effects } from './effects.js'
import { clamp, smooth, actionAt } from './motion.mjs'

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
  function arrange(camera, width, height, keepouts) {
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
      p.px = best.x
      p.py = best.y
      placed.push(best.r)
      p.el.style.transform =
        'translate(' + Math.round(best.r.l + 3) + 'px,' + Math.round(best.r.t + 3) + 'px)'
      p.line.setAttribute('x1', ax)
      p.line.setAttribute('y1', ay)
      p.line.setAttribute('x2', best.x)
      p.line.setAttribute('y2', best.y)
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
  canvas.setAttribute('aria-label', 'KIP, ground tools and obstacle course')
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
    ndc = new T.Vector2(),
    plane = new T.Plane()
  const target = V(),
    look = V(),
    eye = V(),
    right = V(),
    up = V(),
    delta = V(),
    drop = V(),
    cameraDirection = V(),
    lifted = V()
  const layer = pinLayer(pins, leaders),
    bagPins = [],
    toolPins = [],
    stationPins = []
  let state,
    course,
    forkPin,
    bounds = [],
    shadows,
    width = 0,
    height = 0,
    angle = -0.26,
    elevation = 0.57,
    zoom = 1,
    frustum = 15,
    first = true
  let selected = null,
    drag = null,
    follow = false,
    keepouts = [],
    walking = 0,
    yaw = 1.47,
    cameraYaw = -0.26,
    celebration = 0,
    hot = -1,
    ratio = maxRatio
  function measure() {
    width = wrap.clientWidth
    height = wrap.clientHeight
    if (!width || !height) return
    renderer.setSize(width, height, false)
    keepouts = ['.identity', '.controls', '.level-head', 'footer'].map((s) => {
      const r = document.querySelector(s).getBoundingClientRect()
      return { l: r.left - 7, r: r.right + 7, t: r.top - 4, b: r.bottom + 5 }
    })
    for (const p of [...bagPins, ...toolPins, ...stationPins]) p.width = 0
  }
  const observer = new ResizeObserver(measure)
  observer.observe(wrap)
  observer.observe(document.querySelector('footer'))
  measure()
  function setState(next) {
    state = next
    if (!course) return
    const planning = state.phase === 'pack'
    for (const p of bagPins) {
      const i = p.id,
        used = spaceUsed(state, i),
        cap = state.level.capacities[i]
      p.el.querySelector('.capacity').textContent = used + '/' + cap
      p.el.setAttribute('aria-label', 'Open pack ' + bagName(i) + ', ' + used + ' of ' + cap + ' slots')
      p.visible = planning
      p.width = 0
      packs[i].userData.indicators.forEach((light, j) => {
        light.visible = j < cap
        light.material = j < used ? M.cyan : M.rubber
      })
    }
    for (const item of course.items) {
      item.packed = state.stacks.findIndex((stack) => stack.includes(item.id))
      const pin = toolPins[item.id]
      pin.visible = planning && item.packed < 0
    }
    for (const [i, p] of stationPins.entries()) {
      p.el.classList.toggle('done', i < state.station)
      p.el.querySelector('b').textContent = i < state.station ? '✓' : String(i + 1).padStart(2, '0')
    }
    if (forkPin) forkPin.visible = planning
  }
  function clearSelection() {
    selected = null
    hot = -1
    for (const p of toolPins) p.el.classList.remove('selected')
  }
  function selectTool(id) {
    selected = id
    for (const p of toolPins) p.el.classList.toggle('selected', p.id === id)
    callbacks.select(id)
  }
  function newCourse(next) {
    drag = null
    clearSelection()
    if (course) {
      course.dispose()
      scene.remove(shadows)
      shadows.traverse((o) => {
        if (o.isMesh) {
          o.geometry.dispose()
          o.material.dispose()
        }
      })
    }
    state = next
    course = buildCourse(scene, state.level, state.choice)
    shadows = group(scene)
    const { track } = course
    bounds = []
    for (let d = 0; d < track.length; d += 0.8) {
      const [x, z, dx, dz] = track.point(d),
        y = track.heightAt(d)
      for (const sign of [-1, 1]) bounds.push(V(x - sign * 1.19 * dz, y, z + sign * 1.19 * dx))
    }
    for (const pos of Object.values(state.level.nodes)) bounds.push(V(pos[0], 0.55, pos[1]))
    // A single texture bakes broad contact shadows for the modular track and loose tools.
    const stamp = document.createElement('canvas')
    stamp.width = stamp.height = 512
    const ctx = stamp.getContext('2d'),
      pixel = 512 / 32
    function dab(x, z, r, opacity) {
      const cx = (x + 16) * pixel,
        cy = (z + 16) * pixel,
        g = ctx.createRadialGradient(cx, cy, 2, cx, cy, r * pixel)
      g.addColorStop(0, 'rgba(34,40,31,' + opacity + ')')
      g.addColorStop(1, 'rgba(34,40,31,0)')
      ctx.fillStyle = g
      ctx.fillRect(cx - r * pixel, cy - r * pixel, r * pixel * 2, r * pixel * 2)
    }
    for (let d = 0; d < track.length; d += 0.43) {
      const [x, z] = track.point(d)
      dab(x + 0.14, z - 0.12, 1.64, 0.092)
    }
    const map = new T.CanvasTexture(stamp)
    const ground = mesh(
      shadows,
      new T.PlaneGeometry(32, 32),
      new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
      0,
      -0.068,
      0,
    )
    ground.rotation.x = -PI / 2
    ground.castShadow = ground.receiveShadow = false
    ground.material.addEventListener('dispose', () => map.dispose())
    layer.clear()
    bagPins.length = toolPins.length = stationPins.length = 0
    forkPin = null
    const dual = state.stacks.length === 2
    for (const [i, mount] of packs.entries()) {
      mount.visible = i === 0 || dual
      mount.position.set(dual ? (i === 0 ? -0.256 : 0.256) : -0.095, 0.47, -0.368)
      if (!mount.visible) continue
      const p = layer.add(
        'bag-pin' + (i ? ' b' : ''),
        '<span class="pack-key">' + bagName(i) + '</span> Pack <span class="capacity"></span>',
        true,
      )
      p.id = i
      p.dx = dual ? (i === 0 ? -59 : 58) : -48
      p.dy = dual ? (i === 0 ? -17 : -47) : -34
      p.el.onclick = () => {
        if (selected !== null) tryDrop(selected, i)
        else callbacks.bag(i, p.px, p.py)
      }
      bagPins.push(p)
    }
    for (const item of course.items) {
      const g = gear[item.kind],
        p = layer.add(
          'ground',
          g.name + '<span class="units" aria-hidden="true">' + '<i></i>'.repeat(g.size) + '</span>',
          true,
        )
      p.id = item.id
      p.el.dataset.item = item.id
      p.el.setAttribute('aria-label', g.name + ', ' + g.size + ' slots. Select or drag to pack.')
      p.dy = 15
      p.anchor.copy(item.home)
      p.el.onpointerdown = (e) => startDrag(e, item.id)
      p.el.onclick = (e) => {
        if (e.detail === 0) selectTool(item.id)
      }
      toolPins.push(p)
      item.shadow = shadow(shadows, texture, 1.68, 1.3, 0.22)
      item.shadow.position.set(item.home.x, -0.052, item.home.z)
    }
    if (state.level.branches) {
      forkPin = layer.add('fork', '⇄ ' + state.level.branches[state.choice].name, true)
      const [x, z] = state.level.nodes.fork
      forkPin.anchor.set(x, 0.86, z)
      forkPin.dy = -27
      forkPin.el.setAttribute(
        'aria-label',
        'Switch route. Current route ' + state.level.branches[state.choice].name,
      )
      forkPin.el.onclick = callbacks.branch
    }
    for (const [i, stop] of track.stations.entries()) {
      const g = gear[stop.kind],
        p = layer.add(
          'station',
          '<b></b>' +
            g.obstacle +
            (dual
              ? '<span class="bag-letter ' +
                (stop.bag ? 'bag-b' : '') +
                '">' +
                bagName(stop.bag) +
                '</span>'
              : ''),
        )
      const [x, z] = track.point(stop.center)
      p.anchor.set(
        x,
        track.heightAt(stop.center) +
          ({ rope: 1.62, cell: 2.3, boots: 1.4, foam: 1.05 }[stop.kind] ?? 0.15),
        z,
      )
      p.dy = -18
      stationPins.push(p)
      bounds.push(p.anchor.clone())
    }
    resetView()
    first = true
    yaw = 1.47
    walking = celebration = 0
    setState(next)
    measure()
  }
  function resetView() {
    follow = false
    angle = width < height * 0.77 ? -0.7 : -0.26
    elevation = width < height * 0.77 ? 0.83 : 0.58
    zoom = 1
    callbacks.camera(false)
  }
  function toggleCamera() {
    follow = !follow
    zoom = 1
    callbacks.camera(follow)
  }
  function onLaunch() {
    clearSelection()
    drag = null
    follow = true
    zoom = 1
    callbacks.camera(true)
  }
  function pointer(e) {
    const r = wrap.getBoundingClientRect()
    ndc.set(((e.clientX - r.left) / width) * 2 - 1, 1 - ((e.clientY - r.top) / height) * 2)
    ray.setFromCamera(ndc, camera)
  }
  function startDrag(e, id) {
    if (drag || state.phase !== 'pack' || course.items[id].packed >= 0 || e.button > 0) return
    callbacks.dismiss()
    e.preventDefault()
    selectTool(id)
    pointer(e)
    const obj = course.items[id].item
    camera.getWorldDirection(cameraDirection)
    plane.setFromNormalAndCoplanarPoint(cameraDirection, obj.position)
    ray.ray.intersectPlane(plane, drop)
    delta.copy(obj.position).sub(drop)
    drag = {
      id,
      pointer: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      moved: false,
      pos: obj.position.clone(),
    }
    e.currentTarget.setPointerCapture?.(e.pointerId)
  }
  function bagAt(e) {
    let best = -1,
      dist = Infinity
    bagPins.forEach((p, i) => {
      const rect = p.el.getBoundingClientRect(),
        cx = e.clientX,
        cy = e.clientY
      if (
        cx >= rect.left - 9 &&
        cx <= rect.right + 9 &&
        cy >= rect.top - 11 &&
        cy <= rect.bottom + 11
      ) {
        best = i
        dist = 0
        return
      }
      const v = lifted.copy(p.anchor).project(camera),
        x = ((1 + v.x) * width) / 2,
        y = ((1 - v.y) * height) / 2
      const d = Math.hypot(cx - x, cy - y)
      if (d < (bagPins.length === 1 ? 46 : 24) && d < dist) {
        best = i
        dist = d
      }
    })
    return best
  }
  function tryDrop(id, i) {
    const ok = callbacks.drop(id, i)
    if (ok) course.items[id].settle = 0.25
    clearSelection()
    return ok
  }
  canvas.addEventListener('pointerdown', (e) => {
    if (drag || !course || e.button > 0) return
    pointer(e)
    callbacks.dismiss()
    if (state.phase === 'pack') {
      const hits = ray.intersectObjects(
        course.items.filter((i) => i.packed < 0).map((i) => i.item),
        true,
      )
      if (hits.length) {
        const pick = course.items.find((i) => i.item === hits[0].object.parent)
        if (pick) {
          startDrag(e, pick.id)
          return
        }
      }
      const bag = bagAt(e)
      if (bag >= 0) {
        if (selected !== null) tryDrop(selected, bag)
        else callbacks.bag(bag, bagPins[bag].px, bagPins[bag].py)
        return
      }
    }
    drag = { pointer: e.pointerId, x: e.clientX, y: e.clientY, angle, elevation }
    canvas.setPointerCapture?.(e.pointerId)
  })
  window.addEventListener('pointermove', (e) => {
    if (drag?.pointer !== e.pointerId) return
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y
    if (Math.hypot(dx, dy) > 4) drag.moved = true
    if (!drag.moved) return
    if (drag.id === undefined) {
      angle = drag.angle - dx * 0.006
      elevation = clamp(drag.elevation + dy * 0.005, 0.27, 1.19)
    } else {
      pointer(e)
      ray.ray.intersectPlane(plane, drag.pos)
      drag.pos.add(delta)
      hot = bagAt(e)
    }
  })
  function release(e, cancelled = false) {
    if (drag?.pointer !== e.pointerId) return
    const held = drag
    drag = null
    hot = -1
    if (held.id === undefined) {
      if (!held.moved && selected !== null) {
        clearSelection()
        callbacks.cancel()
      }
      return
    }
    if (cancelled) {
      clearSelection()
      callbacks.cancel()
      return
    }
    if (!held.moved) return
    const dest = bagAt(e)
    if (dest >= 0) tryDrop(held.id, dest)
    else {
      clearSelection()
      callbacks.cancel()
    }
  }
  window.addEventListener('pointerup', (e) => release(e))
  window.addEventListener('pointercancel', (e) => release(e, true))
  window.addEventListener('blur', () => {
    drag = null
    clearSelection()
    hot = -1
  })
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault()
      zoom = clamp(zoom * Math.exp(e.deltaY * 0.001), 0.65, 1.45)
    },
    { passive: false },
  )
  function draw({ distance, p, time, dt }) {
    if (!course || !width || !height) return
    const { track } = course,
      { phase, station } = state,
      planning = phase === 'pack',
      stop = track.stations[station],
      id = phase === 'cross' ? stop.kind : null
    const motion = id ? actionAt(id, p) : { lift: 0, crouch: 0, w: 0 },
      [x, z, dx, dz] = track.point(distance),
      base = track.walkHeight(distance),
      y = base + motion.lift
    const [, , nx, nz] = track.point(distance + 0.44)
    const turn = clamp((dx * nz - dz * nx) * 3, -1, 1),
      desiredYaw = planning ? 1.47 : Math.atan2(dx, dz)
    yaw += Math.atan2(Math.sin(desiredYaw - yaw), Math.cos(desiredYaw - yaw)) * ease(dt, 13)
    walking += ((phase === 'run' || id ? 1 : 0) - walking) * ease(dt, 9)
    const carve = id === 'board' ? 0.13 * Math.sin(2 * PI * p) * motion.w : 0
    robot.root.position.set(x - dz * carve, y, z + dx * carve)
    robot.root.rotation.order = 'YXZ'
    robot.root.rotation.y = yaw
    robot.root.rotation.x +=
      (-Math.atan((track.walkHeight(distance + 0.06) - track.walkHeight(distance - 0.06)) / 0.12) -
        robot.root.rotation.x) *
      ease(dt, 10)
    celebration = phase === 'won' ? Math.min(1, celebration + dt * 2.8) : 0
    robot.pose(time, {
      lift: motion.lift,
      wallAhead: stop ? stop.center - distance : 0,
      celebration: smooth(0, 1, celebration),
      mode: id ?? (planning ? 'idle' : phase),
      p,
      distance,
      walk: walking,
      turn,
      crouch: motion.crouch,
      w: motion.w,
      attention: selected !== null ? 0.75 : 0,
    })
    footprint.position.set(x, base + 0.014, z)
    footprint.visible = id !== 'board' && id !== 'jet' && id !== 'foam'
    course.update(time, state, p)
    fx(id, p, time, station, distance, track, motion.lift, course.sockets[station])
    robot.root.updateWorldMatrix(true, true)
    bagPins.forEach((pin, i) => {
      const lid = packs[i].userData.lid
      lid.rotation.x +=
        ((planning && selected !== null && (hot === i || bagPins.length === 1) ? 1.12 : 0) -
          lid.rotation.x) *
        ease(dt, 13)
      packs[i].getWorldPosition(pin.anchor)
      pin.el.classList.toggle('target', selected !== null)
      pin.el.classList.toggle('hot', hot === i)
    })
    for (const obj of course.items) {
      const held = drag?.id === obj.id && drag.moved
      obj.settle = Math.max(0, (obj.settle || 0) - dt)
      const visible = planning && (obj.packed < 0 || obj.settle > 0)
      obj.item.visible = visible
      obj.shadow.visible = visible && !held && obj.packed < 0
      if (!visible) continue
      let goal = obj.home,
        scale = obj.baseScale
      if (obj.packed >= 0) {
        goal = bagPins[obj.packed].anchor
        scale *= obj.settle / 0.25
      } else if (held) {
        goal = drag.pos
        scale *= 1.1
      }
      obj.item.position.lerp(goal, ease(dt, held ? 34 : obj.packed >= 0 ? 23 : 15))
      obj.item.scale.lerp(lifted.setScalar(scale), ease(dt, 20))
      toolPins[obj.id].visible = obj.packed < 0 && !held
    }
    const wide = !follow,
      aspect = width / height
    let aimYaw = wide
      ? angle
      : planning
        ? angle + 0.83
        : Math.atan2(Math.sin(angle) + 0.98 * dx, Math.cos(angle) + 0.98 * dz)
    // Move to the receiver side on approach, where the shutter cannot hide the handoff.
    if (!wide && !planning && stop?.kind === 'cell') {
      const offset = distance - stop.center
      const weight = smooth(-4.8, -2.0, offset) * (1 - smooth(0.3, 1.55, offset))
      const socketYaw =
        Math.atan2(-dz - 0.3 * dx, dx - 0.3 * dz) + angle + (width < height * 0.77 ? 0.7 : 0.26)
      const delta = socketYaw - aimYaw
      aimYaw += Math.atan2(Math.sin(delta), Math.cos(delta)) * weight
    }
    cameraYaw = first
      ? aimYaw
      : cameraYaw +
        Math.atan2(Math.sin(aimYaw - cameraYaw), Math.cos(aimYaw - cameraYaw)) * ease(dt, 3.4)
    const pitch = wide ? elevation : Math.max(0.23, elevation - (planning ? 0.23 : 0.15))
    eye.set(
      Math.sin(cameraYaw) * Math.cos(pitch),
      Math.sin(pitch),
      Math.cos(cameraYaw) * Math.cos(pitch),
    )
    right.set(Math.cos(cameraYaw), 0, -Math.sin(cameraYaw))
    up.crossVectors(eye, right)
    let desired
    if (wide) {
      let minX = Infinity,
        maxX = -Infinity,
        minY = Infinity,
        maxY = -Infinity
      for (const v of bounds) {
        const px = v.dot(right),
          py = v.dot(up)
        minX = Math.min(minX, px)
        maxX = Math.max(maxX, px)
        minY = Math.min(minY, py)
        maxY = Math.max(maxY, py)
      }
      const top = height < 500 ? 75 : width < 620 ? 112 : 151,
        bottom = height < 500 ? 46 : 79
      desired =
        Math.max(
          (maxX - minX + 1.75) / aspect,
          ((maxY - minY + 0.9) * height) / Math.max(height * 0.47, height - top - bottom),
        ) * zoom
      look
        .copy(right)
        .multiplyScalar((minX + maxX) / 2)
        .addScaledVector(up, (minY + maxY) / 2 + ((top - bottom) * desired) / (2 * height))
    } else {
      desired = (planning ? 5.1 : 5.95) * Math.max(1, 0.85 / aspect) * zoom
      look.set(x + dx * (planning ? 0 : 0.64), y + 1.12, z + dz * (planning ? 0 : 0.64))
    }
    const k = first ? 1 : ease(dt, 5.4)
    frustum += (desired - frustum) * k
    target.lerp(look, k)
    camera.position.copy(target).addScaledVector(eye, 44)
    camera.lookAt(target)
    camera.left = (-frustum * aspect) / 2
    camera.right = -camera.left
    camera.top = frustum / 2
    camera.bottom = -camera.top
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    stationPins.forEach((pin, i) => (pin.visible = wide && (planning || i >= station)))
    if (forkPin) forkPin.visible = wide && planning
    layer.arrange(camera, width, height, keepouts)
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
  return { newCourse, setState, draw, toggleCamera, onLaunch, resetView, clearSelection, adapt }
}
