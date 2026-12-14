import {
  T,
  PI,
  M,
  group,
  mesh,
  plate,
  box,
  oval,
  rod,
  axle,
  torus,
  cyl,
  bake,
  studioFloorY,
} from './model-kit.js'
import { smooth, clamp, hammerHits } from './motion.mjs'
import { patrolTraffic } from './patrol.mjs'
import { deckY } from './track.mjs'

export function breakawayWall(fixed, moving) {
  for (const side of [-1, 1]) {
    plate(fixed, side * 0.98, 0.16, 0, 0.2, 0.32, 0.56, 0.045, M.gun)
    plate(fixed, side * 0.98, 0.36, 0, 0.15, 0.12, 0.38, 0.03, M.orange)
  }
  // Adjacent slabs share their uneven seams. Each tumbles about its own centre of mass.
  const joints = [
    [0.04, 0],
    [-0.115, 0.52],
    [0.085, 1.03],
    [-0.04, 1.57],
  ]
  const pieces = []
  for (const side of [-1, 1]) {
    for (let row = 0; row < 3; row++) {
      const [a, lo] = joints[row],
        [b, hi] = joints[row + 1]
      const outer = side * 0.93,
        inner = (a + b) / 2
      const x = (outer + inner) / 2,
        y = (lo + hi) / 2
      const pivot = group(moving, x, y, 0)
      const outline = new T.Shape()
      const points = [
        [outer, lo],
        [a, lo + (row % 2) * 0.062],
        [b, hi + ((row + 1) % 2) * 0.062 * (row < 2)],
        [outer, hi],
      ]
      points.forEach(([px, py], i) =>
        outline[i ? 'lineTo' : 'moveTo']((px - x) * 0.978, (py - y) * 0.967),
      )
      outline.closePath()
      const face = new T.ExtrudeGeometry(outline, {
        depth: 0.22,
        bevelEnabled: true,
        bevelThickness: 0.012,
        bevelSize: 0.012,
        bevelSegments: 1,
      })
      face.translate(0, 0, -0.11)
      mesh(pivot, face, row === 1 ? M.white : M.ceramic)
      for (const dir of [-1, 1]) {
        if (row === 2) {
          const mark = torus(pivot, side * 0.72 - x, 1.26 - y, dir * 0.131, 0.13, 0.018, M.orange)
          mark.castShadow = false
          axle(pivot, side * 0.72 - x, 1.26 - y, dir * 0.132, 0.046, 0.012, M.gun, 'z', 16)
        }
        box(
          pivot,
          outer * 0.78 - x,
          0,
          dir * 0.128,
          0.07,
          0.27,
          0.012,
          row === 1 ? M.gun : M.gold,
        ).rotation.z = -0.32
      }
      bake(pivot)
      face.dispose()
      pieces.push({ pivot, x, y, row, side })
    }
  }
  const socket = group(moving, -0.72, 1.26, -0.142)
  socket.name = 'Wall strike mark'
  socket.userData.otherHand = group(moving, 0.72, 1.26, -0.142)
  return {
    socket,
    update(p, shake = 0) {
      const ring = Math.max(0, p - hammerHits[0])
      const tremor = 0.127 * shake + Math.sin(ring * 90) * Math.exp(-ring * 24) * 0.047
      for (const { pivot, x, y, row, side } of pieces) {
        const t = clamp((p - hammerHits[1] - row * 0.006) / (0.19 + row * 0.025))
        const drift = 1 - (1 - t) ** 2
        const finalX = side * (1.82 + row * 0.35)
        const finalZ = (row - 1) * 0.66 + side * 0.15
        pivot.position.set(
          x + (finalX - x) * drift,
          y + (studioFloorY - deckY + 0.15 - y) * t * t + (0.27 + row * 0.1) * 4 * t * (1 - t),
          tremor * (1 - t) + finalZ * drift,
        )
        pivot.rotation.order = 'YXZ'
        pivot.rotation.set(
          ((side * PI) / 2) * smooth(0, 1, t),
          side * (0.34 + row * 0.4) * drift,
          side * tremor * (1 - t),
        )
      }
    },
  }
}

