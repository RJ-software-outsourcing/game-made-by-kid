import * as T from '../vendor/three.module.js'
import { cornerX, pitPhase, swapProgress } from './drive.js'

// Both illuminated floor plates share one draw call. Their centers match the
// physical pit destinations, including when both teams stop at the same time.
export function createBatteryStations() {
  const geometry = new T.PlaneGeometry(2.45, 2.45).rotateX(-Math.PI / 2)
  const states = new T.InstancedBufferAttribute(new Float32Array(4), 2).setUsage(T.DynamicDrawUsage)
  geometry.setAttribute('pitState', states)
  const clock = { value: 0 }
  const material = new T.ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false,
    uniforms: { clock },
    vertexShader: `
      attribute vec2 pitState;
      varying vec2 pos, state;
      void main() {
        pos = uv * 2. - 1.;
        state = pitState;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      uniform float clock;
      varying vec2 pos, state;
      float band(float r, float inner, float outer) {
        return smoothstep(inner-.012, inner, r) * (1.-smoothstep(outer, outer+.012, r));
      }
      void main() {
        float r = length(pos);
        if (r > .99) discard;
        float turn = fract(atan(pos.x, pos.y) / 6.2831853 + 1.);
        float teeth = smoothstep(.10, .16, fract(turn * 12.));
        float rim = band(r,.84,.92) * teeth;
        float core = band(r,.67,.71);
        float pulse = .5 + .5 * cos(clock * 4.);
        vec3 tint = vec3(1.,.69,.24);
        float alpha = rim * .31 + core * .16;
        if (state.x > .5) {
          alpha = rim * (.80 + .18*pulse) + core * .80 + band(r,.72,.83)*.22;
          if (state.x > 1.5) {
            tint = state.x > 2.5 ? vec3(.50,1.,.61) : vec3(.32,.94,1.);
            float progress = band(r,.72,.83) * step(turn,state.y);
            tint = mix(tint,vec3(.96,1.,.95),progress);
            alpha += .77 * progress + .15 * (1.-smoothstep(.65,.96,r));
          }
        }
        gl_FragColor = vec4(tint, min(1.,alpha));
      }`
  })
  const mesh = new T.InstancedMesh(geometry, material, 2)
  for (const [i, x] of [-cornerX, cornerX].entries())
    mesh.setMatrixAt(i, new T.Matrix4().makeTranslation(x, .026, 0))
  mesh.name = 'Battery stations'
  mesh.renderOrder = 1
  const codes = { '': 0, empty: 1, swap: 2, ready: 3 }
  function update(match, reduced) {
    mesh.visible = !!match.robots[0].s.cornerBattery
    if (!mesh.visible) return
    clock.value = reduced ? 0 : match.time
    for (const [i, bot] of match.robots.entries()) {
      const phase = pitPhase(bot, match)
      const progress = phase === 'ready' ? 1 : phase === 'swap' ? swapProgress(bot) : 0
      if (states.getX(i) === codes[phase] && states.getY(i) === Math.fround(progress)) continue
      states.setXY(i, codes[phase], progress)
      states.needsUpdate = true
    }
  }
  return { mesh, update }
}
