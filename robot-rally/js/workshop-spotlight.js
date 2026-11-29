import * as T from '../vendor/three.module.js'

// Tileable density field for the wisps. All depth slices share this small map.
function smokeTexture() {
  const size = 128, pixels = new Uint8Array(size * size * 4)
  const field = new Float32Array(size * size)
  let seed = 7919
  for (let cells = 4; cells <= 32; cells *= 2) {
    const grid = new Float32Array(cells * cells)
    for (let i = 0; i < grid.length; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      grid[i] = seed / 4294967296
    }
    const at = (x, y) => grid[(y % cells) * cells + x % cells]
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const u = x * cells / size, v = y * cells / size
      const i = Math.floor(u), j = Math.floor(v)
      const fx = T.MathUtils.smoothstep(u - i, 0, 1), fy = T.MathUtils.smoothstep(v - j, 0, 1)
      const bottom = T.MathUtils.lerp(at(i, j), at(i + 1, j), fx)
      const top = T.MathUtils.lerp(at(i, j + 1), at(i + 1, j + 1), fx)
      field[y * size + x] += T.MathUtils.lerp(bottom, top, fy) * (4 / cells)
    }
  }
  for (let i = 0; i < field.length; i++) {
    const shade = Math.round(field[i] * 255 / 1.875)
    pixels.set([shade, shade, shade, 255], i * 4)
  }
  const texture = new T.DataTexture(pixels, size, size)
  texture.wrapS = texture.wrapT = T.RepeatWrapping
  texture.minFilter = T.LinearMipmapLinearFilter
  texture.magFilter = T.LinearFilter
  texture.generateMipmaps = true
  texture.needsUpdate = true
  return texture
}

export function addWorkshopSpotlight(scene) {
  const light = new T.SpotLight(0xffead1, 45, 8, .39, .65, 2)
  light.position.set(-.40, 3.32, .50)
  light.target.position.set(.02, -.07, -.06)
  light.castShadow = true
  light.shadow.mapSize.set(512, 512)
  light.shadow.camera.near = .3
  light.shadow.bias = -.00065
  light.shadow.normalBias = .012
  light.shadow.autoUpdate = false
  light.shadow.needsUpdate = true
  scene.add(light, light.target)
  scene.userData.key = light

  // Three chords through the same cone give the air depth. Opaque armor
  // occludes the rear wisps, and only a trace of the front slice veils the bot.
  const corners = [], indices = []
  for (const depth of [-.54, 0, .54]) {
    const base = corners.length / 3
    for (const [side, along] of [[-1, 0], [1, 0], [-1, 1], [1, 1]]) corners.push(side, along, depth)
    indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2)
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(corners, 3))
  geometry.setIndex(indices)
  const clock = { value: 0 }
  const material = new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide, forceSinglePass: true, toneMapped: false,
    uniforms: {
      source: { value: light.position }, aim: { value: light.target.position },
      radius: { value: light.position.distanceTo(light.target.position) * Math.tan(light.angle) },
      smoke: { value: smokeTexture() }, time: clock
    },
    vertexShader: `
      uniform vec3 source, aim;
      uniform float radius;
      varying vec3 coord, point;
      void main() {
        vec3 axis = normalize(aim - source);
        vec3 right = normalize(cross(cameraPosition - aim, axis));
        vec3 front = cross(axis, right);
        float width = mix(.065, radius, position.y);
        coord = vec3(position.x * sqrt(1. - position.z * position.z), position.y, position.z);
        point = mix(source, aim, position.y) + width * (coord.x * right + coord.z * front);
        gl_Position = projectionMatrix * viewMatrix * vec4(point, 1.);
      }`,
    fragmentShader: `
      uniform sampler2D smoke;
      uniform float time;
      varying vec3 coord, point;
      void main() {
        float edge = 1. - smoothstep(.22, 1., length(coord.xz));
        float floorFade = smoothstep(.0, .37, point.y);
        vec2 uv = vec2(point.x * .28 + point.z * .16, point.y * .38);
        vec2 drift = vec2(time * .012, -time * .014);
        float curl = texture2D(smoke, uv * .73 + drift * .57).r - .5;
        float mist = texture2D(smoke, uv + drift + vec2(curl * .54, curl * .23)).r;
        float wisp = smoothstep(.29, .72, mist);
        float density = (.075 + .31 * wisp) * mix(1.32, .41, coord.y);
        float slice = coord.z > .3 ? .36 : .86;
        vec3 tint = mix(vec3(.70, .77, .80), vec3(1., .89, .70), wisp * .75);
        gl_FragColor = vec4(tint, edge * floorFade * density * slice);
      }`
  })
  const haze = new T.Mesh(geometry, material)
  haze.name = 'Air in the overhead work light'
  haze.frustumCulled = false
  scene.add(haze)
  return clock
}
