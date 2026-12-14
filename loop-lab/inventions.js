import {
  T,
  mesh,
  PI,
  M,
  mat,
  group,
  box,
  oval,
  cyl,
  torus,
  axle,
  rod,
  plate,
  tube,
  bake,
} from './model-kit.js'
import { smooth, pulse } from './motion.mjs'

const violet = mat(0x9562ce, 0.41, 0.29),
  mint = mat(0x5bbc83, 0.34, 0.28),
  azure = mat(0x3874c3, 0.4, 0.24),
  rose = mat(0xed668b, 0.39, 0.25),
  coral = mat(0xfc6030, 0.2, 0.3, { emissive: 0xfa3007, emissiveIntensity: 0.5 }),
  ice = mat(0x90dcfd, 0.23, 0.14, { emissive: 0x065c97, emissiveIntensity: 0.4 }),
  leaf = mat(0x89c438, 0.23, 0.42),
  spectrum = [rose, M.gold, mint, ice, violet]
const sides = [-1, 1]
function crank(g, x, y, z, r, m) {
  axle(g, x, y, z, r, 0.12, M.gun, 'z')
  axle(g, x, y, z + 0.071, r * 0.82, 0.045, m, 'z')
  axle(g, x, y, z + 0.1, r * 0.39, 0.03, M.brass, 'z', 6)
}
function flower(g, x, y, z, col) {
  for (let i = 0; i < 6; i++) {
    const a = (i * PI) / 3
    oval(g, x + 0.09 * Math.cos(a), y, z + 0.09 * Math.sin(a), 0.074, 0.045, 0.069, col)
  }
  oval(g, x, y + 0.035, z, 0.074, 0.06, 0.074, M.gold)
}
export function invention(g, k) {
  const accent = {
    spring: M.orange,
    prism: violet,
    frost: azure,
    chime: violet,
    fan: M.teal,
    magnet: M.red,
    seed: leaf,
    bubble: rose,
  }[k]
  if (!accent) return
  if (k === 'spring') {
    for (const y of [0.12, 0.64]) {
      cyl(g, 0, y, 0, 0.36, 0.31, 0.106, M.gun)
      torus(g, 0, y + 0.025, 0, 0.34, 0.04, accent, 'y')
      cyl(g, 0, y + 0.062, 0, 0.28, 0.29, 0.025, M.rubber)
    }
    cyl(g, 0, 0.38, 0, 0.071, 0.095, 0.41, M.steel)
    tube(
      g,
      Array.from({ length: 49 }, (_, i) => [
        0.223 * Math.cos((i * PI) / 6),
        0.18 + i * 0.009,
        0.223 * Math.sin((i * PI) / 6),
      ]),
      0.038,
      M.brass,
      80,
    )
    for (let i = -2; i < 3; i++) box(g, i * 0.082, 0.722, 0, 0.045, 0.022, 0.31, M.gold)
    return
  }
  cyl(g, 0, 0.195, 0, 0.069, 0.08, 0.36, M.rubber, 16)
  for (let i = 0; i < 4; i++)
    torus(g, 0, 0.065 + i * 0.068, 0, 0.074, 0.011, i === 0 ? accent : M.gun, 'y')
  cyl(g, 0, 0.348, 0, 0.105, 0.083, 0.108, accent)
  torus(g, 0, 0.39, 0, 0.1, 0.013, M.brass, 'y')
  if (k === 'chime' || k === 'magnet') {
    const w = k === 'magnet' ? 0.21 : 0.147
    tube(
      g,
      [
        [-w, 0.72, 0],
        [-w, 0.52, 0],
        [0, 0.39, 0],
        [w, 0.52, 0],
        [w, 0.72, 0],
      ],
      k === 'magnet' ? 0.087 : 0.042,
      k === 'magnet' ? M.red : M.brass,
    )
    for (const s of sides) {
      if (k === 'magnet') {
        plate(g, s * w, 0.7, 0, 0.17, 0.26, 0.18, 0.038, s < 0 ? azure : accent)
        plate(g, s * w, 0.871, 0, 0.174, 0.13, 0.18, 0.022, M.steel)
        box(g, s * w, 0.724, 0.091, 0.093, 0.02, 0.01, M.white)
        if (s > 0) box(g, s * w, 0.724, 0.091, 0.02, 0.093, 0.01, M.white)
      } else {
        cyl(g, s * w, 0.86, 0, 0.04, 0.043, 0.34, M.steel, 12)
        cyl(g, s * w, 0.955, 0, 0.071, 0.071, 0.095, violet, 12)
        torus(g, s * w, 1.008, 0, 0.056, 0.01, M.gold, 'y')
      }
    }
  }
  if (k === 'fan') {
    torus(g, 0, 0.67, 0, 0.31, 0.045, M.teal)
    torus(g, 0, 0.67, 0.041, 0.303, 0.012, M.brass)
    for (let i = 0; i < 6; i++) {
      const blade = group(g, 0, 0.67, 0)
      blade.rotation.z = (i * PI) / 3
      oval(blade, 0.044, 0.147, 0, 0.077, 0.134, 0.035, M.pearl).rotation.y = 0.42
    }
    crank(g, 0, 0.67, 0, 0.11, M.orange)
  }
  if (k === 'bubble') {
    torus(g, 0, 0.675, 0, 0.279, 0.043, rose)
    for (let i = 0; i < 10; i++) {
      const a = (i * PI) / 5
      oval(
        g,
        0.279 * Math.cos(a),
        0.675 + 0.279 * Math.sin(a),
        0.03,
        0.035,
        0.035,
        0.035,
        spectrum[i % 5],
      )
    }
    oval(g, 0.045, 0.571, 0, 0.107, 0.107, 0.107, ice)
    oval(g, -0.094, 0.723, 0, 0.056, 0.056, 0.056, M.cyan)
  }
  if (k === 'seed') {
    oval(g, 0, 0.535, 0, 0.212, 0.217, 0.207, M.brass)
    cyl(g, 0, 0.573, 0, 0.24, 0.18, 0.233, mint)
    torus(g, 0, 0.68, 0, 0.228, 0.035, M.gold, 'y')
    for (const s of sides)
      oval(g, 0.105 * s, 0.806, 0, 0.102, 0.195, 0.064, s < 0 ? mint : leaf).rotation.z = -s * 0.76
    flower(group(g, 0, 0.54, 0.193), 0, 0, 0, M.white)
  }
  if (k === 'prism') {
    torus(g, 0, 0.653, 0, 0.29, 0.028, M.brass)
    for (const s of sides) {
      cyl(
        g,
        0,
        0.65 + s * 0.128,
        0,
        s < 0 ? 0.206 : 0,
        s < 0 ? 0 : 0.206,
        0.256,
        s < 0 ? violet : ice,
        5,
      )
      oval(g, s * 0.28, 0.655, 0, 0.068, 0.068, 0.066, M.gold)
    }
    torus(g, 0, 0.652, 0, 0.206, 0.014, M.cyan, 'y')
  }
  if (k === 'frost') {
    cyl(g, 0, 0.63, 0, 0.166, 0.17, 0.49, azure)
    for (let i = 0; i < 5; i++)
      torus(g, 0, 0.456 + i * 0.078, 0, 0.17, 0.032, i % 2 ? M.steel : M.cyan, 'y')
    cyl(g, 0, 0.832, 0, 0.096, 0.207, 0.123, M.ceramic)
    cyl(g, 0, 0.923, 0, 0.107, 0.098, 0.082, M.gun)
    torus(g, 0, 0.963, 0, 0.09, 0.019, ice, 'y')
  }
}

