import {
  T,
  M,
  PI,
  group,
  box,
  plate,
  oval,
  cyl,
  axle,
  rod,
  tube,
  torus,
  bake,
  mat,
} from './model-kit.js'
import { smooth, pulse, actionAt, approach } from './motion.mjs'
import { carrot } from './props.js'

const sides = [-1, 1],
  ruby = mat(0xe02839, 0.08, 0.47),
  blue = mat(0x2965a7, 0.32, 0.33),
  paper = mat(0xfffbeb, 0, 0.79)
const brass = M.brass

// The van's front axle sits lower until three pump strokes restore the tyre.
export function flatTyre(f, a) {
  plate(f, -1.51, -0.128, 0.016, 1.58, 0.255, 1.536, 0.1, M.gun)
  box(f, -2.216, 0.086, 0.016, 0.088, 0.167, 1.426, M.gold)
  const car = group(a),
    cab = group(car)
  plate(cab, 0, 0.136, 0, 1.437, 0.247, 0.796, 0.15, M.orange)
  plate(cab, 0.354, 0.296, 0, 0.717, 0.222, 0.766, 0.089, M.gold)
  plate(cab, 0.195, 0.55, 0, 0.641, 0.392, 0.716, 0.067, M.teal)
  plate(cab, 0.187, 0.766, 0, 0.713, 0.092, 0.765, 0.059, M.ceramic)
  for (const s of sides) {
    plate(cab, 0.174, 0.554, 0.36 * s, 0.46, 0.279, 0.024, 0.011, M.glass)
    box(cab, 0.214, 0.554, 0.38 * s, 0.022, 0.285, 0.023, M.pearl)
    box(cab, 0.236, 0.623, 0.391 * s, 0.061, 0.067, 0.019, M.cyan)
    axle(cab, 0.709, 0.295, s * 0.227, 0.099, 0.058, M.ink)
    axle(cab, 0.747, 0.295, s * 0.227, 0.076, 0.021, M.light)
    box(cab, -0.451, 0.353, s * 0.343, 0.525, 0.162, 0.062, M.teal)
  }
  plate(cab, -0.653, 0.36, 0, 0.1, 0.18, 0.731, 0.036, M.teal)
  box(cab, 0.74, 0.154, 0, 0.061, 0.051, 0.491, M.gun)
  for (let i = 0; i < 3; i++) cyl(cab, -0.54 + i * 0.136, 0.418, 0.011, 0.063, 0.067, 0.27, M.brass, 10)
  cab.rotation.y = PI
  bake(cab)
  const wheels = []
  for (const s of sides)
    for (const x of [-0.45, 0.45]) {
      const wheel = group(a, x, 0.24, s * 0.391)
      torus(wheel, 0, 0, 0, 0.178, 0.075, M.rubber)
      axle(wheel, 0, 0, 0, 0.14, 0.144, M.steel, 'z')
      axle(wheel, 0, 0, s * 0.081, 0.102, 0.03, M.white, 'z')
      for (let i = 0; i < 4; i++)
        box(wheel, 0, 0, s * 0.106, 0.132, 0.024, 0.011, M.ink).rotation.z = (i * PI) / 4
      axle(wheel, 0, 0, s * 0.115, 0.041, 0.019, M.brass, 'z')
      wheels.push({ x, wheel: bake(wheel) })
    }
  const hose = group(a)
  tube(
    hose,
    [
      [-0.38, 0.122, -1.39],
      [-0.161, 0.09, -1.26],
      [-0.136, 0.066, -0.908],
      [-0.386, 0.045, -0.833],
      [-0.45, 0.065, -0.677],
      [-0.45, 0.161, -0.54],
    ],
    0.027,
    M.rubber,
  )
  axle(hose, -0.45, 0.171, -0.52, 0.046, 0.128, M.brass, 'z')
  bake(hose)
  const gauge = group(a, -0.45, 0.51, -0.602)
  for (const s of sides)
    box(gauge, s * 0.078, 0.018, 0, 0.259, 0.076, 0.044, ruby).rotation.z = s * 0.684
  bake(gauge)
  return (t, p, kick) => {
    let fill = 0
    for (let i = 0; i < 3; i++) fill += smooth(0.137 + i * 0.113, 0.195 + i * 0.113, p) / 3
    const roll = smooth(0.525, 0.698, p),
      offset = -1.45 * roll
    car.position.set(offset, 0.17 + 0.084 * fill + 0.021 * Math.sin(2 * PI * roll), 0)
    car.rotation.z = (1 - fill) * 0.179 + 0.117 * kick * Math.sin(t * 25)
    hose.visible = p >= 0.133 && p <= 0.486
    gauge.visible = fill < 0.995
    gauge.position.y = 0.397 + 0.046 * Math.cos(t * 7) + 0.077 * fill
    gauge.scale.setScalar(1 - 0.51 * fill)
    for (const { wheel, x } of wheels) {
      const k = x < 0 ? 0.356 + 0.644 * fill : 1
      wheel.position.x = x + offset
      wheel.position.y = 0.254 * k
      wheel.scale.set(1 + 0.183 * (1 - k), k, 1 + 0.154 * (1 - k))
      wheel.rotation.z = -offset / 0.254
    }
  }
}