export function liveField(fixed, moving) {
  // A shallow electrical service well sits below both approach decks.
  plate(fixed, 0, -0.56, 0, 2.04, 0.105, 3.1, 0.075, M.gun)
  for (const z of [-1.24, -0.58, 0.29, 1.22]) box(fixed, 0, -0.496, z, 1.65, 0.017, 0.033, M.rubber)
  for (const side of [-1, 1]) {
    plate(fixed, side * 0.963, -0.434, 0, 0.145, 0.12, 3.07, 0.036, M.dark)
    box(fixed, side * 0.964, -0.364, 0, 0.059, 0.025, 2.95, M.brass)
    for (const z of [-0.87, 0, 0.87]) {
      axle(fixed, side * 0.911, -0.365, z, 0.098, 0.124, M.ceramic, 'x', 12)
      axle(fixed, side * 0.844, -0.365, z, 0.065, 0.055, M.steel, 'x', 12)
      oval(fixed, side * 0.815, -0.365, z, 0.035, 0.035, 0.043, M.cyan)
    }
  }
  const mat = new T.ShaderMaterial({
    uniforms: { clock: { value: 0 }, surging: { value: 0 } },
    transparent: true,
    depthWrite: false,
    side: T.FrontSide,
    toneMapped: false,
    vertexShader:
      'varying vec2 pos; void main(){pos=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 pos;uniform float clock;uniform float surging;
      float hash(float n){return fract(sin(n*17.13+2.1)*4375.51);}
      float jag(float x,float tick,float lane){
        float k=x*12.;float i=floor(k);
        return mix(hash(i+tick*17.+lane*71.),hash(i+1.+tick*17.+lane*71.),fract(k))-.5;
      }
      void main(){
        float x=pos.x, glow=0.,core=0., fil=0.;
        for(int i=0;i<3;i++){
          float lane=float(i), time=clock*8.+lane*.41, tick=floor(time);
          float v=mix(jag(x,tick,lane),jag(x,tick+1.,lane),smoothstep(.34,.92,fract(time)));
          float lead=.125+lane*.375;
          float envelope=sin(x*3.141593);
          float wire=lead+envelope*(v*.28+.021*sin(x*55.+time*3.+lane));
          float d=abs(pos.y-wire);float aa=max(.001,fwidth(pos.y-wire));
          core=max(core,1.-smoothstep(.003,.008+aa,d));
          glow=max(glow,exp(-d*33.));
          float twig=wire+envelope*(.035+.05*sin(15.*x+lane+tick));
          fil=max(fil,(1.-smoothstep(.001,.004+aa,abs(pos.y-twig)))*smoothstep(.1,.32,x)*(1.-smoothstep(.58,.87,x)));
        }
        float a=min(1.,core+(.94+surging*4.)*glow+.50*fil); if(a<.012)discard;
        vec3 c=mix(vec3(.018,.12,.70),vec3(.60,.90,1.),core);
        gl_FragColor=vec4(c,a);
        #include <colorspace_fragment>
      }`,
  })
  const field = mesh(moving, new T.PlaneGeometry(1.63, 2.32), mat, 0, -0.365, 0)
  field.name = 'Recessed electrical field'
  field.rotation.x = -PI / 2
  field.userData.ownFx = true
  field.castShadow = field.receiveShadow = false
  return (time, surge) => {
    mat.uniforms.surging.value = surge
    mat.uniforms.clock.value = time
  }
}

// One soft ground decal carries the chassis and four tyre contacts with each vehicle.
function tyreShadow(root) {
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    vertexShader:
      'varying vec2 ground; void main(){ ground=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 ground;
      void main(){
        vec2 p=ground;
        float body=exp(-dot(p*vec2(2.75,1.88),p*vec2(2.75,1.88))*1.6);
        vec2 wheel=(abs(p)-vec2(.30,.305))*vec2(9.,7.);
        float contact=exp(-dot(wheel,wheel)*1.7);
        float a=.20*body+.32*contact;
        gl_FragColor=vec4(vec3(.105,.115,.115),a);
        #include <colorspace_fragment>
      }`,
  })
  const patch = mesh(root, new T.PlaneGeometry(1.66, 2.05), material, 0, 0.009, 0)
  patch.name = 'Tyre contact shadow'
  patch.rotation.x = -PI / 2
  patch.userData.ownFx = true
  patch.renderOrder = 1
}

