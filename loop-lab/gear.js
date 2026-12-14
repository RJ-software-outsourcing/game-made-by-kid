import { handTool } from './handtools.js'
import { makeProp } from './props.js'
import { invention } from './inventions.js'
import { PI, M, group, box, oval, cyl, axle, torus, plate, tube, rod, print, bake } from './model-kit.js'
export function buildGear(kind, looseHose = false) {
  const g = group()
  if (handTool(g, kind) || makeProp(g, kind)) return g
  if (kind === 'hammer') {
    cyl(g, 0, 0.46, 0, 0.049, 0.061, 0.72, M.brass, 16)
    cyl(g, 0, 0.19, 0, 0.072, 0.081, 0.32, M.rubber, 18)
    for (let i = 0; i < 5; i++) torus(g, 0, 0.062 + i * 0.059, 0, 0.075, 0.009, M.gun, 'y')
    cyl(g, 0, 0.03, 0, 0.081, 0.07, 0.043, M.orange)
    plate(g, 0, 0.88, 0, 0.252, 0.247, 0.45, 0.047, M.orange)
    for (const side of [-1, 1]) {
      axle(g, 0, 0.88, side * 0.222, 0.14, 0.066, M.gun, 'z', 12)
      axle(g, 0, 0.88, side * 0.256, 0.124, 0.022, M.steel, 'z', 16)
      axle(g, side * 0.13, 0.88, 0, 0.036, 0.016, M.steel, 'x', 12)
    }
    plate(g, 0, 0.729, 0, 0.155, 0.075, 0.155, 0.024, M.gun)
  }
  if (kind === 'jet') {
    plate(g, 0, 0.47, -0.1, 0.56, 0.69, 0.23, 0.065, M.gun)
    for (const s of [-1, 1]) {
      const pod = group(g, s * 0.235, 0.015, 0.02)
      pod.rotation.z = -s * 0.1
      cyl(pod, 0, 0.48, 0, 0.141, 0.155, 0.49, M.white)
      oval(pod, 0, 0.732, 0, 0.142, 0.107, 0.142, M.gun)
      cyl(pod, 0, 0.3, 0, 0.16, 0.154, 0.065, M.orange)
      cyl(pod, 0, 0.197, 0, 0.113, 0.161, 0.139, M.dark)
      for (let i = 0; i < 4; i++)
        torus(pod, 0, 0.14 + i * 0.025, 0, 0.146 - i * 0.007, 0.012, M.steel, 'y')
      cyl(pod, 0, 0.117, 0, 0.12, 0.136, 0.023, M.glass)
      torus(pod, 0, 0.105, 0, 0.098, 0.01, M.cyan, 'y')
      for (const y of [0.355, 0.664]) {
        torus(pod, 0, y, 0, 0.146, 0.014, M.steel, 'y')
        cyl(pod, 0, y + 0.025, 0, 0.151, 0.151, 0.018, M.gun)
      }
      for (let i = 0; i < 5; i++) axle(pod, s * 0.141, 0.4 + i * 0.045, -0.021, 0.012, 0.017, M.gun)
      for (let i = 0; i < 3; i++) box(pod, 0, 0.43 + i * 0.055, 0.149, 0.083, 0.016, 0.008, M.gun)
    }
    plate(g, 0, 0.513, 0.145, 0.176, 0.26, 0.08, 0.032, M.dark)
    box(g, 0, 0.56, 0.19, 0.092, 0.025, 0.01, M.cyan)
    tube(
      g,
      [
        [-0.21, 0.73, -0.01],
        [-0.12, 0.86, -0.016],
        [0.12, 0.86, -0.016],
        [0.21, 0.73, -0.01],
      ],
      0.038,
      M.gun,
    )
  }
  if (kind === 'board') {
    plate(g, 0, 0.13, 0, 0.51, 0.14, 1.12, 0.205, M.dark)
    plate(g, 0, 0.196, 0, 0.53, 0.095, 1.13, 0.2, M.teal)
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++)
        cyl(g, s * 0.219, 0.244, -0.258 + i * 0.175, 0.018, 0.018, 0.012, M.steel, 9)
      oval(g, s * 0.252, 0.122, 0.008, 0.094, 0.089, 0.45, M.pearl)
      box(g, s * 0.22, 0.182, 0.19, 0.033, 0.034, 0.34, M.orange)
    }
    for (let i = 0; i < 2; i++) {
      plate(g, 0, 0.249, -0.19 + i * 0.37, 0.325, 0.026, 0.242, 0.024, M.rubber, 0.003)
      for (let j = 0; j < 4; j++)
        box(g, 0, 0.265, -0.268 + i * 0.37 + j * 0.048, 0.252, 0.008, 0.009, M.gun)
    }
    print(g, 'F / 3', 0, 0.25, 0.404, 0.17, 0.081, '#edf4e7', null, true)
  }
  if (kind === 'foam') {
    cyl(g, 0, 0.361, 0, 0.166, 0.168, 0.43, M.red)
    oval(g, 0, 0.575, 0, 0.166, 0.105, 0.166, M.red)
    cyl(g, 0, 0.139, 0, 0.17, 0.153, 0.062, M.rubber)
    cyl(g, 0, 0.669, 0, 0.082, 0.075, 0.091, M.brass)
    cyl(g, 0, 0.39, 0, 0.169, 0.169, 0.144, M.white)
    print(g, 'F', 0, 0.39, 0.172, 0.101, 0.103, '#242725')
    box(g, 0.045, 0.743, 0, 0.25, 0.044, 0.066, M.gun).rotation.z = 0.12
    box(g, 0.07, 0.698, 0, 0.23, 0.028, 0.056, M.red).rotation.z = -0.1
    axle(g, -0.066, 0.674, 0.023, 0.069, 0.074, M.gun, 'z')
    axle(g, -0.066, 0.674, 0.068, 0.056, 0.016, M.ceramic, 'z')
    box(g, -0.057, 0.68, 0.08, 0.039, 0.007, 0.006, M.red).rotation.z = 0.56
    if (!looseHose) {
      tube(
        g,
        [
          [-0.036, 0.7, -0.071],
          [-0.15, 0.67, -0.09],
          [-0.23, 0.48, -0.074],
          [-0.22, 0.3, 0.074],
        ],
        0.027,
        M.rubber,
      )
      rod(g, [-0.22, 0.32, 0.068], [-0.204, 0.199, 0.156], 0.026, M.dark, 0.054)
    }
    torus(g, 0.092, 0.693, 0.052, 0.039, 0.008, M.brass)
  }
  if (kind === 'cell') {
    cyl(g, 0, 0.36, 0, 0.205, 0.205, 0.53, M.teal)
    for (const y of [0.104, 0.621]) {
      cyl(g, 0, y, 0, 0.218, 0.218, 0.075, M.gun)
      torus(g, 0, y + 0.04, 0, 0.187, 0.016, M.steel, 'y')
    }
    cyl(g, 0, 0.699, 0, 0.092, 0.108, 0.092, M.brass)
    for (const side of [-1, 1]) box(g, side * 0.145, 0.362, 0.133, 0.027, 0.34, 0.039, M.cyan)
    for (let i = 0; i < 4; i++)
      box(g, 0, 0.225 + i * 0.03, 0.204, 0.097, 0.016, 0.014, i < 2 ? M.cyan : M.gun)
    for (const y of [0.176, 0.56]) torus(g, 0, y, 0, 0.204, 0.008, M.steel, 'y')
    print(g, '+', 0, 0.41, 0.21, 0.2, 0.17, '#f5f2df')
  }
  if (kind === 'boots') {
    for (const side of [-1, 1]) {
      const boot = group(g, side * 0.175, 0.03, side * 0.045)
      boot.rotation.y = side * 0.12
      plate(boot, 0, 0.085, 0.043, 0.289, 0.13, 0.53, 0.084, M.gun)
      plate(boot, 0, 0.16, 0.061, 0.274, 0.09, 0.506, 0.066, M.orange)
      plate(boot, 0, 0.24, -0.03, 0.247, 0.17, 0.265, 0.062, M.pearl)
      for (let i = 0; i < 6; i++) box(boot, 0, 0.027, -0.157 + 0.077 * i, 0.241, 0.046, 0.048, M.rubber)
      for (const x of [-0.13, 0.13]) {
        axle(boot, x, 0.242, -0.034, 0.071, 0.03, M.dark)
        axle(boot, x * 1.14, 0.242, -0.034, 0.053, 0.017, M.teal)
        axle(boot, x * 1.23, 0.242, -0.034, 0.024, 0.017, M.cyan)
      }
      for (let i = 0; i < 3; i++) box(boot, 0, 0.23, 0.123 + i * 0.044, 0.169, 0.032, 0.026, M.rubber)
      for (const x of [-0.109, 0.109]) cyl(boot, x, 0.046, 0.13, 0.047, 0.047, 0.042, M.cyan)
    }
  }
  if (kind === 'striker') {
    plate(g, 0, 0.135, 0, 0.55, 0.22, 0.36, 0.056, M.gun)
    axle(g, 0, 0.265, 0, 0.139, 0.375, M.brass)
    rod(g, [0, 0.26, 0], [0, 0.65, 0.25], 0.055, M.steel)
    axle(g, 0, 0.66, 0.25, 0.132, 0.38, M.orange)
    for (const x of [-0.202, 0.202]) axle(g, x, 0.66, 0.25, 0.116, 0.033, M.rubber)
  }
  invention(g, kind)
  return bake(g)
}
