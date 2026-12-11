import { T } from './model-kit.js'
// One dynamic draw call for world-space exhaust, droplets, sparks and foil. A fixed pool bounds long runs.
const styles = {
  exhaust: { t: 0, c: 0xa7b3ae, g: 1.44, expand: 2.46, a: 0.32 },
  smoke: { t: 0, c: 0x707a77, g: 0.73, expand: 1.85, a: 0.42 },
  steam: { t: 0, c: 0xb7c7c3, g: 1.3, expand: 1.4, a: 0.5 },
  foam: { t: 0, c: 0xe3f1e9, g: -1.8, expand: 0.51, a: 0.95 },
  spray: { t: 1, c: 0x79cecf, g: -6.8, expand: 0, a: 0.94 },
  spark: { t: 2, c: 0xffbb52, g: -2.5, expand: 0, a: 1 },
  arc: { t: 2, c: 0x5dd6ed, g: -2.1, expand: 0, a: 0.98 },
  gust: { t: 2, c: 0x98c5bc, g: 0, expand: 0.12, a: 0.62 },
  paper: { t: 3, c: 0xffffff, g: -4.1, expand: 0, a: 1 },
}
export function particlePool(scene, capacity = 340) {
  const geom = new T.BufferGeometry(),
    pos = new Float32Array(capacity * 3),
    rgb = new Float32Array(capacity * 3),
    params = new Float32Array(capacity * 4)
  for (const [name, data, n] of [
    ['position', pos, 3],
    ['tint', rgb, 3],
    ['shape', params, 4],
  ])
    geom.setAttribute(name, new T.BufferAttribute(data, n).setUsage(T.DynamicDrawUsage))
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { px: { value: 75 } },
    vertexShader: `
 attribute vec3 tint;attribute vec4 shape;uniform float px;varying vec3 c;varying vec3 s;
 void main(){c=tint;s=shape.yzw;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=clamp(shape.x*px,1.,96.);}`,
    fragmentShader: `varying vec3 c;varying vec3 s;
 void main(){vec2 uv=gl_PointCoord*2.-1.;vec2 q=mat2(cos(s.z),-sin(s.z),sin(s.z),cos(s.z))*uv;float a;vec3 col=c;
 if(s.y<.5){float r=length(q)+.075*sin(7.*q.x+2.*sin(6.*q.y))+.04*cos(11.*q.y);a=(1.-smoothstep(.25,.99,r))*.72;}
 else if(s.y<1.5){float r=length(q*vec2(1.7,1.));a=1.-smoothstep(.65,1.,r);col=mix(c,vec3(.96,1.,1.),(1.-smoothstep(.0,.42,length(q+vec2(.15,.28))))*.9);}
 else if(s.y<2.5){a=1.-smoothstep(.4,1.,abs(q.x)*4.1+abs(q.y));}
 else{a=(1.-smoothstep(.62,.78,abs(q.y)))*(1.-smoothstep(.18,.30,abs(q.x)));col*=.72+.28*abs(cos(s.z));}
 if(a*s.x<.015)discard;gl_FragColor=vec4(col,a*s.x);
 #include <colorspace_fragment>
 }`,
  })
  const batch = new T.Points(geom, material)
  scene.add(batch)
  batch.frustumCulled = false
  batch.renderOrder = 4
  const slots = Array.from({ length: capacity }, () => ({ life: 0, c: new T.Color() }))
  let cursor = 0
  const budgets = new Map()
  function emit(type, x, y, z, vx, vy, vz, size, life, color) {
    const p = slots[cursor],
      style = styles[type]
    cursor = (cursor + 1) % capacity
    Object.assign(p, {
      x,
      y,
      z,
      vx,
      vy,
      vz,
      size,
      life,
      total: life,
      style,
      spin: Math.random() * 6.28,
      turn: (Math.random() - 0.5) * (type === 'paper' ? 15 : 3.2),
    })
    p.c.setHex(color ?? style.c)
  }
  function stream(name, rate, dt, make) {
    const carry = budgets.get(name) ?? 0,
      produced = rate * dt
    const count = Math.floor(carry + produced)
    for (let i = 0; i < count; i++) make((i + 1 - carry) / produced)
    budgets.set(name, carry + produced - count)
  }
  function draw(dt, pixels) {
    let n = 0
    for (const p of slots) {
      if (p.life <= 0) continue
      p.life -= dt
      if (p.life <= 0) continue
      const u = 1 - p.life / p.total,
        st = p.style
      p.vy += st.g * dt
      p.x += p.vx * dt
      p.y += p.vy * dt
      p.z += p.vz * dt
      p.spin += p.turn * dt
      if (st.t === 3) {
        p.x += Math.cos(p.spin) * dt * 0.46
        p.z += Math.sin(p.spin * 1.7) * dt * 0.25
      }
      if (p.y < -0.065) {
        if (st.t === 3) p.y = -0.062
        else {
          p.life = 0
          continue
        }
      }
      const k = n * 3,
        j = n * 4
      pos[k] = p.x
      pos[k + 1] = p.y
      pos[k + 2] = p.z
      rgb[k] = p.c.r
      rgb[k + 1] = p.c.g
      rgb[k + 2] = p.c.b
      params[j] = p.size * (1 + u * st.expand)
      params[j + 1] = st.a * Math.min(1, p.life / 0.24)
      params[j + 2] = st.t
      params[j + 3] = p.spin
      n++
    }
    geom.setDrawRange(0, n)
    for (const attr of Object.values(geom.attributes)) attr.needsUpdate = true
    material.uniforms.px.value = pixels
    batch.visible = n > 0
  }
  return {
    emit,
    stream,
    draw,
    reset() {
      slots.forEach((p) => (p.life = 0))
      budgets.clear()
      geom.setDrawRange(0, 0)
    },
  }
}