function buildRover(parent, devil) {
  const rover = group(parent),
    chassis = group(rover),
    wheels = [],
    lamps = []
  rover.name = devil ? 'Devil rover' : 'Patrol rover'
  plate(chassis, 0, 0.245, 0, 0.62, 0.18, 0.98, 0.12, M.gun)
  plate(chassis, 0, 0.38, 0, 0.6, 0.22, 0.85, 0.13, devil ? M.dark : M.pearl)
  plate(chassis, 0, 0.5, -0.16, 0.5, 0.07, 0.41, 0.055, devil ? M.red : M.orange)
  box(chassis, 0, 0.39, 0.433, 0.41, 0.1, 0.025, M.glass)
  for (const s of [-1, 1]) {
    if (devil) {
      const slit = box(chassis, s * 0.132, 0.41, 0.458, 0.161, 0.044, 0.022, M.orange)
      slit.rotation.z = s * 0.29
      const base = [s * 0.19, 0.49, 0.07],
        elbow = [s * 0.29, 0.64, 0.04],
        tip = [s * 0.326, 0.77, -0.035]
      rod(chassis, base, elbow, 0.068, M.red, 0.049)
      rod(chassis, elbow, tip, 0.049, M.brass, 0.005)
    } else oval(chassis, s * 0.14, 0.396, 0.458, 0.043, 0.038, 0.024, M.cyan)
    for (const z of [-0.31, 0.3]) {
      axle(chassis, s * 0.3, 0.159, z, 0.159, 0.112, M.rubber, 'x', 20)
      axle(chassis, s * 0.361, 0.159, z, 0.105, 0.017, devil ? M.gun : M.steel, 'x', 16)
      const wheel = group(rover, s * 0.372, 0.159, z)
      box(wheel, 0, 0.031, 0, 0.014, 0.094, 0.031, devil ? M.red : M.gun)
      wheels.push(wheel)
    }
  }
  if (devil) {
    rod(chassis, [0, 0.32, -0.41], [0, 0.51, -0.62], 0.029, M.red)
    rod(chassis, [0, 0.51, -0.62], [0, 0.64, -0.56], 0.025, M.brass, 0.006)
    plate(chassis, 0, 0.48, -0.39, 0.69, 0.055, 0.17, 0.021, M.red)
  } else {
    plate(chassis, 0, 0.555, -0.12, 0.395, 0.059, 0.17, 0.024, M.rubber)
    for (const side of [-1, 1]) {
      const mat = new T.MeshBasicMaterial({ color: 0x344246, toneMapped: false })
      const lamp = mesh(rover, new T.BoxGeometry(0.153, 0.072, 0.129), mat, side * 0.093, 0.612, -0.122)
      lamp.userData.ownFx = true
      lamps.push(lamp)
    }
    rod(chassis, [-0.19, 0.45, -0.32], [-0.21, 0.69, -0.34], 0.018, M.gun)
    oval(chassis, -0.21, 0.71, -0.34, 0.036, 0.041, 0.036, M.gold)
  }
  bake(chassis)
  tyreShadow(rover)
  // Exclude these fast moving meshes from the throttled studio shadow map, including self-shadow.
  rover.traverse((part) => {
    part.castShadow = part.receiveShadow = false
  })
  rover.visible = false
  return (car, chasing, time) => {
    rover.visible = car.visible
    if (!car.visible) return
    rover.position.set(car.x, studioFloorY + 0.002, car.z)
    rover.rotation.y = Math.atan2(car.dx, car.dz)
    for (const wheel of wheels) wheel.rotation.x = car.rolling / 0.159
    for (const [i, lamp] of lamps.entries()) {
      const sweep = 0.5 + 0.5 * Math.sin(time * 8.2 + i * PI)
      if (i) lamp.material.color.setRGB(0.025, 0.15, 0.44)
      else lamp.material.color.setRGB(0.47, 0.023, 0.012)
      lamp.material.color.multiplyScalar(chasing ? 0.5 + 2.65 * sweep * sweep : 0.23)
    }
  }
}

