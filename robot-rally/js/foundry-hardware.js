import * as T from '../vendor/three.module.js'
import { casting, plateProjection } from './factory-plates.js'
import { pressing } from './pressed-steel.js'
import { finishes, hose, ram, rivet, spring } from './metalwork.js'
import { walks, footprint } from './footprint.js'
import { weaponKind } from './catalog.js'
const { metal, porcelain, soft, lit } = finishes
const graphite = '#28282b',
  steel = '#96938c',
  black = '#202124',
  iron = '#53504e',
  copper = '#ac764c',
  enamel = '#ae5025'
export const wristStroke = 1.54

// Attachment stations are measured on the newly built hulls. Coordinates use +Z at the nose.
const layouts = [
  {
    bodyY: 0.735,
    head: [0, 0.495, -0.03],
    headScale: [0.47, 0.61, 0.57],
    arm: [0.37, 0.405, 0],
    readyArm: -0.11,
    toolHand: -1,
    tool: [-0.28, 0.28, 0.15],
    axle: [0.24, 0]
  },
  {
    bodyY: 0.3,
    head: [0, 0.185, -0.26],
    headScale: [0.87, 0.79, 0.76],
    arm: [0.31, 0.03, 0.18],
    tool: [0, 0.135, 0.24],
    ...footprint(1)
  },
  {
    bodyY: 0.268,
    head: [0, 0.179, 0],
    headScale: [0.95, 0.88, 0.98],
    arm: [0.37, 0.085, 0.04],
    tool: [-0.16, 0.213, 0.02],
    ...footprint(2)
  },
  {
    bodyY: 0.705,
    head: [0, 0.546, -0.015],
    headScale: [0.6, 0.73, 0.66],
    arm: [0.413, 0.432, -0.041],
    readyArm: -0.23,
    toolHand: 1,
    tool: [0.28, 0.2, 0.21],
    axle: [0.255, 0]
  },
  {
    bodyY: 0.955,
    head: [0, 0.47, -0.037],
    headScale: [0.39, 0.43, 0.55],
    arm: [0.28, 0.407, 0],
    readyArm: 0.035,
    toolHand: -1,
    tool: [-0.27, 0.19, 0.11],
    axle: [0.23, 0]
  },
  {
    bodyY: 0.212,
    head: [0, 0.18, -0.21],
    headScale: [0.72, 0.62, 0.7],
    arm: [0.31, 0.04, -0.02],
    tool: [-0.15, 0.264, -0.17],
    ...footprint(5)
  }
]
export const forms = layouts.map((f, c) => ({
  wheelScale: 1,
  readyArm: 0,
  armRoll: 0,
  reach: 1,
  toolScale: walks(c) ? 1.07 : 1.04,
  gauge: walks(c) ? [-0.11, 0.19, 0.151] : [-0.11, 0.032, 0.19],
  cpu: [0, 0.138, -0.174],
  battery: walks(c) ? [0, 0.26, -0.246] : [0, 0.155, -0.36],
  shellFocus: walks(c) ? [0.32, 0.29, 0.18] : [0.38, 0.11, 0.25],
  belly: [0, walks(c) ? 0.22 : 0.075, 0],
  ...f,
  ...(f.toolHand ? { handSocket: handPlan(c, f.toolHand).palm } : {})
}))
export function handPlan(c, s) {
  const palm =
    c === 3
      ? [0.173, -0.355, 0.23]
      : c === 0
        ? [s < 0 ? 0.23 : 0.303, s < 0 ? -0.61 : -0.496, 0.12]
        : c === 4
          ? [0.33, -0.659, 0.09]
          : [0.062, -0.019, 0.24]
  return { palm }
}
export function foundryArm(p, c, s) {
  const a = [0, 0, 0],
    palm = handPlan(c, s).palm,
    w = [s * palm[0], palm[1], palm[2]]
  const boxer = c === 3,
    press = c === 0 && s === -1,
    lean = c === 4
  const e = [s * (boxer ? 0.128 : lean ? 0.22 : 0.146), boxer ? -0.219 : lean ? -0.293 : -0.23, -0.057]
  p.cylinder(a, lean ? 0.054 : boxer ? 0.144 : 0.1, lean ? 0.091 : 0.156, graphite, 'x', metal, 20)
  const cap = lean ? 0.052 : boxer ? 0.148 : 0.1
  p.ball([s * 0.067, 0.025, -0.014], [cap, cap * 0.94, cap * 1.14], iron, metal)
  if (boxer) {
    const skin = s < 0 ? 'knuckleShoulder' : 'knuckleFarCap'
    casting(p, skin, [s * 0.085, 0.069, 0.035], [0.432, 0.254, 0.352], [-0.11, s < 0 ? -0.16 : -0.27, 0], {
      crown: 0.23
    })
    p.rod([s * 0.015, 0.033, -0.068], [s * 0.173, -0.12, -0.064], 0.074, iron)
    p.rod([s * 0.13, -0.079, 0.011], [s * 0.146, -0.19, 0.057], 0.049, steel)
    p.cylinder([s * 0.124, -0.048, -0.036], 0.081, 0.075, graphite, 'x', metal, 16)
  } else if (press || c === 0) {
    casting(
      p,
      'rivetShoulder',
      [s * 0.068, 0.018, 0.018],
      [s < 0 ? 0.281 : 0.225, 0.239, 0.272],
      [-0.18, s * 0.3, -s * 0.08],
      { mirror: s > 0 }
    )
  }
  ram(p, a, e, lean ? 0.035 : 0.061)
  p.cylinder(e, lean ? 0.047 : 0.081, lean ? 0.08 : 0.143, iron, 'x', metal, 14)
  if (!lean) {
    const center = [e[0] * 0.63, e[1] * 0.63, e[2] * 0.63]
    pressing(
      p,
      'humerus shell ' + c + s,
      center,
      [
        [-0.076, 0.083, 0.076],
        [-0.042, 0.11, 0.091],
        [0.065, 0.1, 0.098],
        [0.1, 0.073, 0.065]
      ],
      p.paint.coat,
      { rotation: [0.11, 0, -s * 0.24] }
    )
    p.cylinder([e[0] + s * 0.085, e[1], e[2]], 0.049, 0.019, steel, 'x', metal, 8)
  }
  const middle = e.map((v, i) => v + (w[i] - v) * 0.52)
  if (press) {
    p.cylinder([e[0], e[1] - 0.06, e[2] + 0.014], 0.111, 0.109, iron, 'y', metal, 16)
    for (const n of [-1, 1]) {
      const top = [e[0] + n * 0.078, e[1] - 0.062, e[2] + 0.032]
      const bottom = [middle[0] + n * 0.078, middle[1] - 0.045, middle[2] + 0.036]
      p.rod(top, bottom, 0.034, graphite)
      p.rod(top, [bottom[0], bottom[1] + 0.065, bottom[2]], 0.045, iron)
    }
  }
  if (boxer) {
    pressing(
      p,
      'boxer cuff ' + s,
      middle,
      [
        [-0.086, 0.106, 0.1],
        [-0.049, 0.13, 0.117],
        [0.054, 0.111, 0.107],
        [0.074, 0.086, 0.08]
      ],
      p.paint.coat,
      { rotation: [-0.32, 0, s * 0.06] }
    )
    for (const n of [-1, 1])
      p.rod(
        [middle[0] + n * 0.08, middle[1] - 0.043, middle[2] + 0.036],
        [w[0] + n * 0.096, w[1] + 0.059, w[2] + 0.053],
        0.011,
        steel
      )
  }
  ram(p, e, middle, lean ? 0.027 : press ? 0.091 : 0.046)
  hose(
    p,
    [[0, 0.01, -0.076], [e[0] + s * 0.067, e[1] + 0.06, -0.115], [e[0] + s * 0.067, e[1] - 0.048, -0.096], middle],
    lean ? 0.013 : 0.021
  )
  const first = p.pieces.reduce((sum, piece) => sum + piece.geometry.attributes.position.count, 0)
  for (const k of [-1, 1])
    p.rod(
      [middle[0] + k * 0.029, middle[1], middle[2]],
      [w[0] + k * 0.029, w[1], w[2]],
      lean ? 0.015 : 0.029,
      k > 0 ? copper : steel
    )
  const moving = p.pieces.reduce((sum, piece) => sum + piece.geometry.attributes.position.count, 0)
  if (press) {
    hose(
      p,
      [
        [e[0] + s * 0.058, e[1] + 0.04, -0.002],
        [e[0] + s * 0.107, e[1] + 0.069, 0.022],
        [middle[0] + s * 0.119, middle[1] + 0.064, 0.073],
        [w[0] + s * 0.101, w[1] + 0.039, w[2]]
      ],
      0.017
    )
    // A square striking shoe hangs from twin bright hydraulic rams.
    for (const n of [-1, 1]) {
      const end = [w[0] + n * 0.073, w[1] + 0.045, w[2]]
      p.rod([middle[0] + n * 0.071, middle[1] + 0.024, middle[2]], end, 0.034, steel)
      p.cylinder(end, 0.045, 0.066, graphite, 'y', metal, 14)
    }
    casting(p, 'rivetRam', [w[0], w[1], w[2] + 0.154], [0.391, 0.215, 0.058], [-0.1, 0, 0])
    p.block(w, [0.383, 0.21, 0.307], 0.015, iron, metal, [-0.12, 0, 0])
    p.block([w[0], w[1] - 0.084, w[2] + 0.006], [0.394, 0.063, 0.318], 0.008, steel, metal, [-0.12, 0, 0])
    for (const n of [-1, 1]) rivet(p, w[0] + n * 0.12, w[1] + 0.052, w[2] + 0.14, 0.016)
  } else if (boxer) {
    const skin = s < 0 ? 'knuckleFist' : 'knuckleFarFist'
    casting(p, skin, w, [0.402, 0.408, 0.32], [-0.11, s * 0.13, 0], { crown: 0.32 })
    casting(
      p,
      'knuckleBrace',
      [w[0] + s * 0.143, w[1] + 0.025, w[2] - 0.016],
      [0.149, 0.341, 0.174],
      [-0.16, s * 0.66, s * 0.09],
      { mirror: s > 0 }
    )
    // The four steel bands wrap over the outside and curl back into the palm.
    for (let i = 0; i < 4; i++) {
      const y = w[1] + (i - 1.5) * 0.074
      const x = w[0] + s * (0.13 + (1 - Math.abs(i - 1.5)) * 0.018)
      p.block([x, y, w[2] - 0.066], [0.112, 0.063, 0.163], 0.014, i % 2 ? iron : steel, metal, [
        -0.13,
        s * 0.24,
        s * 0.31
      ])
      p.block([w[0] + s * 0.064, y, w[2] - 0.131], [0.18, 0.065, 0.086], 0.012, iron, metal, [0, s * 0.16, s * 0.31])
    }
    p.block([w[0] - s * 0.151, w[1] - 0.028, w[2] - 0.044], [0.114, 0.192, 0.168], 0.024, graphite, metal, [
      0,
      0,
      -s * 0.29
    ])
  } else {
    const elbow = [w[0] * 0.66, w[1] * 0.62, -0.032]
    p.rod(e, elbow, lean ? 0.025 : 0.035, graphite)
    p.rod(elbow, [w[0], w[1] + 0.035, w[2]], lean ? 0.019 : 0.032, iron)
    p.cylinder([elbow[0] + s * 0.026, elbow[1], elbow[2]], 0.043, 0.058, graphite, 'x', metal, 12)
    p.block(w, [0.1, 0.068, 0.095], 0.014, graphite, metal)
    for (const k of [-1, 1]) {
      const bend = [w[0] + k * (lean ? 0.09 : 0.128), w[1] - 0.084, w[2] + 0.034]
      p.rod([w[0] + k * 0.032, w[1], w[2]], bend, 0.018, steel)
      p.cylinder(bend, lean ? .022 : .029, .039, iron, 'x', metal, 8)
      p.rod(bend, [w[0] + k * 0.05, w[1] - (lean ? 0.147 : 0.173), w[2] + 0.064], 0.012, steel)
    }
  }
  const g = p.geometry(),
    pos = g.attributes.position,
    delta = new Float32Array(pos.count * 3)
  const axis = new T.Vector3(...w).normalize(),
    along = new T.Vector3(...w).sub(new T.Vector3(...middle)),
    point = new T.Vector3(),
    begin = new T.Vector3(...middle)
  for (let i = first; i < pos.count; i++) {
    const f =
      i >= moving
        ? 1
        : T.MathUtils.clamp(point.fromBufferAttribute(pos, i).sub(begin).dot(along) / along.lengthSq(), 0, 1)
    delta.set([axis.x * f * wristStroke, axis.y * f * wristStroke, axis.z * f * wristStroke], i * 3)
  }
  g.morphAttributes.position = [new T.Float32BufferAttribute(delta, 3)]
  g.morphTargetsRelative = true
  g.computeBoundingSphere()
  return g
}
export function roadWheel(p, c, s, r, t) {
  const width = c === 1 ? 0.222 : c === 2 ? 0.204 : 0.138
  const tire = p.template('tire bead ' + [c, r, width].join('/'), () => {
    const flank = [
      [0.34, -0.49],
      [0.66, -0.52],
      [0.88, -0.47],
      [0.98, -0.36],
      [1, -0.19],
      [1, 0.19],
      [0.98, 0.36],
      [0.88, 0.47],
      [0.66, 0.52],
      [0.34, 0.49]
    ]
    return new T.LatheGeometry(
      flank.map(([radius, side]) => new T.Vector2(r * radius, width * side)),
      p.compact ? 18 : 30
    )
  })
  p.add(tire, black, soft, [0, 0, 0], [1, 1, 1], [0, 0, Math.PI / 2])
  const n = c === 1 ? 16 : c === 2 ? 13 : 0
  for (let i = 0; i < n; i++) {
    // Stagger the two shoulders of each rubber lug around the tire.
    for (const row of [-1, 1]) {
      const a = ((i + (row > 0 ? 0.28 : 0)) * 2 * Math.PI) / n
      const pad = p.pieces.length
      p.block(
        [row * width * 0.227, Math.cos(a) * r * 0.992, Math.sin(a) * r * 0.992],
        [width * 0.5, r * (c === 1 ? 0.125 : 0.08), r * (c === 1 ? 0.278 : 0.216)],
        0.007,
        graphite,
        soft,
        [a, 0, row * 0.12]
      )
      if (c === 1)
        plateProjection(p, pad, 1, (x, y, z) => [91 + x * 88, 145 + ((y * Math.cos(a) + z * Math.sin(a)) / r - 1) * 43])
    }
  }
  const x = s * width * 0.55
  p.cylinder([x, 0, 0], r * 0.67, 0.031, iron, 'x', metal, 16)
  p.ring(
    [x + s * 0.019, 0, 0],
    r * 0.47,
    r * 0.069,
    c === 1 ? enamel : c === 5 ? graphite : t >= 0 ? p.paint : steel,
    'x',
    metal
  )
  p.cylinder([x + s * 0.02, 0, 0], r * 0.23, 0.046, c === 5 ? iron : steel, 'x', metal, 8)
  for (let i = 0; i < (t < 0 ? 5 : 6 + t); i++) {
    const a = (i * Math.PI * 2) / (t < 0 ? 5 : 6 + t)
    p.cylinder(
      [x + s * 0.028, Math.cos(a) * r * 0.374, Math.sin(a) * r * 0.374],
      r * 0.065,
      0.012,
      graphite,
      'x',
      metal,
      6
    )
  }
}
export function undercarriage(p, c, r) {
  const f = forms[c]
  for (const z of [f.axle[1], f.rear]) {
    p.cylinder([0, r, z], 0.045, f.axle[0] * 2, iron, 'x', metal, 12)
    for (const s of [-1, 1]) ram(p, [s * 0.22, r + 0.072, z * 0.63], [s * f.axle[0], r, z], 0.034)
  }
  if (c !== 2) return
  for (const s of [-1, 1]) {
    const x = s * f.axle[0],
      lo = f.rear,
      hi = f.axle[1]
    for (const f of [0.32, 0.66]) {
      const z = lo + (hi - lo) * f
      p.cylinder([x, r * 0.79, z], r * 0.7, 0.137, black, 'x', soft, 16)
      p.cylinder([x + s * 0.074, r * 0.79, z], r * 0.47, 0.025, iron, 'x', metal, 12)
      p.cylinder([x + s * 0.092, r * 0.79, z], r * 0.16, 0.016, steel, 'x', metal, 8)
    }
    for (let i = 0; i < 12; i++)
      for (const y of [0.025, 2 * r - 0.006]) {
        p.block([x, y, lo + (i * (hi - lo)) / 11], [0.214, 0.038, 0.046], 0.004, iron, metal)
      }
    for (let i = 0; i < 7; i++)
      for (const dir of [-1, 1]) {
        const a = (Math.PI * i) / 6
        p.block(
          [x, r + Math.cos(a) * r, (dir > 0 ? hi : lo) + dir * Math.sin(a) * r],
          [0.214, 0.038, 0.059],
          0.004,
          iron,
          metal,
          [dir * a, 0, 0]
        )
      }
  }
}
export function foundryModule(p, slot, c, t) {
  const w = walks(c) ? 1 : 0.86
  if (slot === 'cell') {
    const count = t + 1
    p.block([0, 0, 0], [0.26 * w, 0.18, 0.14], 0.018, graphite, metal)
    for (let i = 0; i < count; i++) {
      const x = (i - (count - 1) / 2) * 0.079
      p.cylinder([x, 0.015, -0.078], 0.052, 0.164, t >= 2 ? copper : iron, 'y', metal, 12)
      p.ring([x, 0.075, -0.078], 0.048, 0.008, steel, 'y', metal)
    }
    p.block([0, -0.022, -0.139], [0.19, 0.04, 0.024], 0.005, p.paint, porcelain)
  } else if (slot === 'brain') {
    p.block([0, 0, 0], [0.18 + t * 0.022, 0.057, 0.135], 0.009, t > 1 ? iron : graphite, metal)
    for (let i = 0; i < t + 3; i++) p.block([-0.066 + i * 0.028, 0.037, 0], [0.013, 0.027, 0.109], 0.002, steel, metal)
  } else if (slot === 'lens') {
    const count = t === 3 ? 2 : 1
    for (let i = 0; i < count; i++) {
      const x = (i - (count - 1) / 2) * 0.18
      p.cylinder([x, 0.018, 0.285], t === 1 ? 0.098 : 0.067, 0.133, iron, 'z', metal, 16)
      p.cylinder([x, 0.018, 0.36], t === 1 ? 0.082 : 0.052, 0.012, '#6cbbb8', 'z', lit, 16)
      p.ring([x, 0.018, 0.365], t === 1 ? 0.086 : 0.057, 0.009, steel, 'z', metal)
    }
  }
}

