import { bridgeHeight, railPoint, circuit, driveTrain, trainSpeed } from './railway.mjs'
import { M, PI, group, box, plate, oval, cyl, rod, axle, tube, torus, bake, mat } from './model-kit.js'
import { pulse, smooth } from './motion.mjs'

const sides = [-1, 1]
const blue = mat(0x3372bb, 0.41, 0.28),
  scarlet = mat(0xda1101, 0.19, 0.28, { emissive: 0xff1601, emissiveIntensity: 0.28 })
const hot = mat(0xff591c, 0.28, 0.25, { emissive: 0xf12a04, emissiveIntensity: 0.64 })
const clear = mat(0x60dd86, 0.12, 0.23, { emissive: 0x15b846, emissiveIntensity: 0.67 })
const mist = mat(0xedf6fa, 0.09, 0.58, { transparent: true, opacity: 0.48, depthWrite: false })
function spokes(g, x, y, z, r, colour) {
  const wheel = group(g, x, y, z)
  axle(wheel, 0, 0, 0, r, 0.073, M.ink, 'z', 24)
  torus(wheel, 0, 0, -0.043, r * 0.84, 0.021, colour)
  for (let i = 0; i < 3; i++)
    box(wheel, 0, 0, -0.047, r * 1.62, 0.026, 0.019, colour).rotation.z = (i * PI) / 3
  axle(wheel, 0, 0, -0.055, r * 0.28, 0.049, M.brass, 'z', 8)
  return bake(wheel)
}

