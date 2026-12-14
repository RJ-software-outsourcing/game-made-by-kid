import { jobs } from './fieldwork.mjs'
import { animateProp } from './props.js'
import { stagecraft } from './stagecraft.js'
import { gear } from './rules.mjs'
import { T, PI, V, M, group, box, plate, bake, torus, axle, studioFloorY } from './model-kit.js'
import {
  castPose,
  gestures,
  smooth,
  pulse,
  clamp,
  boardRide,
  foamAim,
  foamFlight,
  durations,
  throwTiming,
  pickupSeconds,
  actionAt,
  approach,
  flightBypass,
  cellCycle,
  hammerHits,
  hammerGrip,
} from './motion.mjs'
import { waterLine, flameBank, flexibleLine, foamStream, magneticPrint } from './optics.js'
import { particlePool, finishRibbons } from './particles.js'
import { buildGear } from './gear.js'

export function effects(scene, robot) {
  const emitters = particlePool(scene),
    ribbons = finishRibbons(scene),
    spent = group(scene),
    hand = V(),
    anchor = V(),
    end = V()
  const models = {},
    held = {},
    rot = new T.Quaternion(),
    basis = new T.Quaternion(),
    pitchRotation = new T.Quaternion(),
    pitchAxis = V(1, 0, 0),
    yawAxis = V(0, 1, 0),
    forwardAxis = V(0, 0, 1)
  const palm = robot.arms[0].elbow
  for (const kind of Object.keys(gear)) {
    if (kind === 'boots') continue
    const model = buildGear(kind)
    models[kind] = model
    const obj = kind === 'foam' ? buildGear('foam', true) : model.clone()
    obj.name = 'Equipped ' + kind
    held[kind] = obj
    const holder = kind === 'board' || kind === 'hammer' ? scene : kind === 'jet' ? robot.body : palm
    holder.add(obj)
    obj.visible = false
    if (kind === 'jet') {
      obj.scale.setScalar(0.96)
      obj.position.set(0, 0.2, -0.52)
      obj.rotation.x = -0.12
    } else if (kind === 'board') obj.scale.setScalar(1.12)
    else {
      obj.scale.setScalar(
        kind === 'hammer' ? hammerGrip.scale : kind === 'foam' ? 0.62 : kind === 'striker' ? 0.72 : 0.54,
      )
      obj.position.set(0, -0.48, 0.065)
      obj.rotation.x = kind === 'foam' ? PI / 2 : 0.58
    }
    obj.userData.restScale = obj.scale.x
    obj.userData.stowedPosition = obj.position.clone()
    obj.userData.stowedRotation = obj.quaternion.clone()
  }
  const afterPosition = V(),
    afterRotation = new T.Quaternion(),
    packRotation = new T.Quaternion(),
    parentRotation = new T.Quaternion(),
    carryGrip = V()
  const gripHeight = {
    ...Object.fromEntries(
      Object.keys(gestures).map((k) => [
        k,
        { bat: 0.309, pump: 1.096, umbrella: 0.245, carrot: 0.473 }[k] ?? 0.194,
      ]),
    ),
    hammer: hammerGrip.y,
    board: 0.16,
    foam: 0.735,
    cell: 0.36,
    striker: 0.135,
    jet: 0.84,
    boots: 0,
  }
  function drawFromPack(kind, t, mount, bag) {
    const o = held[kind],
      carry = robot.arms[bag === 1 ? 1 : 0].elbow
    const visible = smooth(0.13, 0.3, t),
      size = o.userData.restScale * (0.22 + 0.78 * smooth(0.18, 0.74, t))
    o.visible = visible > 0.005
    if (!o.visible) return
    o.getWorldPosition(afterPosition)
    o.getWorldQuaternion(afterRotation)
    robot.root.getWorldQuaternion(packRotation)
    if (kind === 'board') packRotation.multiply(pitchRotation.setFromAxisAngle(pitchAxis, 1.16))
    const transfer = smooth(0.66, 0.99, t)
    packRotation.slerp(afterRotation, transfer)
    mount.localToWorld(anchor.set(0, 0.302, 0.01))
    carry.localToWorld(hand.set(0, -0.49, 0.09))
    end.lerpVectors(anchor, hand, smooth(0.17, 0.32, t))
    end.addScaledVector(carryGrip.set(0, gripHeight[kind], 0).applyQuaternion(packRotation), -size)
    end.lerp(afterPosition, transfer)
    o.position.copy(o.parent.worldToLocal(end))
    o.parent.getWorldQuaternion(parentRotation)
    o.quaternion.copy(parentRotation.invert().multiply(packRotation))
    o.scale.setScalar(size * visible)
  }
  const nozzles = [-0.25, 0.25].map((x) => group(held.jet, x, 0.114, 0.019))
  const jetlight = new T.PointLight(0xffa765, 0, 3.5, 2)
  jetlight.name = 'Jet exhaust light'
  scene.add(jetlight)
  const exhaustTips = nozzles.map(() => ({ last: V(), now: V(), axis: V() }))
  let venting = false
  const thrust = flameBank(
    held.jet,
    nozzles.map((n) => ({
      x: n.position.x,
      y: n.position.y,
      z: n.position.z,
      width: 0.15,
      height: -1.13,
    })),
    true,
  )
  const shoeMarks = robot.legs.map(({ s }) => ({
    draw: magneticPrint(scene, s),
    planted: false,
    mark: V(),
    power: 0,
  }))
  const shoes = robot.legs.map(({ foot, s }) => {
    const g = group(foot)
    g.name = s < 0 ? 'Left magnetic boot' : 'Right magnetic boot'
    plate(g, 0, -0.123, 0.059, 0.247, 0.09, 0.408, 0.045, M.gun)
    for (const x of [-0.119, 0.119]) {
      box(g, x, -0.114, 0.063, 0.014, 0.025, 0.235, M.cyan)
      plate(g, x, -0.063, 0.06, 0.036, 0.11, 0.29, 0.011, M.orange)
    }
    plate(g, 0, -0.055, 0.139, 0.246, 0.039, 0.089, 0.015, M.gun)
    for (const z of [-0.055, 0.167]) axle(g, 0, -0.148, z, 0.046, 0.205, M.steel, 'x', 16)
    return bake(g)
  })
  const sprayColumn = foamStream(scene),
    hose = flexibleLine(scene, true),
    nozzle = group(scene)
  nozzle.name = 'Foam nozzle'
  axle(nozzle, 0, 0, 0, 0.051, 0.19, M.rubber, 'z', 18)
  axle(nozzle, 0, 0, 0.103, 0.058, 0.066, M.brass, 'z', 16)
  axle(nozzle, 0, 0, 0.15, 0.049, 0.068, M.gun, 'z', 16)
  torus(nozzle, 0, 0, 0.186, 0.043, 0.007, M.steel)
  bake(nozzle)
  const hoseStart = V(),
    hoseEnd = V(),
    gloved = V(),
    impact = V(),
    plumeOrigin = V(),
    aimDir = V()
  const dustMat = new T.MeshBasicMaterial({
      color: 0xaba68d,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
    }),
    landing = torus(scene, 0, 0, 0, 0.46, 0.019, dustMat, 'y')
  landing.castShadow = false
  const faultLamp = new T.MeshBasicMaterial({ color: 0xfb7149, transparent: true, depthWrite: false })
  const warning = torus(scene, 0, 0, 0, 0.52, 0.025, faultLamp, 'y')
  warning.castShadow = false
  let toss = null,
    previous = '',
    age = 0,
    beat = 0
  const rnd = () => Math.random() - 0.5
  function burst(type, pos, count, speed, color) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * PI * 2,
        r = speed * (0.35 + 0.65 * Math.random())
      emitters.emit(
        type,
        pos.x,
        pos.y,
        pos.z,
        Math.sin(a) * r,
        0.45 + Math.random() * speed,
        Math.cos(a) * r,
        0.07 + Math.random() * 0.1,
        0.38 + Math.random() * 0.53,
        color,
      )
    }
  }
  function beginDiscard(kind) {
    const isPair = kind === 'boots'
    const copy = isPair
      ? group()
      : held[kind] && gestures[kind]
        ? held[kind].clone()
        : models[kind].clone()
    copy.name = 'Spent ' + kind
    spent.add(copy)
    const clips = []
    if (isPair) {
      shoes[0].getWorldPosition(copy.position).lerp(shoes[1].getWorldPosition(end), 0.5)
      robot.root.getWorldQuaternion(copy.quaternion)
      // Release the two fitted soles in place before they clasp together in the glove.
      for (const [index, shoe] of shoes.entries()) {
        const clip = shoe.clone()
        shoe.getWorldPosition(clip.position)
        copy.worldToLocal(clip.position)
        shoe.getWorldQuaternion(clip.quaternion).premultiply(rot.copy(copy.quaternion).invert())
        clip.visible = true
        copy.add(clip)
        clips.push({
          clip,
          from: clip.position.clone(),
          rotation: clip.quaternion.clone(),
          to: V(0, 0.035 + index * 0.132, -0.045),
        })
      }
    } else {
      const source = held[kind]
      source.getWorldPosition(copy.position)
      source.getWorldQuaternion(copy.quaternion)
      source.getWorldScale(copy.scale)
    }
    toss = {
      copy,
      clips,
      start: copy.position.clone(),
      rot: copy.quaternion.clone(),
      release: null,
      land: null,
      targetRot: null,
      kind,
      impact: false,
    }
  }
  function throwTool(t, track, d, dropSite, hold) {
    if (!toss) return
    const { copy, start, rot: fromRot, kind } = toss
    if (!toss.release) {
      if (kind === 'hammer') hold.align(copy)
      else {
        palm.localToWorld(hand.set(0, -0.49, 0.09))
        palm.getWorldQuaternion(rot)
        const reach = smooth(kind === 'board' ? 0.09 : 0, 0.31, t)
        copy.quaternion.slerpQuaternions(fromRot, rot, reach * 0.82)
        hand.addScaledVector(
          end.set(0, gripHeight[kind], 0).applyQuaternion(copy.quaternion),
          -copy.scale.y,
        )
        copy.position.lerpVectors(start, hand, reach)
        if (kind === 'board') copy.position.y += 0.59 * pulse(0, 0.12, 0.16, 0.31, t)
      }
      for (const { clip, from, rotation, to } of toss.clips) {
        const join = smooth(0.03, 0.26, t)
        clip.position.lerpVectors(from, to, join)
        clip.quaternion.slerpQuaternions(rotation, basis.identity(), join)
      }
      if (t < throwTiming.release) return
      toss.release = copy.position.clone()
      toss.releaseRot = copy.quaternion.clone()
      const [, , dx, dz] = track.point(d)
      toss.land = dropSite(
        d,
        track,
        kind === 'hammer' ? 0.9 : kind === 'board' ? 0.7 : 0.48,
        kind === 'hammer' ? hold.side : null,
      )
      toss.targetRot = new T.Quaternion().setFromEuler(
        new T.Euler(
          kind === 'board' ? 0.04 : 1.25,
          Math.atan2(dx, dz) + 0.52,
          kind === 'board' ? 0.04 : 0.25,
          'YXZ',
        ),
      )
      copy.quaternion.copy(toss.targetRot)
      copy.position.set(0, 0, 0)
      copy.updateWorldMatrix(true, true)
      toss.land.y = studioFloorY - new T.Box3().setFromObject(copy, true).min.y
    }
    const u = clamp((t - throwTiming.release) / (throwTiming.landing - throwTiming.release))
    copy.position.lerpVectors(toss.release, toss.land, u)
    copy.position.y += 0.83 * 4 * u * (1 - u)
    copy.quaternion.slerpQuaternions(toss.releaseRot, toss.targetRot, smooth(0, 1, u))
    if (kind === 'hammer') copy.rotateX(2 * PI * u)
    else copy.rotateZ(0.65 * Math.sin(PI * u))
    if (t >= throwTiming.landing) {
      const k = clamp((t - throwTiming.landing) / (throwTiming.settled - throwTiming.landing))
      copy.position.y += 0.063 * Math.sin(PI * k)
      if (!toss.impact) {
        toss.impact = true
        copy.traverse((o) => {
          if (o.material === M.cyan || o.material === M.light) o.material = M.gun
        })
        burst('smoke', copy.position, 4, 0.26)
      }
    }
  }
  const stage = stagecraft(scene, robot, emitters, burst)
  function reset() {
    stage.clear()
    toss = null
    venting = false
    jetlight.intensity = 0
    spent.clear()
    emitters.reset()
    previous = ''
    age = beat = 0
    warning.visible = false
    shoeMarks.forEach((m) => {
      m.planted = false
      m.power = 0
      m.draw(0)
    })
    for (const o of Object.values(held)) o.visible = false
  }
  function update({
    state,
    p,
    time,
    dt,
    distance,
    track,
    discardTime,
    socket,
    contact,
    hammerHand,
    pickup = 1,
    bagMount,
    pixels,
    dropSite,
  }) {
    const phase = state.phase,
      wrong = phase === 'mishap',
      id = wrong || phase === 'cross' ? state.active.kind : null,
      stop = track.stations[state.station],
      center = stop?.center ?? 0
    const [x, z, dx, dz] = track.point(distance),
      base = track.walkHeight(distance)
    if (previous !== phase) {
      age = beat = 0
      previous = phase
    }
    age += dt
    robot.root.updateWorldMatrix(true, true)
    const reveal = smooth(0, 0.1, p)
    for (const [key, o] of Object.entries(held)) {
      o.visible = id === key
      if (o.visible) {
        o.position.copy(o.userData.stowedPosition)
        o.quaternion.copy(o.userData.stowedRotation)
        o.scale.setScalar(o.userData.restScale * (pickupSeconds[id] ? 1 : reveal))
      }
    }
    const fire = id === 'jet' ? pulse(0.035, 0.16, wrong ? 0.35 : 0.83, wrong ? 0.48 : 0.94, p) : 0
    thrust(time, fire)
    jetlight.intensity = 5.4 * fire * (1 + 0.055 * Math.sin(36.7 * time))
    if (fire > 0) held.jet.localToWorld(jetlight.position.set(0, -0.23, 0.015))
    if (fire > 0.02) {
      nozzles.forEach((n, i) => {
        const tip = exhaustTips[i]
        n.getWorldQuaternion(basis)
        tip.axis.set(0, -1, 0).applyQuaternion(basis)
        n.getWorldPosition(tip.now).addScaledVector(tip.axis, 0.71 * fire)
        if (!venting) tip.last.copy(tip.now)
        emitters.stream('exhaust' + i, 55 * fire, dt, (fraction) => {
          end.lerpVectors(tip.last, tip.now, fraction)
          emitters.emit(
            'exhaust',
            end.x + rnd() * 0.08,
            end.y,
            end.z + rnd() * 0.08,
            tip.axis.x * 1.2 - dx * 0.42 + rnd() * 0.52,
            tip.axis.y * 1.3 + rnd() * 0.48,
            tip.axis.z * 1.2 - dz * 0.42 + rnd() * 0.52,
            0.25 + Math.random() * 0.13,
            0.74 + Math.random() * 0.5,
          )
        })
        tip.last.copy(tip.now)
      })
    }
    venting = fire > 0.02
    if (fire > 0.15 && (p < 0.28 || p > 0.73)) {
      emitters.stream('groundWash', 42 * fire, dt, () => {
        const a = Math.random() * PI * 2
        emitters.emit(
          'smoke',
          robot.root.position.x + Math.cos(a) * 0.25,
          base + 0.04,
          robot.root.position.z + Math.sin(a) * 0.26,
          Math.cos(a) * 1.55,
          0.17 + Math.random() * 0.33,
          Math.sin(a) * 1.55,
          0.21,
          0.58,
        )
      })
    }
    let wake = null
    if (gestures[id]) {
      const tool = held[id],
        cast = castPose(id, p)
      robot.root.getWorldQuaternion(rot)
      const yaw =
        cast.yaw ??
        {
          carrot: -0.423,
          frost: -0.51,
          fan: 0.178 + 0.227 * Math.cos(18 * p),
          signal: 2.416,
        }[id]
      if (yaw) rot.multiply(pitchRotation.setFromAxisAngle(yawAxis, cast.aim * yaw))
      const target = rot.multiply(pitchRotation.setFromAxisAngle(pitchAxis, cast.pitch))
      if (cast.roll) target.multiply(pitchRotation.setFromAxisAngle(yawAxis, cast.roll))
      if (id === 'snips') target.multiply(pitchRotation.setFromAxisAngle(yawAxis, PI / 2))
      tool.quaternion.copy(palm.getWorldQuaternion(basis).invert().multiply(target))
      animateProp(tool, id, p, wrong)
      const size =
        {
          frost: 0.966,
          signal: 0.942,
          fan: 0.94,
          carrot: 0.88,
          pump: 0.66 + 0.34 * cast.aim,
          umbrella: 1,
          snips: 0.922,
        }[id] ?? (jobs[id] ? 1 : 0.72)
      tool.scale.setScalar(size)
      if (id === 'drain') tool.scale.y = cast.compression
      const offset = gripHeight[id] + (id === 'pump' ? tool.getObjectByName('plunger').position.y : 0)
      tool.position
        .set(0, -0.49, 0.09)
        .addScaledVector(end.set(0, offset, 0).applyQuaternion(tool.quaternion), -tool.scale.y)
      if (jobs[id] && !wrong) {
        robot.root.localToWorld(end.set(cast.x, cast.y, cast.z))
        const grip = palm.worldToLocal(end)
        grip.addScaledVector(anchor.set(0, offset, 0).applyQuaternion(tool.quaternion), -tool.scale.y)
        tool.position.lerp(grip, cast.aim)
      }
      if (id === 'pump') {
        robot.root.localToWorld(end.set(-0.391, 0.003, 0.434))
        tool.position.lerp(palm.worldToLocal(end), pulse(0.054, 0.136, 0.489, 0.595, p))
      }
      if (id === 'carrot' && !wrong && p >= 0.195) tool.visible = false
    }
    if (id === 'board' && wrong) {
      const b = held.board,
        u = pulse(0.04, 0.31, 0.335, 0.57, p)
      palm.localToWorld(b.position.set(0, -0.48, 0.06))
      b.position.addScaledVector(end.set(dx, 0.08, dz), u * 1.29)
      b.position.y += 0.58 * Math.sin(u * PI)
      b.rotation.set(-0.69 + u * PI * 2, Math.atan2(dx, dz), 0.53 * (1 - u), 'YXZ')
    } else if (id === 'board') {
      const b = held.board,
        ride = boardRide(distance, center, stop.half, p),
        carve = -ride.wet * 0.07 * Math.sin(p * 6.28),
        [bx, bz] = track.point(center + ride.z),
        deploy = smooth(0.035, 0.245, p)
      palm.localToWorld(hand.set(0, -0.48, 0.06))
      b.position.set(
        bx + dz * carve,
        track.heightAt(center) + waterLine - 0.119 + ride.heave,
        bz - dx * carve,
      )
      b.position.lerp(hand, 1 - deploy)
      b.position.y += 0.3 * Math.sin(Math.PI * deploy)
      b.rotation.set(-0.69 * (1 - deploy), Math.atan2(dx, dz), ride.roll + 0.7 * (1 - deploy), 'YXZ')
      wake = { x: carve, z: ride.z, strength: ride.wet }
      if ((beat === 0 && p >= 0.22) || (beat === 1 && p >= 0.35) || (beat === 2 && p >= 0.77)) {
        anchor.set(b.position.x, track.heightAt(center) + waterLine + 0.03, b.position.z)
        burst('spray', anchor, beat === 1 ? 21 : 13, beat === 1 ? 1.65 : 1.18)
        wake.hit = beat++
      }
      if (ride.wet > 0.03)
        emitters.stream('water', 47 * ride.wet, dt, () => {
          const s = Math.random() < 0.5 ? -1 : 1
          emitters.emit(
            'spray',
            b.position.x + dz * s * 0.28 + dx * 0.17,
            b.position.y + 0.16,
            b.position.z - dx * s * 0.28 + dz * 0.17,
            dz * s * (0.75 + Math.random()) - dx * 0.65,
            0.48 + Math.random() * 0.98,
            -dx * s * (0.75 + Math.random()) - dz * 0.65,
            0.068 + 0.056 * Math.random(),
            0.31 + Math.random() * 0.18,
          )
        })
    }
    if (wrong && (id === 'striker' || id === 'cell')) {
      const prop = held[id]
      robot.root.getWorldQuaternion(rot)
      const flick =
        id === 'striker'
          ? 1.41 * pulse(0.18, 0.302, 0.334, 0.48, p)
          : 0.6 * pulse(0.11, 0.21, 0.35, 0.49, p)
      prop.quaternion.copy(
        palm
          .getWorldQuaternion(basis)
          .invert()
          .multiply(rot)
          .multiply(pitchRotation.setFromAxisAngle(pitchAxis, flick)),
      )
      prop.position
        .set(0, -0.49, 0.09)
        .addScaledVector(end.set(0, gripHeight[id], 0).applyQuaternion(prop.quaternion), -prop.scale.y)
    }
    if (id === 'hammer') {
      hammerHand.align(held.hammer)
    } else if (contact && socket) {
      const tool = held[id],
        palmRotation = palm.getWorldQuaternion(basis)
      socket.getWorldQuaternion(rot)
      const pitch = pitchRotation.setFromAxisAngle(pitchAxis, contact.pitch)
      const aimed = palmRotation.invert().multiply(rot).multiply(pitch)
      tool.rotation.set(0.58, 0, 0)
      tool.quaternion.slerp(aimed, contact.weight)
      // Register the modeled handle with the fingers throughout the approach and recovery.
      tool.position
        .set(0, -0.49, 0.09)
        .addScaledVector(end.set(0, contact.gripY, 0).applyQuaternion(tool.quaternion), -tool.scale.y)
      if (id === 'cell') {
        tool.visible = p < cellCycle.seat || p >= cellCycle.remove
        if (p >= cellCycle.seat && p < cellCycle.full)
          emitters.stream('charge', 12, dt, () => {
            socket.getWorldPosition(end)
            burst('arc', end, 1, 0.9)
          })
      }
    }
    for (const [i, shoe] of shoes.entries()) {
      const sole = shoeMarks[i],
        equipped = id === 'boots'
      const cover = equipped ? smooth(i * 0.029, 0.145 + i * 0.029, p) : 0
      shoe.visible = cover > 0.015
      shoe.scale.setScalar(0.74 + 0.26 * cover)
      let planted = false
      if (equipped && cover > 0.87) {
        shoe.localToWorld(end.set(0, -0.194, 0.048))
        const onGrate = Math.abs(distance - center) < stop.half - 0.14
        const gap = end.y - (base + 0.024)
        planted = onGrate && robot.legs[i].foot.userData.stance && gap < (sole.planted ? 0.043 : 0.03)
        if (planted && !sole.planted) {
          sole.mark.set(end.x, base + 0.026, end.z)
          burst('arc', sole.mark, 5, 0.63)
        }
      }
      sole.power += ((planted ? 1 : 0) - sole.power) * (1 - Math.exp(-dt * (planted ? 22 : 14)))
      sole.draw(sole.power, time, sole.mark, -Math.atan2(dx, dz))
      sole.planted = planted
    }
    if (id === 'boots')
      emitters.stream('wind', 27, dt, () => {
        const lateral = -0.88 + Math.random() * 0.36,
          offset = rnd() * 1.6
        emitters.emit(
          'gust',
          x + dz * lateral + dx * offset,
          base + 0.45 + Math.random() * 0.85,
          z - dx * lateral + dz * offset,
          dz * 2.15,
          0.09,
          -dx * 2.15,
          0.23,
          0.57,
        )
      })
    if (id === 'hammer' && socket) {
      while (beat < hammerHits.length && p >= hammerHits[beat]) {
        socket.getWorldPosition(impact)
        burst('smoke', impact, beat ? 12 : 4, beat ? 0.87 : 0.42, 0xd2c9b6)
        burst('spark', impact, beat ? 9 : 4, 1.35, 0xf5b96f)
        beat++
      }
    }
    landing.visible = id === 'jet' && p >= 0.94 && p < 1
    if (landing.visible) {
      const q = (p - 0.94) / 0.06
      const touchdown = actionAt('jet', 0.94).travel
      const d = center + (2 * touchdown - 1) * (stop.half + approach)
      const [lx, lz, tx, tz] = track.point(d)
      const { side } = flightBypass(touchdown, stop.half)
      landing.position.set(lx - tz * side, track.walkHeight(d) + 0.025, lz + tx * side)
      landing.scale.setScalar(0.42 + 1.25 * q)
      dustMat.opacity = (1 - q) * 0.42
      if (!beat) {
        burst('smoke', landing.position, 9, 0.65)
        beat++
      }
    }
    if (id === 'foam') {
      const can = held.foam
      robot.root.getWorldQuaternion(rot)
      palm.getWorldQuaternion(basis)
      can.quaternion.copy(basis.invert().multiply(rot))
      can.position
        .set(0, -0.49, 0.09)
        .addScaledVector(end.set(0.045, 0.735, 0).applyQuaternion(can.quaternion), -can.scale.y)
    }
    nozzle.visible = id === 'foam' && pickup >= 1
    if (nozzle.visible) {
      const can = held.foam,
        deploy = pulse(0.015, 0.105, 0.55, 0.71, p)
      can.localToWorld(hoseStart.set(-0.036, 0.7, -0.071))
      can.localToWorld(end.set(-0.21, 0.27, 0.105))
      robot.arms[1].elbow.localToWorld(gloved.set(0, -0.49, 0.09))
      nozzle.position.lerpVectors(end, gloved, deploy)
      const aim = foamAim(p),
        [cx, cz, tx, tz] = track.point(center)
      impact.set(
        cx + tz * aim.x + tx * aim.z,
        track.heightAt(center) + 0.067,
        cz - tx * aim.x + tz * aim.z,
      )
      aimDir.subVectors(impact, nozzle.position).normalize()
      nozzle.quaternion.setFromUnitVectors(forwardAxis, aimDir)
      nozzle.scale.setScalar(0.65 + 0.35 * deploy)
      nozzle.localToWorld(hoseEnd.set(0, 0, -0.095))
      hose(true, hoseStart, hoseEnd, 0.23, time)
      nozzle.localToWorld(plumeOrigin.set(0, 0, 0.186))
      const cooled = foamAim(p - foamFlight / durations.foam)
      const wetTarget = anchor.set(
        cx + tz * cooled.x + tx * cooled.z,
        impact.y,
        cz - tx * cooled.x + tz * cooled.z,
      )
      sprayColumn(
        pulse(0.093, 0.116, 0.5, 0.536, p),
        plumeOrigin,
        wetTarget,
        time,
        clamp(((p - 0.093) * durations.foam) / foamFlight),
      )
      if (p >= 0.093 && p <= 0.516) {
        const life = foamFlight
        emitters.stream('nozzle', 167, dt, () => {
          emitters.emit(
            'foam',
            plumeOrigin.x,
            plumeOrigin.y,
            plumeOrigin.z,
            (impact.x - plumeOrigin.x + rnd() * 0.39) / life,
            (impact.y - plumeOrigin.y + rnd() * 0.09) / life + 0.9 * life,
            (impact.z - plumeOrigin.z + rnd() * 0.39) / life,
            0.095 + Math.random() * 0.075,
            life + 0.048,
          )
        })
      }
      if (p >= 0.093 + foamFlight / durations.foam && p <= 0.54 + foamFlight / durations.foam) {
        emitters.stream('steam', 51, dt, () => {
          emitters.emit(
            'steam',
            cx + tz * cooled.x + tx * cooled.z + rnd() * 0.34,
            track.heightAt(center) + 0.09,
            cz - tx * cooled.x + tz * cooled.z + rnd() * 0.34,
            rnd() * 0.38,
            0.58 + Math.random() * 0.68,
            rnd() * 0.38,
            0.21 + Math.random() * 0.12,
            0.88 + Math.random() * 0.3,
          )
        })
      }
    } else {
      hose(false)
      sprayColumn(0)
    }
    if (id === 'striker' && !wrong) {
      const tile = Math.min(8, Math.max(0, Math.floor((p - 0.16) / 0.045) + 1))
      while (beat < tile) {
        const [sx, sz, sDx, sDz] = track.point(center - stop.half + 0.25 + beat * 0.289)
        end.set(sx - 0.55 * sDz, base + 0.17, sz + 0.55 * sDx)
        burst('spark', end, 4, 0.72)
        beat++
      }
    }
    if (phase === 'discard') throwTool(discardTime, track, distance, dropSite, hammerHand)
    else if (toss?.land) {
      // A simulation tick can cross the end of the bounce between two rendered frames.
      throwTool(throwTiming.settled, track, distance, dropSite)
      toss = null
    }
    warning.visible = phase === 'failed'
    if (warning.visible) {
      warning.position.set(x, base + 0.023, z)
      warning.scale.setScalar(0.8 + 0.32 * ((age * 1.4) % 1))
      faultLamp.opacity = 0.6 - 0.42 * ((age * 1.4) % 1)
      if (age < 0.74 && beat < 3 && age > beat * 0.2) {
        robot.head.getWorldPosition(end)
        burst('arc', end, 7, 1.7)
        beat++
      }
      emitters.stream('fault', age < 1.25 ? 18 : 3, dt, () =>
        emitters.emit(
          'smoke',
          x,
          base + 1.73,
          z,
          rnd() * 0.29,
          0.52 + Math.random() * 0.32,
          rnd() * 0.24,
          0.19,
          0.86,
        ),
      )
    }
    ribbons(phase === 'won' ? age : 0, x, base, z, dx, dz)
    if (phase === 'won' && beat < 3 && age >= beat * 0.37) {
      const palette = [0xe68943, 0x2cae9c, 0xf1c44d, 0x718ed7, 0xf0ddad]
      for (const s of [-1, 1])
        for (let j = 0; j < 33; j++)
          emitters.emit(
            'paper',
            x + dz * s * 0.98,
            base + 0.24,
            z - dx * s * 0.98,
            dz * s * (0.25 + Math.random() * 1.22) + rnd() * 2.1,
            3.3 + Math.random() * 2.2,
            -dx * s * 0.8 + rnd() * 2.45,
            0.15 + Math.random() * 0.16,
            1.65 + Math.random() * 0.77,
            palette[j % palette.length],
          )
      beat++
    }
    if (id && id !== 'hammer' && pickup < 1) drawFromPack(id, pickup, bagMount, state.active.bag)
    stage.play({ state, track, stop, id, p, time, dt, tool: held[id], pickup })
    emitters.draw(dt, pixels)
    return { wake, age }
  }
  return { update, beginDiscard, reset }
}