export const toolReach = [0.54, 0.69, 0.52, 0.65]
export function foundryWeapon(p, id) {
  const k = weaponKind(id),
    heavy = id >= 4
  if (id >= 8) {
    for (const side of [-1, 1]) {
      const x = side * (k === 2 ? .214 : .127)
      p.block([x, 0, .245], [.045, .103, .29], .012, graphite, metal)
      for (let fin = 0; fin < 4; fin++)
        p.block([x, .021, .153 + fin * .064], [.068, .127, .018], .004, copper, metal)
    }
  }
  if (k === 0) {
    p.cylinder([0, 0, 0.18], 0.046, 0.29, graphite, 'z', metal, 14)
    spring(p, [0, 0, 0.079], [0, 0, 0.344], heavy ? 0.11 : 0.102, 5.1)
    const w = heavy ? 0.218 : 0.18
    pressing(
      p,
      'spring gauntlet ' + id,
      [0, 0, 0.412],
      [
        [-0.129, w * 0.58, 0.084],
        [-0.088, w * 0.89, 0.116],
        [0.018, w, 0.127],
        [0.092, w * 0.94, 0.109],
        [0.137, w * 0.65, 0.075]
      ],
      heavy ? iron : '#9c4729',
      { exponent: 0.75 }
    )
    for (let i = -1; i <= 1; i++)
      p.block([i * w * 0.55, 0.017, 0.5], [w * 0.49, 0.114, 0.077], 0.018, heavy ? steel : '#b96032', metal)
    p.block([-w * 0.89, -0.039, 0.377], [0.085, 0.141, 0.148], 0.026, graphite, metal)
  } else if (k === 1) {
    p.rod([0, -0.03, 0.015], [0, 0.008, 0.573], heavy ? 0.048 : 0.038, steel)
    p.cylinder([0, -0.015, 0.194], heavy ? 0.061 : 0.05, 0.21, graphite, 'z', soft, 12)
    for (let i = 0; i < 4; i++) p.ring([0, -0.01, 0.106 + i * 0.047], heavy ? 0.062 : 0.05, 0.009, copper, 'z', metal)
    const w = heavy ? 0.73 : 0.575
    p.block([0, 0.009, 0.559], [w, 0.214, 0.207], 0.029, iron, metal)
    for (const side of [-1, 1]) {
      p.block([side * w * 0.423, 0.012, 0.562], [w * 0.158, 0.266, 0.244], 0.017, steel, metal)
      p.block([side * w * 0.242, 0.012, 0.561], [0.056, 0.223, 0.218], 0.008, heavy ? copper : p.paint, metal)
      rivet(p, side * w * 0.316, 0.059, 0.675, 0.014)
    }
  } else if (k === 2) {
    const w = heavy ? 0.41 : 0.32
    p.block([0, 0.008, 0.214], [w, 0.23, 0.43], 0.028, p.paint, porcelain)
    const tubes = heavy ? 4 : 3
    for (let i = 0; i < tubes; i++) {
      const x = tubes === 3 ? (i - 1) * 0.097 : ((i % 2) - 0.5) * 0.153,
        y = tubes === 3 ? (i === 1 ? 0.058 : -0.025) : ((i >> 1) - 0.5) * 0.11
      p.cylinder([x, y, 0.37], 0.073, 0.23, iron, 'z', metal, 14)
      p.cylinder([x, y, 0.486], 0.056, 0.025, black, 'z', soft, 16)
      p.cylinder([x, y, 0.5], 0.033, 0.037, '#bd7849', 'z', metal, 10)
    }
    for (const x of [-w * 0.5, w * 0.5]) p.block([x, 0.063, 0.23], [0.026, 0.044, 0.34], 0.004, steel, metal)
  } else {
    p.block([0, 0, 0.115], [0.21, 0.173, 0.22], 0.021, graphite, metal)
    p.cylinder([0, 0, 0.361], 0.045, 0.55, black, 'z', metal, 16)
    for (let i = 0; i < 6; i++)
      p.cylinder([0, 0, 0.16 + i * 0.062], 0.087 - i * 0.004, 0.025, i % 2 ? iron : copper, 'z', metal, 12)
    for (const s of [-1, 1]) {
      p.block([s * (heavy ? 0.104 : 0.075), 0.02, 0.389], [0.035, heavy ? 0.085 : 0.062, 0.486], 0.006, p.paint, metal)
      p.block([s * (heavy ? 0.104 : 0.075), 0.059, 0.401], [0.016, 0.012, 0.332], 0.002, '#73d6d7', lit)
    }
    p.cylinder([0, 0, 0.646], 0.037, 0.014, '#a4e1ff', 'z', lit, 12)
  }
}