// Rails, wheel centres and KIP all use the same path samples.
export function crossing(f, a, h) {
  plate(f, 0, -0.271, -1.367, 2.192, 0.53, 1.06, 0.052, M.gun)
  for (const side of sides) {
    box(f, side * 1.029, -0.13, -1.36, 0.168, 0.245, 1.087, M.ceramic)
    for (let j = -2; j <= 2; j++)
      box(f, j * 0.321, 0.005, -1.28 + side * 0.358, 0.204, 0.009, 0.069, M.white)
  }
  const segments = 44
  for (let i = 0; i < segments; i++) {
    const z = -0.86 + ((h + 0.86) * i) / segments,
      next = z + (h + 0.86) / segments,
      y = bridgeHeight(z),
      rise = bridgeHeight(next) - y
    const part = group(f, 0, y + rise * 0.5, (z + next) * 0.5)
    part.rotation.x = -Math.atan2(rise, next - z)
    const len = Math.hypot(next - z, rise)
    box(part, 0, -0.051, 0, 1.84, 0.102, len + 0.006, M.gun)
    for (const s of sides) box(part, s * 0.985, -0.046, 0, 0.224, 0.128, len + 0.007, M.ceramic)
    if (i % 4 === 2) box(part, 0, 0.002, 0, 1.67, 0.007, 0.026, M.steel)
  }
  for (const side of sides) {
    for (const z of [-0.58, -0.036, 1.063, 1.584]) {
      const height = bridgeHeight(z)
      plate(f, side * 0.976, (height - 0.65) / 2, z, 0.254, height + 0.4, 0.146, 0.032, M.gun)
      box(f, side * 1.11, (height - 0.498) / 2, z, 0.018, height + 0.174, 0.067, M.gold)
    }
    box(f, side * 0.99, 0.459, 0.51, 0.184, 0.078, 0.844, M.ink)
    for (let j = -2; j <= 2; j++)
      box(f, side * 1.09, 0.455, 0.51 + j * 0.158, 0.038, 0.067, 0.065, M.gold).rotation.x = -0.42
  }
  // Spaced sleepers, supporting bed and twin steel rails slope together.
  const N = 112
  for (let i = 0; i < N; i++) {
    const d = (circuit * i) / N,
      pt = railPoint(d),
      next = railPoint(d + circuit / N)
    const mid = railPoint(d + (0.5 * circuit) / N)
    const part = group(f, mid.x, mid.y, mid.z)
    part.rotation.order = 'YXZ'
    part.rotation.y = mid.yaw
    part.rotation.z = Math.atan2(next.y - pt.y, circuit / N)
    const ds = circuit / N
    if (Math.abs(mid.x) > 1.07 || mid.z > 0) {
      box(part, 0, -0.105, 0, ds * 1.52, 0.104, 0.68, M.ink)
      if (i % 8 === 0 && Math.abs(mid.x) > 1.15) {
        const y = mid.y - 0.139
        cyl(f, mid.x, (y - 0.596) * 0.5, mid.z, 0.129, 0.179, y + 0.596, M.gun, 10)
        cyl(f, mid.x, -0.581, mid.z, 0.171, 0.213, 0.063, M.steel, 10)
      }
    }
    if (i % 2 === 0) box(part, 0, -0.061, 0, 0.094, 0.053, 0.628, M.brass)
    for (const s of sides)
      box(
        part,
        0,
        -0.016,
        s * 0.191,
        ds * (1.04 + s * 0.22 * (Math.abs(mid.x) > 1.55 ? 1 : 0)),
        0.04,
        0.033,
        M.steel,
      )
  }
  const lamps = []
  for (const s of sides) {
    const post = group(f, s * 1.021, 0, -1.786)
    cyl(post, 0, 0.612, 0, 0.043, 0.062, 1.21, M.steel)
    for (let i = 0; i < 4; i++) cyl(post, 0, 0.085 + 0.161 * i, 0, 0.064, 0.064, 0.074, M.gold)
    for (const b of sides) box(post, 0, 1.361, 0, 0.711, 0.114, 0.072, M.ceramic).rotation.z = b * 0.623
    for (const b of sides)
      box(post, b * 0.232, 1.518, -0.045, 0.157, 0.109, 0.022, M.red).rotation.z = b * 0.623
    axle(post, 0, 0.938, 0, 0.196, 0.168, M.ink, 'z')
    lamps.push(axle(a, s * 1.021, 0.938, -1.786, 0.134, 0.193, hot, 'z'))
  }
  const tram = group(a),
    shell = group(tram)
  tram.scale.setScalar(0.729)

  plate(shell, 0, 0.19, 0, 1.235, 0.151, 0.603, 0.081, M.red)
  plate(shell, -0.31, 0.51, 0, 0.513, 0.644, 0.57, 0.047, blue)
  plate(shell, -0.31, 0.875, 0, 0.646, 0.102, 0.703, 0.084, M.gun)
  axle(shell, 0.211, 0.443, 0, 0.227, 0.59, blue)
  for (const x of [0.043, 0.324, 0.515]) axle(shell, x, 0.443, 0, 0.235, 0.057, M.brass)
  axle(shell, 0.564, 0.443, 0, 0.189, 0.054, M.ink)
  axle(shell, 0.602, 0.443, 0, 0.107, 0.032, M.light)
  cyl(shell, 0.355, 0.713, 0, 0.094, 0.069, 0.202, M.ink)
  cyl(shell, 0.355, 0.811, 0, 0.142, 0.103, 0.099, M.brass)
  for (const s of sides) {
    plate(shell, -0.313, 0.615, s * 0.285, 0.347, 0.276, 0.033, 0.016, M.glass)
    box(shell, -0.32, 0.615, s * 0.308, 0.036, 0.279, 0.019, M.brass)
    box(shell, -0.396, 0.674, s * 0.309, 0.084, 0.032, 0.015, M.cyan)
    box(shell, 0.086, 0.298, s * 0.29, 0.73, 0.035, 0.042, M.brass)
  }
  bake(shell)
  const wheels = []
  for (const s of sides)
    for (const x of [-0.393, 0, 0.394]) {
      const w = spokes(tram, x, 0.133, s * 0.282, 0.137, M.red)
      if (s === 1) w.rotation.y = PI
      wheels.push(w)
    }
  const train = { d: 4.98, v: trainSpeed, stop: null }
  let last
  const wisps = Array.from({ length: 4 }, () => oval(a, 0, 0, 0, 0.08, 0.08, 0.08, mist))
  return (t, p, kick) => {
    const dt = last == null ? 0 : Math.max(0, Math.min(0.12, t - last))
    last = t
    const safe = driveTrain(train, dt, p)
    const pt = railPoint(train.d),
      front = railPoint(train.d + 0.277),
      rear = railPoint(train.d - 0.277)
    tram.position.set(pt.x, pt.y + 0.005, pt.z)
    tram.rotation.set(0, pt.yaw, Math.atan2(front.y - rear.y, 0.554), 'YXZ')
    wheels.forEach((w) => (w.rotation.z = (Math.sign(w.position.z) * train.d) / (0.137 * 0.729)))
    shell.position.y = 0.008 * train.v * Math.sin(t * 16)
    lamps.forEach(
      (light, i) =>
        (light.material = safe
          ? clear
          : kick > 0 || Math.sin(t * 9 + i * Math.PI) > -0.47
            ? hot
            : M.red),
    )
    wisps.forEach((w, i) => {
      const u = (t * 2.13 + i * 0.25) % 1
      w.visible = pt.z < -0.735 && train.v > 0.04
      if (!w.visible) return
      tram.localToWorld(w.position.set(0.355 - 0.684 * u, 0.86 + u * 0.718, 0))
      a.worldToLocal(w.position)
      w.scale.setScalar((0.029 + 0.085 * u) * Math.sin(u * Math.PI))
    })
  }
}

