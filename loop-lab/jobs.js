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
import { contact, maple, plant, plush, grain, flyingFox } from './organic.js'
import { pulse, smooth, clamp, batContact, batImpact, castPose } from './motion.mjs'
const sides = [-1, 1],
  sun = mat(0xffbc1c, 0.05, 0.46),
  bark = mat(0x7e4327, 0, 0.76),
  dirt = grain(0x613719)
const drop = mat(0x39adfc, 0.14, 0.18, { transparent: true, opacity: 0.78, depthWrite: false })
const chocolate = plush(0xad6238),
  cream = plush(0xffe6ba),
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
  contact(cart, 0, 0, 1.63, 1.088)
  for (const s of sides) {
    for (const x of [-0.471, 0.534]) {
      box(chassis, x, 1.294, s * 0.319, 0.102, 0.153, 0.036, M.gun)
      axle(chassis, x, 1.264, s * 0.347, 0.021, 0.026, M.brass, 'z', 8)
    }
    box(chassis, 0.513, 0.509, s * 0.334, 0.163, 0.073, 0.024, M.light)
    box(chassis, -0.496, 0.509, s * 0.334, 0.106, 0.073, 0.024, M.red)
    plate(chassis, s * 0.611, 0.792, 0, 0.065, 0.228, 0.419, 0.021, M.steel)
  }
  tube(
    chassis,
    [
      [-0.234, 1.415, 0],
      [-0.201, 1.536, 0],
      [0.283, 1.536, 0],
      [0.31, 1.415, 0],
    ],
    0.033,
    M.gun,
  )
  box(chassis, 0.343, 0.696, -0.309, 0.281, 0.061, 0.021, M.gold)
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
  for (let j = 0; j < 24; j++) {
    const u = (j * PI) / 12
    box(wheel, 0.467 * Math.cos(u), 0.467 * Math.sin(u), 0, 0.023, 0.045, 0.086, M.rubber).rotation.z = u
  }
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
  contact(a, x + 0.108, z, 1.27, 1.039, 0.039)
  cyl(f, x, 0.231, z, 0.397, 0.288, 0.461, matClay)
  cyl(f, x, 0.429, z, 0.442, 0.42, 0.113, matClay)
  torus(f, x, 0.39, z, 0.412, 0.023, M.brass, 'y')
  const soil = cyl(a, x, 0.489, z, 0.393, 0.388, 0.022, bark)
  const stem = group(a, x, 0.507, z + 0.194)
  stem.rotation.order = 'YXZ'
  stem.rotation.y = -0.118
  const { face, rings } = plant(stem)
  for (const y of [0.061, 0.102, 0.341, 0.449]) torus(f, x, y, z, 0.288 + 0.238 * y, 0.009, M.brass, 'y')
  const clay = dirt
  for (let i = 0; i < 28; i++) {
    const r = 0.361 * Math.sqrt(i / 28),
      theta = i * 2.4
    const pebble = new T.Mesh(
      new T.IcosahedronGeometry(0.024 + 0.013 * Math.cos(i)),
      i % 3 ? clay : bark,
    )
    pebble.position.set(x + Math.cos(theta) * r, 0.496, z + Math.sin(theta) * r)
    pebble.scale.y = 0.56
    f.add(pebble)
  }
  const stream = Array.from({ length: 19 }, () => oval(a, 0, 0, 0, 0.029, 0.049, 0.031, drop))
  return (t, p, k) => {
    const u = smooth(0.227, 0.554, p)
    stem.rotation.z = -1.372 * (1 - u) + 0.038 * Math.sin(3 * t) + k * 0.24
    face.rotation.x = -0.74 * (1 - u) - 0.12
    face.rotation.y = 0.49 + 0.515 * u
    rings.forEach((o, i) => {
      o.scale.x = o.scale.y = 0.774 + 0.226 * u
      o.scale.z = 1.97 - u + 0.094 * Math.sin(4 * t + i)
      o.rotation.z = 0.056 * (1 - u) * Math.sin(3 * t + i)
    })
    face.rotation.x += 0.13 * Math.sin(PI * u * 2) * u
    face.rotation.z = 0.069 * Math.sin(t * 1.73)
    soil.material = p > 0.253 ? dirt : bark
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
const matClay = grain(0xe67149)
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
    for (const y of [0.086, 0.891, 1.046]) cyl(f, s * 0.992, y, -0.56, 0.133, 0.142, 0.054, M.brass)
    plate(f, s * 0.992, 0.045, -0.56, 0.236, 0.084, 0.378, 0.039, M.gun)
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
  const pile = Array.from({ length: 42 }, (_, i) => maple(a, i))
  const pads = Array.from({ length: 8 }, (_, i) =>
    contact(a, 0.597 * Math.sin(i * 11), -0.8 + i * 0.206, 1.11, 0.716),
  )
  return (t, p, k) => {
    pads.forEach((pad, i) => {
      const v = smooth(0.17, 0.49, p)
      pad.position.x = 0.597 * Math.sin(i * 11) * (1 - v) - 1.42 * v
      pad.position.z = (-0.8 + i * 0.206) * (1 - 0.5 * v)
      pad.position.y = 0.008 + v * 0.019
    })
    pile.forEach((o, i) => {
      const x = 0.721 * Math.sin(i * 14.13),
        z = -0.971 + 1.791 * ((i * 0.6283) % 1)
      const u = smooth(0.206 + 0.106 * (i % 2) - x * 0.044, 0.419 + 0.113 * (i % 2) - x * 0.033, p)
      const lift = Math.sin(PI * u)
      o.position.set(
        x * (1 - u) - (1.482 + 0.322 * Math.cos(i)) * u,
        0.039 +
          0.012 * (i % 3) +
          u * 0.024 * (i % 5) +
          lift * (0.159 + (0.579 * (i % 5)) / 4) +
          0.211 * k,
        z * (1 - 0.44 * u) + 0.223 * lift,
      )
      o.rotation.set(
        0.072 * Math.sin(t * 4 + i) + lift * i * 0.21,
        i * 1.717 + u * (3 + Math.cos(i)),
        lift * 3 + k,
      )
    })
  }
}
function drawbridge(f, a) {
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
  for (let j = 0; j < 9; j++) {
    for (const s of sides) cyl(span, s * 0.798, 0.033, -0.108 - 0.217 * j, 0.029, 0.029, 0.01, M.gun, 8)
  }
  for (const s of sides) {
    box(span, s * 0.72, 0.034, -0.97, 0.021, 0.01, 1.893, M.gun)
    for (const y of [0.163, 1.864, 2.024]) cyl(f, s * 0.94, y, 1.085, 0.112, 0.118, 0.068, M.brass)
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
    z = -0.89
  for (const s of sides) {
    box(f, s * 1.018, 0.023, 0, 0.131, 0.047, 2.641, M.steel)
    for (let i = 0; i < 6; i++)
      cyl(f, s * 1.018, 0.048, -1.168 + 0.458 * i, 0.026, 0.031, 0.009, M.gun, 8)
  }
  cyl(f, x, 0.008, z, 0.323, 0.339, 0.017, M.ink)
  torus(f, x, 0.019, z, 0.304, 0.019, M.steel, 'y')
  torus(f, x, 0.017, z, 0.251, 0.009, M.gun, 'y')
  for (let i = -3; i <= 3; i++)
    box(f, x + i * 0.074, 0.022, z, 0.028, 0.022, 2 * Math.sqrt(0.285 ** 2 - (i * 0.074) ** 2), M.pearl)
  for (let i = 0; i < 8; i++)
    cyl(
      f,
      x + 0.303 * Math.cos(i * 0.7854),
      0.037,
      z + 0.303 * Math.sin(i * 0.7854),
      0.013,
      0.016,
      0.008,
      M.gun,
      6,
    )
  const uniforms = { clock: { value: 0 }, empty: { value: 0 }, surge: { value: 0 } }
  const water = new T.Mesh(
    new T.PlaneGeometry(1.926, 2.629),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms,
      vertexShader: `varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 st;uniform float clock,empty,surge;
  void main(){
   vec2 pt=(st-.5)*vec2(1.926,-2.629),relative=pt+vec2(.38,.89);
   float r=length(relative),a=atan(relative.y,relative.x);
   float margin=min(.959-abs(pt.x),1.31-abs(pt.y));
   float ripple=sin(r*38.-clock*7.)*.021+sin(pt.x*11.+pt.y*15.+clock*2.)*.014;
   float shore=min(margin,.913-length(pt*vec2(1.,.69))+.144*sin(pt.x*5.+pt.y*3.)+ripple);
   float wet=mix(shore,2.32*(1.-empty)-r,smoothstep(.035,.86,empty));
   wet=min(shore,wet);
   float wave=sin(r*62.-clock*13.)*exp(-r*2.1);
   float whirl=sin(3.*a+21.*r-clock*(4.+5.*surge));
   float bend=.21*sin(pt.y*11.+clock)+.123*cos(pt.x*21.-clock*.8);
   float reflected=pt.x*2.5+pt.y*3.2+ripple*11.+.41*wave+.92*whirl*surge*exp(-r)+bend;
   float light=clamp(.52+.28*cos(reflected)+.17*sin(1.6*reflected+pt.x*1.9)+.08*cos(pt.y*11.+clock),0.,1.);
   vec3 water=mix(vec3(.021,.166,.243),vec3(.242,.667,.86),light);
   water+=.53*pow(light,16.)+.27*(1.-smoothstep(.006,.034,wet));
   water+=.047*wave+.036*whirl*exp(-r*3.);
   water+=vec3(.73,.91,1.)*pow(.5+.5*whirl,12.)*smoothstep(.04,.24,r)*(1.-smoothstep(.16,.68,r))*(.21+surge*.84);
   gl_FragColor=vec4(water,smoothstep(0.,.017,wet)*(.49+.25*light)*(.39+.61*smoothstep(.18,.41,r))*(1.-smoothstep(.86,1.,empty)));
   #include <colorspace_fragment>
  }`,
    }),
  )
  water.userData.ownFx = true
  water.rotation.x = -PI / 2
  a.add(water)
  const bubbles = Array.from({ length: 9 }, () => oval(a, 0, 0, 0, 0.02, 0.02, 0.02, drop))
  return (t, p, k) => {
    const u = smooth(0.394, 0.64, p),
      flow = pulse(0.231, 0.428, 0.529, 0.641, p)
    water.visible = u < 1
    water.position.y = 0.046 - 0.036 * u
    uniforms.empty.value = u
    uniforms.clock.value = t
    uniforms.surge.value = flow + k
    bubbles.forEach((o, i) => {
      const q = (t * 2.4 + i * 0.178) % 1,
        theta = i * 2.4 + q * 1.9
      o.visible = flow + k > 0.02
      o.position.set(
        x + (0.337 - q * 0.14) * Math.sin(theta),
        0.037 + (0.076 + k * 0.149) * Math.sin(PI * q),
        z + (0.337 - q * 0.14) * Math.cos(theta),
      )
      o.scale.setScalar(0.037 * (flow + k) * Math.sin(PI * q))
    })
  }
}

