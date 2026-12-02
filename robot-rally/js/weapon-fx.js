import * as T from '../vendor/three.module.js'
import { STEP } from './match.js'

function visualBatch(scene, geometry, material, capacity) {
  const batch = new T.InstancedMesh(geometry, material, capacity)
  batch.frustumCulled = false
  batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
  scene.add(batch)
  return batch
}

// One stamped mesh keeps fins, white-hot nozzle and body on the same flight.
function rocketGeometry() {
  const positions = [],
    normals = [],
    colors = []
  function piece(shape, tint) {
    const geo = shape.index ? shape.toNonIndexed() : shape
    const color = new T.Color(tint)
    for (let i = 0; i < geo.attributes.position.count; i++) colors.push(color.r, color.g, color.b)
    positions.push(...geo.attributes.position.array)
    normals.push(...geo.attributes.normal.array)
    geo.dispose()
    if (geo !== shape) shape.dispose()
  }
  piece(new T.CylinderGeometry(0.049, 0.058, 0.19, 8).rotateX(Math.PI / 2), '#e3eaf0')
  piece(new T.ConeGeometry(0.051, 0.106, 8).rotateX(Math.PI / 2).translate(0, 0, 0.142), '#fe7239')
  piece(new T.CylinderGeometry(0.04, 0.044, 0.03, 8).rotateX(Math.PI / 2).translate(0, 0, -0.109), '#ffbf56')
  for (let i = 0; i < 3; i++)
    piece(
      new T.BoxGeometry(0.012, 0.078, 0.079).translate(0, 0.061, -0.081).rotateZ((i * 2 * Math.PI) / 3),
      '#506778'
    )
  const result = new T.BufferGeometry()
  result.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  result.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
  result.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  return result
}
const tau = Math.PI * 2