// Heat is visible at the pressure vessel, gauge and sliding ram. Spring return
// seats the hot stamp above the antennae as soon as pressure bleeds away.
function cog(a, x, y, z, n, m) {
  const rotor = group(a, x, y, z),
    r = n * 0.026
  torus(rotor, 0, 0, 0, r - 0.052, 0.053, m)
  for (let i = 0; i < n; i++) {
    const theta = (i * 2 * PI) / n
    box(rotor, r * Math.cos(theta), r * Math.sin(theta), 0, 0.101, 0.079, 0.11, m).rotation.z = theta
    if (i % 3 === 0)
      rod(rotor, [0, 0, 0], [(r - 0.04) * Math.cos(theta), (r - 0.04) * Math.sin(theta), 0], 0.036, m)
  }
  axle(rotor, 0, 0, 0, 0.116, 0.181, M.ink, 'z')
  axle(rotor, 0, 0, 0, 0.065, 0.222, M.brass, 'z', 6)
  axle(rotor, r - 0.09, 0, -0.078, 0.046, 0.072, M.white, 'z')
  return bake(rotor)
}
export function steamPress(f, a) {
  const gearA = cog(a, -1.108, 1.972, -0.302, 12, M.gold)
  const gearB = cog(a, -1.108, 2.752, -0.302, 18, M.steel)
  for (const y of [1.972, 2.752]) axle(f, -1.108, y, 0.029, 0.068, 0.741, M.gun, 'z')
  const hub = group(a, -1.108, 2.752, -0.419)
  box(hub, 0.171, 0, 0, 0.397, 0.085, 0.066, M.orange)
  axle(hub, 0.337, 0, 0, 0.068, 0.117, M.brass, 'z')
  const drive = cyl(a, 0, 0, 0, 0.041, 0.041, 1, M.steel, 10)
  const gauge = group(f, -1.11, 1.22, -0.554)
  for (let i = -4; i <= 4; i++)
    box(
      gauge,
      0.16 * Math.sin(i * 0.29),
      0.16 * Math.cos(i * 0.29),
      -0.414,
      0.019,
      0.05,
      0.014,
      i > 1 ? M.red : i < -1 ? M.teal : M.gun,
    ).rotation.z = -i * 0.29
  const firebox = group(a, -1.11, 0.681, -0.543)
  cyl(firebox, 0, 0, 0, 0.332, 0.332, 0.622, scarlet)

  const window = group(f, -1.11, 0.681, -0.543)
  window.rotation.y = -2.31
  axle(window, 0, 0, 0.345, 0.306, 0.13, M.gun, 'z')
  axle(window, 0, 0, 0.411, 0.261, 0.016, M.ink, 'z')
  torus(window, 0, 0, 0.413, 0.271, 0.018, M.brass)
  const tongues = [-1, 0, 1].map((s) => {
    const tongue = group(a, -1.11, -0.01, -0.543)
    tongue.rotation.y = -2.31
    const flame = group(tongue, s * 0.091, 0.533, 0.44)
    oval(flame, 0, 0.091, 0, 0.082, 0.096, 0.012, hot)
    cyl(flame, 0, 0.195, 0, 0.002, 0.081, 0.203, hot, 9).rotation.z = -s * 0.188
    oval(flame, 0, 0.082, 0.017, 0.051, 0.082, 0.009, M.gold)
    return bake(flame)
  })
  let driveAngle = 0,
    last

  for (const s of sides) {
    cyl(f, s * 0.979, 1.646, 0.364, 0.071, 0.081, 3.286, M.steel)
    plate(f, s * 0.979, 0.167, 0.364, 0.34, 0.326, 0.437, 0.059, M.gun)
    for (const y of [0.349, 2.875, 3.18]) cyl(f, s * 0.979, y, 0.364, 0.123, 0.123, 0.096, M.brass)
  }
  plate(f, 0, 3.24, 0.364, 2.31, 0.264, 0.639, 0.1, M.ceramic)
  for (let i = -3; i <= 3; i++)
    box(f, i * 0.246, 3.247, 0.036, 0.141, 0.155, 0.019, M.orange).rotation.z = 0.37
  const tank = group(f, -1.11, 0, -0.543)
  cyl(tank, 0, 0.733, 0, 0.327, 0.327, 1.257, M.brass)
  for (const y of [0.126, 0.372, 0.988, 1.297]) torus(tank, 0, y, 0, 0.326, 0.041, M.ink, 'y')
  oval(tank, 0, 1.343, 0, 0.33, 0.186, 0.33, M.steel)
  tube(
    tank,
    [
      [0, 1.4, 0],
      [0, 1.736, 0],
      [0, 1.948, 0.364],
      [0, 2.06, 0.905],
      [0, 3.2, 0.905],
    ],
    0.051,
    M.brass,
  )
  axle(tank, 0, 1.234, -0.31, 0.247, 0.156, M.gun, 'z')
  axle(tank, 0, 1.234, -0.395, 0.204, 0.021, M.white, 'z')
  const needle = group(a, -1.11, 1.234, -0.96)
  box(needle, 0, 0.074, 0, 0.024, 0.189, 0.026, M.red)
  const coils = group(a, -1.11, 0.675, -0.543)
  for (let i = -2; i <= 2; i++) torus(coils, 0, i * 0.102, 0, 0.337, 0.035, hot, 'y')
  bake(coils)
  const stamp = group(a, 0, 0, 0.364)
  plate(stamp, 0, 0.136, 0, 1.833, 0.258, 0.678, 0.07, M.gun)
  plate(stamp, 0, 0.255, 0, 2.217, 0.175, 0.517, 0.043, M.orange)
  for (const s of sides) cyl(stamp, s * 0.979, 0.278, 0, 0.138, 0.138, 0.277, M.ink)
  bake(stamp)
  const rodCore = cyl(a, 0, 1, 0.364, 0.128, 0.128, 1, M.steel)
  const spring = group(a, 0, 0, 0.364)
  for (const s of sides)
    tube(
      spring,
      Array.from({ length: 73 }, (_, i) => [
        s * 0.979 + 0.121 * Math.cos((i * PI) / 6),
        i / 72,
        0.121 * Math.sin((i * PI) / 6),
      ]),
      0.019,
      M.brass,
      106,
    )
  bake(spring)

  axle(stamp, -1.108, 0.229, -0.402, 0.073, 0.957, M.gun, 'z')
  const plume = Array.from({ length: 4 }, () => oval(a, 0, 0, 0, 0.1, 0.1, 0.1, mist))
  return (t, p, kick) => {
    const chill = smooth(0.149, 0.483, p)
    driveAngle += (last == null ? 0 : Math.min(t - last, 0.13)) * (1 - chill) * 4.72
    last = t
    gearB.rotation.z = hub.rotation.z = driveAngle
    gearA.rotation.z = -driveAngle * 1.5
    firebox.children[0].material = chill < 0.51 ? scarlet : chill < 0.76 ? M.orange : M.cyan
    const press = 0.5 + 0.5 * Math.sin(driveAngle)

    const y = 0.04 + (1 - chill) * 1.19 * press + 2.56 * chill
    stamp.position.y = y
    const hx = 0.337 * Math.cos(driveAngle),
      hy = 2.752 + 0.337 * Math.sin(driveAngle)
    const bottom = y + 0.229
    drive.position.set(-1.108 + hx / 2, (hy + bottom) / 2, -0.474)
    drive.rotation.z = -Math.atan2(hx, hy - bottom)
    drive.scale.y = Math.hypot(hx, hy - bottom)
    tongues.forEach((flame, i) => {
      flame.visible = chill < 0.99
      flame.scale.y = (1 - chill) * ((i === 1 ? 1.22 : 0.79) + 0.124 * Math.sin(13 * t + 7 * i))
      flame.rotation.z = 0.105 * Math.sin(t * 17 + i)
    })
    rodCore.position.y = (y + 0.32 + 3.121) / 2
    rodCore.scale.y = 3.121 - y - 0.32
    spring.position.y = y + 0.389
    spring.scale.y = 3.11 - y - 0.389
    needle.rotation.z = (chill - 0.5) * 2.39 + 0.093 * Math.sin(14 * t) + kick * 0.5
    for (const part of coils.children)
      part.material = chill > 0.65 ? M.cyan : chill > 0.34 ? M.gold : hot
    plume.forEach((o, i) => {
      const u = (t * 1.49 + i * 0.25) % 1
      o.visible = chill < 1
      o.position.set(-1.18 - 0.12 * Math.sin(u * 3), 1.48 + u * (0.88 + kick), -0.6 + u * 0.26)
      o.scale.setScalar((1 - chill) * (0.052 + 0.133 * u) * Math.sin(PI * u))
    })
  }
}

