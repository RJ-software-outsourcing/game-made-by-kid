// Local coordinates keep the water, wakes and flame turbulence attached to their machines.
import { T, PI, mesh } from './model-kit.js'
const noise = `
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float fbm(vec2 p){return .52*noise2(p)+.27*noise2(p*2.07+3.1)+.14*noise2(p*4.17-2.1)+.07*noise2(p*8.37);}
`
export const waterLine = -0.135
export function waterBath(parent, half) {
  const uniforms = {
    clock: { value: 0 },
    runner: { value: -20 },
    wake: { value: 0 },
    extent: { value: half },
    impacts: { value: Array.from({ length: 3 }, () => new T.Vector2(-20, 0)) },
  }
  const mat = new T.ShaderMaterial({
    uniforms,
    vertexShader: `
 uniform float clock,runner,wake; varying vec3 spot; varying vec3 eye; varying vec3 sun;
 void main(){vec3 q=position; q.y+=.009*sin(q.x*8.+q.z*3.7-clock*2.1)+.005*sin(q.z*11.-clock*3.+q.x);
 float dz=runner-q.z,spread=abs(abs(q.x)-(.23+.36*max(0.,dz)));q.y+=wake*.025*exp(-32.*spread)*exp(-1.7*abs(dz))-.012*wake*exp(-3.*length(vec2(q.x*2.1,dz)));
 spot=q;
 // The orthographic eye and the studio key are expressed in the basin's own axes.
 mat3 axes=mat3(modelMatrix);
 eye=vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2])*axes;
 sun=normalize(vec3(-.5,1.,.5))*axes;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.);}`,
    fragmentShader:
      `uniform float clock,runner,wake,extent; uniform vec2 impacts[3]; varying vec3 spot; varying vec3 eye; varying vec3 sun;
 ` +
      noise +
      `
 void main(){vec2 p=spot.xz;float t=clock;
 float ripple=fbm(p*5.5+vec2(.35*t,-.51*t)),farSide=clamp(.9-abs(p.x)*.72,0.,1.);
 vec3 col=mix(vec3(.18,.66,.65),vec3(.018,.31,.36),farSide);
 float network=abs(sin(9.*p.x+3.0*ripple+1.6*sin(p.y*5.-t))+sin(7.*p.y-1.3*t+3.7*ripple));
 col+=vec3(.12,.24,.18)*pow(1.-smoothstep(.02,.30,network),1.8);
 vec3 N=normalize(vec3(-.12*cos(p.x*8.+p.y*3.7-2.1*t)-.18*(ripple-.5),1.,-.12*cos(p.y*11.-t*3.+p.x)));
 float crests=0.;
 for(int i=0;i<3;i++){
   float age=t-impacts[i].x;
   if(age>=0. && age<1.9){
     vec2 r=p-vec2(0.,impacts[i].y);
     float d=length(r), front=d-1.48*age;
     float envelope=exp(-front*front*26.-age*1.7)*smoothstep(0.,.09,age);
     float wave=cos(25.*front);
     N.xz+=.17*envelope*wave*r/max(.035,d);
     crests+=max(0.,wave)*envelope;
   }
 }
 N=normalize(N);vec3 E=normalize(eye),L=normalize(sun);
 float glint=pow(max(dot(N,normalize(E+L)),0.),88.);
 float fresnel=.022+.62*pow(1.-clamp(dot(N,E),0.,1.),4.);
 col=mix(col,vec3(.87,.95,1.),fresnel)+vec3(.68,.79,.72)*glint+vec3(.08,.13,.12)*crests;
 vec2 hull=p-vec2(.05,runner-.035);float contact=exp(-4.*dot(hull*vec2(2.7,1.55),hull*vec2(2.7,1.55)));col*=1.-.38*contact*wake;
 float behind=runner-p.y;float channel=abs(abs(p.x)-(.25+.36*max(0.,behind)));
 float v=(1.-smoothstep(.025,.13,channel))*(1.-smoothstep(.15,1.8,behind))*smoothstep(-.15,.08,behind);
 float bow=abs(length(vec2(p.x*1.6,(p.y-runner)*.82))-.53);
 float edge=min(1.-abs(p.x),extent-abs(p.y));float froth=(v+.62*(1.-smoothstep(.02,.13,bow)))*wake;
 froth+=.22*(1.-smoothstep(.006,.06,edge));col=mix(col,vec3(.89,1.,.95),clamp(froth*(.65+.55*ripple),0.,.93));
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
 }`,
  })
  const g = new T.PlaneGeometry(2.01, 2 * half, 23, 37)
  g.rotateX(-PI / 2)
  const water = mesh(parent, g, mat, 0, waterLine, 0)
  water.castShadow = false
  water.userData.ownFx = true
  return (t, z, strength, hit) => {
    if (hit !== undefined) uniforms.impacts.value[hit].set(t, z)
    uniforms.clock.value = t
    uniforms.runner.value = z
    uniforms.wake.value = strength
  }
}
// Crossed sheets share a turbulent density field. Alpha shading keeps the flame readable in the white studio.
export function flameBank(parent, emitters, exhaust = false) {
  const pos = [],
    uv = [],
    seed = [],
    idx = []
  emitters.forEach(({ x, y, z, width, height }, i) => {
    for (let j = 0; j < 3; j++) {
      const a = (j * PI) / 3 + i * 0.73,
        dx = Math.cos(a) * width,
        dz = Math.sin(a) * width,
        base = pos.length / 3
      for (const [u, v] of [
        [0, 0],
        [1, 0],
        [0, 1],
        [1, 1],
      ]) {
        pos.push(x + (u * 2 - 1) * dx, y + v * height, z + (u * 2 - 1) * dz)
        uv.push(u, v)
        seed.push(i * 5.124 + j * 0.36)
      }
      idx.push(base, base + 1, base + 2, base + 2, base + 1, base + 3)
    }
  })
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setAttribute('aSeed', new T.Float32BufferAttribute(seed, 1))
  g.setIndex(idx)
  const uniforms = { clock: { value: 0 }, strength: { value: 1 }, jet: { value: +exhaust } }
  const material = new T.ShaderMaterial({
    uniforms,
    side: T.DoubleSide,
    transparent: true,
    depthWrite: false,
    vertexShader: `
 attribute float aSeed;varying float s;varying vec2 st;void main(){st=uv;s=aSeed;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:
      `uniform float clock,strength,jet;varying float s;varying vec2 st;` +
      noise +
      `
 void main(){float y=st.y/max(.01,strength),x=st.x*2.-1.;float n=fbm(vec2(x*2.6+s,y*4.5-clock*3.6));float n2=fbm(vec2(x*4.1+s*2.,y*9.-clock*5.3));
 float bend=(n-.50)*(.23+.7*y);float radius=mix(.79,.05,y)+.36*(n2-.50);
 float d=1.-abs(x+bend)/max(.012,radius)-.30*y;
 float a=smoothstep(-.14,.32,d)*smoothstep(0.,.055,st.y)*(1.-smoothstep(.68+.20*n,1.,y))*.84;
 if(a<.012)discard;
 vec3 c=mix(vec3(.97,.095,.009),vec3(1.,.59,.038),smoothstep(.06,.64,d));c=mix(c,vec3(1.,.94,.59),smoothstep(.49,.94,d)*(1.-.33*y));
 c=mix(c,vec3(.32,.81,1.),jet*(1.-smoothstep(.025,.29,y))*.93);
 gl_FragColor=vec4(c,a);
 #include <colorspace_fragment>
 }`,
  })
  const flame = mesh(parent, g, material)
  flame.castShadow = flame.receiveShadow = false
  flame.renderOrder = 3
  flame.userData.ownFx = true
  return (t, intensity) => {
    flame.visible = intensity > 0.015
    uniforms.clock.value = t
    uniforms.strength.value = intensity
  }
}

// A braided line goes slack in flight, pulls straight under load and coils back towards the glove.
export function grappleLine(scene) {
  const rings = 24,
    sides = 7,
    verts = new Float32Array((rings + 1) * sides * 3),
    cols = [],
    indices = []
  for (let i = 0; i <= rings; i++)
    for (let j = 0; j < sides; j++) {
      const dark = (i + j) % 4 === 0
      cols.push(dark ? 0.16 : 0.61, dark ? 0.09 : 0.37, dark ? 0.045 : 0.14)
      if (i < rings) {
        const a = i * sides + j,
          b = i * sides + ((j + 1) % sides)
        indices.push(a, b, a + sides, b, b + sides, a + sides)
      }
    }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.BufferAttribute(verts, 3).setUsage(T.DynamicDrawUsage))
  g.setAttribute('color', new T.Float32BufferAttribute(cols, 3))
  g.setIndex(indices)
  const line = mesh(scene, g, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }))
  line.castShadow = false
  line.frustumCulled = false
  const tangent = new T.Vector3(),
    u = new T.Vector3(),
    v = new T.Vector3(),
    side = new T.Vector3(1, 0, 0),
    up = new T.Vector3(0, 1, 0)
  return function update(show, a, b, tension, t) {
    line.visible = show
    if (!show) return
    const len = a.distanceTo(b),
      sag = Math.min(0.44, len * 0.26) * (1 - tension)
    for (let i = 0; i <= rings; i++) {
      const k = i / rings,
        wave = Math.sin(k * PI),
        off = 0.052 * (1 - tension) * wave
      const x = a.x + (b.x - a.x) * k + off * Math.sin(t * 18 + k * 9),
        y = a.y + (b.y - a.y) * k - sag * 4 * k * (1 - k),
        z = a.z + (b.z - a.z) * k
      tangent.subVectors(b, a)
      tangent.y -= sag * 4 * (1 - 2 * k)
      tangent.normalize()
      u.crossVectors(tangent, Math.abs(tangent.y) > 0.92 ? side : up).normalize()
      v.crossVectors(tangent, u)
      for (let j = 0; j < sides; j++) {
        const angle = (2 * PI * j) / sides + 0.24 * i,
          cos = Math.cos(angle) * 0.023,
          sin = Math.sin(angle) * 0.023,
          n = (i * sides + j) * 3
        verts[n] = x + u.x * cos + v.x * sin
        verts[n + 1] = y + u.y * cos + v.y * sin
        verts[n + 2] = z + u.z * cos + v.z * sin
      }
    }
    g.attributes.position.needsUpdate = true
  }
}
