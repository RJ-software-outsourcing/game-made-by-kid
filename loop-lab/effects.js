import { T, PI, V, M, group, mesh, box, cyl, plate, bake, torus, tube, mat } from './model-kit.js'
import { gear } from './rules.mjs'
import { smooth, pulse, approach } from './motion.mjs'
import { buildGear } from './gear.js'
export function effects(scene, robot) {
  const held = {}
  for (const id of ['jet', 'board', 'foam', 'cell', 'striker']) {
    const obj = buildGear(id)
    const mount = ['foam', 'cell', 'striker'].includes(id) ? robot.arms[0].elbow : robot.root
    mount.add(obj)
    obj.visible = false
    if (id === 'foam') {
      obj.scale.setScalar(0.6)
      obj.position.set(0, -0.46, 0.11)
      obj.rotation.x = PI / 2
    }
    if (id === 'jet') {
      obj.scale.setScalar(0.9)
      obj.position.set(0, 1.14, -0.51)
      obj.rotation.x = -0.1
    }
    if (id === 'board') {
      obj.scale.setScalar(1.5)
      obj.position.set(0, -0.38, 0.09)
    }
    if (id === 'cell' || id === 'striker') {
      obj.scale.setScalar(0.54)
      obj.position.set(0, -0.49, 0.055)
      obj.rotation.x = 0.58
    }
    obj.userData.restScale = obj.scale.x
    held[id] = obj
  }
  const jets = group(held.jet, 0, 0.118, 0)
  for (const s of [-1, 1]) {
    const plume = cyl(jets, s * 0.25, -0.45, 0.12, 0.115, 0.009, 0.9, M.cyan)
    plume.castShadow = false
    const core = cyl(jets, s * 0.25, -0.24, 0.12, 0.086, 0.012, 0.48, M.light)
    core.castShadow = false
  }
  const cable = cyl(scene, 0, 0, 0, 0.021, 0.021, 1, M.brass, 8),
    anchor = V(),
    hand = V(),
    end = V()
  const mistMat = mat(0xf9f9e8, 0.0, 0.83, { transparent: true, opacity: 0.79, depthWrite: false })
  const fog = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), mistMat, 47)
  fog.frustumCulled = false
  scene.add(fog)
  const dummy = new T.Object3D(),
    particle = V()
  const claw = group(scene)
  tube(
    claw,
    [
      [-0.14, -0.24, -0.08],
      [-0.14, 0.02, -0.11],
      [0, 0.07, 0],
      [0.1, -0.055, 0.12],
      [0.1, -0.15, 0.14],
    ],
    0.029,
    M.steel,
  )
  const dustMaterial = new T.MeshBasicMaterial({
    color: 0xc3ae8d,
    transparent: true,
    opacity: 0.3,
    depthWrite: false,
  })
  const landing = torus(scene, 0, 0, 0, 0.47, 0.022, dustMaterial, 'y')
  landing.castShadow = false
  const ripples = []
  for (let i = 0; i < 3; i++) {
    const w = torus(scene, 0, 0, 0, 0.48, 0.017, M.cyan, 'y')
    w.castShadow = false
    ripples.push(w)
  }
  const shoes = robot.legs.map(({ foot }) => {
    const g = group(foot)
    plate(g, 0, -0.123, 0.059, 0.247, 0.09, 0.408, 0.045, M.gun)
    for (const x of [-0.119, 0.119]) box(g, x, -0.114, 0.063, 0.014, 0.025, 0.235, M.cyan)
    return bake(g)
  })
  const socketRotation = new T.Quaternion(),
    handRotation = new T.Quaternion()
  return function update(id, p, t, station, d, track, lift, socket) {
    const { point, heightAt } = track
    const center = track.stations[station]?.center ?? 0
    const reveal = pulse(0.005, 0.13, 0.87, 0.995, p)
    for (const [key, o] of Object.entries(held)) {
      o.visible = id === key && reveal > 0.004
      if (o.visible) o.scale.setScalar(o.userData.restScale * reveal)
    }
    if (id === 'cell' && socket) {
      const cell = held.cell
      cell.visible = p < 0.4 && reveal > 0.004
      if (cell.visible) {
        const insert = smooth(0.16, 0.38, p)
        socket.getWorldPosition(end)
        cell.parent.worldToLocal(end)
        cell.position.set(0, -0.49, 0.055).lerp(end, insert)
        cell.parent.getWorldQuaternion(handRotation)
        socket.getWorldQuaternion(socketRotation)
        cell.rotation.set(0.58, 0, 0)
        cell.quaternion.slerp(handRotation.invert().multiply(socketRotation), insert)
      }
    }
    for (const shoe of shoes) {
      shoe.visible = id === 'boots' && reveal > 0.01
      shoe.scale.setScalar(0.84 + 0.16 * reveal)
    }
    held.board.position.y = -0.39 - lift + 0.024 * Math.sin(p * PI * 4)
    held.board.rotation.z = 0.047 * Math.sin(p * PI * 3) * reveal
    jets.visible = id === 'jet' && p > 0.12 && p < 0.85
    jets.scale.y = (1.05 + 0.19 * Math.sin(t * 31)) * pulse(0.1, 0.23, 0.73, 0.88, p)
    claw.visible = cable.visible = id === 'rope' && p > 0.055 && p < 0.67
    if (cable.visible) {
      const [x, z] = point(center)
      anchor.set(x, heightAt(center) + 1.68, z)

      robot.arms[0].elbow.localToWorld(hand.set(0, -0.44, 0.04))
      const cast = smooth(0.055, 0.2, p) * (1 - smooth(0.54, 0.67, p))
      anchor.lerpVectors(hand, anchor, cast)
      anchor.y += 0.4 * Math.sin(PI * cast)
      claw.position.copy(anchor)
      end.copy(anchor).sub(hand)
      cable.position.copy(hand).addScaledVector(end, 0.5)
      cable.scale.y = end.length()
      cable.quaternion.setFromUnitVectors(V(0, 1, 0), end.normalize())
    }
    landing.visible = id === 'jet' && p > 0.83
    if (landing.visible) {
      const u = (p - 0.83) / 0.17,
        [x, z] = point(center + (gear.jet.span + approach) * 0.75)
      landing.position.set(x, heightAt(d) + 0.024, z)
      landing.scale.setScalar(0.37 + u * 1.67)
      dustMaterial.opacity = (1 - u) * 0.44
    }
    fog.visible = id === 'foam' && p > 0.13 && p < 0.54
    if (fog.visible) {
      const [x, z, dx, dz] = point(d)
      // Emit from the visible canister towards the burner bank.
      held.foam.localToWorld(hand.set(-0.2, 0.2, 0.16))
      for (let i = 0; i < 47; i++) {
        const a = (t * 1.8 + i * 0.618) % 1,
          spread = 0.018 + a * 0.35
        particle.set(
          hand.x + dx * (0.1 + a * 1.85) - dz * Math.sin(i * 9.3) * spread,
          hand.y - a * (hand.y - heightAt(d) - 0.13) + Math.cos(i * 7.2) * spread,
          hand.z + dz * (0.1 + a * 1.85) + dx * Math.sin(i * 9.3) * spread,
        )
        dummy.position.copy(particle)
        dummy.scale.setScalar((0.035 + 0.09 * a) * (1 - 0.35 * a))
        dummy.updateMatrix()
        fog.setMatrixAt(i, dummy.matrix)
      }
      fog.instanceMatrix.needsUpdate = true
    }
    ripples.forEach((o, i) => {
      o.visible = id === 'board' && p > 0.24 && p < 0.85
      if (!o.visible) return
      const q = (p * 4 + i / 3) % 1,
        [x, z, dx, dz] = point(d)
      o.position.set(x - dx * (q * 0.85), heightAt(d) - 0.078, z - dz * (q * 0.85))
      o.scale.set(0.56 + q * 0.94, 0.58 + q * 0.72, 1)
    })
  }
}