// The last domino tips the latch. A ball rolls across the lane into the pins,
// then settles in the catch tray. Nothing has to lift out of the path.
export function bowling(f, a, h) {
  const lane = group(f, 0, 0, h - 0.226)
  plate(lane, 0.433, 0.042, 0, 2.627, 0.098, 0.467, 0.067, M.brass)
  plate(lane, 1.63, -0.023, 0, 1.18, 0.18, 1.334, 0.07, M.gun)
  box(lane, 2.185, 0.142, 0, 0.082, 0.321, 1.31, M.brass)
  for (const s of sides) box(lane, 0.01, 0.104, s * 0.232, 1.58, 0.069, 0.049, M.gun)
  // The angled kicker converts the last tile's forward motion into a sideways push.
  const kicker = group(a, -0.822, 0.093, h - 0.468)
  axle(kicker, 0, 0.144, 0, 0.059, 0.281, M.gun, 'y')
  plate(kicker, 0.073, 0.176, 0.168, 0.148, 0.217, 0.438, 0.041, M.orange).rotation.y = 0.367
  bake(kicker)
  const ball = group(a, -0.434, 0.352, h - 0.226)
  oval(ball, 0, 0, 0, 0.26, 0.26, 0.26, M.red)
  for (const z of [-0.093, 0.088]) torus(ball, 0, 0, z, 0.247, 0.015, M.white)
  for (const x of [-0.064, 0.063]) oval(ball, x, 0.049, -0.243, 0.027, 0.026, 0.012, M.gun)
  bake(ball)
  const pins = [0.181, 0.551, 0.92].map((x, i) => {
    const pivot = group(a, x, 0.097, h - 0.226)
    oval(pivot, 0, 0.212, 0, 0.149, 0.213, 0.143, M.white)
    cyl(pivot, 0, 0.407, 0, 0.062, 0.092, 0.227, M.white)
    cyl(pivot, 0, 0.465, 0, 0.078, 0.083, 0.06, M.red)
    oval(pivot, 0, 0.553, 0, 0.094, 0.11, 0.093, M.ceramic)
    return pivot
  })
  pins.forEach(bake)
  return (t, p, kick) => {
    const roll = smooth(0.538, 0.767, p)
    kicker.rotation.y = 0.471 * pulse(0.508, 0.563, 0.588, 0.694, p)
    ball.position.x = -0.434 + 1.626 * roll
    ball.rotation.z = -6.25 * roll + kick * 0.34
    pins.forEach((o, i) => {
      const u = smooth(0.588 + i * 0.039, 0.715 + i * 0.039, p)
      o.rotation.z = -1.49 * u + 0.13 * kick
      o.position.x = 0.181 + 0.37 * i + (1.26 - 0.37 * i) * u
      o.position.z = h - 0.226 + 0.406 * (i - 1) * u
      o.position.y = 0.097 + 0.32 * Math.sin(PI * u) + 0.111 * u
    })
  }
}