export function ribbon(f, a) {
  // Each segment falls around the previous hinge. The cut lands at KIP's left hand.
  const ribbons = []
  for (const side of sides) {
    const x = side * 1.021
    cyl(f, x, 0.117, -0.331, 0.156, 0.226, 0.234, brass)
    cyl(f, x, 0.6, -0.331, 0.056, 0.089, 1.093, M.steel)
    for (const y of [0.24, 0.921, 1.137]) torus(f, x, y, -0.331, 0.075, 0.021, brass, 'y')
    oval(f, x, 1.253, -0.331, 0.112, 0.145, 0.112, M.gold)
    box(f, side * 0.914, 1.052, -0.331, 0.201, 0.204, 0.081, brass)
    box(f, side * 0.833, 1.052, -0.331, 0.052, 0.222, 0.091, M.gun)
    const segments = []
    for (let i = 0; i < 11; i++) {
      const s = group(a)
      box(s, 0, 0, 0, 1, 0.173, 0.021, ruby)
      for (const y of [-0.066, 0.066]) box(s, 0, y, 0, 1, 0.009, 0.024, M.gold)
      segments.push(bake(s))
    }
    ribbons.push({ side, segments })
  }
  return (t, p, kick) => {
    for (const { side, segments } of ribbons) {
      const step = (0.811 + side * 0.314) / segments.length
      let x = side * 0.811,
        y = 1.052
      segments.forEach((s, i) => {
        const u = smooth(0.312 + 0.006 * (10 - i), 0.513 + 0.01 * (10 - i), p)
        const theta =
          u * (1.448 + 0.124 * Math.sin(6 * u + i * 0.66)) +
          0.043 * Math.cos(i * 0.32 + t * 2) +
          kick * 0.317 * Math.cos(t * 24 + i * 0.2)
        const dx = -side * step * Math.cos(y < 0.157 ? 0.19 : theta),
          dy = -step * Math.sin(theta)
        s.position.set(
          x + dx / 2,
          Math.max(0.072, y + dy / 2),
          -0.331 + 0.069 * u * Math.sin(t * 3 + i * 0.39),
        )
        s.scale.x = step + 0.001
        s.rotation.z = side * (y < 0.157 ? 0.19 : theta)
        x += dx
        y += dy
      })
    }
  }
}

