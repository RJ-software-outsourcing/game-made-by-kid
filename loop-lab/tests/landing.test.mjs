import test from 'node:test'
import assert from 'node:assert/strict'
import { gear } from '../rules.mjs'
import { throwTiming } from '../motion.mjs'

test('each discarded tool tumbles, touches down, rolls a short way and stays on the floor', async () => {
  // Only decal drawing is stubbed. Measure the actual meshes independently of the solver.
  const previous = globalThis.document
  const context = new Proxy(
    {
      createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
      createLinearGradient: () => ({ addColorStop() {} }),
    },
    { get: (obj, key) => obj[key] ?? (() => {}) },
  )
  try {
    globalThis.document = { createElement: () => ({ getContext: () => context }) }
    const { T, V, studioFloorY } = await import('../model-kit.js')
    const { buildGear } = await import('../gear.js')
    const { landTool } = await import('../landing.js')
    const bounds = new T.Box3()
    function minY(tool) {
      tool.updateMatrixWorld(true)
      bounds.makeEmpty()
      const point = V()
      tool.traverseVisible((part) => {
        if (!part.isMesh) return
        const pos = part.geometry.attributes.position
        for (let i = 0; i < pos.count; i++) {
          point.fromBufferAttribute(pos, i).applyMatrix4(part.matrixWorld)
          bounds.expandByPoint(point)
        }
      })
      return bounds.min.y - studioFloorY
    }
    const { release, landing, resting } = throwTiming
    for (const [index, kind] of Object.keys(gear).entries()) {
      const tool = buildGear(kind),
        shade = new T.Object3D()
      const hidden = new T.Mesh(new T.BoxGeometry(10, 10, 10))
      hidden.visible = false
      tool.add(hidden)
      tool.rotation.set(0.564, index, 0.33)
      tool.position.set(1, 1.67, 2)
      tool.scale.setScalar(kind === 'board' ? 1.12 : kind === 'hammer' ? 0.92 : 0.64)
      const direction = V(Math.sin(index), 0, Math.cos(index))
      const site = direction
        .clone()
        .multiplyScalar(2.2)
        .add(V(1, 0, 2))
      const land = landTool(tool, kind, site, direction, shade)
      land(release)
      assert.ok(tool.position.distanceTo(V(1, 1.67, 2)) < 1e-6, kind)
      land(landing)
      assert.ok(Math.abs(minY(tool)) < 1e-5, kind + ' must touch on impact')
      const impact = shade.position.clone(),
        first = tool.quaternion.clone()
      let distance = 0
      for (let i = 1; i <= 22; i++) {
        land(landing + ((resting - landing) * i) / 22)
        const movement = shade.position.clone().sub(impact).dot(direction)
        assert.ok(movement >= distance - 1e-6, kind + ' rolls forward')
        distance = movement
        const gap = minY(tool)
        assert.ok(gap >= -1e-5 && gap < 0.058, kind + ' rebound ' + gap)
        if (i > 9) assert.ok(gap < 1e-5, kind + ' stays grounded')
      }
      assert.ok(distance >= 0.18 && distance < 0.42, kind)
      assert.ok(tool.quaternion.angleTo(first) > 0.32, kind + ' must rotate after contact')
      assert.ok(shade.visible && Math.abs(shade.position.y - studioFloorY) < 0.015)
      const final = tool.matrixWorld.clone()
      land(resting + 2)
      assert.ok(
        Math.abs(minY(tool)) < 1e-5 && tool.matrixWorld.equals(final),
        kind + ' stops completely',
      )
    }
  } finally {
    if (previous === undefined) delete globalThis.document
    else globalThis.document = previous
  }
})