export const slideTravel = [1.82, 1.96]
export function assembleWeapon(p, id, strikingHead=foundryWeapon) {
  const kind = weaponKind(id)
  p.cylinder([0, 0, 0], kind < 2 ? 0.1 : 0.088, 0.083, graphite, 'x', metal, 12)
  if (kind >= 2) {
    p.block([0,-.091,.013],[.080,.177,.089],.016,graphite,soft,[-.18,0,0])
    p.block([0,-.077,.094],[.095,.040,.147],.008,steel,metal)
    foundryWeapon(p, id)
    return p.geometry()
  }
  // Two hydraulic rails carry the striking head. Each barrel keeps its
  // fixed heel while the chrome rod and its wiper follow the contact point.
  // The wrist fork carries the axle. A toothed drive and crank rotate inside
  // the fork as the ram travels, all in the same surface batch as the head.
  for (const sign of [-1,1]) {
    p.block([sign*.099,-.033,-.055],[.032,.155,.205],.012,iron,metal,[-.24,0,0])
    p.cylinder([sign*.124,0,0],.047,.023,steel,'x',metal,8)
  }
  const gearStart = p.pieces.length
  if (kind === 1) {
    const side = .126
    p.cylinder([side,0,0],.108,.03,copper,'x',metal,14)
    for (let i = 0; i < 12; i++) {
      const angle = i*Math.PI/6
      p.block([side,Math.sin(angle)*.109,Math.cos(angle)*.109],[.035,.029,.035],0,
        steel,metal,[-angle,0,0])
    }
    p.block([side+.023,0,.04],[.017,.025,.116],.005,black,metal)
    p.cylinder([side+.038,0,.083],.021,.026,steel,'x',metal,8)
  }
  const fixed = p.pieces.length
  const rails = []
  for (const side of [-1, 1]) {
    const x = side * 0.042
    for (let stage = 0; stage < 3; stage++) {
      const near = 0.008 + stage * 0.022,
        far = near + 0.088
      p.cylinder(
        [x, 0, (near + far) / 2],
        0.038 - stage * 0.007,
        far - near,
        stage === 0 ? iron : steel,
        'z',
        metal,
        12
      )
      rails.push({ near, far, stage })
    }
  }
  strikingHead(p, id)
  const counts = p.pieces.map((piece) => piece.geometry.attributes.position.count)
  const geometry = p.geometry(),
    pos = geometry.attributes.position
  const delta = new Float32Array(pos.count * 3)
  const crank = kind === 1 ? new Float32Array(pos.count * 3) : null
  let start = 0
  for (const [piece, count] of counts.entries()) {
    const rail = rails[piece - fixed]
    for (let i = start; i < start + count; i++) {
      const fraction = rail
        ? (rail.stage + T.MathUtils.clamp((pos.getZ(i) - rail.near) / (rail.far - rail.near), 0, 1)) / 3
        : Number(piece >= fixed + rails.length)
      delta[i * 3 + 2] = fraction * slideTravel[kind]
      if (crank && piece >= gearStart && piece < fixed) {
        const y = pos.getY(i), z = pos.getZ(i)
        crank[i*3+1] = -.293*y - .707*z
        crank[i*3+2] = .707*y - .293*z
      }
    }
    start += count
  }
  geometry.morphAttributes.position = [new T.Float32BufferAttribute(delta, 3)]
  if (crank) geometry.morphAttributes.position.push(new T.Float32BufferAttribute(crank,3))
  geometry.morphTargetsRelative = true
  geometry.computeBoundingSphere()
  return geometry
}
