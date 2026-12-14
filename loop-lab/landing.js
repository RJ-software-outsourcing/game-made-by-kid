import { T, V, PI, studioFloorY } from './model-kit.js'
import { clamp, smooth, throwTiming } from './motion.mjs'

// Measure only visible geometry, once, after moving parts (e.g. the two boot clips)
// have folded. Keep scale, but remove the world pose and the offset of the hand grip.
function collisionShape(tool) {
  tool.updateWorldMatrix(true, true)
  const inverse = new T.Matrix4()
    .makeRotationFromQuaternion(tool.quaternion)
    .setPosition(tool.position)
    .invert()
  const meshes = []
  let length = 0
  tool.traverseVisible((part) => {
    if (!part.isMesh || part.material.visible === false) return
    const pos = part.geometry.attributes.position
    meshes.push([pos, new T.Matrix4().multiplyMatrices(inverse, part.matrixWorld)])
    length += pos.count * 3
  })
  const vertices = new Float32Array(length),
    bounds = new T.Box3(),
    point = V()
  let n = 0
  for (const [pos, matrix] of meshes) {
    for (let i = 0; i < pos.count; i++) {
      point.fromBufferAttribute(pos, i).applyMatrix4(matrix)
      point.toArray(vertices, n)
      bounds.expandByPoint(point)
      n += 3
    }
  }
  const center = bounds.getCenter(V()),
    size = bounds.getSize(V())
  const inverseRotation = new T.Quaternion()
  function height(rotation) {
    const { x, y, z } = point.set(0, 1, 0).applyQuaternion(inverseRotation.copy(rotation).invert())
    let low = Infinity
    for (let i = 0; i < length; i += 3) {
      const y0 = x * vertices[i] + y * vertices[i + 1] + z * vertices[i + 2]
      if (y0 < low) low = y0
    }
    return point.dot(center) - low
  }
  return { center, size, height }
}

// Lower the centre onto a stable face. Small corrections in both directions let
// a tapered bat or a hammer rest on the handle as well as the heavier end.
function restRotation(shape, direction, kind) {
  const { size, height } = shape
  const flat = kind === 'board' || kind === 'boots'
  const rotation = new T.Quaternion().setFromEuler(
    new T.Euler(flat ? 0 : PI / 2, Math.atan2(-direction.z, direction.x), 0, 'YXZ'),
  )
  if (!flat && size.x < size.z)
    rotation.multiply(new T.Quaternion().setFromAxisAngle(V(0, 1, 0), PI / 2))
  const candidate = new T.Quaternion()
  let best = height(rotation)
  const axes = [direction, V(direction.z, 0, -direction.x)]
  for (const step of [0.22, 0.11, 0.055, 0.027, 0.013, 0.006, 0.003, 0.0015]) {
    for (const axis of axes) {
      for (const sign of [1, -1]) {
        candidate.setFromAxisAngle(axis, step * sign).multiply(rotation)
        const h = height(candidate)
        if (h < best) {
          best = h
          rotation.copy(candidate)
          break
        }
      }
    }
  }
  return rotation
}

const hop = (t) => (t < 0 || t > 1 ? 0 : 4 * t * (1 - t))
export function landTool(tool, kind, site, direction, shade) {
  const shape = collisionShape(tool)
  const { center, size, height } = shape
  const round = ['bat', 'cell', 'foam', 'screw', 'umbrella'].includes(kind)
  const flat = kind === 'board' || kind === 'boots'
  const travel = round ? 0.39 : flat ? 0.21 : 0.28
  const turn = flat ? 0.4 : round ? Math.min(3.15, (travel / Math.max(size.x, size.z)) * 2) : 1.12
  const axis = V(direction.z, 0, -direction.x)
  const rest = restRotation(shape, direction, kind)
  const hit = new T.Quaternion().setFromAxisAngle(axis, -turn).multiply(rest)
  const from = tool.quaternion.clone(),
    offset = V()
  const origin = center.clone().applyQuaternion(from).add(tool.position)
  const impact = site.clone().addScaledVector(direction, -travel)
  impact.y = studioFloorY + height(hit)
  const width = flat ? size.x : Math.max(size.x, size.z)
  const depth = flat ? size.z : size.y
  const position = V()
  shade.rotation.y = Math.atan2(-direction.z, direction.x)
  return (t) => {
    const { release, landing, resting } = throwTiming
    const elapsed = t - landing
    let air
    if (elapsed < 0) {
      const u = clamp((t - release) / (landing - release))
      tool.quaternion.slerpQuaternions(from, hit, smooth(0, 1, u))
      if (kind === 'hammer') tool.rotateX(2 * PI * u)
      else tool.rotateZ(0.61 * Math.sin(PI * u))
      position.lerpVectors(origin, impact, u)
      const minimum = studioFloorY + height(tool.quaternion)
      air = Math.max(0, position.y + 0.78 * hop(u) - minimum)
      position.y = minimum + air
    } else {
      const k = clamp(elapsed / (resting - landing))
      const drift = (1 - k) ** 2.35
      const rock = (flat ? 0.051 : 0.15) * Math.sin(4 * PI * k) * hop(k) * (1 - k)
      tool.quaternion.setFromAxisAngle(axis, -turn * drift + rock).multiply(rest)
      position.copy(site).addScaledVector(direction, -travel * drift)
      air = (flat ? 0.53 : 1) * (0.056 * hop(elapsed / 0.158) + 0.012 * hop((elapsed - 0.158) / 0.083))
      position.y = studioFloorY + height(tool.quaternion) + air
    }
    tool.position.copy(position).sub(offset.copy(center).applyQuaternion(tool.quaternion))
    shade.visible = air < 0.26
    shade.position.set(position.x, studioFloorY + 0.012, position.z)
    const contact = 1 - smooth(0.018, 0.26, air)
    shade.scale.set((width * 1.35 + 0.17) * contact, 1, (depth * 1.52 + 0.13) * contact)
  }
}
