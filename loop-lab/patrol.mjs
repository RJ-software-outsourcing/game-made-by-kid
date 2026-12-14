import { clamp, smooth } from './motion.mjs'

// Arc length on a rounded service road outside the bounding box of every course branch.
function serviceRoad(nodes) {
  const points = Object.values(nodes)
  const left = Math.min(...points.map((p) => p[0])) - 3.9,
    right = Math.max(...points.map((p) => p[0])) + 3.9
  const top = Math.min(...points.map((p) => p[1])) - 3.9,
    bottom = Math.max(...points.map((p) => p[1])) + 3.9
  const radius = 2.6,
    horizontal = right - left - 2 * radius,
    vertical = bottom - top - 2 * radius
  const arc = (radius * Math.PI) / 2,
    length = 2 * (horizontal + vertical) + 4 * arc
  const corners = [
    [right - radius, top + radius],
    [right - radius, bottom - radius],
    [left + radius, bottom - radius],
    [left + radius, top + radius],
  ]
  function at(distance, direction, offset, out) {
    let u = ((distance % length) + length) % length
    for (let i = 0; i < 4; i++) {
      const straight = i % 2 ? vertical : horizontal,
        angle = (i * Math.PI) / 2
      const [cx, cz] = corners[i]
      const turn = clamp((u - straight) / radius, 0, Math.PI / 2)
      if (u <= straight + arc || i === 3) {
        const a = angle + turn,
          dx = Math.cos(a),
          dz = Math.sin(a),
          lead = Math.min(0, u - straight)
        out.x = cx + (radius + offset) * dz + lead * dx
        out.z = cz - (radius + offset) * dx + lead * dz
        out.dx = direction * dx
        out.dz = direction * dz
        return
      }
      u -= straight + arc
    }
  }
  return { at, length }
}

export function seesDevil(patrol, devil) {
  if (!devil.visible || !patrol.visible) return false
  const x = devil.x - patrol.x,
    z = devil.z - patrol.z,
    d = Math.hypot(x, z)
  return d > 0.01 && d < 7.2 && x * patrol.dx + z * patrol.dz > 0.59 * d
}

export function patrolTraffic(nodes, random = Math.random) {
  const road = serviceRoad(nodes)
  const car = () => ({ x: 0, z: 0, dx: 0, dz: 1, visible: false, rolling: 0 })
  const patrol = car(),
    devil = car()
  const state = { patrol, devil, chasing: false }
  let previous = null,
    age = 0,
    wait = 2,
    active = false,
    solo = false,
    direction = 1,
    patrolD = 0,
    devilD = 0
  let weave = 0,
    pursuit = 0,
    escape = 0,
    sprint = 0
  let duration = 18,
    speed = 2.8,
    lost = 0,
    pass = 0,
    lane = 0,
    lead = 0
  function start() {
    active = true
    age = 0
    lost = 0
    speed = 2.8
    weave = pursuit = escape = sprint = 0
    state.chasing = false
    direction = random() < 0.5 ? -1 : 1
    patrolD = random() * road.length
    lead = 7.2 + random() * 1.5
    devilD = patrolD + direction * lead
    lane = random() * 0.8 - 0.4
    duration = 15 + random() * 6
    solo = pass > 0 && random() < 0.28
    pass++
  }
  // Travel in from beyond the field of view and peel away before hiding either model.
  function pose(car, distance, elapsed, end, offset, entry) {
    car.visible = elapsed >= 0 && elapsed < end
    if (!car.visible) return
    const away = 1 - smooth(0, entry, elapsed) + smooth(end - 3.2, end, elapsed)
    const x = car.x,
      z = car.z,
      wasMoving = car.rolling > 0
    road.at(distance, direction, offset + away * 18, car)
    const dx = car.x - x,
      dz = car.z - z,
      move = Math.hypot(dx, dz)
    if (wasMoving && move > 0.00001) {
      car.dx = dx / move
      car.dz = dz / move
    }
    car.rolling += wasMoving ? move : 0.000001
  }
  return (time) => {
    const dt = clamp(time - (previous ?? time), 0, 0.14)
    previous = time
    if (!active) {
      wait -= dt
      if (wait > 0) return state
      start()
      patrol.rolling = devil.rolling = 0
    }
    age += dt
    const spacing = (devilD - patrolD) * direction
    const activeChase = state.chasing && age < duration - 5.5
    escape += ((activeChase ? 1 : 0) - escape) * (1 - Math.exp(-dt * 4))
    const surge = 0.5 + 0.5 * Math.sin(age * 2.76 + Math.sin(age * 1.4))
    const evade = 1.19 * Math.sin(age * 3.057 + 0.57 * Math.sin(5.61 * age)) + 0.32 * Math.cos(age * 5.9)
    weave += (0.57 * (1 - escape) + escape * evade - weave) * (1 - Math.exp(-dt * 9))
    // The patrol car chases the devil's last lane with damping and a turning delay.
    sprint += (19 * (weave * escape - pursuit) - 6.2 * sprint) * dt
    pursuit = clamp(pursuit + sprint * dt, -1.14, 1.21)
    const target = state.chasing ? clamp(4.44 + (spacing - 2.67) * 1.86, 2.17, 6.81) : 2.8
    speed += (target - speed) * (1 - Math.exp(-dt * 3))
    patrolD += dt * direction * speed
    devilD += dt * direction * (state.chasing ? 3.02 + 2.84 * surge : 2.22)
    pose(patrol, patrolD, age, duration, lane + pursuit, 3.1)
    if (!solo) pose(devil, devilD, age - 0.75, duration - 2.8, lane + weave, 3.2)
    if (seesDevil(patrol, devil)) {
      state.chasing = true
      lost = 0
    } else if (state.chasing) {
      lost += dt
      if (lost > 1 || !devil.visible) state.chasing = false
    }
    if (age >= duration) {
      active = false
      patrol.visible = devil.visible = state.chasing = false
      wait = 8 + random() * 10
    }
    return state
  }
}
