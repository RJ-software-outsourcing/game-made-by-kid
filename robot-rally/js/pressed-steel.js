import { BufferGeometry, Float32BufferAttribute } from '../vendor/three.module.js'
import { finishes } from './metalwork.js'

// Stamped compound curves. Each station sets height, half-width, half-depth and nose offset.
// Squared ellipses give breastplates, helmets and boots a crowned center and rolled edges.
export function pressing(
  p,
  name,
  at,
  stations,
  tint,
  { exponent = 0.63, segments = 16, finish = finishes.metal, rotation = [0, 0, 0] } = {}
) {
  const geometry = p.template('press ' + name + JSON.stringify(stations), () => {
    const points = [],
      indices = []
    const power = (v) => Math.sign(v) * Math.pow(Math.abs(v), exponent)
    for (const [y, x, z, forward = 0] of stations)
      for (let i = 0; i < segments; i++) {
        const a = ((i + 0.5) * Math.PI * 2) / segments
        points.push(x * power(Math.sin(a)), y, forward + z * power(Math.cos(a)))
      }
    for (let r = 0; r < stations.length - 1; r++)
      for (let i = 0; i < segments; i++) {
        const a = r * segments + i,
          b = r * segments + ((i + 1) % segments)
        indices.push(a, b, a + segments, b, b + segments, a + segments)
      }
    const top = (stations.length - 1) * segments
    for (let i = 1; i < segments - 1; i++) indices.push(0, i + 1, i, top, top + i, top + i + 1)
    const g = new BufferGeometry()
    g.setAttribute('position', new Float32BufferAttribute(points, 3))
    g.setIndex(indices)
    g.computeVertexNormals()
    return g
  })
  p.add(geometry, tint, finish, at, [1, 1, 1], rotation)
}

// Longitudinal stations let the two nose blades taper in both height and width.
export function wedgeBlade(p, side, tint) {
  const geometry = p.template('lowered racing blade ' + side, () => {
    const stations = [
      [-0.66, 0.032, 0.409, 0.253, 0.075],
      [-0.39, 0.027, 0.442, 0.199, 0.005],
      [0.18, 0.016, 0.394, 0.063, -0.136],
      [0.69, 0.009, 0.268, -0.126, -0.165],
      [0.88, 0.004, 0.157, -0.17, -0.181]
    ]
    // The spine, near edge and far edge were measured independently at each
    // brake. The nose converges to two tips while the outer flank stays wide.
    const print = [
      [
        [157, 167],
        [235, 174],
        [113, 165]
      ],
      [
        [133, 187],
        [207, 188],
        [85, 184]
      ],
      [
        [90, 220],
        [190, 228],
        [58, 208]
      ],
      [
        [47, 250],
        [118, 251],
        [29, 240]
      ],
      [
        [26, 266],
        [39, 264],
        [15, 266]
      ]
    ]
    const positions = [],
      stamps = [],
      indices = []
    for (const [i, [z, inner, outer, top, bottom]] of stations.entries()) {
      const [spine, near, far] = print[i],
        edge = side > 0 ? near : far
      for (const [x, y] of [
        [inner, top - 0.008],
        [inner + 0.018, top + 0.006],
        [outer - 0.029, top - 0.009],
        [outer, top - 0.028],
        [outer, bottom],
        [inner, bottom]
      ]) {
        positions.push(side * x, y, z)
        const t = (x - inner) / (outer - inner)
        stamps.push(
          (1600 + spine[0] + (edge[0] - spine[0]) * t) / 1920,
          1 - (spine[1] + (edge[1] - spine[1]) * t) / 320
        )
      }
    }
    const triangle = (a, b, c) => (side === 1 ? indices.push(a, b, c) : indices.push(a, c, b))
    for (let k = 0; k < stations.length - 1; k++)
      for (let j = 0; j < 6; j++) {
        const a = 6 * k + j,
          b = 6 * k + ((j + 1) % 6)
        triangle(a, a + 6, b)
        triangle(b, a + 6, b + 6)
      }
    const end = 6 * (stations.length - 1)
    for (let i = 1; i < 5; i++) {
      triangle(0, i, i + 1)
      triangle(end, end + i + 1, end + i)
    }
    const shape = new BufferGeometry()
    shape.setAttribute('position', new Float32BufferAttribute(positions, 3))
    shape.setAttribute('stamp', new Float32BufferAttribute(stamps, 2))
    shape.setIndex(indices)
    const steel = shape.toNonIndexed()
    steel.computeVertexNormals()
    shape.dispose()
    return steel
  })
  p.add(geometry, tint, finishes.metal, [0, 0, 0])
}