// The simulation supplies launch, interception and miss coordinates. Visuals
// share its clock. Camera cuts and pauses never move a rocket past its hit.
export class WeaponEffects {
  constructor(scene) {
    this.dummy = new T.Object3D()
    this.origins = new Map()
    this.ray = new T.Vector3()
    this.rockets = visualBatch(
      scene,
      rocketGeometry(),
      new T.MeshStandardMaterial({
        vertexColors: true,
        metalness: 0.36,
        roughness: 0.45
      }),
      24
    )
    this.plumes = visualBatch(
      scene,
      new T.IcosahedronGeometry(1),
      new T.MeshBasicMaterial({
        color: 0xffffff,
        toneMapped: false
      }),
      144
    )
    this.lasers = visualBatch(
      scene,
      new T.CylinderGeometry(1, 1, 1, 8),
      new T.MeshBasicMaterial({
        color: 0xffffff,
        depthWrite: false,
        transparent: true,
        opacity: 0.94,
        toneMapped: false
      }),
      24
    )
    this.lightRings = visualBatch(scene,new T.TorusGeometry(1,.095,5,24),new T.MeshBasicMaterial({
      color:0xffffff,blending:T.AdditiveBlending,transparent:true,depthWrite:false,toneMapped:false
    }),20)
    this.halos = visualBatch(scene,new T.PlaneGeometry(2,2),new T.ShaderMaterial({
      transparent:true,depthWrite:false,blending:T.AdditiveBlending,
      vertexShader:`varying vec2 disc; varying vec3 tint;
        void main(){disc=uv*2.-1.;tint=instanceColor;
          vec4 center=modelViewMatrix*instanceMatrix[3];
          center.xy+=position.xy*length(instanceMatrix[0].xyz);
          gl_Position=projectionMatrix*center;}`,
      fragmentShader:`varying vec2 disc; varying vec3 tint;
        void main(){float r=dot(disc,disc);
          float glow=exp(-5.*r)*(1.-smoothstep(.5,1.,r));
          float star=exp(-24.*min(abs(disc.x),abs(disc.y)))*exp(-4.*r);
          gl_FragColor=vec4(tint,glow+.21*star);}`
    }),24)
    this.halos.setColorAt(0,new T.Color())
    this.halos.name='Muzzle bloom and impact afterglow'
    this.muzzle = new T.Vector3()
    this.zAxis = new T.Vector3(0, 0, 1)
    this.yAxis = new T.Vector3(0, 1, 0)
    this.vector = new T.Vector3()
    this.color = new T.Color()
    this.waveMesh = new T.InstancedMesh(
      new T.TorusGeometry(1, 0.014, 5, 72),
      new T.MeshBasicMaterial({
        color: 0xffd288,
        transparent: true,
        opacity: 0.65,
        depthWrite: false
      }),
      8
    )
    this.waveMesh.frustumCulled = false
    scene.add(this.waveMesh)
    this.clear()
  }
  clear() {
    this.arrivals = []
    this.waves = []
    this.pops = []
    this.origins.clear()
    this.flashes = []
    this.ignitions = []
    for (const batch of [this.rockets, this.plumes, this.lasers, this.lightRings, this.halos, this.waveMesh]) {
      batch.count = 0
      batch.visible = false
    }
  }
  resume(match, models) {
    // A restored rocket is already in flight. Reconstruct it from its fixed
    // launch mark, not the current position of the robot that fired it.
    for (const shot of match.shots) {
      const rig = models[shot.side],
        height = rig.getPartPosition('weapon', this.ray).y
      this.origins.set(shot.id, new T.Vector3(shot.x, height, shot.z))
    }
    for (const wave of match.waves) this.wave(wave, wave.start)
  }
  wave(e, time) {
    this.waves.push({ x: e.x, z: e.z, time, reach: e.reach, side: e.side })
  }
  arrive(e, time, spray) {
    // The hit is known at the next fixed step. The picture may still be
    // between steps, so finish that last piece of the flight on screen.
    const end = e.contactTime ?? time
    this.arrivals.push({ shot: e.flight, begin: time - STEP, end, x: e.x, z: e.z, y: e.y })
    if (!spray || e.kind === 'miss') return
    if (this.pops.length >= 6) this.pops.shift()
    this.pops.push({ x: e.x, z: e.z, y: e.y ?? 0.86, time: end, angle: e.heading || 0 })
  }
  flightPoint(shot, muzzle, time) {
    const t = T.MathUtils.clamp((time - shot.start) / (shot.end - shot.start), 0, 1)
    // Leave the individual chassis socket, then join the line used by the
    // collision detector. A wide shoulder cannot pull the rocket off course.
    const fromMuzzle = 1 - T.MathUtils.smoothstep(t, 0, 0.32)
    const targetY = shot.height ?? 0.86
    return this.dummy.position.set(
      T.MathUtils.lerp(shot.x, shot.tx, t) + (muzzle.x - shot.x) * fromMuzzle,
      T.MathUtils.lerp(muzzle.y, targetY, t) + 0.2 * Math.sin(t * Math.PI),
      T.MathUtils.lerp(shot.z, shot.tz, t) + (muzzle.z - shot.z) * fromMuzzle
    )
  }
  drawFlight(shot, time, models, arrival) {
    if (time < shot.start || time >= (arrival?.end ?? shot.end)) return
    let origin = this.origins.get(shot.id)
    if (!origin) {
      origin = new T.Vector3()
      models[shot.side].getToolRay(origin, this.ray)
      this.origins.set(shot.id, origin)
    }
    const d = this.dummy
    const duration = shot.end - shot.start
    d.quaternion.setFromUnitVectors(
      this.zAxis,
      this.vector.set(shot.tx - origin.x, (shot.height ?? .86) - origin.y, shot.tz - origin.z).normalize()
    )
    for (let bead = 0; bead < 5; bead++) {
      const at = time - bead * Math.min(0.022, duration * 0.075)
      if (at < shot.start) break
      if (arrival && at >= arrival.begin) {
        this.flightPoint(shot, origin, arrival.begin)
        const t = T.MathUtils.clamp((at - arrival.begin) / Math.max(0.00001, arrival.end - arrival.begin), 0, 1)
        d.position.x = T.MathUtils.lerp(d.position.x, arrival.x, t)
        d.position.y = T.MathUtils.lerp(d.position.y, arrival.y, t)
        d.position.z = T.MathUtils.lerp(d.position.z, arrival.z, t)
      } else this.flightPoint(shot, origin, at)
      if (!bead) {
        d.scale.setScalar(1)
        d.updateMatrix()
        this.rockets.setMatrixAt(this.rockets.count++, d.matrix)
      } else {
        d.position.addScaledVector(this.vector, -0.124)
        const radius = 0.052 * (1 - bead * 0.12)
        d.scale.set(radius, radius, 0.09)
        this.mark(this.plumes, bead === 1 ? '#fff5ca' : bead === 2 ? '#ffc04a' : '#ee6633')
      }
    }
  }
  mark(batch, tint) {
    if (batch.count >= batch.instanceMatrix.count) return
    this.dummy.updateMatrix()
    batch.setColorAt(batch.count, this.color.set(tint))
    batch.setMatrixAt(batch.count++, this.dummy.matrix)
  }
  fire(beam, time, contact) {
    const flash = { ...beam, fired: time, landed:Boolean(contact) }
    if (contact && contact.kind !== 'miss') Object.assign(flash, { tx: contact.x, tz: contact.z, height: contact.y })
    this.flashes.push(flash)
  }
  beamSegment(x, y, z, tx, ty, tz, width, tint) {
    const d = this.dummy
    this.vector.set(tx - x, ty - y, tz - z)
    const length = this.vector.length()
    if (length < 0.005) return
    this.vector.divideScalar(length)
    d.position.set(x, y, z).addScaledVector(this.vector, length * 0.5)
    d.quaternion.setFromUnitVectors(this.yAxis, this.vector)
    d.scale.set(width, length, width)
    this.mark(this.lasers, tint)
  }
  launch(shot,time) {
    this.ignitions.push({side:shot.side,id:shot.shotId,time})
  }
  ring(point,axis,r,tint) {
    const d=this.dummy
    d.position.copy(point)
    d.quaternion.setFromUnitVectors(this.zAxis,axis)
    d.scale.setScalar(r)
    this.mark(this.lightRings,tint)
  }
  glow(point,r,tint) {
    this.dummy.position.copy(point)
    this.dummy.scale.setScalar(r*.53)
    this.mark(this.plumes,tint)
    this.dummy.scale.setScalar(r*2.85)
    this.mark(this.halos,tint)
  }
  beamLine(beam,models,progress,fired) {
    const tint=beam.side?'#ff7538':'#30d9ff'
    models[beam.side].getToolRay(this.muzzle,this.ray)
    const from=this.muzzle, to=this.endPoint ??= new T.Vector3()
    to.set(beam.tx,beam.height ?? from.y,beam.tz)
    const strength=fired?1-progress:progress
    this.glow(from,.046+strength*.094,tint)
    this.ring(from,this.ray,.07+strength*.12,tint)
    if(!fired) {
      this.beamSegment(from.x,from.y,from.z,to.x,to.y,to.z,.007,tint)
      return
    }
    this.beamSegment(from.x,from.y,from.z,to.x,to.y,to.z,.024+.034*strength,tint)
    this.beamSegment(from.x,from.y,from.z,to.x,to.y,to.z,.008+.011*strength,'#ffffff')
    const pulse=this.wavePoint ??= new T.Vector3()
    pulse.lerpVectors(from,to,Math.min(1,progress*3.2))
    this.ring(pulse,this.ray,.065+.04*strength,'#eaffff')
    if(beam.landed) {
      this.glow(to,.06+strength*.105,'#fff3bd')
      this.ring(to,this.ray,.08+progress*.27,tint)
    }
  }
  update(match, time, player, enemy) {
    const d = this.dummy,
      models = [player, enemy]
    d.rotation.set(0, 0, 0)
    this.rockets.count = this.plumes.count = this.lasers.count = this.lightRings.count = this.halos.count = 0
    for (let i = this.arrivals.length - 1; i >= 0; i--) {
      const arrival = this.arrivals[i]
      if (time >= arrival.end) this.arrivals.splice(i, 1)
      else this.drawFlight(arrival.shot, time, models, arrival)
    }
    for (const shot of match.shots) this.drawFlight(shot, time, models)
    for (const id of this.origins.keys())
      if (!match.shots.some((s) => s.id === id) && !this.arrivals.some((a) => a.shot.id === id))
        this.origins.delete(id)
    for(let i=this.ignitions.length-1;i>=0;i--) {
      const flash=this.ignitions[i], age=time-flash.time
      if(age>.17){this.ignitions.splice(i,1);continue}
      if(age<0) continue
      models[flash.side].getToolRay(this.muzzle,this.ray)
      this.ring(this.muzzle,this.ray,.09+age*.97,'#ffaf48')
      this.glow(this.muzzle,.152*(1-age/.18),'#fff4bb')
    }
    d.quaternion.identity()
    for (let i = this.pops.length - 1; i >= 0; i--) {
      const pop = this.pops[i],
        age = time - pop.time
      if (age > 0.31) {
        this.pops.splice(i, 1)
        continue
      }
      if (age < 0) continue
      const impact = this.endPoint ??= new T.Vector3()
      impact.set(pop.x,pop.y,pop.z)
      this.glow(impact,.21*(1-age/.32),'#ff9b33')
      this.ring(impact,this.yAxis,.09+age*.92,'#ffac59')
      for (let j = 0; j < 7; j++) {
        const angle = pop.angle + (j * tau) / 7,
          reach = age * (1.2 + j * 0.17)
        d.position.set(
          pop.x + Math.sin(angle) * reach,
          pop.y + age * (0.64 + (j % 3) * 0.45) - age * age * 3.1,
          pop.z + Math.cos(angle) * reach
        )
        const r = (0.046 + (j % 2) * 0.018) * Math.max(0.01, 1 - age / 0.32)
        d.scale.set(r, r * ((j % 3) + 1), r)
        this.mark(this.plumes, j % 2 ? '#ffa136' : '#ffdf8e')
      }
    }
    for (const beam of match.beams ?? []) {
      if (time < beam.start || time > beam.end) continue
      const t = T.MathUtils.clamp((time - beam.start) / (beam.end - beam.start), 0, 1)
      this.beamLine(beam, models, t, false)
    }
    for (let i = this.flashes.length - 1; i >= 0; i--) {
      const beam = this.flashes[i],
        age = time - beam.fired
      if (age >= 0.19) {
        this.flashes.splice(i, 1)
        continue
      }
      if (age < 0) {
        this.beamLine(beam, models, 1, false)
      } else {
        this.beamLine(beam, models, age/.19, true)
      }
    }
    for (const batch of [this.rockets, this.plumes, this.lasers,this.lightRings,this.halos]) {
      batch.visible = batch.count > 0
      if (batch.visible) {
        batch.instanceMatrix.needsUpdate = true
        if (batch.instanceColor) batch.instanceColor.needsUpdate = true
      }
    }
    let rings = 0
    for (let i = this.waves.length - 1; i >= 0; i--) {
      const w = this.waves[i],
        age = time - w.time
      if (age > 0.52) {
        this.waves.splice(i, 1)
        continue
      }
      if (w.height === undefined) {
        const rig = w.side ? enemy : player
        rig.getToolRay(d.position, this.ray)
        w.height = d.position.y
      }
      for (let j = 0; j < 2; j++) {
        const progress = (age - j * 0.075) / 0.44
        if (progress <= 0 || progress >= 1 || rings >= 8) continue
        d.position.set(w.x, w.height * (1 - progress * 0.37) + 0.08 * Math.sin(progress * Math.PI), w.z)
        d.rotation.set(Math.PI / 2, 0, 0)
        d.scale.setScalar(0.38 + Math.min(w.reach - 0.38, progress * 0.44 * 5.65))
        d.updateMatrix()
        this.waveMesh.setMatrixAt(rings++, d.matrix)
      }
    }
    this.waveMesh.count = rings
    this.waveMesh.visible = rings > 0
    if (rings) this.waveMesh.instanceMatrix.needsUpdate = true
  }
}
