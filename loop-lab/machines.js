import { M, PI, group, box, plate, oval, cyl, rod, axle, tube, torus, bake, mat } from './model-kit.js'
import { pulse, smooth, trolleyRide, actionAt, approach } from './motion.mjs'

const sides = [-1, 1]
const blue = mat(0x3372bb, 0.41, 0.28),
  green = mat(0x56b876, 0.28, 0.38),
  rose = mat(0xf08687, 0.27, 0.38)
const hot = mat(0xff591c, 0.28, 0.25, { emissive: 0xf12a04, emissiveIntensity: 0.64 })
const clear = mat(0x60dd86, 0.12, 0.23, { emissive: 0x15b846, emissiveIntensity: 0.67 })
const mist = mat(0xedf6fa, 0.09, 0.58, { transparent: true, opacity: 0.48, depthWrite: false })
const wing = mat(0xbdeff7, 0.25, 0.19, { transparent: true, opacity: 0.62, depthWrite: false })
function spokes(g, x, y, z, r, colour) {
  const wheel = group(g, x, y, z)
  axle(wheel, 0, 0, 0, r, 0.073, M.ink, 'z', 24)
  torus(wheel, 0, 0, -0.043, r * 0.84, 0.021, colour)
  for (let i = 0; i < 3; i++)
    box(wheel, 0, 0, -0.047, r * 1.62, 0.026, 0.019, colour).rotation.z = (i * PI) / 3
  axle(wheel, 0, 0, -0.055, r * 0.28, 0.049, M.brass, 'z', 8)
  return bake(wheel)
}

// The reversing shuttle must come to rest in the siding before the walk signal changes.
export function crossing(f, a) {
  for (let i = -6; i <= 6; i++) box(f, i * 0.313, 0.01, 0.104, 0.115, 0.021, 0.74, M.brass)
  for (const s of sides) {
    plate(f, s * 1.668, -0.091, 0.102, 1.135, 0.21, 0.914, 0.072, M.gun)
    box(f, 0, 0.038, 0.104 + s * 0.24, 4.336, 0.058, 0.058, M.steel)
    for (const z of [-0.12, 0.32]) {
      box(f, s * 2.152, 0.129, z, 0.122, 0.219, 0.141, M.rubber)
      box(f, s * 2.152, 0.248, z, 0.144, 0.049, 0.146, M.orange)
    }
    for (let j = 0; j < 5; j++)
      box(f, (j - 2) * 0.298, 0.012, 0.104 + s * 0.54, 0.172, 0.021, 0.107, M.white)
  }
  const mast = group(f, -1.057, 0, -0.537)
  cyl(mast, 0, 0.789, 0, 0.048, 0.066, 1.57, M.gun)
  plate(mast, 0, 0.991, 0, 0.398, 1.162, 0.199, 0.083, M.ink)
  const colours = [hot, clear, M.cyan]
  const lenses = colours.map((color, i) => {
    const y = 0.659 + i * 0.332
    axle(mast, 0, y, -0.101, 0.146, 0.089, color, 'z')
    axle(mast, 0, y, 0.101, 0.128, 0.034, color, 'z')
    return axle(a, -1.057, y, -0.689, 0.099, 0.028, M.glass, 'z')
  })
  for (const s of sides) box(mast, 0, 1.796, 0, 0.717, 0.085, 0.073, M.orange).rotation.z = s * 0.58
  const post = group(f, 1.04, 0, -0.505)
  cyl(post, 0, 0.495, 0, 0.055, 0.069, 0.95, M.gun)
  axle(post, 0, 1.039, 0, 0.204, 0.213, M.ink, 'z')
  const light = axle(a, 1.04, 1.039, -0.505, 0.158, 0.237, hot, 'z')
  const tram = group(a, 0, 0.068, 0.104),
    shell = group(tram)
  tram.rotation.y = PI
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
  return (t, p, kick) => {
    const stop = smooth(0.34, 0.577, p)
    tram.position.x =
      (1 - stop) * (0.99 * Math.sin(3.5 * t) + 0.133 * kick * Math.sin(39 * t)) - 1.464 * stop
    wheels.forEach((w) => (w.rotation.z = (-Math.sign(w.position.z) * tram.position.x) / 0.137))
    shell.position.y = (1 - stop) * 0.014 * Math.sin(19 * t)
    lenses.forEach((l, i) => {
      l.material = kick > 0.1 ? hot : p > 0.177 + i * 0.077 ? colours[i] : M.glass
    })
    light.material = stop === 1 ? clear : hot
  }
}