// Reusable arcade paint splashes stay on the service road, outside the puzzle.
const paintColors = [0x14b5ff, 0xff4163].map((color) => new T.MeshBasicMaterial({ color }))
function paintVolley(parent, team) {
  const volley = group(parent),
    paint = paintColors[team]
  const pellet = group(volley)
  oval(pellet, 0, 0, 0, 0.132, 0.132, 0.132, paint)
  oval(pellet, -0.05, 0.078, 0.046, 0.049, 0.047, 0.045, M.light)
  const trail = Array.from({ length: 4 }, (_, i) =>
    oval(volley, 0, 0, 0, 0.089 - i * 0.017, 0.089 - i * 0.017, 0.089 - i * 0.017, paint),
  )
  const flecks = Array.from({ length: 9 }, (_, i) =>
    oval(volley, 0, 0, 0, 0.046, 0.047, 0.046, i % 4 ? paint : M.gold),
  )
  volley.traverse((o) => (o.castShadow = o.receiveShadow = false))
  let start = -10,
    fromX,
    fromZ,
    stamp = -1
  return (time, enabled, from, to) => {
    const round = Math.floor((time + team * 0.821) / 1.664)
    if (enabled && stamp !== round) {
      start = time
      stamp = round
      fromX = from.x
      fromZ = from.z
    }
    const u = (time - start) / 0.481
    volley.visible = u >= 0 && u < 1.613 && to.visible && from.visible
    if (!volley.visible) return
    pellet.visible = u < 1
    pellet.position.set(
      fromX + (to.x - fromX) * u,
      0.494 + 0.574 * Math.sin(PI * u),
      fromZ + (to.z - fromZ) * u,
    )
    trail.forEach((o, i) => {
      const w = u - (i + 1) * 0.073
      o.visible = w > 0 && u < 1
      o.position.set(
        fromX + (to.x - fromX) * w,
        0.494 + 0.574 * Math.sin(PI * w),
        fromZ + (to.z - fromZ) * w,
      )
    })
    const v = Math.max(0, (u - 1) / 0.613)
    flecks.forEach((o, i) => {
      const dx = Math.cos(i * 2.4),
        dz = Math.sin(i * 2.4)
      o.visible = u >= 1
      o.position.set(
        to.x + dx * v * 0.723,
        0.477 + v * (1.27 + 0.33 * dx) - 1.581 * v * v,
        to.z + dz * v * 0.723,
      )
      o.scale.setScalar(0.088 * (1 - v * 0.91))
    })
  }
}
export function serviceRovers(parent, level, onAlert) {
  const blue = paintVolley(parent, 0),
    pink = paintVolley(parent, 1)
  const traffic = patrolTraffic(level.nodes)
  const patrol = buildRover(parent, false),
    devil = buildRover(parent, true)
  let chasing = false
  return (time) => {
    const state = traffic(time)
    if (state.chasing && !chasing) onAlert?.()
    chasing = state.chasing
    patrol(state.patrol, state.chasing, time)
    devil(state.devil, false, time)
    blue(time, chasing, state.patrol, state.devil)
    pink(time, chasing, state.devil, state.patrol)
  }
}