function card(parent, i) {
  const g = group(parent)
  const suit = i % 4,
    ink = suit % 2 ? ruby : M.ink
  plate(g, 0, 0, 0, 0.454, 0.681, 0.021, 0.009, blue, 0.004)
  box(g, 0, 0, 0, 0.426, 0.652, 0.023, paper)
  for (const side of sides) {
    const face = group(g, 0, 0, side * 0.012)
    if (side < 0) face.rotation.y = PI
    if (suit === 1) {
      for (const s of sides) oval(face, 0.048 * s, 0.046, 0, 0.064, 0.068, 0.008, ink)
      box(face, 0, -0.023, 0, 0.144, 0.144, 0.009, ink).rotation.z = PI / 4
    } else if (suit === 3) box(face, 0, 0, 0, 0.152, 0.152, 0.008, ink).rotation.z = PI / 4
    else {
      for (const s of sides) oval(face, s * 0.061, -0.018, 0, 0.059, 0.062, 0.009, ink)
      if (suit === 0) oval(face, 0, 0.064, 0, 0.061, 0.063, 0.01, ink)
      else box(face, 0, 0.042, 0, 0.14, 0.14, 0.01, ink).rotation.z = PI / 4
      box(face, 0, -0.087, 0, 0.034, 0.095, 0.01, ink)
    }
    for (const s of sides)
      box(face, s * 0.157, s * 0.254, 0, 0.055, 0.055, 0.01, ink).rotation.z = PI / 4
  }
  return bake(g)
}

export function cardHouse(f, a) {
  const cards = []
  // Three storeys of A-frames with flat bridging cards.
  const width = 0.57,
    tilt = Math.asin(width / 2 / 0.681),
    rise = 0.681 * Math.cos(tilt)
  for (let row = 0; row < 3; row++)
    for (let j = 0; j < 3 - row; j++) {
      const x = (j - 1 + row * 0.5) * width,
        y = row * (rise + 0.025)
      for (const side of sides)
        cards.push({ row, x: x + side * width * 0.25, y: y + rise * 0.5, turn: side * tilt })
      if (j < 2 - row) cards.push({ row, x: x + 0.5 * width, y: y + rise + 0.012, turn: PI / 2 })
    }
  for (const s of sides) plate(f, s * 1.29, -0.114, 0.549, 0.725, 0.236, 1.687, 0.084, M.teal)
  const rigs = cards.map((c, i) => {
    const o = card(a, i)
    // Card faces look along the track while the supports lean across it.
    const pivot = group(a)
    pivot.add(o)
    o.rotation.y = PI / 2
    return { ...c, pivot }
  })
  return (t, p, kick) => {
    rigs.forEach(({ row, x, y, turn, pivot }, i) => {
      const s = i % 2 ? 1 : -1
      const u = smooth(0.178 + row * 0.047 + i * 0.004, 0.495 + i * 0.009, p)
      const flutter = Math.sin(PI * u)
      const rx = x + (s * (1.196 + 0.091 * Math.sin(i)) - x) * u
      pivot.position.set(
        rx,
        y * (1 - u) + (0.079 + 0.037 * Math.floor(i / 4)) * u + flutter * (0.449 + 0.25 * Math.sin(i)),
        0.826 * flutter + u * (0.093 + 0.29 * (i % 4)),
      )
      pivot.rotation.set(
        u * 2 * PI * (i % 3 === 1 ? 1 : 0) + kick * 0.086,
        flutter * Math.sin(i * 2) * 2.18 + u * 0.094 * i,
        turn * (1 - u) +
          (s * u * PI) / 2 +
          flutter * Math.sin(i * 5) * 2.34 +
          kick * 0.119 * Math.sin(14 * t + i),
        'YXZ',
      )
    })
  }
}

// A short directional coat with a warmer undercoat. All rabbits share one map.
function coat() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#e8e5dc'
  ctx.fillRect(0, 0, 256, 256)
  let n = 316
  const rand = () => (n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296
  for (let i = 0; i < 18500; i++) {
    const x = rand() * 256,
      y = rand() * 256
    ctx.strokeStyle = rand() < 0.47 ? '#fffcf6a3' : '#76634b43'
    ctx.lineWidth = 0.48 + rand() * 0.67
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x + rand() * 3 - 1.5, y + 3 + rand() * 8)
    ctx.stroke()
  }
  const map = new T.CanvasTexture(canvas)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.repeat.set(3, 2)
  return map
}
const wool = coat()
const fur = (col) => mat(col, 0, 0.94, { map: wool, bumpMap: wool, bumpScale: 0.007 })
const milk = fur(0xfff9e9),
  honey = fur(0xcd905a),
  toast = fur(0x986239),
  pink = fur(0xffbfab)
