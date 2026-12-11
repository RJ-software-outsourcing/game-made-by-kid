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
        if (row === 2 && side === -1) {
          const mark = torus(pivot, -0.38 - x, 1.26 - y, dir * 0.131, 0.13, 0.018, M.orange)
          mark.castShadow = false
          axle(pivot, -0.38 - x, 1.26 - y, dir * 0.132, 0.046, 0.012, M.gun, 'z', 16)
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
  const socket = group(moving, -0.38, 1.26, -0.142)
  socket.name = 'Wall strike mark'
  return {
    socket,
    update(p) {
      const ring = Math.max(0, p - hammerHits[0])
      const tremor = Math.sin(ring * 90) * Math.exp(-ring * 24) * 0.047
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
  for (const x of [-0.96, 0.96]) {
    plate(fixed, x, -0.1, 0, 0.32, 0.36, 0.48, 0.065, M.gun)
    rod(fixed, [x, 0, 0], [x, 1.86, 0], 0.053, M.brass)
    for (let j = 0; j < 9; j++) cyl(fixed, x, 0.2 + j * 0.18, 0, 0.114, 0.086, 0.083, M.ceramic, 16)
    for (const h of [0.48, 1.08, 1.68]) {
      cyl(fixed, x, h, 0, 0.117, 0.117, 0.055, M.steel)
      oval(fixed, x * 0.915, h, 0, 0.059, 0.054, 0.052, M.cyan)
    }
    oval(fixed, x, 1.87, 0, 0.105, 0.085, 0.105, M.brass)
    // Brackets tie the insulators to the ends of the gap.
    plate(fixed, x, -0.3, 0, 0.14, 0.12, 3.2, 0.03, M.gun)
  }
  const mat = new T.ShaderMaterial({
    uniforms: { clock: { value: 0 } },
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    toneMapped: false,
    vertexShader:
      'varying vec2 pos; void main(){pos=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 pos;uniform float clock;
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
        float a=min(1.,core+.94*glow+.50*fil); if(a<.012)discard;
        vec3 c=mix(vec3(.015,.045,.50),vec3(.14,.68,1.),core);
        gl_FragColor=vec4(c,a);
        #include <colorspace_fragment>
      }`,
  })
  const field = mesh(moving, new T.PlaneGeometry(1.76, 1.6), mat, 0, 1.08, 0)
  field.userData.ownFx = true
  field.castShadow = field.receiveShadow = false
  return (time) => {
    mat.uniforms.clock.value = time
  }
}

// A service rover takes the service lane beyond the furthest branch. It has no gameplay state.
export function serviceRover(parent, level) {
  const nodes = Object.values(level.nodes)
  const xs = nodes.map(([x]) => x),
    zs = nodes.map(([, z]) => z)
  const start = Math.min(...xs) - 19,
    end = Math.max(...xs) + 19,
    back = Math.min(...zs) - 4.25
  const rover = group(parent),
    chassis = group(rover),
    wheels = []
  rover.name = 'Service rover'
  plate(chassis, 0, 0.245, 0, 0.62, 0.18, 0.98, 0.12, M.gun)
  plate(chassis, 0, 0.38, 0, 0.6, 0.22, 0.85, 0.13, M.pearl)
  plate(chassis, 0, 0.5, -0.16, 0.5, 0.07, 0.41, 0.055, M.orange)
  box(chassis, 0, 0.39, 0.433, 0.41, 0.1, 0.025, M.glass)
  for (const s of [-1, 1]) {
    oval(chassis, s * 0.14, 0.396, 0.458, 0.043, 0.038, 0.024, M.cyan)
    for (const z of [-0.31, 0.3]) {
      axle(chassis, s * 0.3, 0.159, z, 0.159, 0.112, M.rubber, 'x', 20)
      axle(chassis, s * 0.361, 0.159, z, 0.105, 0.017, M.steel, 'x', 16)
      const wheel = group(rover, s * 0.372, 0.159, z)
      box(wheel, 0, 0.031, 0, 0.014, 0.094, 0.031, M.gun)
      wheels.push(wheel)
    }
  }
  rod(chassis, [-0.17, 0.45, -0.32], [-0.19, 0.7, -0.34], 0.018, M.gun)
  oval(chassis, -0.19, 0.715, -0.34, 0.039, 0.041, 0.039, M.gold)
  bake(chassis)
  rover.visible = false
  const duration = (end - start) / 3.65
  let epoch = null
  return (time) => {
    epoch ??= time
    const age = time - epoch - 3.5
    const period = duration + 18,
      lap = Math.floor(age / period),
      elapsed = age - lap * period
    rover.visible = age >= 0 && elapsed < duration
    if (!rover.visible) return
    const direction = lap % 2 === 0 ? 1 : -1
    const travel = elapsed * 3.65
    const x = direction > 0 ? start + travel : end - travel
    rover.position.set(x, studioFloorY + 0.002, back + 0.19 * Math.sin(x * 0.48))
    rover.rotation.y = Math.atan2(direction, direction * 0.0912 * Math.cos(x * 0.48))
    for (const wheel of wheels) wheel.rotation.x = travel / 0.159
  }
}