// Heat is visible at the pressure vessel, gauge and sliding ram. Spring return
// seats the hot stamp above the antennae as soon as pressure bleeds away.
export function steamPress(f, a) {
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

  const plume = Array.from({ length: 4 }, () => oval(a, 0, 0, 0, 0.1, 0.1, 0.1, mist))
  return (t, p, kick) => {
    const chill = smooth(0.149, 0.483, p)
    const press = smooth(0.09, 0.79, 0.5 + 0.5 * Math.sin(t * 4.57))
    const y = 0.04 + (1 - chill) * 1.19 * press + 2.56 * chill
    stamp.position.y = y
    rodCore.position.y = (y + 0.32 + 3.121) / 2
    rodCore.scale.y = 3.121 - y - 0.32
    spring.position.y = y + 0.389
    spring.scale.y = 3.11 - y - 0.389
    needle.rotation.z = (chill - 0.5) * 2.39 + 0.093 * Math.sin(14 * t) + kick * 0.5
    for (const part of coils.children) part.material = chill > 0.53 ? M.cyan : hot
    plume.forEach((o, i) => {
      const u = (t * 1.49 + i * 0.25) % 1
      o.visible = chill < 1
      o.position.set(-1.18 - 0.12 * Math.sin(u * 3), 1.48 + u * (0.88 + kick), -0.6 + u * 0.26)
      o.scale.setScalar((1 - chill) * (0.052 + 0.133 * u) * Math.sin(PI * u))
    })
  }
}

export function trolley(f, a, h) {
  // Two narrow rails hang over the open service pit. The cable terminates at
  // a lug on the trolley and shortens by exactly the distance it travels.
  for (const s of sides) {
    box(f, s * 0.527, -0.204, 0, 0.092, 0.101, h * 2, M.steel)
    box(f, s * 0.527, -0.269, 0, 0.132, 0.033, h * 2, M.brass)
    for (const z of [-h + 0.086, h - 0.086])
      plate(f, s * 0.53, -0.211, z, 0.292, 0.244, 0.167, 0.051, M.gun)
  }
  const car = group(a),
    deck = group(car)
  plate(deck, 0, -0.024, 0, 1.626, 0.179, 1.116, 0.136, M.orange)
  plate(deck, 0, 0.057, 0, 1.474, 0.065, 1.015, 0.12, M.gun)
  for (let i = -3; i <= 3; i++) box(deck, 0, 0.091, i * 0.117, 1.256, 0.008, 0.036, M.pearl)
  for (const s of sides) {
    for (const z of [-0.35, 0.35]) {
      axle(deck, s * 0.525, -0.074, z, 0.09, 0.112, M.rubber)
      cyl(deck, s * 0.745, 0.268, z, 0.029, 0.041, 0.402, M.steel)
    }
    axle(deck, s * 0.745, 0.48, 0, 0.039, 0.79, M.brass, 'z')
  }
  box(deck, -0.766, 0.04, 0.451, 0.287, 0.115, 0.124, M.brass)
  bake(deck)
  plate(f, -1.281, -0.105, h - 0.353, 0.953, 0.247, 0.768, 0.062, M.steel)
  const mast = group(f, -1.497, 0, h - 0.226)
  plate(mast, 0, 0.21, 0, 0.397, 0.493, 0.383, 0.07, M.gun)
  cyl(mast, 0, 0.87, 0, 0.084, 0.107, 1.453, M.brass)
  axle(mast, 0, 1.526, -0.128, 0.19, 0.367, M.gun, 'z')
  for (const x of [-0.099, 0.099]) rod(mast, [x, 0.243, -0.21], [x, 1.583, -0.21], 0.018, M.rubber)
  const rotor = group(a, -1.497, 1.526, h - 0.55)
  for (let i = 0; i < 7; i++) {
    const blade = group(rotor)
    blade.rotation.z = (i * 2 * PI) / 7
    rod(blade, [0, 0.07, 0], [0, 0.669, 0], 0.024, M.brass)
    plate(blade, 0.075, 0.476, 0, 0.217, 0.426, 0.07, 0.028, i % 2 ? M.teal : M.white).rotation.y = 0.47
  }
  axle(rotor, 0, 0, 0, 0.13, 0.154, M.orange, 'z')
  bake(rotor)
  const wheel = spokes(a, -1.497, 0.243, h - 0.494, 0.202, M.gold)
  axle(f, -1.149, 0.163, h - 0.155, 0.107, 0.678, M.brass)
  rod(f, [-1.497, 0.243, h - 0.494], [-1.497, 0.243, h - 0.155], 0.051, M.steel)
  const rope = box(a, -0.879, 0.063, 0, 0.029, 0.029, 1, M.brass)
  return (t, p, kick) => {
    const { cart, wind } = trolleyRide(p)
    car.position.z = cart
    rotor.rotation.z = -10 * PI * wind + 9 * kick
    wheel.rotation.z = wind * PI * 2.75
    const dock = h - 0.155,
      end = cart + 0.438
    rope.position.z = (dock + end) / 2
    rope.scale.z = dock - end
  }
}