function rail(f, h, well) {
  plate(f, 0, well ? -0.454 : -0.29, 0, 2.19, well ? 0.139 : 0.42, h * 2, 0.09, M.gun)
  if (!well) plate(f, 0, -0.064, 0, 1.96, 0.126, h * 2, 0.06, M.ink)
  for (const side of sides) {
    plate(f, side * 1.009, -0.22, 0, 0.208, 0.51, h * 2, 0.052, M.white)
    for (const z of [-h + 0.147, h - 0.147]) {
      cyl(f, side * 1.01, 0.041, z, 0.053, 0.055, 0.018, M.gun, 8)
      cyl(f, side * 1.01, 0.052, z, 0.023, 0.023, 0.009, M.brass, 6)
    }
    plate(f, side * 1.119, -0.21, 0, 0.03, 0.15, h * 1.29, 0.012, M.dark)
    for (let i = -2; i <= 2; i++) box(f, side * 1.14, -0.21, i * 0.211, 0.014, 0.068, 0.135, M.gold)
  }
}
function tower(f, x, y, z) {
  plate(f, x, 0.13, z, 0.412, 0.26, 0.455, 0.073, M.gun)
  plate(f, x, y / 2, z, 0.282, y, 0.303, 0.06, M.ceramic)
  plate(f, x, y, z, 0.36, 0.167, 0.36, 0.063, M.brass)
  box(f, x, y * 0.54, z - 0.154, 0.077, y * 0.64, 0.023, M.ink)
}
function turnstile(f, a) {
  const rotor = group(a, 0, 0.466, 0)
  for (const s of sides) {
    tower(f, s, 0.54, 0)
    axle(f, s, 0.46, 0, 0.175, 0.373, M.gun)
    axle(f, s * 1.201, 0.46, 0, 0.094, 0.054, M.gold, 'x', 8)
    rod(rotor, [0.76 * s, 0, 0], [0.76 * s, 0, 0.385], 0.067, M.steel)
  }
  axle(rotor, 0, 0, 0.372, 0.119, 1.74, M.orange)
  for (let i = -3; i <= 3; i++) axle(rotor, i * 0.212, 0, 0.372, 0.122, 0.09, M.white)
  bake(rotor)
  return (t, p, kick) => {
    rotor.rotation.x = t * 4.37 + kick * PI * 1.8
  }
}
function lightLock(f, a) {
  const wings = sides.map((s) => {
    tower(f, s, 1.76, 0.2)
    const wing = group(a, s * 0.431, 0.75, 0.2)
    plate(wing, 0, 0, 0, 0.85, 1.43, 0.16, 0.05, M.pearl)
    plate(wing, 0, 0, -0.085, 0.668, 1.27, 0.062, 0.028, M.ink)
    for (const face of [-1, 1]) {
      if (face > 0) plate(wing, 0, 0, 0.085, 0.668, 1.27, 0.062, 0.028, M.ink)
      for (let i = 0; i < 3; i++)
        box(wing, 0, (i - 1) * 0.3, face * 0.13, 0.52, 0.097, 0.05, spectrum[i * 2]).rotation.z =
          -s * 0.32
    }
    return bake(wing)
  })
  const jewels = spectrum
    .filter((_, i) => !(i % 2))
    .map((c, i) => {
      const y = 0.51 + i * 0.447
      axle(f, -0.998, y, -0.036, 0.158, 0.19, M.dark, 'z')
      return axle(a, -0.998, y, -0.144, 0.121, 0.037, c, 'z')
    })
  return (t, p, kick) => {
    const open = smooth(0.45, 0.61, p) + 0.194 * kick
    wings.forEach((g, i) => {
      g.position.x = sides[i] * (0.431 + 0.76 * open)
      g.scale.x = 1 - 0.76 * open
    })
    jewels.forEach((g, i) => {
      g.material = kick > 0.04 ? M.red : p > 0.21 + 0.077 * i ? [rose, mint, violet][i] : M.gun
    })
  }
}
function lava(f, a, h) {
  plate(f, 0, -0.235, 0, 1.92, 0.28, h * 2, 0.073, coral)
  // Slow convection under drifting basalt. Draw the hot seams in a single
  // plane so the number of cells does not multiply the scene's draw calls.
  const heat = new T.ShaderMaterial({
    uniforms: { clock: { value: 0 } },
    vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 v;uniform float clock;
      vec2 hash(vec2 p){return fract(sin(vec2(dot(p,vec2(71.3,5.4)),dot(p,vec2(9.1,77.5))))*4657.5);}
      void main(){
        vec2 p=v*vec2(4.,6.)+vec2(.19*sin(v.y*10.+clock),clock*.14);
        vec2 cell=floor(p),uv=fract(p);
        float lo=8.,hi=8.;
        for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
          vec2 off=vec2(float(i),float(j));
          vec2 d=off+.5+.39*sin(6.283*hash(cell+off)+clock*.59)-uv;
          float r=dot(d,d);hi=min(hi,max(lo,r));lo=min(lo,r);
        }
        float vein=exp(-(hi-lo)*11.);
        vec3 c=mix(vec3(.28,.017,.004),vec3(1.,.105,.002),smoothstep(.0,.3,lo));
        gl_FragColor=vec4(c+vein*vec3(.72,.51,.036),1.);
        #include <colorspace_fragment>
      }`,
  })
  const surface = mesh(a, new T.PlaneGeometry(1.82, 2 * h), heat, 0, -0.089, 0)
  surface.rotation.x = -PI / 2
  surface.castShadow = surface.receiveShadow = false
  surface.userData.ownFx = true
  const flow = group(a)
  for (let i = 0; i < 27; i++) {
    const x = Math.sin(i * 9) * 0.765,
      z = Math.cos(i * 4.43) * 1.28
    cyl(flow, x, -0.104, z, 0.11 + (i % 3) * 0.04, 0.14, 0.063, i % 4 ? M.red : M.orange, 6)
  }
  bake(flow)
  const slabs = Array.from({ length: 6 }, (_, i) => {
    const tile = group(a, 0, 0, -h + ((i + 0.5) * h) / 3)
    plate(tile, 0, -0.062, 0, 1.795, 0.12, h / 3 - 0.008, 0.048, ice)
    for (let j = -2; j <= 2; j++)
      box(tile, j * 0.311, 0, Math.sin(j + i) * 0.1, 0.135, 0.005, 0.026, M.cyan).rotation.y = j + i
    return bake(tile)
  })
  return (t, p, kick) => {
    heat.uniforms.clock.value = t
    surface.visible = flow.visible = p < 0.6
    flow.position.y = 0.018 * Math.cos(t * 4) + 0.138 * kick
    slabs.forEach((tile, i) => {
      const u = smooth(0.146 + i * 0.058, 0.264 + i * 0.058, p)
      tile.visible = u > 0
      tile.position.y = (u - 1) * 0.158
      tile.scale.x = 0.002 + 0.998 * u
    })
  }
}
function choir(f, a) {
  const gems = Array.from({ length: 7 }, (_, i) => {
    const x = (i - 3) * 0.26,
      z = 0.35 * Math.sin(i * 2),
      y = 1.12 + 0.42 * Math.cos(i * 2.3)
    const g = group(a, x, 0, z)
    const c = [violet, ice, rose][i % 3]
    cyl(g, 0, y / 2, 0, 0.138, 0.187, y, c, 6)
    cyl(g, 0, y + 0.167, 0, 0, 0.138, 0.334, c, 6)
    cyl(g, 0, 0.185, 0, 0.167, 0.175, 0.046, M.brass, 6)
    cyl(f, x, 0.016, z, 0.204, 0.21, 0.043, M.gun, 12)
    return bake(g)
  })
  return (t, p, kick) =>
    gems.forEach((g, i) => {
      const crack = smooth(0.28 + 0.025 * i, 0.4 + 0.025 * i, p)
      g.rotation.z = 0.153 * Math.sin(t * 52 + i) * (pulse(0.14, 0.27, 0.45, 0.59, p) + kick * 1.76)
      g.scale.y = 1 - 0.995 * crack
      g.visible = crack < 1
    })
}
function windmill(f, a) {
  tower(f, -1, 1.99, 0.235)
  tower(f, 1, 1.49, 0.235)
  const sails = group(a, -1, 1.54, -0.033)
  for (let i = 0; i < 6; i++) {
    const blade = group(sails)
    blade.rotation.z = (i * PI) / 3
    rod(blade, [0, 0, 0], [0, 0.74, 0], 0.029, M.brass)
    plate(blade, 0.08, 0.506, 0, 0.232, 0.46, 0.069, 0.031, i % 2 ? M.teal : M.white).rotation.y = 0.35
  }
  axle(sails, 0, 0, 0, 0.132, 0.246, M.gold, 'z')
  bake(sails)
  const gate = group(a, 0.92, 0.76, 0.23)
  box(gate, -0.892, 0, 0, 1.79, 0.223, 0.191, M.gold)
  for (let i = 0; i < 7; i++)
    box(gate, -0.16 - i * 0.238, 0, -0.103, 0.112, 0.219, 0.024, M.ink).rotation.z = -0.379
  bake(gate)
  return (t, p, kick) => {
    sails.rotation.z = -28 * smooth(0.12, 0.79, p) + 9 * kick
    gate.rotation.z = -1.56 * smooth(0.27, 0.55, p)
  }
}
function scrap(f, a) {
  for (const s of sides) {
    plate(f, 1.21 * s, 0.103, 0, 0.56, 0.402, 1.41, 0.073, M.rubber)
    plate(f, 1.21 * s, 0.247, 0, 0.579, 0.117, 1.433, 0.071, M.orange)
  }
  const chunks = Array.from({ length: 12 }, (_, i) => {
    const g = group(a)
    plate(g, 0, 0, 0, 0.409, 0.382, 0.389, 0.045, i % 3 ? M.gun : M.brass)
    axle(g, 0, 0, -0.2, 0.123, 0.036, M.steel, 'z', 6)
    axle(g, 0, 0, -0.22, 0.064, 0.048, M.ink, 'z', 6)
    return bake(g)
  })
  return (t, p, kick) =>
    chunks.forEach((g, i) => {
      const u = smooth(0.14 + 0.015 * i, 0.427 + 0.015 * i, p),
        s = i % 2 ? 1 : -1,
        lift = Math.sin(PI * u)
      g.position.set(
        s * ((0.223 + 0.427 * (i % 4 > 1)) * (1 - u) + 1.208 * u),
        kick * (0.195 + 0.119 * Math.sin(31 * t + i)) +
          0.196 +
          0.395 * Math.floor(i / 4) * (1 - u) +
          (0.32 + 0.391 * (i % 4 > 1)) * u +
          1.14 * lift,
        Math.floor(i / 4) * 0.457 * u - 0.46 * u - 0.39 * lift,
      )
      g.rotation.set(PI * 2 * u, s * 0.35 * lift, s * lift)
    })
}
function garden(f, a, h) {
  plate(f, 0, -0.329, 0, 1.87, 0.219, h * 2, 0.051, M.rubber)
  for (let i = 0; i < 36; i++) {
    const x = 0.713 * Math.sin(i * 9.54),
      z = 1.33 * Math.sin(i * 4.97)
    cyl(f, x, -0.218, z, 0.095 + (i % 4) * 0.019, 0.11, 0.046, i % 4 ? M.gun : M.brass, 7)
  }
  for (const s of sides) {
    for (const z of [-0.92, 0, 0.92]) {
      const sprout = group(f, s * 0.773, -0.19, z)
      rod(sprout, [0, 0, 0], [0, 0.182, 0], 0.023, mint)
      for (const dir of sides)
        oval(sprout, 0.068 * dir, 0.193, 0, 0.042, 0.095, 0.042, dir < 0 ? leaf : mint).rotation.z =
          -dir * 1.06
    }
  }
  const pads = Array.from({ length: 6 }, (_, i) => {
    const g = group(a, 0, 0, -h + ((i + 0.5) * h) / 3)
    const s = i % 2 ? 1 : -1
    cyl(g, 0, -0.155, 0, 0.063, 0.088, 0.3, mint, 10)
    oval(g, 0.04 * s, -0.064, 0, 0.825, 0.079, 0.381, i % 2 ? mint : leaf)
    rod(g, [-0.65, -0.004, 0], [0.65, -0.004, 0], 0.018, leaf)
    flower(g, s * 0.66, 0.075, 0, i % 3 ? M.white : rose)
    return bake(g)
  })
  return (t, p, kick) =>
    pads.forEach((g, i) => {
      const u = smooth(0.17 + i * 0.052, 0.323 + i * 0.052, p) + kick * (i % 2 ? 0.55 : 0.76)
      g.visible = u > 0
      g.scale.setScalar(u + 0.093 * Math.sin(PI * u))
      g.position.y = (u - 1) * 0.26
      g.rotation.z = (1 - u) * (i % 2 ? 1 : -1) * 1.16
    })
}
function rollers(f, a) {
  const drums = Array.from({ length: 4 }, (_, i) => {
    const z = (i - 1.5) * 0.644,
      g = group(a, 0, 0.083, z)
    axle(g, 0, 0, 0, 0.24, 1.89, M.gun, 'x', 18)
    for (const s of sides) axle(f, s * 1.064, 0.081, z, 0.158, 0.221, M.brass, 'x', 10)
    for (let j = 0; j < 6; j++) {
      const row = group(g)
      row.rotation.x = (j * PI) / 3
      for (let n = -2; n <= 2; n++)
        cyl(row, n * 0.33, 0.329, 0, 0.016, 0.103, 0.211, j % 2 ? M.orange : M.steel, 6)
    }
    return bake(g)
  })
  return (t, p, kick) =>
    drums.forEach((g, i) => {
      g.rotation.x = (t - 3 * kick) * (i % 2 ? -2.4 : 2.4)
    })
}
const machines = {
  spring: turnstile,
  prism: lightLock,
  frost: lava,
  chime: choir,
  fan: windmill,
  magnet: scrap,
  seed: garden,
  bubble: rollers,
}
export function buildInvention(k, f, a, h) {
  if (!machines[k]) return
  rail(f, h, ['frost', 'seed', 'bubble'].includes(k))
  const animate = machines[k](f, a, h)
  return (t, p, wake, miss) => animate(t, p, pulse(0.249, 0.337, 0.38, 0.613, miss))
}