// Two finish-line launchers unfurl foil strips. Reuse one mesh across every replay.
export function finishRibbons(scene) {
  const count = 8,
    segments = 20,
    positions = new Float32Array(count * (segments + 1) * 6)
  const colors = [],
    indices = [],
    tint = new T.Color()
  const palette = [0x139897, 0xe57831, 0xe1ac39, 0x5886a6]
  for (let i = 0; i < count; i++) {
    tint.setHex(palette[(i + Math.floor(i / 4)) % 4])
    for (let j = 0; j <= segments; j++) {
      for (const shade of [0.68, 1.0]) colors.push(tint.r * shade, tint.g * shade, tint.b * shade)
      if (j === segments) continue
      const at = (i * (segments + 1) + j) * 2
      indices.push(at, at + 1, at + 2, at + 2, at + 1, at + 3)
    }
  }
  const geometry = new T.BufferGeometry()
  geometry.setIndex(indices)
  geometry.setAttribute('position', new T.BufferAttribute(positions, 3).setUsage(T.DynamicDrawUsage))
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  const ribbon = new T.Mesh(
    geometry,
    new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }),
  )
  ribbon.frustumCulled = false
  ribbon.visible = false
  scene.add(ribbon)
  return (age, x, y, z, dx, dz) => {
    ribbon.visible = age > 0 && age < 2.7
    if (!ribbon.visible) return
    for (let i = 0; i < count; i++) {
      const side = i % 2 ? 1 : -1,
        variation = Math.floor(i / 2)
      const t = age - variation * 0.13
      for (let j = 0; j <= segments; j++) {
        const u = j / segments,
          flight = Math.max(0, t - u * 0.28)
        const curl = flight * 9.1 + i * 1.23 + u * 5.1
        const decay = Math.max(0, Math.min(1, (2.18 - t) * 3))
        const spread = 1 - Math.exp(-flight * 1.26)
        const a = side * (0.87 + spread * (0.88 + variation * 0.4)) + 0.15 * Math.sin(curl) * spread
        const b = spread * (variation - 1.5) * 1.38 + 0.17 * Math.cos(curl) * spread
        const h = Math.max(0.08, 0.16 + flight * (6.2 + variation * 0.47 - 4.75 * flight))
        const width =
          0.058 * decay * (0.63 + 0.37 * Math.sin(Math.PI * u)) * Math.min(1, Math.max(0, flight * 11))
        for (let edge = 0; edge < 2; edge++) {
          const k = ((i * (segments + 1) + j) * 2 + edge) * 3,
            offset = (edge * 2 - 1) * width
          positions[k] = x + dz * a + dx * b + offset * (dz * Math.cos(curl) + dx * Math.sin(curl))
          positions[k + 1] = y + h + offset * 0.58 * Math.sin(curl)
          positions[k + 2] = z - dx * a + dz * b + offset * (-dx * Math.cos(curl) + dz * Math.sin(curl))
        }
      }
    }
    geometry.attributes.position.needsUpdate = true
  }
}