function makeRabbit(parent) {
  const root = group(parent),
    body = group(root)
  oval(body, 0, 0.428, 0.046, 0.384, 0.423, 0.41, M.pearl)
  oval(body, 0, 0.412, -0.196, 0.322, 0.347, 0.276, M.white)
  oval(body, 0, 0.466, 0.451, 0.165, 0.165, 0.165, M.ceramic)
  for (const s of sides) {
    oval(body, s * 0.26, 0.177, 0.093, 0.194, 0.178, 0.269, M.white)
    oval(body, s * 0.284, 0.278, -0.182, 0.094, 0.167, 0.118, M.pearl)
    oval(body, s * 0.29, 0.089, -0.294, 0.122, 0.088, 0.179, M.white)
    axle(body, s * 0.429, 0.209, 0.1, 0.071, 0.028, M.brass)
  }
  bake(body)
  const neck = group(root, 0, 0.716, -0.105),
    head = group(neck, 0, 0.158, -0.11)
  oval(head, 0, 0, 0, 0.45, 0.372, 0.384, M.white)
  oval(head, 0, 0.025, -0.18, 0.418, 0.286, 0.27, M.glass)
  for (const s of sides) {
    oval(head, s * 0.177, 0.062, -0.431, 0.059, 0.092, 0.027, M.cyan)
    oval(head, s * 0.177 - 0.01, 0.095, -0.455, 0.017, 0.023, 0.017, M.ceramic)
    oval(head, s * 0.098, -0.104, -0.439, 0.106, 0.074, 0.049, M.white)
    axle(head, s * 0.425, 0, 0.021, 0.116, 0.078, M.gun)
    axle(head, s * 0.468, 0, 0.021, 0.082, 0.03, rose)
    for (const q of [-1, 1])
      rod(head, [s * 0.109, -0.095, -0.453], [s * 0.361, -0.082 + q * 0.056, -0.453], 0.009, M.steel)
  }
  oval(head, 0, -0.053, -0.498, 0.053, 0.039, 0.032, rose)
  bake(head)
  const ears = sides.map((s) => {
    const ear = group(neck, s * 0.186, 0.394, -0.107)
    oval(ear, 0, 0.256, 0, 0.116, 0.36, 0.093, M.ceramic)
    oval(ear, 0, 0.285, -0.047, 0.069, 0.272, 0.057, rose)
    return bake(ear)
  })
  return { root, neck, ears }
}

