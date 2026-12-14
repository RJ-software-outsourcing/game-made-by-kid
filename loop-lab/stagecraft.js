import { T, M, V, PI, group, mesh, oval, cyl, box, torus, bake } from './model-kit.js'
import { pulse, smooth, gestures } from './motion.mjs'
import { outtake } from './outtakes.mjs'

// Each device supplies its own point of contact, material and debris. Rebounds
// retain the station's colour even when two tools provoke the same pratfall.
const impact = {
  jet: [0, -0.21, 0, 0x47ceff, 'arc'],
  hammer: [0, 1, -0.3, 0xdbc4a1, 'smoke'],
  board: [0, 0.05, -0.5, 0x34cbe4, 'spray'],
  foam: [0, 0.39, -0.24, 0xff8528, 'spark'],
  cell: [-0.55, 1, -0.2, 0x7cff87, 'arc'],
  boots: [-0.8, 0.96, 0, 0x9fc5cc, 'gust'],
  striker: [-0.55, 0.54, -1.12, 0xffc339, 'spark'],
  spring: [0, 0.49, 0, 0xff7022, 'paper'],
  prism: [-1.057, 0.991, -0.689, 0xf784cb, 'arc'],
  frost: [-1.11, 0.675, -0.543, 0x7cd7ff, 'steam'],
  chime: [0, 1, 0, 0x9876f8, 'paper'],
  fan: [-1.497, 1.526, 0.94, 0x56c5ae, 'gust'],
  magnet: [0, 0.83, -0.1, 0xcb8143, 'spark'],
  seed: [-1.143, 0.46, -0.689, 0x69bc34, 'paper'],
  bubble: [0, 0.38, -0.65, 0xff79b6, 'foam'],
}
const splats = {
  zap: ['arc', 0x40dbff],
  dizzy: ['spark', 0xffbd19],
  splash: ['spray', 0x2fafff],
  soot: ['smoke', 0x37313a],
  bounce: ['paper', 0xff7834],
  ice: ['arc', 0xa2eeff],
  garden: ['paper', 0x98c225],
  suds: ['foam', 0xf5ffff],
  twirl: ['gust', 0x63c1be],
}
export function pratfall(beat, p) {
  const hit = pulse(0.49, 0.55, 0.59, 0.94, p)
  const u = Math.max(0, p - 0.52)
  const wobble = Math.sin(u * (beat === 'zap' ? 93 : 31)) * hit
  return {
    hit,
    wobble,
    shake: beat === 'ice' ? Math.sin(137 * p) * 0.045 * hit : 0,
    lean: hit * (beat === 'soot' ? 0.52 : -0.47),
    jump: beat === 'bounce' ? 0.59 * Math.abs(Math.sin(u * PI * 4.8)) * (1 - smooth(0.56, 0.94, p)) : 0,
    spin: beat === 'twirl' ? 2 * PI * smooth(0.5, 0.91, p) : 0,
  }
}
function soapFilm() {
  return new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: `varying vec3 n;void main(){n=normalMatrix*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec3 n;void main(){
      vec3 u=normalize(n);float rim=pow(1.-abs(u.z),1.5);
      vec3 tint=.54+.44*cos(vec3(.5,2.9,4.8)+12.*rim+u.y*4.);
      float shine=pow(max(0.,dot(u,normalize(vec3(-.5,.7,.56)))),62.);
      gl_FragColor=vec4(tint+shine,.085+rim*.8+shine*.74);
      #include <colorspace_fragment>
    }`,
  })
}
export function stagecraft(scene, robot, pool, burst) {
  const fx = group(scene),
    film = soapFilm()
  const shell = mesh(fx, new T.SphereGeometry(1, 36, 24), film)
  shell.castShadow = shell.receiveShadow = false
  const halo = group(fx),
    jelly = group(fx),
    frost = group(fx),
    bouquet = group(fx)
  for (let i = 0; i < 7; i++) {
    const a = (i * 2 * PI) / 7,
      x = Math.cos(a),
      z = Math.sin(a)
    const star = group(halo, 0.58 * x, 0.1 * z, 0.58 * z)
    for (let k = 0; k < 3; k++) box(star, 0, 0, 0, 0.063, 0.253, 0.059, M.gold).rotation.z = (k * PI) / 3
    oval(jelly, 0.36 * x, (i % 2) * 0.11, 0.32 * z, 0.225, 0.205, 0.23, i % 2 ? M.white : M.cyan)
    cyl(frost, 0.35 * x, 0.065, 0.35 * z, 0, 0.148, 0.62, i % 2 ? M.cyan : M.teal, 5).rotation.z =
      -x * 0.45
    oval(bouquet, 0.19 * x, 0.135, 0.19 * z, 0.146, 0.089, 0.136, i % 2 ? M.red : M.orange)
  }
  cyl(bouquet, 0, -0.14, 0, 0.039, 0.041, 0.51, M.teal, 8)
  oval(bouquet, 0, 0.19, 0, 0.126, 0.114, 0.126, M.gold)
  for (const g of [halo, jelly, frost, bouquet]) bake(g)
  const rays = [0xff6088, 0x3cf795, 0x4786ff].map((color) => {
    const beam = cyl(fx, 0, 0, 0, 0.019, 0.019, 1, new T.MeshBasicMaterial({ color }), 8)
    beam.castShadow = beam.receiveShadow = false
    return beam
  })
  // A pair of short, branching arcs crawls over the chassis after a surge.
  const bolts = group(fx)
  for (const side of [-1, 1])
    for (let j = 0; j < 6; j++) {
      const s = j % 2 ? 1 : -1
      box(bolts, side * 0.47, 0.54 - 0.211 * j, 0.187, 0.047, 0.331, 0.051, M.cyan).rotation.z =
        s * 0.814
    }
  bake(bolts)
  const waves = Array.from({ length: 4 }, (_, i) => {
    const ring = torus(
      fx,
      0,
      0,
      0,
      1,
      0.036,
      new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false }),
    )
    ring.castShadow = ring.receiveShadow = false
    return ring
  })
  const source = V(),
    target = V(),
    side = V(),
    top = V(),
    dir = V(),
    tip = V(),
    up = V(0, 1, 0),
    forward = V(0, 0, 1)
  let last = 0
  function clear() {
    for (const o of fx.children) o.visible = false
  }
  function play({ state, track, stop, id, p, time, dt, tool, pickup }) {
    clear()
    if (!id || pickup < 1) {
      last = 0
      return
    }
    const wrong = state.phase === 'mishap',
      machine = stop.kind
    const [x, z, dx, dz] = track.point(stop.center),
      y = track.heightAt(stop.center)
    const [lx, ly, lz, colour, debris] = impact[machine]
    const [, , , tint, material] = impact[id]
    target.set(x + dz * lx + dx * lz, y + ly, z - dx * lx + dz * lz)
    robot.head.getWorldPosition(top)
    if (tool)
      tool.localToWorld(
        source.set(0, id === 'hammer' ? 0.88 : id === 'board' ? 0.18 : id === 'cell' ? 0.69 : 0.76, 0),
      )
    else robot.root.localToWorld(source.set(0, 0.25, 0.16))
    if (id === 'spring') robot.root.localToWorld(source.set(0, 0.05, 0.12))
    if (id === 'bubble') {
      const k = pulse(0.065, 0.251, wrong ? 0.39 : 0.786, wrong ? 0.54 : 0.927, p)
      shell.visible = k > 0.01
      robot.root.localToWorld(shell.position.set(0, 1.17, 0))
      shell.position.lerp(source, 1 - k)
      shell.scale
        .set(1.32 + 0.04 * Math.sin(time * 11), 1.36 - 0.038 * Math.sin(time * 11), 1.32)
        .multiplyScalar(k)
      const pop = wrong ? 0.49 : 0.89
      if (last < pop && p >= pop) burst('spray', shell.position, 27, 1.92, 0x7ecddd)
    }
    if (id === 'prism') {
      rays.forEach((beam, i) => {
        beam.visible = p > 0.138 + i * 0.072 && p < 0.505
        if (!beam.visible) return
        tip.copy(target)
        tip.y += (i - 1) * 0.332
        dir.subVectors(tip, source)
        beam.scale.y = dir.length()
        beam.position.lerpVectors(source, tip, 0.5)
        beam.quaternion.setFromUnitVectors(up, dir.normalize())
      })
    }
    const outgoing = gestures[id] || wrong
    if (
      outgoing &&
      !['bubble', 'spring'].includes(id) &&
      (id === 'fan' && !wrong ? p > 0.21 && p < 0.634 : p > 0.104 && p < (id === 'seed' ? 0.265 : 0.485))
    ) {
      if (['chime', 'fan', 'magnet'].includes(id)) {
        waves.forEach((ring, i) => {
          const u = ((p - 0.104) * 5 + i * 0.25) % 1
          const s = id === 'magnet' ? 1 - u : u
          ring.visible = true
          ring.material.color.setHex(id === 'magnet' && i % 2 ? 0x3684ff : tint)
          ring.material.opacity = Math.sin(u * PI) * 0.8
          ring.scale.setScalar(0.09 + s * (id === 'fan' ? 0.5 : 0.76))
          ring.position.lerpVectors(source, target, s)
          ring.quaternion.setFromUnitVectors(forward, dir.subVectors(target, source).normalize())
        })
      }
      if (!['foam', 'jet', 'board', 'hammer'].includes(id)) {
        pool.stream('cast', id === 'frost' ? 101 : 38, dt, () => {
          const life = id === 'seed' ? 0.29 : 0.23
          dir.subVectors(target, source).divideScalar(life)
          const scatter = () => Math.random() * 0.84 - 0.42
          pool.emit(
            material,
            source.x,
            source.y,
            source.z,
            dir.x + scatter(),
            dir.y + scatter() + (id === 'seed' ? 0.81 : 0),
            dir.z + scatter(),
            0.18,
            life,
            tint,
          )
        })
      }
    }
    if (!wrong) {
      const accent = {
        jet: 0.84,
        hammer: 0.56,
        board: 0.75,
        foam: 0.53,
        cell: 0.65,
        boots: 0.26,
        striker: 0.635,
        spring: 0.79,
        prism: 0.47,
        frost: 0.48,
        chime: 0.37,
        fan: 0.46,
        magnet: 0.49,
        seed: 0.45,
        bubble: 0.86,
      }[id]
      if (last < accent && p >= accent) {
        if (['spring', 'bubble', 'jet', 'board', 'boots'].includes(id))
          robot.root.localToWorld(target.set(0, 0.124, 0))
        if (id === 'striker')
          target.set(
            x + 0.42 * dz + (stop.half - 0.226) * dx,
            y + 0.36,
            z - 0.42 * dx + (stop.half - 0.226) * dz,
          )
        burst(debris, target, 16, 1.36, colour)
      }
      if (['seed', 'chime', 'frost', 'magnet'].includes(id) && p > 0.2 && p < 0.54)
        pool.stream('bloom', 44, dt, () => {
          tip
            .copy(target)
            .addScaledVector(
              side.set(dz, 0, -dx),
              (Math.random() - 0.5) * (['seed', 'frost'].includes(id) ? 0.36 : 1.38),
            )
          burst(debris, tip, 1, 1.3, colour)
        })
    } else {
      const { beat } = outtake(id, machine)
      const [type, col] = splats[beat]
      if (last < 0.31 && p >= 0.31) burst(debris, target, 21, 1.64, colour)
      if (p > 0.285 && p < 0.53) {
        // A distinct stream tied to each tool meets the machine's return volley.
        pool.stream('wrong-tool', 68, dt, () => {
          const life = 0.21
          dir.subVectors(target, source).divideScalar(life)
          pool.emit(material, source.x, source.y, source.z, dir.x, dir.y + 0.45, dir.z, 0.2, life, tint)
        })
      }
      if (p >= 0.31 && p < 0.51) {
        // A rising ribbon flies out of the actual fixture and lands on KIP.
        const u = (p - 0.31) / 0.2
        tip.lerpVectors(target, top, u)
        tip.y += 0.74 * Math.sin(PI * u)
        tip.addScaledVector(side.set(dz, 0, -dx), 0.34 * Math.sin(PI * 2 * u))
        burst(type, tip, 3, 0.43, col)
      }
      if (last < 0.51 && p >= 0.51) burst(type, top, 34, 2.32, col)
      if (p >= 0.51) {
        const u = pulse(0.51, 0.58, 0.83, 0.983, p)
        if (beat === 'zap') {
          bolts.visible = true
          bolts.position.copy(top)
          bolts.scale.setScalar(u * (1 + 0.172 * Math.sin(p * 132)))
          bolts.rotation.y = time * 17
        }
        const gag = { dizzy: halo, suds: jelly, ice: frost, garden: bouquet, twirl: halo, bounce: halo }[
          beat
        ]
        if (gag) {
          gag.visible = true
          gag.position.copy(top)
          gag.position.y += gag === halo ? 0.84 : gag === bouquet ? 0.79 : 0.38
          gag.rotation.y = time * (gag === halo ? 6 : 1.49)
          gag.scale.setScalar(u)
        }
        pool.stream('rebound', u * 49, dt, () => burst(type, top, 1, 1.32, col))
      }
    }
    last = p
  }
  return { play, clear }
}