const eyes = mat(0x291c16, 0.07, 0.104),
  grass = mat(0x78a550, 0, 0.83),
  blades = mat(0xaccc5a, 0, 0.73)
export function bunny(f, a) {
  plate(f, -1.326, -0.131, -0.13, 1.01, 0.246, 1.918, 0.123, M.brass)
  plate(f, -1.361, 0.004, -0.132, 0.946, 0.063, 1.874, 0.133, grass)
  for (let i = 0; i < 24; i++) {
    const x = -1.753 + 0.058 * Math.sin(i * 5.3),
      z = -0.963 + i * 0.071
    cyl(
      f,
      x,
      0.088,
      z,
      0.001,
      0.021,
      0.158 + 0.042 * Math.sin(i),
      i % 2 ? grass : blades,
      5,
    ).rotation.z = Math.sin(i) * 0.55
    if (i % 7 === 1) {
      for (const s of sides) oval(f, x, z * 0.03 + 0.174, z + 0.03 * s, 0.048, 0.027, 0.038, milk)
      oval(f, x, z * 0.03 + 0.198, z, 0.023, 0.026, 0.026, M.gold)
    }
  }
  const root = group(a),
    body = group(root)
  oval(body, 0, 0.411, 0.145, 0.339, 0.394, 0.52, honey).rotation.x = 0.28
  oval(body, 0, 0.364, -0.172, 0.261, 0.304, 0.271, milk)
  oval(body, 0, 0.415, 0.638, 0.156, 0.152, 0.166, milk)
  const feet = group(root)
  for (const s of sides) {
    oval(feet, s * 0.243, 0.268, 0.22, 0.186, 0.249, 0.282, honey)
    oval(feet, s * 0.242, 0.074, 0.083, 0.125, 0.075, 0.232, milk)
    oval(feet, s * 0.161, 0.266, -0.235, 0.076, 0.226, 0.086, honey).rotation.x = 0.192
    oval(feet, s * 0.16, 0.071, -0.327, 0.086, 0.069, 0.142, milk)
  }
  bake(body)
  bake(feet)
  const neck = group(root, 0, 0.613, -0.149),
    skull = group(neck, 0, 0.149, -0.146)
  oval(skull, 0, 0, 0, 0.313, 0.308, 0.321, honey)
  oval(skull, 0, -0.034, -0.22, 0.101, 0.201, 0.094, milk)
  const lids = []
  for (const s of sides) {
    oval(skull, s * 0.163, -0.076, -0.145, 0.13, 0.159, 0.151, honey)
    oval(skull, s * 0.089, -0.129, -0.273, 0.126, 0.104, 0.11, milk)
    const eye = group(neck, s * 0.218, 0.177, -0.369)
    oval(eye, 0, 0, 0, 0.06, 0.072, 0.05, eyes)
    oval(eye, 0.029 * s, 0.024, -0.033, 0.016, 0.017, 0.012, M.light)
    oval(eye, 0.037 * s, -0.023, -0.026, 0.008, 0.009, 0.007, M.white)
    lids.push(bake(eye))
    for (let j = -1; j <= 1; j++)
      rod(
        skull,
        [s * 0.086, -0.129 + j * 0.014, -0.38],
        [s * 0.373, -0.149 + j * 0.059, -0.431 + 0.021 * j],
        0.004,
        milk,
        0.001,
      )
  }
  const nose = oval(neck, 0, 0.064, -0.529, 0.048, 0.029, 0.032, pink)
  bake(skull)
  const ears = sides.map((s) => {
    const ear = group(neck, s * 0.134, 0.355, -0.09)
    oval(ear, 0, 0.282, 0, 0.093, 0.373, 0.059, s < 0 ? honey : toast)
    oval(ear, 0, 0.286, -0.036, 0.059, 0.289, 0.024, pink)
    return bake(ear)
  })
  const snack = carrot(group(a), true)
  snack.scale.setScalar(0.88)
  const bites = [0.689, 0.761, 0.833, 0.905]
  const chunks = bites.map((_, i) => snack.getObjectByName('bite' + i))
  const crumbs = Array.from({ length: 7 }, () => oval(a, 0, 0, 0, 0.023, 0.018, 0.021, M.orange))
  return (t, p, kick) => {
    const fly = smooth(0.195, 0.325, p),
      u = smooth(0.34, 0.475, p),
      v = smooth(0.475, 0.615, p),
      hop = Math.sin(PI * u) + Math.sin(PI * v)
    const look = smooth(0.241, 0.361, p) - smooth(0.464, 0.616, p)
    let pull = 0,
      chew = 0
    bites.forEach((q, i) => {
      const d = smooth(q - 0.031, q, p)
      pull += d * [0.203, 0.164, 0.158, 0.091][i]
      chew += pulse(q - 0.049, q - 0.009, q, q + 0.032, p)
      chunks[i].visible = p < q
    })
    const elapsed = p - (bites.filter((q) => p >= q).at(-1) ?? -2)
    crumbs.forEach((o, i) => {
      const u = Math.min(1, elapsed / 0.063)
      o.visible = u < 1
      o.position.set(
        -1.218 + 0.206 * Math.sin(i * 19) * u,
        0.164 + 0.153 * Math.sin(PI * u) - 0.09 * u,
        -0.345 + 0.169 * Math.cos(i * 7) * u,
      )
    })
    snack.visible = p >= 0.195
    snack.position.set(
      -0.529 - 0.693 * fly,
      1.017 * (1 - fly) + 0.173 * fly + 0.47 * Math.sin(PI * fly),
      -1.289 + 0.961 * fly + 0.88 * pull,
    )
    snack.rotation.set(1.14 - 2.718 * fly, 0, -0.22 * (1 - fly), 'YXZ')
    // Leave the leafy crown on the grass.
    snack.position.y -= 0.088 * smooth(0.909, 0.967, p)
    root.position.set(
      -0.604 * (u + v),
      0.006 + 0.033 * v + 0.32 * hop + 0.171 * kick,
      0.165 + 0.03 * hop,
    )
    root.rotation.y = 0.97 * look
    feet.rotation.x = 0.2 * hop
    body.rotation.x = 0.173 * hop
    body.scale.y = 1 + 0.018 * Math.sin(5 * t)
    const eat = v - smooth(0.933, 1, p)
    neck.rotation.x =
      0.049 * Math.sin(3 * t) - 0.184 * hop - 1.09 * eat + 0.062 * eat * Math.sin(20 * t) - 0.147 * chew
    neck.rotation.y = 0.136 * (1 - u) + 0.25 * look + 0.52 * kick * Math.sin(t * 27)
    nose.position.y = 0.064 + 0.008 * Math.sin(t * 22)
    const blink = 1 - 0.947 * pulse(2.8, 2.87, 2.914, 2.99, t % 3.67)
    lids.forEach((o) => (o.scale.y = blink))
    ears.forEach((ear, i) => {
      ear.rotation.z = sides[i] * (0.206 + 0.097 * hop + 0.091 * Math.sin(t * 3.3 + i))
      ear.rotation.x = 0.287 + 0.13 * Math.sin(t * 4 + i) + 0.51 * hop + 0.63 * kick + 0.53 * eat
    })
  }
}

