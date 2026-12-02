// Shared by the turntable, product photographs, scout and both ringside detail levels.
import { walks, kneePoint, legHeight, shinFraction, soleOffset } from './footprint.js'
import { casting, plateProjection } from './factory-plates.js'
import { pressing, wedgeBlade } from './pressed-steel.js'
import { finishes, armorCowl, facePlate, ram, shield, rivet, hose, spring, ringSection } from './metalwork.js'
const { metal, porcelain, soft, lit } = finishes
const iron = '#514e4c',
  edge = '#99958e',
  gun = '#333337',
  black = '#252629'
const copperCap = '#925735'
const orange = '#b85b28',
  brass = '#916544'
function hood(p, key, x, y, z, w, length, back, front, color) {
  armorCowl(p, key, [x, y, z], w, length, -0.04, front, back, Math.min(w * 0.17, 0.085), color, porcelain)
}
export function foundryChest(p, c) {
  if (walks(c)) {
    const thin = c === 4,
      heavy = c === 3
    const w = thin ? 0.43 : heavy ? 0.73 : 0.6
    p.cylinder([0, 0.065, 0], thin ? 0.099 : 0.172, 0.22, black, 'y', metal, 16)
    for (let i = 0; i < 3; i++) p.ring([0, 0.012 + i * 0.046, 0], thin ? 0.102 : 0.159, 0.018, iron, 'y', metal)
    for (const s of [-1, 1]) {
      ram(p, [s * w * 0.22, -0.09, -0.08], [s * w * 0.42, 0.3, -0.07], thin ? 0.039 : 0.059)
      p.rod([s * w * 0.15, 0.06, 0.04], [s * w * 0.38, 0.37, 0.12], 0.03, brass)
      hose(
        p,
        [
          [s * 0.09, 0.1, -0.1],
          [s * w * 0.48, 0.2, -0.22],
          [s * w * 0.38, 0.42, -0.17]
        ],
        0.022
      )
    }
    if (heavy) {
      pressing(
        p,
        'boxer armored thorax',
        [0, 0.245, -0.02],
        [
          [-0.157, 0.143, 0.123],
          [-0.111, 0.229, 0.161],
          [0.019, 0.332, 0.193],
          [0.142, 0.393, 0.232],
          [0.218, 0.329, 0.193],
          [0.244, 0.203, 0.112]
        ],
        iron
      )
      for (const s of [-1, 1]) {
        pressing(
          p,
          'boxer rib ' + s,
          [s * 0.167, 0.3, 0.086],
          [
            [-0.103, 0.052, 0.089],
            [-0.021, 0.132, 0.142],
            [0.078, 0.159, 0.151],
            [0.121, 0.117, 0.105]
          ],
          '#67615a',
          { rotation: [0, s * 0.18, -s * 0.2] }
        )
        p.rod([s * 0.116, 0.291, 0.265], [s * 0.262, 0.391, 0.248], 0.011, edge)
      }
    }
    if (!thin) {
      casting(
        p,
        heavy ? 'knuckleHip' : 'rivetHip',
        [0, -0.014, 0.083],
        [heavy ? 0.415 : 0.349, 0.182, 0.238],
        [-0.07, 0, 0]
      )
      for (const side of [-1, 1]) {
        p.rod([side * 0.128, -0.021, -0.052], [side * 0.234, -0.061, 0.012], 0.066, iron)
        p.rod([side * 0.122, 0.077, 0.151], [side * 0.16, 0.218, 0.163], 0.022, edge)
      }
    }
    const outline = [
      [-w * 0.5, 0.125],
      [-w * 0.39, 0.205],
      [w * 0.32, 0.205],
      [w * 0.52, 0.108],
      [w * 0.39, -0.1],
      [w * 0.18, -0.22],
      [-w * 0.21, -0.22],
      [-w * 0.43, -0.1]
    ]
    if (c === 0)
      shield(p, 'cast sternum ' + c, outline, [0, 0.3, 0.12], thin ? 0.22 : 0.32, [0, 0.04, 0.107], iron, metal)
    if (c === 0) {
      casting(p, 'rivetChest', [0, 0.284, 0.167], [0.522, 0.365, 0.236], [-0.12, 0, 0], { rake: -0.08 })
    } else {
      casting(
        p,
        thin ? 'striderChest' : 'knuckleChest',
        [0, thin ? 0.245 : 0.29, thin ? 0.172 : 0.19],
        thin ? [0.375, 0.462, 0.209] : [0.631, 0.347, 0.217],
        [-0.07, 0, 0],
        { crown: 0.24 }
      )
    }
    for (const s of [-1, 1]) {
      if (!thin)
        p.block([s * w * 0.38, 0.37, 0.188], [thin ? 0.039 : 0.09, 0.172, 0.041], 0.009, orange, porcelain, [
          0,
          s * 0.25,
          -s * 0.21
        ])
      p.cylinder([s * w * 0.5, 0.38, 0], thin ? 0.074 : 0.132, 0.14, gun, 'x', metal, 16)
      p.cylinder([s * w * 0.58, 0.38, 0], thin ? 0.06 : 0.1, 0.032, edge, 'x', metal, 14)
    }
  } else if (c === 1) {
    hood(p, 'crawler sloping deck', 0, 0.028, 0, 0.88, 1.3, 0.21, 0.075, iron)
    for (const s of [-1, 1]) {
      for (const z of [-0.31, -0.073, 0.162])
        p.block([s * 0.166, 0.172 - z * 0.12, z], [0.088, 0.012, 0.191], 0.004, orange, porcelain, [0.13, 0, 0])
      for (let j = 0; j < 5; j++)
        p.block(
          [s * 0.3, 0.176 - j * 0.005, -0.27 + j * 0.086],
          [0.056, 0.018, 0.048],
          0.003,
          black,
          metal,
          [0.12, 0, 0]
        )
      p.rod([s * 0.36, 0.12, 0.23], [s * 0.52, -0.04, 0.68], 0.046, gun)
      p.block([s * 0.43, 0.095, -0.04], [0.1, 0.1, 0.85], 0.016, p.paint, metal)
    }
    casting(p, 'roverHood', [0, 0.159, -0.014], [0.78, 0.995, 0.055], [-1.416, 0, 0])
    casting(p, 'roverBlade', [0, -0.018, 0.66], [1.23, 0.469, 0.091], [-0.51, 0, 0])
    for (const sign of [-1, 1]) {
      p.ring([sign * 0.287, 0.215, -0.41], 0.044, 0.012, edge, 'z', metal)
      ram(p, [sign * 0.45, 0.055, 0.31], [sign * 0.53, -0.12, 0.657], 0.032)
    }
  } else if (c === 2) {
    p.block([0, -0.024, 0.052], [0.79, 0.201, 0.83], 0.043, iron, metal)
    p.block([0, -0.023, 0.48], [0.63, 0.141, 0.058], 0.016, gun, metal)
    for (const sign of [-1, 1])
      p.block([sign * 0.254, -0.025, 0.521], [0.108, 0.107, 0.021], 0.006, orange, porcelain, [0, 0, -0.15])
    casting(p, 'rotorSkirt', [0, -0.024, 0.495], [0.733, 0.162, 0.066], [-0.02, 0, 0])
    p.cylinder([0, 0.02, 0], 0.51, 0.26, gun, 'y', metal, 40)
    const drumStart = p.pieces.length
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6
      ringSection(
        p,
        'armored drum ' + i,
        0.675,
        0.47,
        0.07,
        0.185,
        a + 0.008,
        a + Math.PI / 6 - 0.008,
        i % 4 === 1 ? orange : iron,
        metal
      )
      const x = Math.sin(a) * 0.65,
        z = Math.cos(a) * 0.65
      p.cylinder([x * 0.89, 0.186, z * 0.89], 0.025, 0.017, edge, 'y', metal, 8)
      p.block([x * 0.988, 0.126, z * 0.988], [0.19, 0.056, 0.043], 0.008, black, soft, [0, a, 0])
      p.cylinder([x * 1.034, 0.124, z * 1.034], 0.023, 0.018, edge, 'z', metal, 8)
    }
    pressing(
      p,
      'layered flywheel crown',
      [0, 0.164, 0],
      [
        [0, 0.53, 0.53],
        [0.025, 0.515, 0.515],
        [0.046, 0.414, 0.414],
        [0.061, 0.247, 0.247]
      ],
      iron,
      { exponent: 1, segments: 48 }
    )
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5
      p.rod(
        [Math.sin(a) * 0.261, 0.221, Math.cos(a) * 0.261],
        [Math.sin(a) * 0.496, 0.194, Math.cos(a) * 0.496],
        0.007,
        black
      )
      p.cylinder([Math.sin(a) * 0.435, 0.206, Math.cos(a) * 0.435], 0.022, 0.009, edge, 'y', metal, 8)
    }
    p.ring([0, 0.208, 0], 0.369, 0.01, edge, 'y', metal)
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 + 0.09
      ringSection(
        p,
        'sector cover ' + i,
        0.577,
        0.449,
        0.176,
        0.188,
        a,
        a + 0.33,
        i % 3 === 0 ? p.paint.coat : gun,
        metal
      )
    }
    plateProjection(p, drumStart, 2, (x, y, z) => {
      const u = x * 0.945 + z * 0.326,
        v = z * 0.945 - x * 0.326
      return [162 + u * 179, 123 + v * 41 + (0.19 - y) * 138]
    })
  } else {
    hood(p, 'rear wedge tub', 0, -0.055, -0.245, 0.77, 0.74, 0.213, 0.03, gun)
    for (const s of [-1, 1]) {
      wedgeBlade(p, s, iron)
      const surface = (z) => 0.11 - z * 0.31
      armorCowl(
        p,
        'service hatch ' + s,
        [s * 0.218, 0.186, -0.454],
        0.232,
        0.21,
        -0.014,
        0.002,
        0.05,
        0.019,
        p.paint.coat,
        metal
      )
      for (const z of [-0.14, 0.11, 0.33, 0.57])
        p.cylinder([s * (0.344 - z * 0.078), surface(z), z], 0.013, 0.013, edge, 'y', metal, 6)
      casting(p, 'cometFin', [s * 0.342, 0.357, -0.493], [0.241, 0.568, 0.031], [0, Math.PI / 2, 0], { mirror: false })
      casting(p, 'cometSkirt', [s * 0.412, 0.02, -0.209], [0.426, 0.207, 0.083], [0, (s * Math.PI) / 2, 0], {
        mirror: s < 0
      })
      const upper = [s * 0.308, 0.311, -0.46],
        lower = [s * 0.229, 0.166, -0.063]
      ram(p, lower, upper, 0.035)
      spring(p, lower, upper, 0.046, 5.5, brass)
      if (s === 1) p.rod([-0.308, 0.311, -0.46], upper, 0.021, edge)
      for (let i = 0; i < 5; i++)
        p.block([s * 0.416, 0.08, -0.08 - i * 0.061], [0.07, 0.056, 0.028], 0.004, black, metal)
    }
  }
}
export function foundryHead(p, c) {
  if (c === 4) {
    // The Strider has an angular, forward-hanging sensor mast.
    shield(
      p,
      'raked sensor hood',
      [
        [-0.23, 0.12],
        [0.18, 0.13],
        [0.24, 0.044],
        [0.13, -0.12],
        [0, -0.25],
        [-0.17, -0.1]
      ],
      [0, 0.04, 0.085],
      0.28,
      [0, 0.025, 0.18],
      iron,
      metal
    )
    for (const sign of [-1, 1]) p.rod([sign * 0.123, 0.115, -0.087], [sign * 0.163, 0.088, 0.192], 0.022, gun)
  } else if (walks(c)) {
    const heavy = c === 3
    pressing(
      p,
      'welded helmet ' + c,
      [0, 0, 0.006],
      [
        [-0.086, 0.12, 0.15],
        [-0.04, 0.203, 0.217],
        [0.052, 0.234, 0.254],
        [0.11, 0.229, 0.235],
        [0.162, 0.171, 0.173],
        [0.18, 0.095, 0.105]
      ],
      iron,
      { exponent: heavy ? 0.8 : 0.63 }
    )
    for (const s of [-1, 1]) {
      p.rod([s * 0.126, 0.147, -0.113], [s * 0.141, 0.134, 0.135], 0.015, edge)
      p.block([s * 0.14, 0.095, 0.191], [0.024, 0.072, 0.076], 0.006, copperCap, metal, [0.4, s * 0.2, 0])
    }
    if (heavy) casting(p, 'knuckleHelm', [0, 0.073, 0.16], [0.451, 0.285, 0.304], [0, 0, 0])
    p.block([0, 0.017, 0.231], [heavy ? 0.355 : 0.409, heavy ? 0.068 : 0.101, 0.06], 0.026, black, metal)
    p.block([0, 0.035, 0.268], [heavy ? 0.313 : 0.245, 0.031, 0.011], 0.005, heavy ? '#ff9c24' : '#e0ae68', lit)
    for (const s of [-1, 1]) {
      p.block([s * 0.197, 0.066, 0.21], [0.085, 0.063, 0.099], 0.011, orange, porcelain, [0, s * 0.24, s * 0.06])
      p.cylinder([s * 0.242, -0.011, 0.03], 0.113, 0.035, gun, 'x', metal, 12)
    }
  } else {
    if (c === 2) {
      p.cylinder([0, 0.068, 0], 0.169, 0.065, black, 'y', metal, 24)
      p.cylinder([0, 0.105, 0], 0.143, 0.042, iron, 'y', metal, 16)
      p.ring([0, 0.13, 0], 0.083, 0.018, edge, 'y', metal)
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3
        p.cylinder([Math.sin(a) * 0.119, 0.131, Math.cos(a) * 0.119], 0.018, 0.014, edge, 'y', metal, 6)
      }
      return
    }
    if (c === 1) {
      hood(p, 'armored intake', 0, 0.042, -0.014, 0.324, 0.29, 0.067, 0.039, gun)
      for (let n = 0; n < 4; n++)
        p.block([0, 0.09 - n * 0.005, -0.09 + n * 0.047], [0.211, 0.02, 0.018], 0.003, iron, metal)
    } else {
      // The two exposed coilovers are on the chassis. The moving lens sits
      // on this low cross-carriage between them.
      p.block([0, 0.014, -0.016], [0.205, 0.047, 0.19], 0.012, gun, metal)

    }
  }
}
export function legSections(p, c, s, tier) {
  const thin = c === 4,
    heavy = c === 3,
    h = legHeight(c),
    k = kneePoint(c, s)
  if (tier === 4)
    ram(p, [s * .094, -.04, -.09], [k[0] + s * .083, k[1], k[2] - .062], thin ? .03 : .047, edge)
  const accent = tier >= 0 ? p.paint : iron
  const f = [soleOffset(c, s)[0], -h * shinFraction(c) + 0.077, soleOffset(c, s)[2] - 0.046]
  p.cylinder([0, -0.038, 0], thin ? 0.075 : 0.1, 0.13, gun, 'x', metal, 16)
  ram(p, [0, -0.036, -0.027], k, thin ? 0.052 : 0.08)
  ram(p, [s * 0.061, -0.058, 0.022], [k[0] + s * 0.035, k[1] + 0.012, k[2] + 0.04], thin ? 0.03 : 0.052, accent)
  if (!thin) {
    const a = [k[0] * 0.54, -h * 0.24, k[2] * 0.55 + 0.01]
    pressing(
      p,
      'upper leg ' + c + s,
      a,
      [
        [-0.104, 0.084, 0.087],
        [-0.068, 0.111, 0.109],
        [0.041, 0.119, 0.11],
        [0.119, 0.087, 0.082]
      ],
      p.paint.coat,
      { rotation: [-0.24, 0, -s * 0.1] }
    )
    if (heavy) {
      for (const v of [-1, 1]) {
        const pin = [k[0] + v * 0.064, k[1] + 0.059, k[2] + 0.061]
        ram(p, [v * 0.067, -0.088, 0.069], pin, 0.024)
      }
    }
    for (const v of [-1, 1])
      p.rod([v * 0.064, -0.092, 0.11], [k[0] + v * 0.055, k[1] + 0.064, k[2] + 0.082], 0.014, edge)
  }
  if (!thin)
    hood(p, 'thigh plate ' + c + s, k[0] * 0.5, -h * 0.28, k[2] * 0.68, heavy ? 0.22 : 0.17, 0.18, 0.125, 0.093, iron)
  if (!thin) {
    casting(
      p,
      'rivetThigh',
      [k[0] * 0.53, -h * 0.23, k[2] * 0.61 + 0.074],
      [0.185, 0.153, 0.091],
      [-0.22, s * 0.09, -s * 0.14],
      { mirror: s > 0 }
    )
    for (const n of [-1, 1])
      p.rod([n * 0.08, -0.083, -0.047], [k[0] + n * 0.065, k[1] + 0.037, k[2] - 0.05], 0.018, edge)
  }
  if (thin) {
    const bend = [k[0] * 0.56, -h * 0.2, -0.066]
    ram(p, [0, -0.018, 0], bend, 0.051)
    p.cylinder(bend, 0.062, 0.1, iron, 'x', metal, 14)
    p.rod(bend, k, 0.041, edge)
  }
  if (thin) p.rod([s * 0.047, -0.02, -0.038], [k[0] + s * 0.04, k[1], k[2]], 0.024, edge)
  const upper = p.geometry()
  p.cylinder([0, 0, 0], thin ? 0.078 : 0.11, thin ? 0.102 : 0.19, gun, 'x', metal, 16)
  p.cylinder([s * (thin ? 0.058 : 0.105), 0, 0], thin ? 0.053 : 0.077, 0.023, edge, 'x', metal, 10)
  if (thin) {
    const hock = [s * 0.071, -0.23, -0.267]
    ram(p, [0, -0.014, 0.004], hock, 0.042)
    p.cylinder(hock, 0.071, 0.104, gun, 'x', metal, 16)
    p.cylinder([hock[0] + s * 0.055, hock[1], hock[2]], 0.051, 0.026, edge, 'x', metal, 12)
    for (const n of [-1, 1]) {
      const ankle = [f[0] + n * 0.036, f[1] + 0.021, f[2]]
      p.rod([hock[0] + n * 0.037, hock[1] - 0.032, hock[2]], ankle, 0.024, n > 0 ? brass : edge)
    }
    p.cylinder(f, 0.061, 0.124, gun, 'x', metal, 14)
  } else {
    ram(p, [0, -0.027, 0], f, 0.082)
    ram(p, [s * 0.045, -0.035, 0.037], [f[0] + s * 0.028, f[1] + 0.025, f[2] + 0.06], 0.042, brass)
  }
  if (!thin)
    hood(
      p,
      'shin armor ' + c + s,
      f[0] * 0.55,
      -h * 0.32,
      f[2] * 0.5 + 0.028,
      heavy ? 0.208 : 0.143,
      0.17,
      0.129,
      0.102,
      accent
    )
  if (!thin) {
    pressing(
      p,
      'shin greave ' + c + s,
      [f[0], f[1] + 0.076, f[2] + 0.041],
      [
        [-0.031, 0.089, 0.103],
        [0.012, heavy ? 0.147 : 0.121, 0.124],
        [0.104, 0.093, 0.087],
        [0.197, 0.071, 0.071]
      ],
      iron,
      { rotation: [-0.12, 0, -s * 0.085] }
    )
    pressing(
      p,
      'boot upper ' + c + s,
      [f[0], f[1], f[2] + 0.065],
      [
        [-0.04, 0.143, 0.189],
        [-0.016, heavy ? 0.169 : 0.145, 0.201],
        [0.07, 0.142, 0.148, -0.016],
        [0.124, 0.095, 0.109, -0.043]
      ],
      iron
    )
  }
  hood(
    p,
    'flat toe ' + c + s,
    f[0],
    f[1] - 0.028,
    f[2] + 0.05,
    thin ? 0.171 : heavy ? 0.32 : 0.27,
    thin ? 0.28 : 0.407,
    0.102,
    0.031,
    iron
  )
  p.block(
    [f[0], f[1] - 0.061, f[2] + 0.046],
    [thin ? 0.178 : heavy ? 0.329 : 0.282, 0.032, thin ? 0.285 : 0.415],
    0.012,
    black,
    soft
  )
  if (!thin) {
    for (const v of [-1, 1]) {
      p.block([f[0] + v * 0.079, f[1] + 0.024, f[2] + 0.155], [0.068, 0.049, 0.13], 0.008, iron, metal, [
        -0.25,
        0,
        -v * 0.17
      ])
      p.rod([f[0] + v * 0.128, f[1] - 0.017, f[2] + 0.182], [f[0] + v * 0.092, f[1] + 0.073, f[2] + 0.096], 0.009, edge)
    }
  }
  casting(
    p,
    thin ? 'striderBoot' : heavy ? 'knuckleBoot' : 'rivetBoot',
    [f[0], f[1] + 0.012, f[2] + (thin ? 0.104 : 0.153)],
    thin ? [0.19, 0.115, 0.152] : [heavy ? 0.353 : 0.327, 0.168, 0.196],
    [-0.29, s * 0.045, 0],
    { mirror: s > 0 }
  )
  if (tier === 0) p.block([f[0], f[1]+.11, f[2]+.12],[.15,.18,.06],.022,edge,metal)
  if (tier === 1 || tier === 4) {
    for(let n=0;n<(tier === 4 ? 6 : 3);n++)
      p.ring([f[0]+s*.097,f[1]+.10+n*.033,f[2]-.05],.043,.012,brass,'y',metal)
    if(tier === 4) ram(p,[s*.10,-.01,-.10],[f[0]+s*.097,f[1]+.10,f[2]-.05],.044,iron)
  }
  if(tier === 2) for(const side of [-1,1]) {
    p.block([f[0]+side*.13,f[1]-.045,f[2]+.05],[.07,.055,.34],.012,black,soft)
    for(const z of [-.06,.04,.14]) p.block([f[0]+side*.14,f[1]-.031,f[2]+z],[.073,.045,.037],.007,edge,metal)
  }
  if(tier === 3) for(const side of [-1,1])
    ram(p,[side*.122,-.024,.008],[f[0]+side*.102,f[1]+.06,f[2]+.047],.044,brass)
  if (heavy)
    casting(
      p,
      'knuckleGreave',
      [f[0] * 0.69, -h * 0.23, f[2] * 0.45 + 0.097],
      [0.254, 0.211, 0.146],
      [-0.25, s * 0.13, -s * 0.09],
      { mirror: s > 0 }
    )
  for (const v of [-1, 1])
    rivet(p, f[0] + v * (thin ? 0.049 : 0.087), f[1] - 0.011, f[2] + (thin ? 0.182 : 0.24), 0.012)
  return [upper, p.geometry()]
}

