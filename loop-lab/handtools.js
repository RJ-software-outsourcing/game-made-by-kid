import { PI, M, mat, group, box, plate, cyl, axle, rod, oval, torus, tube, bake } from './model-kit.js'
const tan = mat(0xb85a27, 0.04, 0.67),
  cream = mat(0xffe2af, 0, 0.71),
  lemon = mat(0xffc22a, 0.09, 0.38)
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
    for (const y of [0.044, 0.281]) cyl(g, 0, y, 0, 0.223, 0.204, 0.084, M.red)
    cyl(g, 0, 0.49, 0, 0.008, 0.041, 0.388, M.steel)
    torus(g, 0, 0.242, 0, 0.129, 0.012, M.light, 'y')
  } else if (k === 'broom' || k === 'drain') {
    cyl(g, 0, 0.536, 0, 0.039, 0.044, 1.05, M.brass)
    cyl(g, 0, 0.148, 0, 0.061, 0.061, 0.261, M.teal)
    if (k === 'broom') {
      plate(g, 0, 1.047, 0, 0.715, 0.122, 0.163, 0.05, M.teal)
      for (let j = -7; j <= 7; j++)
        cyl(g, j * 0.046, 1.177, 0, 0.039, 0.023, 0.19, j % 2 ? lemon : M.gold, 8).rotation.z =
          -0.013 * j
    } else {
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
    rod(g, [0, 0.318, 0.133], [-0.12, 0.407, 0.133], 0.02, M.ink)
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
  } else if (k === 'glove') {
    oval(g, 0, 0.243, 0, 0.265, 0.283, 0.116, tan)
    oval(g, 0, 0.292, 0.076, 0.205, 0.204, 0.068, M.brass)
    for (let i = -2; i < 3; i++) {
      const finger = group(g, i * 0.119, 0.397 - 0.025 * i * i, 0.041)
      finger.rotation.z = -0.25 * i
      oval(finger, 0, 0.063, 0, 0.091, 0.207, 0.105, tan)
      for (let j = 0; j < 4; j++)
        box(finger, 0, 0.081 + 0.032 * j, 0.092, 0.059, 0.011, 0.014, cream).rotation.z = 0.43
    }
    plate(g, 0, 0.073, 0, 0.354, 0.119, 0.207, 0.04, M.rubber)
    box(g, 0, 0.073, -0.111, 0.18, 0.067, 0.015, M.gold)
  } else if (k === 'tape') {
    for (let i = 0; i < 6; i++)
      torus(g, 0, 0.202, 0.034 * i - 0.085, 0.181, 0.081, i % 2 ? lemon : M.orange)
    cyl(g, 0, 0.198, 0, 0.091, 0.091, 0.31, M.ink, 18).rotation.x = PI / 2
    box(g, 0.237, 0.067, 0, 0.043, 0.299, 0.253, lemon).rotation.z = -0.188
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