// The underside of the cloud gets a cool occlusion gradient. Shape the
// surface once, then move the whole formation as a single rigid batch.
const cloudSkin = mat(0xffffff, 0.01, 0.965, { vertexColors: true })
const streak = mat(0x2e74bd, 0.086, 0.17, { transparent: true, opacity: 0.61, depthWrite: false })
const bead = mat(0x71d8ff, 0.24, 0.094, { emissive: 0x188aff, emissiveIntensity: 0.134 })
const foamRing = mat(0xb3edff, 0.17, 0.19, { transparent: true, opacity: 0.74, depthWrite: false })
function rainCloud(a) {
  const root = group(a)
  for (let i = -3; i <= 3; i++) {
    const h = 4.04 + 0.18 * Math.cos(i * 1.31)
    oval(
      root,
      i * 0.324,
      h,
      0.176 * Math.sin(i * 2.12),
      0.499,
      0.481 + 0.077 * Math.cos(i * 1.77),
      0.613,
      cloudSkin,
    )
  }
  for (let j = 0; j < 19; j++) {
    const r = 0.339 + 0.101 * Math.cos(j * 7.351),
      theta = (j * 2 * PI) / 19
    oval(
      root,
      1.082 * Math.cos(theta),
      3.907 + 0.122 * Math.sin(j * 2.163),
      0.587 * Math.sin(theta),
      r,
      r * 0.908,
      r,
      cloudSkin,
    )
  }
  oval(root, 0, 3.819, 0, 1.162, 0.35, 0.822, cloudSkin)
  bake(root)
  const surface = root.children[0].geometry
  const pos = surface.attributes.position,
    norm = surface.attributes.normal
  const colors = []
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i)
    const grain = Math.sin(17 * x + 8 * z) * Math.sin(y * 21 + x * 7) * Math.cos(z * 16 - y * 5)
    const value = 0.094 + 0.68 * smooth(3.46, 4.678, y) + 0.057 * norm.getY(i) + 0.037 * grain
    colors.push(value * 0.91, value * 1.056 + 0.032, value * 1.144 + 0.134)
    pos.setXYZ(
      i,
      x + grain * 0.022 * norm.getX(i),
      y + grain * 0.022 * norm.getY(i),
      z + grain * 0.022 * norm.getZ(i),
    )
  }
  surface.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  surface.computeVertexNormals()
  return root
}
function wetDeck(a) {
  const u = { tick: { value: 0 }, canopy: { value: -5 } }
  const m = new T.ShaderMaterial({
    uniforms: u,
    transparent: true,
    depthWrite: false,
    vertexShader: `varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 st;uniform float tick,canopy;
    void main(){
     vec2 p=(st-.5)*vec2(1.85,2.56);
     float rad=length(p*vec2(.97,.776))+.062*sin(p.x*8.+p.y*9.)+.047*cos(p.x*16.-p.y*6.);
     float pool=1.-smoothstep(.796,.85,rad);
     float wave=sin(35.*p.x+2.8*sin(p.y*21.+tick*3.)+tick*5.);
     for(int i=0;i<6;i++){
       float n=float(i);
       vec2 hit=vec2(cos(n*7.31),sin(5.11*n))*.55;
       float d=length(p-hit);
       float life=fract(tick*1.9+n*.413);
       wave+=sin(118.*(d-.59*life))*exp(-13.*abs(d-life*.46))*(1.-life)*3.14;
     }
     float reflection=.5+.5*sin(p.x*7.-p.y*2.7+.22*wave+.36*sin(7.*p.y+tick));
     vec3 sky=mix(vec3(.028,.13,.222),vec3(.27,.58,.79),reflection);
     sky+=pow(reflection,9.)*.27+.021*wave;
     sky+=.226*smoothstep(.769,.822,rad);
     sky*=.65+.35*smoothstep(.41,1.22,length(p-vec2(.069,canopy)));
     gl_FragColor=vec4(sky,pool*.845);
     #include <colorspace_fragment>
   }`,
  })
  const water = new T.Mesh(new T.PlaneGeometry(1.85, 2.56), m)
  water.position.y = 0.013
  water.rotation.x = -PI / 2
  water.userData.ownFx = true
  a.add(water)
  return u
}
export function rain(f, a, h) {
  const cloud = rainCloud(a),
    water = wetDeck(a)
  function instances(geo, m, count) {
    const mesh = new T.InstancedMesh(geo, m, count)
    mesh.userData.ownGeometry = true
    mesh.frustumCulled = false
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    a.add(mesh)
    return mesh
  }
  const drops = instances(new T.CylinderGeometry(0.003, 0.012, 0.253, 5), streak, 189)
  const spray = instances(new T.SphereGeometry(0.019, 6, 4), bead, 160)
  const rings = instances(new T.TorusGeometry(1, 0.036, 4, 24), foamRing, 23)
  const temp = new T.Object3D()
  const update = (mesh, i) => {
    temp.updateMatrix()
    mesh.setMatrixAt(i, temp.matrix)
  }
  // Fixed impact points, with a separate clock for each strand of rain.
  const lanes = Array.from({ length: drops.count }, (_, i) => {
    const r = Math.sqrt((i * 0.531173 + 0.218) % 1) * (i < 23 ? 0.751 : 1.04)
    return [Math.sin(i * 2.41) * r, Math.cos(i * 2.41) * r, 1.62 + 0.047 * (i % 11), i * 0.61803]
  })
  return (t, p, kick) => {
    cloud.position.set(
      0.077 * Math.sin(t * 1.59),
      0.426 + 0.036 * Math.sin(t * 2.5) + 0.127 * kick,
      0.064 * Math.cos(t),
    )
    const z = (2 * actionAt('umbrella', p).travel - 1) * (h + approach)
    water.tick.value = t
    water.canopy.value = -z
    let j = 0
    for (let i = 0; i < drops.count; i++) {
      const [x, d, rate, offset] = lanes[i],
        u = (t * rate + offset) % 1
      const radius = Math.hypot(x + 0.076, d - z)
      const covered = p > 0.137 && p < 0.899 && radius < 1.286
      const floor = covered ? 3.174 - 0.257 * radius * radius : 0.014
      const y = 4.082 - 4.05 * u
      temp.position.set(x + 0.144 * (1 - u), y, d)
      temp.rotation.set(0.013, 0, 0.039)
      const show = y > floor + 0.034
      temp.scale.setScalar(show ? 1 : 0)
      temp.scale.y = show ? Math.min((y - floor) * 5, 0.529 + u * 0.706) : 0
      update(drops, i)
      if (i >= rings.count) continue
      temp.rotation.set(-PI / 2, 0, 0)
      temp.position.set(x, 0.024, d)
      const scale = covered ? 0 : 0.021 + 0.166 * u
      temp.scale.set(scale, scale, scale * 0.72)
      update(rings, i)
      const splash = covered ? (u + 1 - (4.082 - floor) / 4.05) % 1 : u
      for (let b = 0; b < 4; b++) {
        const q = splash * 2.217,
          angle = 1.571 * b + i * 1.09
        temp.position.set(
          x + q * 0.105 * Math.sin(angle),
          floor + 0.391 * q * (1 - q),
          d + q * 0.114 * Math.cos(angle),
        )
        temp.scale.setScalar(q >= 1 ? 0 : 1.248 - 1.002 * q)
        update(spray, j++)
      }
    }
    temp.rotation.set(0, 0, 0.084)
    // Beads travel across the canopy, then fall from the scalloped rim.
    while (j < spray.count) {
      const angle = j * 2.398,
        v = (0.761 * j + t * 1.526) % 1
      const r = 0.205 + 1.101 * Math.min(1, v * 3.74) + 0.223 * v
      const q = Math.max(0, (v - 0.267) / 0.733)
      const x = -0.076 + r * Math.cos(angle),
        d = z + r * Math.sin(angle)
      const y = q > 0 ? 2.712 - q * q * 2.749 : 3.186 - 0.246 * r * r
      temp.position.set(x, y, d)
      const size = p > 0.173 && p < 0.863 && Math.abs(z) < 2.013 && Math.abs(d) < 1.58 ? 1 : 0
      temp.scale.set(size, size * (1 + q * 2.7), size)
      update(spray, j++)
    }
    for (const o of [drops, rings, spray]) o.instanceMatrix.needsUpdate = true
  }
}
