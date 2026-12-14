import {
  gestures,
  clamp,
  smooth,
  pulse,
  legAngles,
  rampAnkle,
  gripPressure,
  hammerEffort,
} from './motion.mjs'
import {
  T,
  PI,
  V,
  M,
  group,
  mesh,
  box,
  oval,
  cyl,
  axle,
  torus,
  plate,
  tube,
  rod,
  print,
  bake,
} from './model-kit.js'

function joint(p, x, y, z, r, w) {
  axle(p, x, y, z, r, w, M.rubber)
  for (const s of [-1, 1]) {
    axle(p, x + s * w * 0.48, y, z, r * 0.93, w * 0.12, M.gun)
    axle(p, x + s * w * 0.55, y, z, r * 0.64, w * 0.055, M.steel)
    axle(p, x + s * w * 0.6, y, z, r * 0.28, w * 0.055, M.joint, 'x', 6)
  }
}
function screw(p, x, y, z, r = 0.019) {
  axle(p, x, y, z, r, 0.012, M.gun, 'z', 12)
  box(p, x, y, z + 0.008, r * 0.95, r * 0.19, 0.005, M.joint).rotation.z = -0.56
}
function ribs(p, x, y, z, r, h, count, m = M.rubber) {
  for (let i = 0; i < count; i++) cyl(p, x, y + (h * i) / count, z, r, r, 0.016, m, 20)
}
const opticCover = new T.MeshPhysicalMaterial({
  color: 0xa1e4ee,
  metalness: 0.16,
  roughness: 0.09,
  clearcoat: 1,
  clearcoatRoughness: 0.08,
  transparent: true,
  opacity: 0.18,
  depthWrite: false,
})
function optic(p, x, y, z, r) {
  const lens = group(p, x, y, z)
  lens.rotation.y = x * 0.2
  for (const [i, ratio, depth, material] of [
    [0, 1.18, 0.16, M.white],
    [1, 1.04, 0.12, M.joint],
    [2, 0.92, 0.07, M.gun],
    [3, 0.8, 0.048, M.steel],
    [4, 0.73, 0.04, M.joint],
  ]) {
    axle(lens, 0, 0, i * 0.027, r * ratio, depth, material, 'z')
  }
  torus(lens, 0, 0, 0.135, r * 0.67, r * 0.045, M.teal)
  oval(lens, 0, 0, 0.127, r * 0.6, r * 0.6, r * 0.22, M.glass)
  torus(lens, 0, 0, 0.152, r * 0.37, r * 0.025, M.cyan)
  oval(lens, -r * 0.16, r * 0.17, 0.161, r * 0.16, r * 0.09, 0.012, M.cyan)
  for (let j = 0; j < 8; j++) {
    const a = (j * PI) / 4,
      blade = box(
        lens,
        Math.cos(a) * r * 0.41,
        Math.sin(a) * r * 0.41,
        0.15,
        r * 0.048,
        r * 0.23,
        0.004,
        M.gun,
      )
    blade.rotation.z = a + 0.62
  }
  oval(lens, 0, 0, 0.143, r * 0.63, r * 0.63, r * 0.22, opticCover)
  for (let i = 0; i < 8; i++) {
    const a = (i * PI) / 4
    const mark = box(
      lens,
      Math.cos(a) * r * 0.87,
      Math.sin(a) * r * 0.87,
      0.107,
      0.017,
      0.007,
      0.008,
      M.rubber,
    )
    mark.rotation.z = a
  }
}
function chestPanel(parent, startAngle, endAngle, profile, material) {
  const pos = [],
    uv = [],
    idx = [],
    steps = 22
  for (const [j, [y, rx, rz, oz]] of profile.entries()) {
    for (let i = 0; i <= steps; i++) {
      const a = startAngle + ((endAngle - startAngle) * i) / steps
      pos.push(Math.sin(a) * rx, y, oz + Math.cos(a) * rz)
      uv.push(i / steps, j / (profile.length - 1))
      if (i > 0 && j > 0) {
        const k = j * (steps + 1) + i
        idx.push(k - steps - 2, k - steps - 1, k, k - steps - 2, k, k - 1)
      }
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  mesh(parent, g, material)
}
export function buildRobot(parent) {
  const root = group(parent),
    body = group(root, 0, 1.02, 0),
    hull = group(body)
  // Floating rib armour wraps a narrow, articulated graphite core.
  oval(hull, 0, 0.17, -0.025, 0.26, 0.31, 0.193, M.joint)
  for (let i = 0; i < 4; i++)
    plate(hull, 0, 0.07 + i * 0.073, 0.033, 0.45 + i * 0.035, 0.043, 0.325 + i * 0.016, 0.1, M.gun)
  oval(hull, 0, 0.52, 0, 0.4, 0.38, 0.235, M.dark)
  const breastplate = [
    [0.33, 0.245, 0.198, 0.042],
    [0.346, 0.285, 0.22, 0.04],
    [0.43, 0.338, 0.248, 0.04],
    [0.6, 0.412, 0.254, 0.036],
    [0.7, 0.392, 0.222, 0.029],
    [0.776, 0.305, 0.172, 0.012],
    [0.797, 0.253, 0.157, 0.008],
  ]
  chestPanel(hull, -1.05, 1.05, breastplate, M.white)
  chestPanel(hull, -2.84, -1.09, breastplate, M.pearl)
  chestPanel(hull, 1.09, 2.84, breastplate, M.pearl)
  for (const s of [-1, 1]) {
    tube(
      hull,
      [
        [s * 0.035, 0.81, 0.1],
        [s * 0.19, 0.82, 0.085],
        [s * 0.36, 0.69, 0.1],
      ],
      0.019,
      M.steel,
    )
    rod(hull, [s * 0.16, 0.07, 0.16], [s * 0.26, 0.32, 0.14], 0.024, M.steel)
    screw(hull, s * 0.245, 0.62, 0.241)
    screw(hull, s * 0.151, 0.376, 0.238, 0.013)
  }
  plate(hull, 0, 0.59, 0.292, 0.2, 0.078, 0.023, 0.009, M.gun)
  print(hull, 'K–07', 0, 0.591, 0.307, 0.157, 0.047)
  for (let i = 0; i < 5; i++)
    box(hull, -0.068 + i * 0.034, 0.446, 0.286, 0.019, 0.021, 0.012, i === 0 ? M.orange : M.joint)
  cyl(hull, 0, 0.9, 0, 0.1, 0.126, 0.18, M.gun)
  ribs(hull, 0, 0.83, 0, 0.128, 0.15, 5)
  for (const s of [-1, 1])
    tube(
      hull,
      [
        [s * 0.16, 0.77, 0.07],
        [s * 0.103, 0.91, 0.113],
        [s * 0.15, 1.0, 0.055],
      ],
      0.025,
      M.joint,
    )
  for (let i = 0; i < 3; i++) {
    tube(
      hull,
      [
        [-0.11 + i * 0.038, 0.814, -0.016],
        [-0.148 + i * 0.043, 0.9, 0.056],
        [-0.06 + i * 0.041, 1.081, 0.039],
      ],
      0.013,
      i === 1 ? M.brass : M.gun,
    )
  }
  cyl(hull, 0, 0.983, -0.016, 0.088, 0.092, 0.254, M.joint)
  ribs(hull, 0, 0.928, -0.016, 0.098, 0.115, 4, M.steel)
  plate(hull, 0, 0.46, -0.24, 0.46, 0.45, 0.2, 0.06, M.gun)
  plate(hull, 0, 0.48, -0.35, 0.36, 0.37, 0.065, 0.025, M.pearl)
  for (const s of [-1, 1]) {
    box(hull, s * 0.13, 0.48, -0.389, 0.025, 0.31, 0.015, M.orange)
    screw(hull, s * 0.12, 0.36, 0.266)
  }
  bake(hull)

  const head = group(body, 0, 1.17, 0),
    shell = group(head)
  oval(shell, 0, 0.08, -0.012, 0.375, 0.293, 0.304, M.gun)
  // Separate crown, side cups, face gasket and chin leave legible panel seams.
  const crown = mesh(
    shell,
    new T.SphereGeometry(1, 48, 24, 0, 2 * PI, 0, PI * 0.56),
    M.ceramic,
    0,
    0.089,
    -0.021,
  )
  crown.scale.set(0.397, 0.3, 0.315)
  oval(shell, 0, 0.054, 0.166, 0.343, 0.202, 0.158, M.joint)
  oval(shell, 0, -0.079, 0.103, 0.234, 0.139, 0.174, M.dark)
  plate(shell, 0, -0.108, 0.237, 0.278, 0.075, 0.065, 0.025, M.pearl)
  for (let i = 0; i < 5; i++) box(shell, -0.079 + i * 0.04, -0.104, 0.274, 0.018, 0.02, 0.013, M.rubber)
  optic(shell, -0.164, 0.071, 0.253, 0.121)
  optic(shell, 0.154, 0.073, 0.253, 0.143)
  for (const s of [-1, 1]) {
    joint(shell, s * 0.346, 0.071, -0.015, 0.195, 0.11)
    axle(shell, s * 0.407, 0.071, -0.015, 0.174, 0.046, M.white)
    torus(shell, s * 0.435, 0.071, -0.015, 0.12, 0.02, M.gun, 'x')
    axle(shell, s * 0.442, 0.071, -0.015, 0.097, 0.018, M.dark)
    for (let i = 0; i < 8; i++) {
      const a = (i * PI) / 4
      const vane = box(
        shell,
        s * 0.455,
        0.071 + Math.sin(a) * 0.07,
        -0.015 + Math.cos(a) * 0.07,
        0.015,
        0.021,
        0.06,
        M.gun,
      )
      vane.rotation.x = -a + 0.42
    }
    const feeler = group(shell, s * 0.216, 0.335, -0.083)
    feeler.rotation.z = -s * 0.38
    cyl(feeler, 0, 0.027, 0, 0.03, 0.037, 0.081, M.steel)
    oval(feeler, 0, 0.082, 0, 0.069, 0.066, 0.062, M.joint)
    oval(feeler, 0, 0.103, 0.026, 0.051, 0.04, 0.043, M.glass)
    screw(shell, s * 0.294, 0.199, 0.197, 0.015)
    tube(
      shell,
      [
        [s * 0.068, 0.379, -0.02],
        [s * 0.075, 0.35, 0.12],
        [s * 0.085, 0.29, 0.19],
        [s * 0.11, 0.24, 0.227],
      ],
      0.006,
      M.gun,
    )
  }
  rod(shell, [-0.3, 0.23, -0.16], [-0.33, 0.433, -0.18], 0.014, M.gun)
  oval(shell, -0.33, 0.433, -0.18, 0.027, 0.026, 0.027, M.orange)
  for (let i = 0; i < 3; i++) box(shell, -0.048 + i * 0.045, 0.205, 0.256, 0.018, 0.025, 0.017, M.brass)
  bake(shell)
  // The iris illumination is isolated from the backpack lights and gate beacons.
  const eyeLight = M.cyan.clone()
  for (const part of shell.children) if (part.material === M.cyan) part.material = eyeLight
  head.scale.setScalar(1.105)

  const arms = [],
    legs = []
  for (const s of [-1, 1]) {
    const shoulder = group(body, s * 0.444, 0.647, 0),
      upper = group(shoulder)
    joint(upper, 0, 0, 0, 0.134, 0.19)
    const cap = oval(upper, s * 0.01, 0.057, 0, 0.174, 0.137, 0.175, M.white)
    cap.rotation.z = -0.24 * s
    box(upper, s * 0.14, 0.061, 0.057, 0.026, 0.054, 0.09, s === 1 ? M.orange : M.gun)
    rod(upper, [0, -0.02, 0], [s * 0.043, -0.355, 0.015], 0.065, M.joint)
    rod(upper, [s * 0.05, -0.1, 0.052], [s * 0.076, -0.309, 0.06], 0.024, M.steel)
    oval(upper, s * 0.042, -0.211, -0.015, 0.088, 0.14, 0.09, M.pearl)
    bake(upper)
    const elbow = group(shoulder, s * 0.042, -0.35, 0.02),
      fore = group(elbow)
    joint(fore, 0, 0, 0, 0.093, 0.159)
    oval(fore, s * 0.008, -0.171, 0.013, 0.095, 0.173, 0.105, M.white)
    rod(fore, [s * 0.008, -0.03, -0.043], [s * 0.012, -0.348, -0.03], 0.046, M.gun)
    for (let i = 0; i < 3; i++)
      box(fore, -s * 0.031, -0.11 - i * 0.039, 0.095, 0.074, 0.013, 0.013, M.gun)
    joint(fore, 0.003, -0.348, 0, 0.055, 0.096)
    plate(fore, 0, -0.409, 0.012, 0.148, 0.12, 0.1, 0.027, M.dark)
    bake(fore)
    const fingers = group(elbow, 0, -0.446, 0.004)
    const knuckles = group(fingers),
      tips = group(fingers, 0, -0.069, 0.017)
    const thumb = group(elbow, -s * 0.068, -0.396, 0.021)
    for (let i = 0; i < 3; i++) {
      const x = (i - 1) * 0.045
      rod(knuckles, [x, 0, 0], [x, -0.069, 0.017], 0.019, M.pearl)
      axle(knuckles, x, -0.069, 0.017, 0.019, 0.035, M.gun, 'x', 10)
      rod(tips, [x, 0, 0], [x, -0.026, 0.037], 0.015, M.gun)
      oval(tips, x, -0.025, 0.039, 0.016, 0.013, 0.016, M.rubber)
    }
    rod(thumb, [0, 0, 0], [-s * 0.015, -0.046, 0.051], 0.023, M.pearl)
    rod(thumb, [-s * 0.015, -0.046, 0.051], [s * 0.007, -0.062, 0.073], 0.017, M.gun)
    bake(knuckles)
    bake(tips)
    bake(thumb)
    fingers.name = s < 0 ? 'Left fingers' : 'Right fingers'
    arms.push({ s, shoulder, elbow, fingers, tips, thumb })
    const hip = group(root, s * 0.159, 0.929, 0),
      thigh = group(hip)
    thigh.scale.y = 0.88
    joint(thigh, 0, 0, 0, 0.115, 0.18)
    rod(thigh, [0, -0.01, 0], [0, -0.439, 0.01], 0.073, M.dark)
    oval(thigh, 0, -0.203, 0.018, 0.129, 0.211, 0.136, M.white)
    rod(thigh, [s * 0.089, -0.1, -0.042], [s * 0.079, -0.394, -0.023], 0.027, M.steel)
    bake(thigh)
    const knee = group(hip, 0, -0.438 * 0.88, 0),
      shin = group(knee)
    shin.scale.y = 0.88
    joint(shin, 0, 0, 0, 0.106, 0.206)
    oval(shin, 0, -0.013, 0.069, 0.106, 0.102, 0.073, M.pearl)
    rod(shin, [0, -0.03, 0], [0, -0.429, -0.018], 0.06, M.joint)
    oval(shin, 0, -0.226, 0.022, 0.099, 0.175, 0.102, M.white)
    rod(shin, [s * 0.074, -0.075, -0.037], [s * 0.068, -0.382, -0.045], 0.02, M.steel)
    bake(shin)
    const foot = group(knee, 0, -0.432 * 0.88, 0),
      boot = group(foot)
    joint(boot, 0, 0, 0, 0.073, 0.135)
    plate(boot, 0, -0.109, 0.061, 0.215, 0.093, 0.379, 0.07, M.rubber)
    oval(boot, 0, -0.066, 0.077, 0.11, 0.078, 0.181, M.pearl)
    box(boot, 0, -0.062, 0.224, 0.083, 0.021, 0.025, M.orange)
    bake(boot)
    legs.push({ s, hip, knee, foot })
  }
  const waist = group(root, 0, 0.946, 0)
  oval(waist, 0, 0, 0, 0.267, 0.139, 0.189, M.dark)
  plate(waist, 0, 0.042, 0.063, 0.434, 0.104, 0.269, 0.072, M.pearl)
  bake(waist)
  const mix = (a, b, w) => a + (b - a) * w
  function pose(
    t,
    {
      mode = 'idle',
      p = 0,
      distance = 0,
      walk = 0,
      w = 0,
      crouch = 0,
      turn = 0,
      departure = 1,
      glance = 0,
      celebration = 0,
      discardTime = 0,
      faultTime = 0,
      ground,
      fall,
      tool,
      sourceBag = 0,
      pickup = 1,
    } = {},
  ) {
    const shorted = mode === 'failed',
      blink = shorted ? Math.exp(-2.0 * faultTime) * Math.max(0, Math.sin(faultTime * 38)) : 0.0
    eyeLight.color.setHex(shorted ? 0xd86145 : 0x8ce8ed)
    eyeLight.emissive.setHex(shorted ? 0xed3d18 : 0x2a9aaf)
    eyeLight.emissiveIntensity = shorted ? 0.07 + 2.1 * blink : 0.62
    const phase = distance / 1.48,
      cycle = phase * 2 * PI,
      step = Math.sin(cycle)
    const hammerSide = sourceBag === 1 ? 1 : -1
    const { load, drive } = mode === 'hammer' ? hammerEffort(p) : { load: 0, drive: 0 }
    const shift = -0.105 * load + 0.115 * drive
    const idle = Math.sin(t * 2.3) * (fall ? 1 - fall.buckle : 1),
      gait = walk * (1 - w),
      sway =
        step * 0.034 * gait +
        hammerSide * (0.095 * load - 0.083 * drive) -
        (mode === 'boots' ? 0.064 * w : 0)
    let hipY = 0.91 - 0.077 * walk + 0.031 * Math.cos(2 * cycle) * gait - 0.207 * crouch
    for (const leg of legs) {
      const { s, foot } = leg
      const u = (phase + (s < 0 ? 0.5 : 0)) % 1
      const stance = u < 0.53
      const flight = clamp((u - 0.53) / 0.47)
      const stepZ = stance ? 0.39 - (0.78 * u) / 0.53 : -0.39 + 0.78 * smooth(0, 1, flight)
      const pivotStep =
        s > 0 ? pulse(0.05, 0.24, 0.27, 0.53, departure) : pulse(0.47, 0.69, 0.72, 0.95, departure)
      leg.z = stepZ * walk + s * (0.047 * (1 - walk) + 0.075 * pivotStep)
      leg.lift = (stance ? 0 : 0.23 * Math.sin(PI * flight) ** 1.35) * walk + 0.135 * pivotStep
      leg.toe = (stance ? 0.19 * smooth(0.36, 0.53, u) : -0.19 * Math.sin(PI * flight)) * gait
      foot.userData.stance = stance
      leg.ground = ground && rampAnkle(ground, s * 0.159, leg.z, leg.toe, leg.lift)
      if (leg.ground) {
        // Flex at a crest so the downhill foot can reach the deck within the actual leg span.
        const reach = (0.438 + 0.432) * 0.88 - 0.001
        hipY = Math.min(hipY, leg.ground.y + Math.sqrt(reach * reach - leg.z * leg.z))
      }
    }
    waist.position.set(sway, hipY + 0.024, shift)
    waist.rotation.y = hammerSide * (0.22 * load - 0.28 * drive)
    body.position.set(sway, hipY - 0.026 + 0.013 * idle * (1 - gait), shift)
    const reach = pulse(0.04, 0.22, 0.43, 0.66, p),
      swing = pulse(0.1, 0.22, 0.37, 0.58, p)
    body.rotation.set(
      0.12 * gait +
        0.21 * crouch +
        (mode === 'hammer'
          ? -0.29 * load + 0.15 * drive
          : mode === 'jet'
            ? 0.31 * Math.sin(PI * p) * w
            : 0),
      -0.12 * step * gait +
        (mode === 'hammer' ? hammerSide * (0.49 * load - 0.27 * drive) : 0) +
        (mode === 'striker' ? 0.43 * Math.sin(PI * 2 * p) * w : 0),
      -turn * 0.12 * (fall ? 1 - fall.buckle : 1) +
        hammerSide * (0.1 * load - 0.065 * drive) +
        (mode === 'boots'
          ? (0.22 + 0.065 * Math.sin(12 * p)) * w
          : mode === 'board'
            ? 0.085 * Math.sin(9 * p) * w
            : 0),
    )
    head.rotation.set(
      -body.rotation.x * 0.48 + 0.03 * idle + (mode === 'failed' ? 0.21 : 0),
      mode === 'idle'
        ? -0.24 + Math.sin(t * 0.72) * 0.17
        : glance +
            turn * 0.32 * (fall ? 1 - fall.buckle : 1) +
            0.042 * step * gait +
            0.28 * pulse(0, 0.2, 0.52, 1, departure),
      -body.rotation.z * 0.6 - 0.024,
    )
    const windup = pulse(0, 0.14, 0.22, 0.36, discardTime),
      release = pulse(0.16, 0.38, 0.51, 0.93, discardTime)
    if (mode === 'bat') {
      const coil = pulse(0.071, 0.221, 0.262, 0.351, p)
      const follow = pulse(0.273, 0.404, 0.438, 0.611, p)
      waist.rotation.y += -0.173 * coil + 0.223 * follow
      const roll = -0.413 * coil + 0.46 * follow
      body.rotation.y += roll
      body.rotation.z += 0.069 * coil - 0.101 * follow
      head.rotation.y -= roll * 0.85
    }
    if (mode === 'discard') {
      body.rotation.y += -0.34 * windup + 0.43 * release
      head.rotation.y -= 0.32 * release
    }
    if (mode === 'failed') {
      const twitch = Math.sin(55 * faultTime) * Math.exp(-2.9 * faultTime)
      const wind = pulse(0.12, 0.44, 0.49, 0.82, faultTime)
      head.rotation.x = mix(
        head.rotation.x + 0.23 * wind - 0.38 * fall.brace + 0.19 * fall.kick,
        0.06,
        fall.settled,
      )
      head.rotation.z = mix(
        head.rotation.z + 0.23 * twitch + fall.sign * 0.19 * wind,
        -fall.sign * 0.13,
        fall.settled,
      )
      head.rotation.y = mix(
        head.rotation.y + fall.sign * 0.24 * fall.tuck,
        -fall.sign * 0.07,
        fall.settled,
      )
      body.rotation.x = mix(
        body.rotation.x + 0.36 * wind - 0.144 * fall.brace + 0.09 * fall.kick + 0.08 * fall.tuck,
        0.097,
        fall.settled,
      )
      body.rotation.z = mix(body.rotation.z + 0.11 * twitch, -fall.sign * 0.446, fall.settled)
      body.rotation.y += fall.sign * 0.11 * fall.tuck
    }
    for (const { s, shoulder, elbow, fingers, tips, thumb } of arms) {
      const grip = gripPressure(tool, mode, s > 0 ? 1 : 0, sourceBag, pickup, p, discardTime)
      fingers.rotation.x = 0.07 - 0.69 * grip
      tips.rotation.x = 0.15 - 1.07 * grip
      thumb.rotation.z = s * (-0.19 + 0.83 * grip)
      thumb.rotation.y = s * (0.12 + 0.43 * grip)
      let ax = -0.12 + s * step * 0.7 * walk,
        az = s * 0.12,
        ex = -0.37 - 0.4 * Math.max(0, -s * step) * walk
      let actionX = ax,
        actionZ = az,
        actionElbow = ex
      if (mode === 'jet') {
        actionX = 0.58 * crouch - 0.32 + s * 1.08 * Math.sin(PI * p)
        actionZ = s * (0.28 + 0.59 * Math.sin(PI * p))
        actionElbow = -0.54 + 0.29 * Math.sin(PI * p)
      }
      if (mode === 'hammer') {
        const working = s === hammerSide
        actionX = working ? -0.8 : -0.62 - 0.45 * load + 0.75 * drive
        actionZ = s * (working ? 0.34 : 0.32 + 0.42 * drive)
        actionElbow = working ? -0.9 : -0.76 - 0.54 * load + 0.34 * drive
      }
      if (gestures[mode]) {
        actionX = -0.32 + 0.36 * s * Math.sin(p * 9)
        actionZ = s * (0.364 + 0.123 * Math.sin(p * PI))
        actionElbow = -0.71
      }
      if (mode === 'board') {
        actionZ = s * (0.76 + 0.24 * Math.sin(p * 9 + s))
        actionX = -0.22 + 0.36 * s * Math.sin(6 * p)
        actionElbow = -0.29
      }
      if (mode === 'foam' || mode === 'cell') {
        actionX = s < 0 ? -1.38 - 0.12 * Math.sin(13 * p) : -0.56
        actionZ = s * 0.19
        actionElbow = s < 0 ? -0.32 : -0.83
      }
      if (mode === 'foam' && s < 0) {
        actionX = -0.31
        actionElbow = -1.04
        actionZ = -0.18
      }
      if (mode === 'boots') {
        actionX = s < 0 ? -1.1 - 0.09 * Math.sin(14 * p) : -0.44 + 0.34 * step
        actionZ = s * (s < 0 ? 0.24 : 0.64)
        actionElbow = s < 0 ? -1.07 : -0.57
      }
      if (mode === 'striker') {
        actionX = s < 0 ? -1.92 + 1.83 * smooth(0.13, 0.23, p) : -0.68
        actionElbow = s < 0 ? -0.93 + 0.7 * swing : -0.48
      }
      shoulder.rotation.set(mix(ax, actionX, w), 0, mix(az, actionZ, w))
      elbow.rotation.set(mix(ex, actionElbow, w), 0, 0)
      if (mode === 'discard' && s === (tool === 'hammer' ? hammerSide : -1)) {
        shoulder.rotation.x -= 0.95 * windup + 0.51 * release
        shoulder.rotation.z += s * (0.29 * windup + 1.06 * release)
        elbow.rotation.x += -0.98 * windup + 0.24 * release
      }
      if (mode === 'failed') {
        const wave = Math.sin(faultTime * 17 + s * 1.32) * fall.brace
        const leading = s * fall.sign
        shoulder.rotation.x += Math.sin(faultTime * 59 + s) * 0.38 * Math.exp(-3 * faultTime)
        shoulder.rotation.x +=
          -0.36 * fall.buckle - (1.02 + 0.26 * leading) * fall.brace + 0.54 * wave + 0.44 * fall.tuck
        shoulder.rotation.z +=
          s *
          (0.39 * fall.buckle + 0.83 * fall.brace + 0.38 * fall.kick + 0.29 * wave - 0.51 * fall.tuck)
        elbow.rotation.x += -0.47 * fall.brace - 0.34 * wave - 0.42 * fall.kick - 0.17 * fall.tuck
        // Reach out on the downhill side and let the other hand fold over the chest.
        const lower = leading > 0
        const relax = lower ? fall.settled : smooth(2.35, 2.84, faultTime)
        shoulder.rotation.x = mix(shoulder.rotation.x, lower ? -1.58 : -0.78, relax)
        shoulder.rotation.y = lower ? 0 : -s * 1.05 * relax
        shoulder.rotation.z = mix(shoulder.rotation.z, s * (lower ? 0.123 : 0.01), relax)
        elbow.rotation.x = mix(elbow.rotation.x, lower ? -0.48 : -1.14, relax)
      }
      if (mode === 'won' && s === 1) {
        shoulder.rotation.z = mix(shoulder.rotation.z, 2.36 + 0.17 * Math.sin(t * 6), celebration)
        elbow.rotation.x = mix(elbow.rotation.x, -0.67, celebration)
      }
    }
    for (const { s, hip, knee, foot, z, lift, toe, ground: placement } of legs) {
      let az = s * 0.11,
        al = 0
      if (mode === 'jet') {
        const air = pulse(0.17, 0.35, 0.69, 0.85, p)
        az = s * (0.16 + 0.35 * air)
        al = air * (s === 1 ? 0.17 : 0.47)
      }
      if (mode === 'hammer') {
        az = (s === hammerSide ? -0.24 : 0.24) - shift
        al = 0
      }
      if (gestures[mode] && mode !== 'umbrella') {
        az = s * 0.153
        al = 0
      }
      if (mode === 'board') {
        az = s * 0.21
        al = 0
      }
      if (mode === 'boots') {
        az = z
        al = lift * 0.73 + 0.06
      }
      if (mode === 'cell' || mode === 'foam' || mode === 'striker') {
        az = s * 0.16 + 0.075 * reach
      }
      const pitch =
        toe + (mode === 'jet' ? pulse(0.18, 0.33, 0.69, 0.84, p) * (s === 1 ? -0.22 : 0.72) : 0)
      const sole = 0.1555 * Math.cos(pitch) + Math.max(0.25 * Math.sin(pitch), -0.13 * Math.sin(pitch))
      const advance = mix(z, az, w)
      const angles = legAngles(advance, placement?.y ?? sole + mix(lift, al, w), hipY)
      hip.position.set(s * 0.159 + s * 0.045 * w, hipY, shift)
      hip.rotation.x = angles.hip
      hip.rotation.z = 0
      knee.rotation.x = angles.knee
      foot.rotation.x = -angles.hip - angles.knee + (placement?.pitch ?? pitch)
      if (fall) {
        const leading = s * fall.sign
        hip.rotation.x -=
          (0.34 + 0.11 * leading) * fall.buckle + (0.77 - 0.28 * leading) * fall.kick - 0.29 * fall.tuck
        const lower = leading > 0
        hip.rotation.x = mix(hip.rotation.x, lower ? -0.552 : -1.25, fall.settled)
        hip.rotation.z =
          s * (0.23 * fall.brace + 0.27 * fall.kick + (lower ? 0.343 : -0.532) * fall.settled)
        knee.rotation.x += 0.26 * fall.buckle - (0.34 - 0.15 * leading) * fall.kick - 0.22 * fall.tuck
        knee.rotation.x = mix(knee.rotation.x, lower ? 0.76 : 1.53, fall.settled)
        foot.rotation.x = mix(
          foot.rotation.x - 0.33 * fall.buckle + 0.61 * fall.kick,
          -0.32,
          fall.settled,
        )
      }
    }
  }
  const palm = V(0, -0.49, 0.09),
    lowerLength = palm.length(),
    lowerRest = palm.clone().normalize()
  const upperBones = arms.map(({ elbow, s }) => {
    elbow.name = s < 0 ? 'Left forearm' : 'Right forearm'
    return { length: elbow.position.length(), rest: elbow.position.clone().normalize() }
  })
  const direction = V(),
    pole = V(),
    shaft = V(),
    elbowAt = V(),
    goal = V(),
    lower = V()
  const upperRotation = new T.Quaternion(),
    lowerRotation = new T.Quaternion(),
    inverse = new T.Quaternion()
  function reachArm(index, world, weight, toolPitch) {
    const { shoulder, elbow, s } = arms[index],
      { length: upperLength, rest: upperRest } = upperBones[index]
    if (weight <= 0) return
    // Analytical two-bone solve. The elbow bends outwards, clear of the pack and the torso.
    body.worldToLocal(goal.copy(world)).sub(shoulder.position)
    const d = clamp(
      goal.length(),
      Math.abs(upperLength - lowerLength) + 0.0001,
      upperLength + lowerLength - 0.0001,
    )
    direction.copy(goal).normalize()
    pole.set(s * 0.72, -0.32, -0.54)
    if (toolPitch !== undefined) {
      // Keep the bent elbow behind the grip as the mallet turns over the shoulder.
      shaft
        .set(0, Math.cos(toolPitch), Math.sin(toolPitch))
        .applyQuaternion(inverse.copy(body.quaternion).invert())
      pole.addScaledVector(shaft, -1.25)
    }
    pole.addScaledVector(direction, -pole.dot(direction)).normalize()
    const along = (upperLength * upperLength - lowerLength * lowerLength + d * d) / (2 * d)
    elbowAt
      .copy(direction)
      .multiplyScalar(along)
      .addScaledVector(pole, Math.sqrt(Math.max(0, upperLength * upperLength - along * along)))
    upperRotation.setFromUnitVectors(upperRest, lower.copy(elbowAt).normalize())
    lower
      .copy(direction)
      .multiplyScalar(d)
      .sub(elbowAt)
      .normalize()
      .applyQuaternion(inverse.copy(upperRotation).invert())
    lowerRotation.setFromUnitVectors(lowerRest, lower)
    shoulder.quaternion.slerp(upperRotation, weight)
    elbow.quaternion.slerp(lowerRotation, weight)
  }
  pose(0)
  return { root, body, head, arms, legs, pose, reachArm }
}