export function bunny(f, a) {
  const { root, neck, ears } = makeRabbit(a)
  // The planter and landing share a shelf, flush with the white kerb.
  plate(f, -1.363, -0.117, -0.134, 0.862, 0.283, 1.925, 0.082, M.gun)
  plate(f, -1.433, 0.024, 0.194, 0.682, 0.041, 1.126, 0.065, M.teal)
  for (let i = -2; i <= 2; i++) box(f, -1.431, 0.046, 0.191 + i * 0.19, 0.518, 0.007, 0.033, M.pearl)
  for (const z of [-0.848, 0.631]) cyl(f, -1.697, 0.04, z, 0.046, 0.046, 0.033, M.brass, 8)
  plate(f, -1.143, 0.14, -0.689, 0.656, 0.396, 0.624, 0.088, M.teal)
  plate(f, -1.143, 0.345, -0.689, 0.729, 0.087, 0.674, 0.075, M.brass)
  plate(f, -1.143, 0.39, -0.689, 0.613, 0.038, 0.55, 0.069, M.rubber)
  // The orange carrot silhouette on the planter is visible before casting.
  cyl(f, -1.143, 0.183, -1.011, 0.082, 0.009, 0.186, M.orange, 8)
  for (const s of sides)
    oval(f, -1.143 + s * 0.039, 0.286, -1.013, 0.031, 0.055, 0.024, green).rotation.z = -s * 0.66
  const food = group(a, -1.143, 0.379, -0.689)
  cyl(food, 0, 0.176, 0, 0.136, 0.018, 0.351, M.orange, 10)
  oval(food, 0, 0.343, 0, 0.133, 0.063, 0.137, M.orange)
  for (let i = -1; i <= 1; i++)
    oval(food, i * 0.069, 0.496, 0, 0.064, 0.171, 0.051, green).rotation.z = -i * 0.53
  bake(food)
  const hops = [0.318, 0.457, 0.603]
  return (t, p, kick) => {
    const grow = smooth(0.166, 0.326, p),
      munch = smooth(0.675, 0.918, p)
    food.visible = grow > 0
    food.scale.setScalar(grow * (1 - 0.49 * munch))
    const u = smooth(hops[0], hops[1], p),
      v = smooth(hops[1], hops[2], p),
      hop = Math.sin(PI * u) + Math.sin(PI * v)
    const turn = smooth(0.246, 0.354, p),
      look = turn - smooth(0.493, 0.65, p)
    root.position.set(
      -0.561 * (u + v),
      0.006 + 0.044 * v + 0.338 * hop + 0.177 * kick,
      0.112 + 0.054 * hop,
    )
    root.rotation.y = 0.95 * look
    neck.rotation.x = 0.061 * Math.sin(t * 3) - 0.17 * hop - 0.61 * v + 0.094 * v * Math.sin(t * 12)
    neck.rotation.y = 0.21 * (1 - turn) + 0.23 * look + 0.48 * kick * Math.sin(t * 27)
    ears.forEach((ear, i) => {
      ear.rotation.z = sides[i] * (0.195 + 0.181 * hop + 0.061 * Math.sin(t * 3.4 + i))
      ear.rotation.x = 0.217 + 0.13 * Math.sin(t * 4 + i) + 0.51 * hop + 0.63 * kick
    })
  }
}

export function bees(f, a, h) {
  plate(f, 1.385, -0.106, 0.326, 1.145, 0.265, 1.029, 0.091, M.gun)
  plate(f, 1.572, 0.021, 0.326, 0.782, 0.068, 0.765, 0.12, M.brass)
  const hive = group(f, 1.572, 0.054, 0.326)
  for (let i = 0; i < 5; i++) {
    const r = 0.344 - 0.015 * (i - 1) ** 2
    cyl(hive, 0, 0.131 + i * 0.185, 0, r, r + 0.037, 0.197, M.gold, 16)
    torus(hive, 0, 0.071 + i * 0.185, 0, r + 0.019, 0.027, M.brass, 'y')
  }
  axle(hive, 0, 0.321, -0.349, 0.139, 0.103, M.ink, 'z')
  for (const s of sides)
    for (let j = -2; j <= 2; j++)
      cyl(f, s * 0.761, 0.018, j * 0.437, 0.123, 0.123, 0.036, j % 2 ? M.brass : M.gold, 6)
  const swarm = Array.from({ length: 8 }, (_, i) => {
    const bee = group(a)
    oval(bee, 0, 0, 0, 0.115, 0.112, 0.187, M.gold)
    for (const z of [-0.055, 0.066]) axle(bee, 0, 0, z, 0.111, 0.049, M.ink, 'z', 12)
    oval(bee, 0, 0.012, -0.151, 0.107, 0.096, 0.081, M.dark)
    for (const s of sides) {
      oval(bee, s * 0.049, 0.026, -0.223, 0.026, 0.031, 0.016, M.cyan)
      oval(bee, s * 0.091, 0.105, 0.024, 0.079, 0.037, 0.132, wing).rotation.z = s * 0.49
    }
    return bake(bee)
  })
  return (t, p, kick) => {
    const pose = actionAt('bubble', p)
    const z = (pose.travel * 2 - 1) * (h + approach)
    const shell = pulse(0.065, 0.251, 0.786, 0.927, p)
    swarm.forEach((bee, i) => {
      const u = i * 2.4 + t * (1.78 + (i % 3) * 0.306),
        v = i * 1.96 + t * 3.39
      const x = 0.797 * Math.cos(u),
        y = 1.45 + 0.511 * Math.sin(v) + 0.25 * Math.sin(u),
        d = 0.87 * Math.sin(u) - kick * 0.82
      const dy = y - pose.lift - 1.17
      const dist = Math.hypot(x, dy, d - z)
      const repel =
        Math.max(0, (1.562 + 0.072 * Math.sin(t * 12 + i)) * shell - dist) / Math.max(0.001, dist)
      bee.position.set(x + x * repel, Math.max(0.195, y + dy * repel), d + (d - z) * repel)
      bee.rotation.set(0.23 * Math.sin(v), -u + 0.34 * repel, 0.38 * Math.sin(23 * t + i), 'YXZ')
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
