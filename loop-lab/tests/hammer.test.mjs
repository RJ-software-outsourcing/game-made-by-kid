import test from 'node:test'
import assert from 'node:assert/strict'
import { actionAt, approach, toolContact, throwTiming } from '../motion.mjs'
import { gear } from '../rules.mjs'

test('the hammer clears the helmet, chest and arms from either compartment', async () => {
  // These models only use the canvas to paint decals. All geometry and IK below are the game models.
  const pen = {
    createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
    putImageData() {},
    fillRect() {},
    fillText() {},
    beginPath() {},
    moveTo() {},
    lineTo() {},
    quadraticCurveTo() {},
    bezierCurveTo() {},
    createLinearGradient() {
      return { addColorStop() {} }
    },
    stroke() {},
  }
  const oldDocument = globalThis.document
  try {
    globalThis.document = { createElement: () => ({ getContext: () => pen }) }
    const { T } = await import('../model-kit.js')
    const { buildRobot } = await import('../robot.js')
    const { buildGear } = await import('../gear.js')
    const { hammerRig } = await import('../hammer.js')
    const scene = new T.Scene(),
      robot = buildRobot(scene),
      tool = buildGear('hammer'),
      hold = hammerRig(robot)
    scene.add(tool)
    const vec = (x, y, z) => new T.Vector3(x, y, z)
    const head = new T.Box3(vec(-0.14, 0.74, -0.264), vec(0.14, 1.017, 0.264))
    const shaft = new T.Box3(vec(-0.05, 0.36, -0.05), vec(0.05, 0.75, 0.05))
    const hardware = [
      robot.head,
      robot.body.children[0],
      ...robot.arms.flatMap((a) => [a.shoulder.children[0], a.elbow.children[0]]),
    ]
    const bounds = new T.Box3(),
      relative = new T.Matrix4(),
      inverse = new T.Matrix4(),
      triangle = new T.Triangle()
    function clear() {
      scene.updateMatrixWorld(true)
      inverse.copy(tool.matrixWorld).invert()
      for (const assembly of hardware) {
        for (const part of assembly === robot.head ? assembly.children[0].children : assembly.children) {
          const g = part.geometry
          if (!g) continue
          if (!g.boundingBox) g.computeBoundingBox()
          relative.multiplyMatrices(inverse, part.matrixWorld)
          bounds.copy(g.boundingBox).applyMatrix4(relative)
          for (const box of [head, shaft]) {
            if (!box.intersectsBox(bounds)) continue
            const pos = g.attributes.position,
              idx = g.index
            for (let i = 0; i < idx.count; i += 3) {
              triangle.a.fromBufferAttribute(pos, idx.getX(i)).applyMatrix4(relative)
              triangle.b.fromBufferAttribute(pos, idx.getX(i + 1)).applyMatrix4(relative)
              triangle.c.fromBufferAttribute(pos, idx.getX(i + 2)).applyMatrix4(relative)
              if (box.intersectsTriangle(triangle)) return false
            }
          }
        }
      }
      return true
    }
    const reach = gear.hammer.span + approach
    for (const bag of [0, 1]) {
      const socket = new T.Group()
      socket.position.set(bag === 1 ? 0.72 : -0.72, 1.26, -0.142)
      scene.add(socket)
      for (const phase of ['draw', 'swing', 'throw']) {
        for (let i = 0; i <= 100; i++) {
          const u = i / 100,
            draw = phase === 'draw',
            throwing = phase === 'throw'
          const p = draw ? 0 : throwing ? 1 : u,
            pickup = draw ? u : 1,
            discardTime = throwing ? u * throwTiming.release : 0
          const motion = actionAt('hammer', p)
          const distance = (2 * motion.travel - 1) * reach
          robot.root.position.z = distance
          robot.pose(i / 30, {
            mode: draw ? 'draw' : throwing ? 'discard' : 'hammer',
            tool: 'hammer',
            sourceBag: bag,
            p,
            pickup,
            discardTime,
            distance,
            walk: draw || throwing ? 0 : 1,
            w: motion.w,
            crouch: motion.crouch,
          })
          hold.pose(
            bag,
            bag === 1 ? 0.256 : 0,
            throwing ? 'discard' : 'cross',
            pickup,
            discardTime,
            socket,
            throwing ? null : toolContact('hammer', p),
          )
          hold.align(tool)
          if (tool.visible) assert.ok(clear(), `overlap from stack ${bag} during ${phase} at ${u}`)
        }
      }
    }
  } finally {
    if (oldDocument === undefined) delete globalThis.document
    else globalThis.document = oldDocument
  }
})
