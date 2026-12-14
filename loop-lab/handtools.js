import {
  T,
  PI,
  M,
  mat,
  group,
  box,
  plate,
  cyl,
  axle,
  rod,
  oval,
  torus,
  tube,
  bake,
} from './model-kit.js'
const tan = mat(0xb85a27, 0.04, 0.67),
  cream = mat(0xffe2af, 0, 0.71),
  lemon = mat(0xffc22a, 0.09, 0.38)
let timber
function wood() {
  if (timber) return timber
  const c = document.createElement('canvas')
  c.width = 128
  c.height = 256
  const ctx = c.getContext('2d')
  ctx.fillStyle = '#eabc80'
  ctx.fillRect(0, 0, 128, 256)
  for (let i = 0; i < 58; i++) {
    const x = i * 2.4
    ctx.strokeStyle = i % 2 ? '#7e3b264c' : '#fff7c279'
    ctx.lineWidth = 0.6 + 0.31 * Math.cos(i * 13)
    ctx.beginPath()
    ctx.moveTo(x, 0)
    ctx.bezierCurveTo(x + 6 * Math.sin(i * 0.3), 66, x + 4 * Math.sin(i * 0.7), 160, x, 256)
    ctx.stroke()
  }
  const grain = new T.CanvasTexture(c)
  grain.colorSpace = T.SRGBColorSpace
  timber = mat(0xffffff, 0.016, 0.38, { map: grain, bumpMap: grain, bumpScale: 0.002 })
  return timber
}
const sides = [-1, 1]
export function handTool(g, k) {
  if (k === 'screw') {
    cyl(g, 0, 0.216, 0, 0.093, 0.123, 0.403, M.orange)
    oval(g, 0, 0.029, 0, 0.125, 0.064, 0.125, M.gun)
    for (let i = 0; i < 8; i++) {
      const u = group(g)
      u.rotation.y = (i * PI) / 4
      cyl(u, 0, 0.192, 0.096, 0.014, 0.025, 0.248, M.rubber, 8)
    }
    cyl(g, 0, 0.406, 0, 0.126, 0.126, 0.074, M.gun)
    cyl(g, 0, 0.632, 0, 0.044, 0.041, 0.416, M.steel)
    for (const a of [0, PI / 2]) box(g, 0, 0.836, 0, 0.122, 0.102, 0.028, M.steel).rotation.y = a
  } else if (k === 'key') {
    torus(g, 0, 0.156, 0, 0.161, 0.048, M.gold)
    for (const s of sides) torus(g, s * 0.115, 0.079, 0, 0.085, 0.024, M.brass)
    cyl(g, 0, 0.541, 0, 0.046, 0.054, 0.492, M.gold)
    for (const y of [0.32, 0.38, 0.589]) cyl(g, 0, y, 0, 0.073, 0.073, 0.032, M.brass)
    for (const [i, h] of [0.158, 0.103, 0.182].entries())
      box(g, h / 2, 0.64 + 0.061 * i, 0, h, 0.058, 0.079, M.gold)
  } else if (k === 'crank') {
    cyl(g, 0, 0.206, 0, 0.071, 0.089, 0.361, M.rubber)
    for (const y of [0.064, 0.349]) torus(g, 0, y, 0, 0.079, 0.018, M.gold, 'y')
    plate(g, -0.091, 0.412, 0, 0.295, 0.092, 0.122, 0.032, M.orange)
    cyl(g, 0, 0.41, 0, 0.057, 0.057, 0.152, M.brass)
    cyl(g, -0.182, 0.592, 0, 0.047, 0.047, 0.371, M.steel)
    box(g, -0.182, 0.763, 0, 0.113, 0.121, 0.113, M.gun)
  } else if (k === 'water') {
    const can = group(g, 0, 0.111, 0.223)
    cyl(can, 0, 0, 0, 0.214, 0.256, 0.348, M.teal)
    cyl(can, 0, 0.173, 0, 0.196, 0.19, 0.01, M.dark)
    for (const y of [-0.17, 0.163]) torus(can, 0, y, 0, 0.234 - 0.119 * y, 0.021, M.cyan, 'y')
    tube(
      can,
      [
        [0, 0.148, -0.16],
        [0, 0.152, -0.369],
        [0, -0.08, -0.366],
        [0, -0.137, -0.16],
      ],
      0.041,
      M.teal,
    )
    rod(can, [0, -0.102, 0.17], [0, 0.273, 0.637], 0.09, M.teal, 0.044)
    rod(can, [0, 0.256, 0.614], [0, 0.33, 0.712], 0.05, M.gold, 0.119)
    for (let j = 0; j < 9; j++)
      oval(
        can,
        0.082 * Math.cos(j * 2.4),
        0.332 + 0.06 * Math.sin(j * 2.4),
        0.722 - 0.048 * Math.sin(j * 2.4),
        0.012,
        0.012,
        0.012,
        M.gun,
      )
    for (const s of sides) {
      for (let i = 0; i < 6; i++)
        oval(
          can,
          0.235 * s,
          0.089 * Math.cos((i * PI) / 3),
          0.089 * Math.sin((i * PI) / 3),
          0.016,
          0.051,
          0.041,
          M.white,
        )
      oval(can, 0.236 * s, 0, 0, 0.036, 0.059, 0.059, lemon)
    }
  } else if (k === 'pin') {
    cyl(g, 0, 0.128, 0, 0.132, 0.121, 0.208, M.red)
    torus(g, 0, 0.047, 0, 0.211, 0.018, M.red, 'y')
    torus(g, 0, 0.297, 0, 0.21, 0.021, M.red, 'y')
    for (let i = 0; i < 18; i++) {
      const a = (i * PI) / 9
      cyl(g, 0.128 * Math.sin(a), 0.17, 0.128 * Math.cos(a), 0.007, 0.006, 0.114, M.red, 6)
    }
    cyl(g, 0, 0.337, 0, 0.061, 0.081, 0.048, M.gun)
    for (const y of [0.044, 0.281]) cyl(g, 0, y, 0, 0.223, 0.204, 0.084, M.red)
    cyl(g, 0, 0.49, 0, 0.008, 0.041, 0.388, M.steel)
    torus(g, 0, 0.242, 0, 0.129, 0.012, M.light, 'y')
  } else if (k === 'broom' || k === 'drain') {
    cyl(g, 0, 0.536, 0, 0.039, 0.044, 1.05, wood())
    for (const y of [0.054, 0.261, 0.943]) torus(g, 0, y, 0, 0.058, 0.009, M.brass, 'y')
    cyl(g, 0, 0.148, 0, 0.061, 0.061, 0.261, M.teal)
    if (k === 'broom') {
      plate(g, 0, 1.047, 0, 0.715, 0.122, 0.163, 0.05, M.teal)
      for (let i = -15; i <= 15; i++) {
        for (const s of sides)
          rod(
            g,
            [i * 0.021, 1.077, s * 0.045],
            [i * 0.024, 1.273 + 0.008 * Math.sin(i), s * 0.092],
            0.009,
            i % 2 ? lemon : tan,
            0.004,
          )
      }
      for (let j = -7; j <= 7; j++)
        cyl(g, j * 0.046, 1.177, 0, 0.039, 0.023, 0.19, j % 2 ? lemon : M.gold, 8).rotation.z =
          -0.013 * j
    } else {
      for (const y of [0.992, 1.026, 1.062, 1.102])
        torus(g, 0, y, 0, 0.091 + (y - 0.98) * 0.948, 0.019, M.red, 'y')
      cyl(g, 0, 1.064, 0, 0.238, 0.064, 0.203, M.red)
      torus(g, 0, 1.154, 0, 0.231, 0.038, M.red, 'y')
      cyl(g, 0, 0.966, 0, 0.085, 0.084, 0.117, M.red)
    }
  } else if (k === 'clock') {
    axle(g, 0, 0.318, 0, 0.31, 0.162, M.red, 'z')
    axle(g, 0, 0.318, 0.094, 0.262, 0.042, M.ceramic, 'z')
    torus(g, 0, 0.318, 0.116, 0.266, 0.016, M.gold)
    for (let i = 0; i < 12; i++)
      oval(
        g,
        0.212 * Math.cos((i * PI) / 6),
        0.318 + 0.212 * Math.sin((i * PI) / 6),
        0.121,
        0.018,
        0.018,
        0.008,
        M.ink,
      )
    for (let i = 0; i < 60; i++) {
      if (i % 5 === 0) continue
      const a = (i * PI) / 30
      box(
        g,
        0.234 * Math.sin(a),
        0.318 + 0.234 * Math.cos(a),
        0.119,
        0.006,
        0.016,
        0.006,
        M.gun,
      ).rotation.z = -a
    }
    axle(g, 0, 0.318, 0.16, 0.029, 0.022, M.brass, 'z')
    rod(g, [0, 0.318, 0.156], [0.169, 0.426, 0.156], 0.006, M.red)
    tube(
      g,
      [
        [-0.134, 0.594, 0],
        [-0.122, 0.742, 0],
        [0.122, 0.742, 0],
        [0.134, 0.594, 0],
      ],
      0.017,
      M.steel,
    )
    rod(g, [0, 0.318, 0.133], [-0.12, 0.407, 0.133], 0.02, M.ink)
    for (let i = 0; i < 60; i++) {
      if (i % 5 === 0) continue
      const a = (i * PI) / 30
      box(
        g,
        0.234 * Math.sin(a),
        0.318 + 0.234 * Math.cos(a),
        0.119,
        0.006,
        0.016,
        0.006,
        M.gun,
      ).rotation.z = -a
    }
    axle(g, 0, 0.318, 0.16, 0.029, 0.022, M.brass, 'z')
    rod(g, [0, 0.318, 0.156], [0.169, 0.426, 0.156], 0.006, M.red)
    tube(
      g,
      [
        [-0.134, 0.594, 0],
        [-0.122, 0.742, 0],
        [0.122, 0.742, 0],
        [0.134, 0.594, 0],
      ],
      0.017,
      M.steel,
    )
    rod(g, [0, 0.318, 0.133], [0.068, 0.489, 0.133], 0.014, M.ink)
    for (const s of sides) {
      rod(g, [s * 0.134, 0.221, 0], [s * 0.226, 0.015, 0], 0.025, M.brass)
      oval(g, 0.213 * s, 0.607, 0, 0.147, 0.076, 0.13, M.gold).rotation.z = -s * 0.51
      oval(g, 0.223 * s, 0.68, 0, 0.039, 0.039, 0.039, M.brass)
    }
    cyl(g, 0, 0.632, 0, 0.016, 0.016, 0.165, M.gun)
    oval(g, 0, 0.703, 0, 0.071, 0.029, 0.052, M.steel)
  } else if (k === 'torch') {
    cyl(g, 0, 0.252, 0, 0.119, 0.128, 0.486, M.gold)
    for (let i = 0; i < 5; i++) torus(g, 0, 0.062 + 0.053 * i, 0, 0.126, 0.012, M.gun, 'y')
    cyl(g, 0, 0.536, 0, 0.212, 0.117, 0.175, M.rubber)
    cyl(g, 0, 0.643, 0, 0.204, 0.209, 0.082, M.gun)
    cyl(g, 0, 0.69, 0, 0.168, 0.169, 0.016, M.light)
    oval(g, 0, 0.362, 0.117, 0.061, 0.076, 0.035, M.orange)
  } else if (k === 'bat') {
    const ash = wood()
    cyl(g, 0, 0.05, 0, 0.082, 0.075, 0.06, ash)
    torus(g, 0, 0.044, 0, 0.073, 0.014, cream, 'y')
    cyl(g, 0, 0.256, 0, 0.05, 0.054, 0.371, M.ink)
    for (let i = 0; i < 10; i++)
      torus(g, 0, 0.105 + i * 0.034, 0, 0.052, 0.005, i === 0 ? M.red : M.gun, 'y').rotation.z = 0.11
    cyl(g, 0, 0.687, 0, 0.102, 0.048, 0.539, ash)
    cyl(g, 0, 1.117, 0, 0.109, 0.102, 0.329, ash)
    oval(g, 0, 1.279, 0, 0.109, 0.044, 0.109, ash)
    for (const [y, r, h, m] of [
      [0.437, 0.054, 0.035, M.red],
      [0.934, 0.103, 0.028, M.red],
      [0.981, 0.106, 0.024, M.ink],
      [1.222, 0.111, 0.015, M.red],
    ])
      cyl(g, 0, y, 0, r, r, h, m)
    for (const s of sides) oval(g, 0, 1.102, s * 0.105, 0.053, 0.079, 0.006, M.ink)
  } else if (k === 'tape') {
    const roll = new T.Shape()
    roll.absarc(0, 0, 0.279, 0, PI * 2, false)
    const hole = new T.Path()
    hole.absarc(0, 0, 0.144, 0, PI * 2, true)
    roll.holes.push(hole)
    const wrap = new T.Mesh(
      new T.ExtrudeGeometry(roll, {
        depth: 0.21,
        bevelSegments: 2,
        bevelSize: 0.007,
        bevelThickness: 0.006,
      }),
      lemon,
    )
    wrap.position.set(0, 0.213, -0.103)
    g.add(wrap)
    for (const s of sides) {
      torus(g, 0, 0.213, s * 0.106, 0.148, 0.014, cream)
      for (let i = 0; i < 5; i++) torus(g, 0, 0.213, s * 0.116, 0.17 + i * 0.023, 0.002, M.gold)
    }
    for (let i = 0; i < 6; i++)
      box(g, 0.278 - i * 0.013, 0.214 - i * 0.054, 0, 0.013, 0.061, 0.216, lemon).rotation.z = -0.24
  } else if (k === 'frost') {
    cyl(g, 0, 0.185, 0, 0.084, 0.071, 0.352, M.rubber).rotation.x = -0.22
    plate(g, 0, 0.361, 0.101, 0.241, 0.226, 0.613, 0.072, M.white)
    for (const s of sides) {
      box(g, s * 0.122, 0.379, 0.04, 0.021, 0.133, 0.359, M.teal)
      for (let i = 0; i < 3; i++)
        box(g, s * 0.139, 0.383, 0.038, 0.019, 0.111, 0.012, M.light).rotation.x = (i * PI) / 3
    }
    axle(g, 0, 0.36, 0.479, 0.104, 0.246, M.gun, 'z')
    for (let i = 0; i < 4; i++)
      torus(g, 0, 0.36, 0.401 + i * 0.055, 0.119, 0.024, i % 2 ? M.cyan : M.light)
    axle(g, 0, 0.36, 0.625, 0.163, 0.076, M.teal, 'z')
    axle(g, 0, 0.36, 0.669, 0.113, 0.032, M.cyan, 'z')
    cyl(g, 0, 0.582, 0.016, 0.114, 0.105, 0.263, M.cyan)
    oval(g, 0, 0.721, 0.016, 0.108, 0.064, 0.108, M.cyan)
    for (const y of [0.506, 0.664]) torus(g, 0, y, 0.016, 0.113, 0.02, M.steel, 'y')
    for (let i = 0; i < 4; i++)
      cyl(g, 0, 0.751, 0.016, 0.009, 0.035, 0.154, M.light, 5).rotation.z = i * 1.518
  } else return
  return bake(g)
}
