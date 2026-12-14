import { T, V } from './model-kit.js'
import { hammerCarry, hammerGrip, smooth } from './motion.mjs'

// Both the hand solve and the prop use the same exterior grip and shaft orientation.
export function hammerRig(robot) {
  const wrist = V(),
    stationGrip = V(),
    shaft = V(1, 0, 0),
    rotation = new T.Quaternion()
  let hand = 0,
    pitch = 0,
    size = 1
  return {
    get side() {
      return hand === 1 ? 1 : -1
    },
    pose(index, mouthX, phase, pickup, discardTime, socket, contact, missPitch) {
      hand = index
      const side = this.side,
        drawing = phase === 'cross' && pickup < 1
      const carry = hammerCarry(drawing ? 'draw' : phase, drawing ? pickup : discardTime, mouthX)
      robot.root.localToWorld(wrist.set(side * carry.x, carry.y, carry.z))
      const aim = drawing ? 0 : (contact?.weight ?? 0)
      if (aim && socket) {
        socket.localToWorld(stationGrip.set(side * contact.out, contact.y, contact.z))
        wrist.lerp(stationGrip, aim)
        robot.head.rotation.y += side * 0.16 * aim
      }
      pitch = carry.pitch + ((contact?.pitch ?? carry.pitch) - carry.pitch) * aim
      if (!drawing && missPitch != null) {
        pitch = missPitch
        robot.root.localToWorld(
          wrist.set(side * 0.723, 1.08 + 0.37 * Math.cos(pitch), 0.31 + 0.14 * Math.sin(pitch)),
        )
      }
      size = drawing ? smooth(0.12, 0.38, pickup) : 1
      const weight = drawing
        ? smooth(0, 0.16, pickup)
        : phase === 'discard'
          ? 1 - smooth(0.36, 0.68, discardTime)
          : 1
      robot.reachArm(hand, wrist, weight, pitch)
    },
    align(model) {
      robot.root.getWorldQuaternion(model.quaternion)
      model.quaternion.multiply(rotation.setFromAxisAngle(shaft, pitch))
      model.scale.setScalar(hammerGrip.scale * size)
      robot.arms[hand].elbow.localToWorld(model.position.set(0, -0.49, 0.09))
      model.position.addScaledVector(
        wrist.set(0, hammerGrip.y, 0).applyQuaternion(model.quaternion),
        -model.scale.y,
      )
      model.visible = size > 0.005
    },
  }
}