const plushDark = plush(0x63301d),
  toe = plush(0xc88869)
const beadEye = mat(0x1d0c04, 0.12, 0.105),
  piping = mat(0xffce8d, 0, 0.81)
const tie = grain(0xd72a19),
  cushion = plush(0x7160bd)
function bear(f, a) {
  bay(f, -1)
  const shade = contact(a, 0, 0, 1.65, 1.05)
  const bed = group(f, -1.443, 0.107, 0)
  oval(bed, 0, 0, 0, 0.613, 0.119, 0.702, cushion)
  torus(bed, 0, 0.003, 0, 0.579, 0.019, piping, 'y').scale.y = 1.143
  const root = group(a),
    body = group(root, 0, 0.154, 0),
    head = group(body, 0, 0.815, -0.086)
  const vest = group(body),
    face = group(head)
  oval(vest, 0, 0.335, 0, 0.361, 0.414, 0.307, chocolate)
  oval(vest, 0, 0.341, -0.184, 0.289, 0.308, 0.149, cream)
  oval(face, 0, 0.096, 0, 0.436, 0.383, 0.368, chocolate)
  oval(face, 0, 0.009, -0.106, 0.413, 0.253, 0.275, chocolate)
  oval(face, 0, -0.034, -0.303, 0.227, 0.159, 0.148, cream)
  oval(face, 0, 0.017, -0.441, 0.083, 0.059, 0.046, beadEye)
  oval(face, -0.03, 0.044, -0.479, 0.024, 0.009, 0.005, M.pearl)
  rod(face, [0, 0.001, -0.449], [0, -0.067, -0.452], 0.008, plushDark)
  // Double rows of thread along the forehead and belly seam.
  for (let i = 0; i < 11; i++) {
    const q = 0.445 + i * 0.185
    rod(
      face,
      [-0.006, 0.096 + 0.384 * Math.sin(q), -0.37 * Math.cos(q)],
      [0.009, 0.096 + 0.385 * Math.sin(q + 0.055), -0.37 * Math.cos(q + 0.055)],
      0.0053,
      plushDark,
    )
  }
  for (let j = -3; j <= 3; j++) {
    const y = 0.285 + 0.041 * j
    const z = -0.186 - 0.149 * Math.sqrt(1 - ((y - 0.341) / 0.309) ** 2)
    rod(vest, [-0.007, y, z], [0.008, y + 0.018, z], 0.005, chocolate)
  }
  const eyes = [],
    feet = [],
    arms = []
  for (const s of sides) {
    const ear = group(face, s * 0.317, 0.356, 0)
    ear.rotation.y = -s * 0.4
    oval(ear, 0, 0, 0, 0.166, 0.169, 0.113, chocolate)
    oval(ear, 0, 0, -0.067, 0.109, 0.106, 0.064, toe)
    oval(ear, 0, -0.017, -0.088, 0.077, 0.075, 0.046, plushDark)
    const eye = group(head, s * 0.189, 0.104, -0.339)
    eye.rotation.y = -0.32 * s
    oval(eye, 0, 0, 0, 0.05, 0.057, 0.041, beadEye)
    oval(eye, -0.013, 0.016, -0.038, 0.014, 0.014, 0.008, M.white)
    oval(eye, 0.018, -0.018, -0.037, 0.006, 0.006, 0.004, M.light)
    const lid = tube(
      head,
      [
        [s * 0.139, 0.092, -0.361],
        [s * 0.191, 0.067, -0.342],
        [s * 0.249, 0.096, -0.31],
      ],
      0.012,
      plushDark,
      10,
    )
    eyes.push({ eye, lid })
    tube(
      face,
      [
        [0, -0.06, -0.451],
        [s * 0.052, -0.09, -0.435],
        [s * 0.107, -0.063, -0.428],
      ],
      0.009,
      plushDark,
      10,
    )
    tube(
      face,
      [
        [s * 0.149, 0.204, -0.331],
        [s * 0.19, 0.221, -0.315],
        [s * 0.236, 0.217, -0.29],
      ],
      0.012,
      plushDark,
      10,
    )
    const foot = group(root, s * 0.222, 0.102, -0.105)
    oval(foot, 0, 0, 0, 0.171, 0.166, 0.227, chocolate)
    oval(foot, 0, 0.06, 0.073, 0.158, 0.239, 0.166, chocolate)
    oval(foot, 0, -0.022, -0.165, 0.127, 0.119, 0.077, cream)
    oval(foot, 0, -0.048, -0.226, 0.067, 0.054, 0.023, toe)
    for (let i = -1; i <= 1; i++)
      oval(foot, 0.057 * i, 0.036 - 0.016 * Math.abs(i), -0.222, 0.02, 0.026, 0.015, toe)
    feet.push(bake(foot))
    const arm = group(body, s * 0.311, 0.549, 0.001)
    oval(arm, 0, -0.153, 0, 0.135, 0.257, 0.142, chocolate)
    oval(arm, 0, -0.287, -0.034, 0.145, 0.145, 0.149, chocolate)
    oval(arm, 0, -0.319, -0.135, 0.103, 0.089, 0.067, cream)
    arms.push(bake(arm))
    const loop = group(vest, s * 0.102, 0.622, -0.303)
    loop.rotation.z = s * 0.15
    oval(loop, 0, 0, 0, 0.115, 0.092, 0.055, tie)
    oval(loop, s * 0.067, 0, -0.035, 0.031, 0.063, 0.023, M.red)
    oval(loop, -s * 0.013, -0.091, 0.018, 0.051, 0.104, 0.031, tie).rotation.z = s * 0.44
  }
  oval(vest, 0, 0.617, -0.337, 0.067, 0.073, 0.064, M.red)
  bake(vest)
  bake(face)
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
    const stretch = pulse(0.166, 0.253, 0.313, 0.461, p)
    const breath = Math.sin(3.22 * t)
    const sit = 1 - wake + smooth(0.519, 0.64, p)
    root.rotation.y = 0.51 + 1.06 * Math.sin(PI * step) + 0.052 * walk
    root.rotation.z = 0.097 * walk
    root.position.set(
      -1.432 * step,
      0.067 + 0.064 * Math.abs(walk) + 0.206 * step,
      0.119 * Math.sin(step * PI),
    )
    shade.position.x = root.position.x
    shade.position.y = 0.009 + 0.217 * smooth(0.71, 1, step)
    body.position.y = 0.214 - 0.112 * sit + 0.034 * stretch
    body.scale.y = 1 + 0.022 * breath
    body.rotation.x = 0.109 * sit + 0.068 * walk
    head.rotation.x = -0.442 * (1 - wake) + k * 0.47 + 0.036 * breath + 0.179 * stretch + 0.126 * step
    head.rotation.z = 0.241 * (1 - wake) + 0.166 * step + 0.061 * walk
    const open = wake * (1 - pulse(0.342, 0.358, 0.368, 0.391, p)) * (1 - smooth(0.68, 0.813, p))
    eyes.forEach(({ eye, lid }, i) => {
      eye.visible = open > 0.044
      eye.scale.y = Math.max(0.006, open)
      lid.visible = open <= 0.044
      feet[i].position.z = -0.083 - 0.176 * sit + sides[i] * walk * 0.132
      feet[i].position.y = 0.102 + 0.084 * Math.max(0, sides[i] * walk)
      feet[i].rotation.x = 0.473 * sit + 0.23 * walk * sides[i]
      arms[i].rotation.z = sides[i] * (0.23 + 2.17 * stretch - 0.479 * sit)
      arms[i].rotation.x = walk * 0.583 * sides[i] + 0.832 * sit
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
const rockPalette = [0x4c4851, 0x776861, 0x615c63].map(grain)
function cave(f, a) {
  const basalt = rockPalette
  // Broken rock faces stand on two steel footings. Each course locks into the arch.
  function stone(x, y, z, w, h, d, i) {
    const geo = new T.DodecahedronGeometry(1, 0),
      pos = geo.attributes.position
    for (let j = 0; j < pos.count; j++) {
      const v = new T.Vector3().fromBufferAttribute(pos, j)
      const rough = 1 + 0.116 * Math.sin(i * 3.3 + v.x * 6 + v.z * 7 + v.y * 8)
      pos.setXYZ(j, v.x * rough, v.y * rough, v.z * rough)
    }
    geo.computeVertexNormals()
    const rock = new T.Mesh(geo, basalt[i % 3])
    rock.position.set(x, y, z)
    rock.scale.set(w, h, d)
    rock.rotation.z = 0.18 * Math.sin(i * 1.96)
    f.add(rock)
  }
  for (const s of sides) {
    plate(f, 1.128 * s, 0.086, 0, 0.697, 0.172, 1.433, 0.102, M.steel)
    for (let i = 0; i < 6; i++) {
      const x = s * (1.163 - 0.191 * smooth(3, 6, i)),
        y = 0.293 + i * 0.446
      stone(x, y, 0.018, 0.43, 0.391, 0.769, i)
      stone(x + 0.057 * s, y - 0.015, -0.52, 0.357, 0.327, 0.373, 2 * i + 1)
      if (i % 2 === 0) stone(x + 0.312 * s, y - 0.066, -0.53, 0.159, 0.229, 0.286, 3 * i + 1)
    }
    for (let i = 0; i < 5; i++)
      stone(
        s * (1.06 + 0.314 * Math.sin(i * 4)),
        0.121,
        -0.812 + 0.095 * Math.cos(i * 5),
        0.168,
        0.118,
        0.139,
        i,
      )
  }
  for (let i = -2; i <= 2; i++) {
    stone(i * 0.397, 2.883 - 0.023 * i * i, 0, 0.491, 0.401, 0.788, i + 6)
    stone(i * 0.397, 2.907 - 0.021 * i * i, -0.587, 0.383, 0.302, 0.367, i + 7)
    cyl(f, i * 0.331, 2.607, 0.181, 0.132, 0.008, 0.34 + 0.161 * Math.sin(i * 7), basalt[0], 6)
  }
  const beam = cyl(a, 0, 0, 0, 0.741, 0.042, 2.141, beamMat)
  beam.castShadow = false
  const bats = Array.from({ length: 5 }, (_, i) => flyingFox(a, i))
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
        s * (0.427 + 0.079 * Math.cos(t * 2.1 + i)) + s * v * v * 2.66,
        0.781 + 0.321 * i + 0.109 * Math.cos(t * 3.22 + i) + 1.22 * v * v + k * 0.227,
        -0.42 - 0.191 * Math.sin(t * 2.78 + i) - 1.26 * v,
      )
      g.rotation.y = 0.467 + 0.19 * Math.cos(3 * t + i) - s * 1.39 * v
      g.rotation.z = -s * (0.23 * Math.sin(2 * t + i) + 0.37 * Math.sin(PI * v))
      g.scale.setScalar((0.851 + 0.084 * Math.sin(i)) * (1 - smooth(0.792, 1, v)))
      wings.forEach((o, j) => {
        const phase = (13.6 + i) * t + i * 0.87
        o.rotation.z = sides[j] * (0.745 * Math.sin(phase) - 0.05)
        o.rotation.y = sides[j] * (0.37 * Math.cos(phase) - 0.11)
      })
    })
  }
}
function pitch(f, a) {
  // Two narrow foul poles and a stitched home plate leave the centre line open.
  for (const s of sides) {
    cyl(f, s * 1.041, 0.659, 1.094, 0.031, 0.043, 1.317, sun)
    for (let i = 0; i < 3; i++) cyl(f, s * 1.041, 0.933 + i * 0.139, 1.094, 0.035, 0.036, 0.065, M.ink)
    for (let i = 0; i < 4; i++) box(f, s * 0.792, 0.009, -1.02 + 0.521 * i, 0.025, 0.01, 0.372, M.white)
  }
  plate(f, 0, 0.012, -0.635, 0.586, 0.018, 0.42, 0.029, M.white)
  const ballShadow = contact(a, 0, 0, 0.466, 0.361, 0.033)
  const ball = group(a)
  oval(ball, 0, 0, 0, 0.171, 0.171, 0.171, M.ceramic)
  const seam = (t) => {
    const y = 0.093 * Math.cos(t * 2),
      r = Math.sqrt(0.171 ** 2 - y * y)
    return [r * Math.sin(t), y, r * Math.cos(t)]
  }
  tube(
    ball,
    Array.from({ length: 85 }, (_, i) => seam((i * PI) / 42)),
    0.0045,
    M.red,
    96,
  )
  for (let j = 0; j < 40; j++) {
    const t = (PI * j) / 20,
      [x, y, z] = seam(t)
    const stitch = box(ball, x, y, z, 0.008, 0.032, 0.009, M.red)
    stitch.rotation.set(0.18, t, 0.73 * Math.sin(t * 4) + 0.36, 'YXZ')
  }
  bake(ball)
  const [x, y, z] = batContact()
  const flash = group(a, x, y, z)
  for (let j = 0; j < 9; j++) {
    const ray = group(flash)
    ray.rotation.z = (PI * 2 * j) / 9
    cyl(ray, 0, 0.29, 0, 0.002, 0.023, 0.136 + (j % 3) * 0.038, j % 2 ? M.gold : M.light, 6)
  }
  bake(flash)
  const streaks = [-1, 0, 1].map(() => cyl(a, 0, 0, 0, 0.018, 0.002, 1, M.light, 7))
  const flight = (v) => new T.Vector3(x + 3.89 * v, y + 6.2 * v - 4.78 * v * v, z + 6.2 * v)
  return (t, p, k) => {
    const bounce = 0.5 - 0.5 * Math.cos(4.3 * t),
      wind = smooth(0, 0.128, p)
    const u = phase(p, 0.128, batImpact),
      v = phase(p, batImpact, 0.753)
    const resting = 0.19 + 1.152 * Math.abs(Math.sin(4.3 * t))
    ball.visible = v < 0.999
    if (v > 0) ball.position.copy(flight(v))
    else
      ball.position.set(
        -0.196 + (x + 0.196) * u,
        resting * (1 - wind) + (y + 0.39 * Math.sin(u * PI)) * wind + 0.31 * k,
        (bounce * 1.55 - 0.453) * (1 - wind) + (1.285 + (z - 1.285) * u) * wind - 1.22 * k,
      )
    ballShadow.visible = v < 0.024
    ballShadow.position.x = ball.position.x
    ballShadow.position.z = ball.position.z
    ball.rotation.set(7 * t * (1 - wind) + u * 7 + v * 27, u * 3.31, -0.32 - v * 18)
    flash.visible = v > 0 && v < 0.128
    flash.scale.setScalar(Math.sin(PI * clamp(v / 0.128)) * 1.245)
    streaks.forEach((o, i) => {
      o.visible = v > 0 && v < 0.74
      if (!o.visible) return
      const tail = flight(Math.max(0, v - 0.126 + i * 0.015)),
        vec = ball.position.clone().sub(tail)
      o.scale.y = vec.length()
      o.position.lerpVectors(tail, ball.position, 0.5)
      o.position.y += (i - 1) * 0.079
      o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), vec.normalize())
    })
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
  for (const z of [-0.378, 1.48]) {
    cyl(pipe, 0, -0.936, z, 0.211, 0.217, 0.126, M.brass)
    cyl(pipe, 0, -0.856, z, 0.169, 0.169, 0.038, M.gun)
    for (let j = 0; j < 6; j++)
      cyl(
        pipe,
        0.169 * Math.cos((j * PI) / 3),
        -0.867,
        z + 0.169 * Math.sin((j * PI) / 3),
        0.024,
        0.024,
        0.024,
        M.steel,
        6,
      )
  }
  for (const z of [0.414, 0.865]) {
    torus(pipe, 0, 0, z, 0.131, 0.021, M.teal)
    torus(pipe, 0, 0, z + 0.045, 0.129, 0.012, M.brass)
  }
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
  const balloonShade = contact(a, -0.138, 0, 1.972, 1.253)
  const g = group(a, -0.138, 1.17, 0.034)
  const skin = new T.SphereGeometry(1, 40, 28),
    position = skin.attributes.position
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i),
      r = 1 + 0.151 * y
    position.setXYZ(i, position.getX(i) * 0.731 * r, y * 0.879, position.getZ(i) * 0.73 * r)
  }
  skin.computeVertexNormals()
  const body = new T.Mesh(skin, latex)
  body.userData.ownGeometry = true
  body.castShadow = true
  g.add(body)
  torus(g, 0, -0.86, 0, 0.055, 0.021, latex, 'y')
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
    balloonShade.visible = g.visible = p < 0.277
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
  bat: pitch,
  tape: leak,
  pin: balloon,
}
