import {
  T,
  M,
  PI,
  mat,
  group,
  box,
  cyl,
  plate,
  torus,
  axle,
  oval,
  tube,
  rod,
  bake,
} from './model-kit.js'
import { pulse, smooth, clamp, castPose } from './motion.mjs'
const sides = [-1, 1],
  sun = mat(0xffbc1c, 0.05, 0.46),
  bark = mat(0x7e4327, 0, 0.76),
  green = mat(0x62983c, 0, 0.69),
  lime = mat(0x99bc3f, 0, 0.68)
const drop = mat(0x39adfc, 0.14, 0.18, { transparent: true, opacity: 0.78, depthWrite: false })
const chocolate = mat(0xa36439, 0, 0.96),
  cream = mat(0xffe1a8, 0, 0.85),
  grape = mat(0x64568f, 0.16, 0.53)
const turn = (p) => smooth(0.171, 0.466, p)
const phase = (p, a, b) => clamp((p - a) / (b - a))
function bay(f, s, z = 0) {
  plate(f, s * 1.478, -0.134, z, 1.232, 0.262, 1.739, 0.137, M.gun)
  for (const n of sides) box(f, s * 1.53, 0.015, z + n * 0.779, 1.109, 0.063, 0.051, M.gold)
}
function screw(f, a) {
  bay(f, -1)
  // Tighten the retaining screw of the large, crooked wheel.
  const cart = group(a),
    chassis = group(cart)
  plate(chassis, 0, 0.482, -0.03, 1.261, 0.225, 0.657, 0.073, M.orange)
  plate(chassis, 0.04, 0.924, 0.014, 1.134, 0.748, 0.607, 0.087, M.teal)
  plate(chassis, 0.04, 1.345, 0.014, 1.177, 0.14, 0.671, 0.073, M.white)
  const hubs = []
  for (const s of sides)
    for (const x of [-0.466, 0.466]) {
      axle(chassis, x, 0.241, s * 0.271, 0.238, 0.149, M.rubber, 'z')
      const hub = group(cart, x, 0.241, s * 0.358)
      axle(hub, 0, 0, 0, 0.122, 0.053, M.gold, 'z')
      for (let i = 0; i < 3; i++)
        box(hub, 0, 0, s * 0.031, 0.19, 0.026, 0.019, M.gun).rotation.z = (i * PI) / 3
      hubs.push(bake(hub))
    }
  for (let i = 0; i < 3; i++) box(chassis, 0.335, 0.801 + 0.119 * i, -0.304, 0.266, 0.044, 0.035, M.gun)
  bake(chassis)
  const wheel = group(cart, -0.38, 1, -0.394)
  torus(wheel, 0, 0, 0, 0.392, 0.083, M.rubber)
  for (let i = 0; i < 6; i++) box(wheel, 0, 0, 0, 0.785, 0.049, 0.054, M.steel).rotation.z = (i * PI) / 6
  axle(wheel, 0, 0, 0, 0.223, 0.16, M.orange, 'z')
  bake(wheel)
  const bolt = group(cart, -0.38, 1, -0.612)
  axle(bolt, 0, 0, 0.121, 0.086, 0.28, M.steel, 'z')
  for (let i = 0; i < 7; i++) torus(bolt, 0, 0, 0.034 * i, 0.088, 0.012, M.gun)
  axle(bolt, 0, 0, 0, 0.183, 0.093, M.brass, 'z', 8)
  axle(bolt, 0, 0, -0.044, 0.156, 0.024, M.ceramic, 'z')
  for (let i = 0; i < 2; i++)
    box(bolt, 0, 0, -0.061, 0.241, 0.061, 0.012, M.ink).rotation.z = (i * PI) / 2
  bake(bolt)
  return (t, p, k) => {
    const u = turn(p),
      v = smooth(0.502, 0.694, p)
    wheel.rotation.y = (1 - u) * (0.19 + 0.16 * Math.sin(7 * t)) + k * 0.26
    wheel.rotation.x = (1 - u) * 0.177 * Math.cos(7 * t)
    bolt.rotation.z = 4 * PI * u
    bolt.position.z = -0.612 + 0.096 * u
    cart.position.x = -1.382 * v
    for (const o of hubs) o.rotation.z = -cart.position.x / 0.238
  }
}
function sunflower(f, a) {
  const x = -0.971,
    z = -0.44
  cyl(f, x, 0.231, z, 0.397, 0.288, 0.461, matClay)
  cyl(f, x, 0.429, z, 0.442, 0.42, 0.113, matClay)
  torus(f, x, 0.39, z, 0.412, 0.023, M.brass, 'y')
  const soil = cyl(a, x, 0.489, z, 0.393, 0.388, 0.022, bark)
  const stem = group(a, x, 0.507, z + 0.194)
  stem.rotation.order = 'YXZ'
  stem.rotation.y = -0.549
  cyl(stem, 0, 0.659, 0, 0.039, 0.063, 1.317, green)
  for (const s of sides)
    oval(stem, 0.195 * s, 0.631 + 0.133 * s, 0, 0.316, 0.113, 0.082, lime).rotation.z = s * 0.473
  const face = group(stem, 0, 1.342, 0)
  const petals = Array.from({ length: 16 }, (_, i) => {
    const g = group(face)
    g.rotation.z = (i * PI) / 8
    const petal = group(g, 0, 0.135, 0)
    oval(petal, 0, 0.142, 0, 0.085, 0.214, 0.069, i % 2 ? sun : M.gold)
    return petal
  })
  oval(face, 0, 0, -0.042, 0.236, 0.236, 0.121, bark)
  for (let i = 0; i < 24; i++) {
    const r = 0.189 * Math.sqrt(i / 24)
    oval(
      face,
      r * Math.sin(i * 2.4),
      r * Math.cos(i * 2.4),
      -0.164 + r * r * 1.64,
      0.019,
      0.019,
      0.019,
      M.gold,
    )
  }
  const stream = Array.from({ length: 19 }, () => oval(a, 0, 0, 0, 0.029, 0.049, 0.031, drop))
  return (t, p, k) => {
    const u = smooth(0.227, 0.554, p)
    stem.rotation.z = -1.372 * (1 - u) + 0.038 * Math.sin(3 * t) + k * 0.24
    face.rotation.x = -0.74 * (1 - u) - 0.12
    face.rotation.y = 0.52 + 0.914 * u
    petals.forEach((o, i) => (o.rotation.x = -(1 - u) * 1.081 + 0.084 * Math.cos(t * 4 + i)))
    soil.material = p > 0.253 ? M.rubber : bark
    stream.forEach((o, i) => {
      const v = (i * 0.372 + t * 3.26) % 1
      o.visible = p > 0.183 && p < 0.443 + 0.069 * v
      o.position.set(
        -0.767 - 0.196 * v + 0.082 * Math.sin(i * 3.1) * v,
        1.07 - 0.57 * v * v,
        -0.34 + 0.083 * v + 0.114 * Math.cos(i) * v,
      )
    })
  }
}
const matClay = mat(0xcc562c, 0.08, 0.56)
function chain(f, a) {
  const lock = group(a, -0.36, 1, -0.56)
  plate(lock, 0, 0, 0, 0.651, 0.53, 0.231, 0.081, M.gold)
  for (const s of sides) box(lock, 0, s * 0.196, -0.121, 0.589, 0.032, 0.021, M.brass)
  const shackle = group(lock)
  tube(
    shackle,
    [
      [-0.187, 0.152, 0],
      [-0.187, 0.47, 0],
      [0, 0.59, 0],
      [0.187, 0.47, 0],
      [0.187, 0.152, 0],
    ],
    0.048,
    M.steel,
  )
  const barrel = group(lock, 0, 0, -0.135)
  axle(barrel, 0, 0, 0, 0.168, 0.046, M.brass, 'z')
  axle(barrel, 0, 0.037, -0.027, 0.068, 0.012, M.ink, 'z')
  box(barrel, 0, -0.041, -0.029, 0.061, 0.129, 0.013, M.ink)
  const chains = sides.map((s) => {
    cyl(f, s * 0.992, 0.551, -0.56, 0.073, 0.116, 1.094, M.steel)
    oval(f, s * 0.992, 1.112, -0.56, 0.131, 0.131, 0.131, M.gold)
    const n = s < 0 ? 3 : 8,
      g = group(a, s * 0.959, 1, -0.56)
    for (let j = 0; j < n; j++) {
      let o = torus(g, -s * (j + 0.5) * 0.137, 0, 0, 0.079, 0.023, M.gun)
      o.scale.x = 1.36
      o.rotation.x = j % 2 ? 1.13 : 0.13
    }
    return bake(g)
  })
  return (t, p, k) => {
    const u = smooth(0.478, 0.616, p)
    barrel.rotation.z = turn(p) * 1.62
    shackle.position.y = smooth(0.447, 0.491, p) * 0.196
    shackle.rotation.y = smooth(0.457, 0.544, p) * 0.72
    lock.position.set(-0.36 - 0.582 * u, 1 - 0.66 * u + 0.084 * Math.sin(PI * u), -0.56 - 0.108 * u)
    lock.rotation.z = -0.63 * u + k * 0.407
    chains.forEach((o, i) => {
      o.rotation.z = sides[i] * (1.53 * u + 0.186 * Math.sin(PI * u * 2) * u) + 0.091 * k
      o.rotation.y = i ? 0.43 * u : 0
      o.rotation.x = i ? 0.43 * u : 0
    })
  }
}
function leaves(f, a) {
  bay(f, -1)
  const pile = Array.from({ length: 35 }, (_, i) => {
    const g = group(a)
    const m = [sun, M.orange, M.red, bark, lime][i % 5]
    for (let j = -1; j <= 1; j++)
      oval(g, 0.048 * j, 0, 0.055, 0.077, 0.018, 0.147, m).rotation.y = 0.7 * j
    rod(g, [0, 0.012, -0.164], [0, 0.012, 0.136], 0.009, bark, 0.004)
    return bake(g)
  })
  return (t, p, k) =>
    pile.forEach((o, i) => {
      const x = 0.721 * Math.sin(i * 14.13),
        z = -0.971 + 1.791 * ((i * 0.6283) % 1)
      const u = smooth(0.206 + 0.106 * (i % 2) - x * 0.044, 0.419 + 0.113 * (i % 2) - x * 0.033, p)
      const lift = Math.sin(PI * u)
      o.position.set(
        x * (1 - u) - (1.482 + 0.322 * Math.cos(i)) * u,
        0.042 + 0.042 * (i % 4) + lift * (0.159 + (0.579 * (i % 5)) / 4) + 0.211 * k,
        z * (1 - 0.44 * u) + 0.223 * lift,
      )
      o.rotation.set(0.072 * Math.sin(t * 4 + i) + lift * i * 0.21, i * 0.729 + u * 4, lift * 3 + k)
    })
}
function drawbridge(f, a) {
  const h = 1.36
  plate(f, 0, -0.254, -1.144, 2.2, 0.502, 0.44, 0.046, M.gun)
  plate(f, 0, -0.254, 1.193, 2.2, 0.502, 0.352, 0.046, M.gun)
  plate(f, 0, -0.494, 0, 2.164, 0.08, 2.31, 0.127, M.teal)
  const span = group(a, 0, -0.023, 1.029)
  for (let i = 0; i < 9; i++)
    plate(span, 0, -0.031, -0.108 - 0.217 * i, 1.793, 0.122, 0.206, 0.028, i % 2 ? M.pearl : M.white)
  for (const s of sides) {
    box(span, s * 0.931, -0.036, -0.979, 0.113, 0.177, 1.947, M.orange)
    cyl(f, s * 0.94, 1.11, 1.085, 0.067, 0.101, 2.225, M.gun)
    axle(f, s * 0.94, 2.171, 1.085, 0.129, 0.125, M.gold)
  }
  bake(span)
  const cables = sides.map(() => cyl(a, 0, 0, 0, 0.022, 0.022, 1, M.ink, 8))
  cyl(f, -0.855, 0.546, -0.612, 0.073, 0.112, 1.066, M.steel)
  const drum = group(a, -0.812, 1.01, -0.49)
  axle(drum, 0, 0, 0, 0.263, 0.467, M.orange, 'z')
  for (let i = 0; i < 7; i++) torus(drum, 0, 0, i * 0.052 - 0.168, 0.269, 0.025, M.rubber)
  box(drum, 0, 0, -0.244, 0.14, 0.14, 0.04, M.ink)
  for (let j = 0; j < 6; j++)
    oval(
      drum,
      0.192 * Math.cos((j * PI) / 3),
      0.192 * Math.sin((j * PI) / 3),
      -0.247,
      0.025,
      0.025,
      0.019,
      M.white,
    )
  bake(drum)
  tube(
    f,
    [
      [-0.813, 1.208, -0.438],
      [-0.941, 1.86, 0.034],
      [-0.941, 2.173, 1.085],
    ],
    0.02,
    M.gun,
  )
  return (t, p, k) => {
    const u = turn(p),
      angle = 1.28 * (1 - u) + 0.1 * k
    span.rotation.x = angle
    drum.rotation.z = 4 * PI * u
    const dz = 0.056 + 1.905 * Math.cos(angle),
      dy = 2.194 - 1.905 * Math.sin(angle)
    cables.forEach((o, i) => {
      o.position.set(sides[i] * 0.93, 2.171 - dy / 2, 1.085 - dz / 2)
      o.scale.y = Math.hypot(dy, dz)
      o.rotation.x = Math.atan2(dz, dy)
    })
  }
}
function drain(f, a) {
  const x = -0.38,
    z = -0.68
  for (const s of sides) box(f, s * 1.013, 0.143, 0, 0.125, 0.31, 2.571, M.steel)
  cyl(f, x, 0.019, z, 0.317, 0.337, 0.041, M.ink)
  torus(f, x, 0.039, z, 0.293, 0.025, M.steel, 'y')
  for (let i = -2; i <= 2; i++)
    box(f, x + i * 0.091, 0.043, z, 0.025, 0.029, 0.491 - 0.046 * Math.abs(i), M.pearl)
  const pool = plate(a, 0, 0.168, 0, 1.927, 0.331, 2.582, 0.171, drop)
  const whirl = group(a, x, 0, z)
  for (let i = 0; i < 3; i++) {
    const pts = []
    for (let j = 0; j < 24; j++) {
      const angle = (i * 2 * PI) / 3 + j * 0.137,
        r = 0.044 + j * 0.02
      pts.push([r * Math.sin(angle), 0, r * Math.cos(angle)])
    }
    tube(whirl, pts, 0.014, M.light)
  }
  bake(whirl)
  const clog = group(a)
  for (let i = 0; i < 9; i++)
    oval(
      clog,
      0.107 * Math.sin(i),
      0.066 * Math.cos(i * 3),
      0.097 * Math.cos(i),
      0.095,
      0.081,
      0.069,
      i % 2 ? bark : lime,
    )
  bake(clog)
  return (t, p, k) => {
    const u = smooth(0.378, 0.599, p),
      v = smooth(0.382, 0.51, p)
    pool.visible = whirl.visible = u < 0.999
    pool.scale.y = 1 - u
    pool.position.y = 0.168 * (1 - u)
    whirl.position.y = 0.347 * (1 - u)
    whirl.rotation.y = t * (1 + u * 3)
    clog.position.set(
      x - v * 0.803,
      0.329 + Math.sin(v * PI) * 0.78 - 0.705 * v + k * 0.22,
      z + 0.24 * v,
    )
    clog.rotation.z = -v * 6
  }
}