export function externalArmor(p, c, tier) {
  const upright = walks(c)
  const y = upright ? 0.3 : 0.082
  const baseWidth = upright ? (c === 4 ? 0.25 : 0.37) : c === 2 ? 0.57 : 0.43
  const nose = upright ? 0.295 : c === 1 ? 0.697 : c === 2 ? 0.621 : 0.654
  const half = upright ? (c === 4 ? 0.239 : 0.326) : 0.421
  const mid = upright ? 0.3 : c === 5 ? -0.06 : 0.052
  if (tier === 0) {
    // A bright, thin segmented breastplate hugs the stock silhouette.
    for (const side of [-1, 1]) {
      facePlate(
        p,
        'skin chest ' + side,
        [
          [-0.14, 0.101],
          [0.122, 0.085],
          [0.119, -0.052],
          [0, -0.12],
          [-0.134, -0.047]
        ],
        [side * half * 0.44, mid + 0.025, nose],
        0.033,
        edge,
        metal,
        [-0.15, side * 0.29, side * 0.09]
      )
      rivet(p, side * half * 0.63, mid + 0.079, nose + 0.04, 0.018)
    }
  } else if (tier === 1) {
    // Interlocking chevrons project past the shoulders and guard the lower front.
    for (const side of [-1, 1]) {
      const w = half * 0.95
      const polygon = [
        [-w * 0.92, 0.075],
        [w * 0.22, 0.142],
        [w, 0.112],
        [w * 0.84, -0.018],
        [-w * 0.65, -0.102]
      ]
      facePlate(
        p,
        'guard collar ' + side,
        polygon,
        [side * half * 0.69, mid + 0.092, nose + 0.016],
        0.073,
        p.paint,
        metal,
        [-0.12, side * 0.2, -side * 0.18]
      )
      p.rod(
        [side * half * 0.24, mid + 0.033, nose + 0.086],
        [side * half * 1.19, mid + 0.148, nose + 0.058],
        0.015,
        edge
      )
    }
  } else if (tier === 2) {
    const w = half * 1.37
    shield(
      p,
      'siege breastwork ' + c,
      [
        [-w, 0.1],
        [-w * 0.8, 0.166],
        [w * 0.8, 0.166],
        [w, 0.1],
        [w * 0.83, -0.096],
        [0, -0.156],
        [-w * 0.83, -0.096]
      ],
      [0, mid + 0.012, nose + 0.07],
      0.108,
      [0, 0.01, 0.088],
      p.paint.coat,
      metal
    )
    for (let i = 0; i < 3; i++)
      p.block([0, mid + 0.066 - i * 0.054, nose + 0.153], [w * (1.31 - i * 0.12), 0.024, 0.032], 0.005, edge, metal)
    for (const side of [-1, 1]) rivet(p, side * w * 0.75, mid + 0.102, nose + 0.106, 0.025)
  } else {
    for (const side of [-1, 1]) {
      const w = half * 0.69
      facePlate(
        p,
        'swept chest tile ' + side,
        [
          [-w, 0.115],
          [w * 0.65, 0.136],
          [w, 0.064],
          [w * 0.37, -0.124],
          [-w * 0.95, -0.053]
        ],
        [side * half * 0.52, mid + 0.024, nose + 0.04],
        0.053,
        iron,
        metal,
        [-0.2, side * 0.22, -side * 0.28]
      )
      p.rod(
        [side * half * 0.25, mid - 0.016, nose + 0.124],
        [side * half * 0.84, mid + 0.113, nose + 0.105],
        0.016,
        p.paint
      )
    }
  }
  for (const s of [-1, 1]) {
    if (tier === 4) {
      for (let band = 0; band < 3; band++)
        p.block([s * (baseWidth + .086 - band * .018), y + .16 - band * .081, .09],
          [.188, .116, upright ? .41 : .73], .021, band === 1 ? iron : p.paint, metal, [0, 0, -s * .27])
    }
    const x = s * (baseWidth + (tier === 2 ? 0.195 : tier === 3 ? 0.126 : tier === 1 ? 0.077 : 0))
    if (tier === 0) {
      p.block([x, y, 0.075], [0.12, 0.12, upright ? 0.31 : 0.53], 0.022, edge, metal, [0, 0, -s * 0.18])
    } else if (tier === 1) {
      hood(p, 'corner guard ' + c + s, x, y, 0.015, 0.24, upright ? 0.39 : 0.84, 0.18, 0.09, p.paint)
      p.block([x + s * 0.1, y + 0.045, 0.04], [0.039, 0.145, 0.35], 0.012, iron, metal)
    } else if (tier === 2) {
      if (upright) {
        pressing(
          p,
          'siege shoulder ' + c + s,
          [x, y + 0.06, -0.02],
          [
            [-0.14, 0.075, 0.106],
            [-0.082, 0.147, 0.217],
            [0.081, 0.167, 0.239],
            [0.208, 0.128, 0.171],
            [0.244, 0.067, 0.104]
          ],
          p.paint.coat,
          { segments: 12, rotation: [-0.14, 0, -s * 0.23] }
        )
        for (let j = 0; j < 3; j++) {
          const outline = [
            [-0.104, 0.054],
            [0.031, 0.109],
            [0.125, 0.043],
            [0.105, -0.064],
            [-0.077, -0.077]
          ]
          facePlate(
            p,
            'overlapping shoulder armor ' + s + j,
            outline,
            [x + s * (0.068 + j * 0.013), y + 0.131 - j * 0.078, 0.154 - j * 0.026],
            0.064,
            j === 1 ? iron : p.paint.coat,
            metal,
            [-0.16, s * 0.24, -s * 0.27]
          )
          rivet(p, x + s * 0.096, y + 0.128 - j * 0.078, 0.19 - j * 0.026, 0.016)
        }
      } else {
        for (let j = 0; j < 3; j++) {
          const z = 0.23 - j * 0.218
          armorCowl(
            p,
            'side skirt ' + c + s + j,
            [x, y - 0.029, z],
            0.232,
            0.285,
            -0.095,
            0.088,
            0.131,
            0.038,
            j === 1 ? iron : p.paint.coat,
            metal
          )
          p.rod([x + s * 0.107, y + 0.043, z - 0.093], [x + s * 0.107, y + 0.019, z + 0.093], 0.012, edge)
        }
      }
    } else {
      const z = upright ? 0.022 : -0.06
      facePlate(
        p,
        'swept composite ' + c + s,
        [
          [-0.25, -0.12],
          [0.28, -0.114],
          [0.19, 0.035],
          [-0.19, 0.34],
          [-0.275, 0.28]
        ],
        [x, y, z],
        0.093,
        p.paint,
        porcelain,
        [0, (s * Math.PI) / 2, -s * 0.28]
      )
      p.rod([x, y + 0.282, z - 0.194], [x + s * 0.025, y + 0.016, z + 0.2], 0.034, edge)
    }
  }
}