function bear(f, a) {
  bay(f, -1)
  plate(f, -1.438, 0.064, 0, 1.053, 0.164, 1.17, 0.191, grape)
  for (const s of sides) plate(f, -1.438, 0.106, 0.52 * s, 0.945, 0.133, 0.079, 0.032, M.gold)
  const root = group(a, 0, 0.097, 0),
    body = group(root, 0, 0.155, 0),
    head = group(body, 0, 0.806, -0.03)
  oval(body, 0, 0.358, 0, 0.339, 0.406, 0.261, chocolate)
  oval(body, 0, 0.36, -0.178, 0.264, 0.274, 0.113, cream)
  oval(head, 0, 0.061, 0, 0.398, 0.343, 0.31, chocolate)
  oval(head, 0, -0.008, -0.236, 0.19, 0.129, 0.124, cream)
  oval(head, 0, 0.036, -0.356, 0.071, 0.05, 0.048, M.ink)
  const eyes = [],
    feet = [],
    arms = []
  for (const s of sides) {
    oval(head, s * 0.281, 0.303, 0, 0.151, 0.153, 0.104, chocolate)
    oval(head, s * 0.284, 0.305, -0.053, 0.102, 0.102, 0.074, cream)
    eyes.push(oval(head, s * 0.17, 0.144, -0.272, 0.044, 0.056, 0.043, M.ink))
    feet.push(oval(root, s * 0.198, 0.044, -0.042, 0.146, 0.138, 0.18, chocolate))
    const arm = group(body, s * 0.291, 0.518, 0)
    oval(arm, 0, -0.135, 0, 0.129, 0.219, 0.13, chocolate)
    arms.push(arm)
    oval(body, s * 0.083, 0.611, -0.197, 0.112, 0.073, 0.069, M.red)
  }
  const snores = [0, 1, 2].map((i) => {
    const g = group(a)
    for (const s of sides) box(g, 0, 0.084 * s, 0, 0.166, 0.026, 0.025, grape)
    box(g, 0, 0, 0, 0.026, 0.227, 0.026, grape).rotation.z = -0.74
    return bake(g)
  })
  return (t, p, k) => {
    const wake = smooth(0.152, 0.299, p),
      step = smooth(0.297, 0.597, p),
      walk = Math.sin(step * PI * 4)
    root.rotation.y = 1.46 * Math.sin(PI * step)
    root.position.set(-1.422 * step, 0.095 + 0.087 * Math.abs(walk) + 0.152 * step, 0)
    body.rotation.x = 0.366 * (1 - wake) + 0.033 * Math.cos(4 * t)
    head.rotation.x = -0.681 * (1 - wake) + k * 0.67 + 0.06 * Math.sin(t * 4)
    eyes.forEach((o, i) => {
      o.scale.y = 0.005 + 0.054 * wake
      feet[i].position.z = -0.045 + sides[i] * walk * 0.141
      arms[i].rotation.z = sides[i] * (0.28 + 1.9 * pulse(0.19, 0.273, 0.326, 0.521, p))
      arms[i].rotation.x = walk * 0.65 * sides[i]
    })
    snores.forEach((o, i) => {
      const u = (t * 0.641 + i / 3) % 1
      o.visible = wake < 1
      o.position.set(-0.286 - u * 0.422, 1.634 + 0.524 * u, -0.111)
      o.scale.setScalar((1 - wake) * Math.sin(PI * u))
    })
  }
}
const beamMat = mat(0xffe48c, 0.03, 0.7, {
  transparent: true,
  opacity: 0.39,
  depthWrite: false,
  side: T.DoubleSide,
  emissive: 0xffcc55,
  emissiveIntensity: 0.48,
})
function cave(f, a) {
  for (const s of sides) {
    for (let i = 0; i < 5; i++) {
      plate(f, s * 1.082, 0.282 + i * 0.549, 0, 0.396, 0.548, 1.35, 0.153, i % 2 ? M.gun : M.dark)
      box(f, s * 0.969, 0.253 + i * 0.549, -0.682, 0.109, 0.207, 0.017, M.gold)
    }
  }
  plate(f, 0, 2.839, 0, 2.612, 0.393, 1.427, 0.156, M.gun)
  for (let i = 0; i < 7; i++)
    cyl(f, (i - 3) * 0.284, 2.622, 0.286, 0.119, 0.005, 0.28 + 0.163 * Math.sin(5 * i), M.steel, 6)
  const beam = cyl(a, 0, 0, 0, 0.741, 0.042, 2.141, beamMat)
  beam.castShadow = false
  const bats = Array.from({ length: 6 }, (_, i) => {
    const g = group(a)
    oval(g, 0, 0, 0, 0.099, 0.154, 0.093, M.ink)
    const wings = sides.map((s) => {
      cyl(g, s * 0.066, 0.142, 0, 0.005, 0.048, 0.108, M.ink, 5)
      oval(g, s * 0.044, 0.051, -0.079, 0.021, 0.021, 0.02, sun)
      const wing = group(g, s * 0.047, 0, 0)
      for (let j = 0; j < 3; j++)
        oval(
          wing,
          s * (0.05 + j * 0.074),
          j * 0.033,
          0,
          0.099,
          0.129 - j * 0.022,
          0.031,
          grape,
        ).rotation.z = s * 0.38
      return wing
    })
    return { g, wings }
  })
  return (t, p, k) => {
    const u = pulse(0.088, 0.152, 0.422, 0.54, p)
    const yaw = castPose('torch', p).yaw
    beam.visible = u > 0.02
    beam.scale.x = beam.scale.z = u
    beam.position.set(-0.46 + 1.52 * Math.sin(yaw), 1.685, -1.144 + 1.52 * Math.cos(yaw))
    beam.rotation.set(1.313, yaw, 0, 'YXZ')
    bats.forEach(({ g, wings }, i) => {
      const v = smooth(0.161 + i * 0.018, 0.477 + i * 0.019, p),
        s = i % 2 ? 1 : -1
      g.visible = v < 1
      g.position.set(
        0.608 * Math.sin(i * 7.58) + 0.19 * Math.cos(t * 4 + i) + s * v * v * 2.33,
        1.024 + 0.22 * i + 0.157 * Math.cos(t * 4 + i) + 0.864 * v * v + k * 0.227,
        -0.364 - 0.991 * v,
      )
      g.scale.setScalar(1 - smooth(0.78, 1, v))
      wings.forEach((o, j) => (o.rotation.z = sides[j] * 0.846 * Math.sin((18 + i) * t)))
    })
  }
}
function pitch(f, a) {
  bay(f, -1, -0.431)
  const basket = group(f, -1.512, 0.242, -0.621)
  cyl(basket, 0, 0, 0, 0.388, 0.271, 0.49, M.teal)
  torus(basket, 0, 0.257, 0, 0.383, 0.034, M.white, 'y')
  cyl(basket, 0, 0.246, 0, 0.344, 0.343, 0.01, M.gun)
  const ball = group(a)
  oval(ball, 0, 0, 0, 0.197, 0.197, 0.197, M.ceramic)
  for (const s of sides) {
    torus(ball, 0, 0, s * 0.082, 0.179, 0.008, M.red)
    for (let i = 0; i < 12; i++)
      box(
        ball,
        0.181 * Math.cos((i * PI) / 6),
        0.181 * Math.sin((i * PI) / 6),
        s * 0.082,
        0.016,
        0.019,
        0.042,
        M.red,
      )
  }
  bake(ball)
  return (t, p, k) => {
    const orbit = 0.5 + 0.5 * Math.cos(t * 5.4)
    const enter = smooth(0, 0.095, p)
    const incoming = phase(p, 0.095, 0.278)
    const release = smooth(0.392, 0.57, p)
    const reach = castPose('glove', p)
    const y = 1.255 + 0.567 * Math.sin(PI * incoming) + 0.311 * Math.sin(PI * release) - 0.622 * release
    ball.position.set(
      -0.39 + (0.39 + reach.x) * incoming + (-1.512 - reach.x) * release,
      (0.263 + 1.03 * Math.sin(orbit * PI)) * (1 - enter) + y * enter + 0.28 * k,
      (orbit * 1.764 - 0.774) * (1 - enter) +
        enter * (1.122 + (-2.676 + reach.z) * incoming) +
        0.351 * release,
    )
    ball.rotation.x = p >= 0.277 ? 6 : 6 * incoming + orbit * 6 * (1 - enter)
  }
}
function leak(f, a) {
  const pipe = group(f, -0.83, 1, -0.56)
  tube(
    pipe,
    [
      [0, -1, 1.48],
      [0, -0.106, 1.48],
      [0, 0, 1.28],
      [0, 0, -0.191],
      [0, -0.176, -0.384],
      [0, -1, -0.384],
    ],
    0.129,
    M.steel,
  )
  for (const z of [-0.179, 0.227, 1.181]) torus(pipe, 0, 0, z, 0.146, 0.031, M.brass)
  box(pipe, 0.124, 0, 0, 0.016, 0.084, 0.074, M.ink)
  const wrap = Array.from({ length: 35 }, (_, i) => {
    const u = i / 34,
      r = PI * 6 * u
    const o = box(
      a,
      -0.83 + 0.145 * Math.cos(r),
      1 + 0.145 * Math.sin(r),
      -0.676 + 0.254 * u,
      0.039,
      0.091,
      0.127,
      i % 6 ? sun : M.orange,
    )
    o.rotation.z = r
    return o
  })
  const jets = Array.from({ length: 26 }, (_, i) =>
    oval(a, 0, 0, 0, 0.064, 0.036, 0.036, i % 3 ? drop : M.cyan),
  )
  return (t, p, k) => {
    const u = turn(p)
    wrap.forEach((o, i) => (o.visible = u > (i + 0.4) / 35))
    jets.forEach((o, i) => {
      const v = (t * 2.19 + i * 0.618) % 1
      o.visible = u < 0.978
      o.position.set(
        -0.69 + (1.74 + 0.077 * Math.sin(i * 5) + 0.4 * k) * v * (1 - u),
        1 + 1.041 * v - 2.025 * v * v,
        -0.56 + v * 0.232 * Math.sin(i),
      )
      o.scale.set(0.07, 0.037, 0.032).multiplyScalar(1 - u)
      o.rotation.z = Math.atan(0.51 - 2.167 * v)
    })
  }
}
const latex = mat(0xed264e, 0.162, 0.181)
function balloon(f, a) {
  const g = group(a, -0.138, 1.17, 0.034)
  oval(g, 0, 0, 0, 0.749, 0.879, 0.721, latex)
  oval(g, -0.351, 0.449, -0.504, 0.098, 0.163, 0.027, M.light).rotation.x = 0.61
  cyl(g, 0, -0.856, 0, 0.026, 0.071, 0.097, latex)
  tube(
    g,
    [
      [0, -0.886, 0],
      [0.064, -1, 0],
      [0, -1.157, 0],
    ],
    0.01,
    M.steel,
  )
  bake(g)
  const confetti = Array.from({ length: 37 }, (_, i) =>
    box(a, 0, 0, 0, 0.093, 0.045, 0.023, [M.teal, sun, latex, grape][i % 4]),
  )
  return (t, p, k) => {
    const u = phase(p, 0.277, 0.69)
    g.visible = p < 0.277
    g.rotation.z = 0.074 * Math.cos(4 * t) + 0.5 * k
    g.scale.z = 1 - 0.144 * pulse(0.213, 0.269, 0.275, 0.31, p)
    confetti.forEach((o, i) => {
      const v = clamp(u * (1 + 0.27 * Math.sin(i * 5)))
      o.visible = u > 0 && u < 1
      o.position.set(
        -0.138 + v * 1.68 * Math.cos(i * 2.41),
        Math.max(0.033, 1.17 + (2.199 + 1.614 * Math.sin(i)) * v - 5 * v * v),
        1.164 * v * Math.sin(i * 2.41),
      )
      o.rotation.set(14 * v, i + 8 * v, 11 * v)
      o.scale.set(0.118, 0.055, 0.029).multiplyScalar(1 - smooth(0.617, 1, u))
    })
  }
}
export const stations = {
  screw,
  water: sunflower,
  key: chain,
  broom: leaves,
  crank: drawbridge,
  drain,
  clock: bear,
  torch: cave,
  glove: pitch,
  tape: leak,
  pin: balloon,
}
