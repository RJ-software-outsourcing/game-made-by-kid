// Local coordinates keep the water, wakes and flame turbulence attached to their machines.
import { burnerPorts, quenchTime } from './motion.mjs'
import { T, PI, mesh } from './model-kit.js'
const noise = `
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float fbm(vec2 p){return .52*noise2(p)+.27*noise2(p*2.07+3.1)+.14*noise2(p*4.17-2.1)+.07*noise2(p*8.37);}
`
export const waterLine = -0.135

function splashCrowns(parent, uniforms) {
  const vertices = [],
    indices = []
  const segments = 64
  for (let event = 0; event < 3; event++) {
    for (let j = 0; j <= segments; j++) {
      const k = vertices.length / 3
      for (const height of [0, 0.55, 1]) vertices.push(j / segments, height, event)
      if (j < segments)
        indices.push(k, k + 3, k + 1, k + 1, k + 3, k + 4, k + 1, k + 4, k + 2, k + 2, k + 4, k + 5)
    }
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geometry.setIndex(indices)
  const material = new T.ShaderMaterial({
    uniforms,
    side: T.DoubleSide,
    transparent: true,
    depthWrite: false,
    vertexShader: `uniform float clock; uniform vec3 impacts[3];
    varying float edge,age,variation;
    void main(){
      int i=int(position.z+.5); vec3 hit=impacts[i];
      age=(clock-hit.x)/.52; float u=clamp(age,0.,1.), a=position.x*6.283185, h=position.y;
      float key=position.z*2.41;
      variation=.5+.5*sin(a*9.+key+1.4*sin(a*3.-key));
      float lift=sin(3.14159*pow(u,.74))*(.19+.12*variation*variation);
      float radius=.14+.42*u+h*(.063+.049*variation)*sin(3.14159*u);
      vec3 q=vec3(hit.z+cos(a)*radius,h*lift*(i==1?1.17:.83),hit.y+sin(a)*radius*.82);
      edge=h; gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.);
    }`,
    fragmentShader: `varying float edge,age,variation;
    void main(){
      if(age<0. || age>=1.) discard;
      float lip=smoothstep(.72,.99,edge), crest=lip*(.5+.5*variation);
      float breakup=1.-smoothstep(.42,.95,age)*smoothstep(.2,.8,edge)*(1.-variation);
      float alpha=sin(3.14159*age)*(.43+.48*lip)*breakup;
      gl_FragColor=vec4(mix(vec3(.105,.60,.65),vec3(.87,1.,.99),min(1.,crest+.18)),alpha);
      #include <colorspace_fragment>
    }`,
  })
  const crowns = mesh(parent, geometry, material, 0, waterLine + 0.008, 0)
  crowns.name = 'Impact crowns'
  crowns.visible = crowns.castShadow = crowns.receiveShadow = false
  crowns.frustumCulled = false
  crowns.renderOrder = 2
  crowns.userData.ownFx = true
  return crowns
}
export function waterBath(parent, half) {
  const uniforms = {
    clock: { value: 0 },
    runner: { value: -20 },
    wake: { value: 0 },
    extent: { value: half },
    impacts: { value: Array.from({ length: 3 }, () => new T.Vector3(-20, 0, 0)) },
    trail: { value: Array.from({ length: 8 }, () => new T.Vector3(-20, 0, 0)) },
    carve: { value: 0 },
  }
  const mat = new T.ShaderMaterial({
    uniforms,
    vertexShader: `
 uniform float clock,runner,wake,carve; varying vec3 spot; varying vec3 eye; varying vec3 sun;
 void main(){vec3 q=position; q.y+=.009*sin(q.x*8.+q.z*3.7-clock*2.1)+.005*sin(q.z*11.-clock*3.+q.x);
 float dz=runner-q.z,spread=abs(abs(q.x-carve)-(.23+.36*max(0.,dz)));q.y+=wake*.025*exp(-32.*spread)*exp(-1.7*abs(dz))-.012*wake*exp(-3.*length(vec2((q.x-carve)*2.1,dz)));
 spot=q;
 // The orthographic eye and the studio key are expressed in the basin's own axes.
 mat3 axes=mat3(modelMatrix);
 eye=vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2])*axes;
 sun=normalize(vec3(-.5,1.,.5))*axes;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.);}`,
    fragmentShader:
      `uniform float clock,runner,wake,extent,carve; uniform vec3 impacts[3],trail[8]; varying vec3 spot; varying vec3 eye; varying vec3 sun;
 ` +
      noise +
      `
 void main(){vec2 p=spot.xz;float t=clock;
 float ripple=fbm(p*5.5+vec2(.35*t,-.51*t));
 vec3 N=normalize(vec3(-.12*cos(p.x*8.+p.y*3.7-2.1*t)-.18*(ripple-.5),1.,-.12*cos(p.y*11.-t*3.+p.x)));
 float crests=0.;
 for(int i=0;i<3;i++){
   float age=t-impacts[i].x;
   if(age>=0. && age<1.9){
     vec2 r=p-impacts[i].zy;
     float d=length(r), front=d-1.48*age;
     float envelope=exp(-front*front*26.-age*1.7)*smoothstep(0.,.09,age);
     float wave=cos(25.*front);
     N.xz+=.17*envelope*wave*r/max(.035,d);
     crests+=max(0.,wave)*envelope;
   }
 }
 N=normalize(N);vec3 E=normalize(eye),L=normalize(sun);
 // Refract the eye ray onto the lined floor. The drain and seams stay beneath the moving surface.
 vec3 into=refract(-E,N,1./1.333);
 float margin=min(1.-abs(p.x),extent-abs(p.y));
 float path=(.12+.23*smoothstep(.0,.48,margin))/max(.35,-into.y);
 vec2 floorUV=p+into.xz*path;
 vec2 seam=abs(fract(floorUV*vec2(2.,1.5)+.5)-.5);
 float joint=1.-smoothstep(.006,.032,min(seam.x,seam.y));
 vec3 lining=mix(vec3(.29,.58,.54),vec3(.16,.39,.39),joint*.7);
 float drain=1.-smoothstep(.006,.032,length(max(abs(floorUV-vec2(.57,.61))-vec2(.095,.38),0.)));
 float slots=smoothstep(.1,.32,abs(fract(floorUV.y*13.)-.5));
 lining=mix(lining,mix(vec3(.09,.26,.26),vec3(.19,.38,.36),slots),drain);
 float network=abs(sin(8.*floorUV.x+2.4*ripple+1.35*sin(floorUV.y*4.5-.7*t))+sin(6.3*floorUV.y-.95*t+2.5*ripple));
 lining+=vec3(.11,.16,.11)*pow(1.-smoothstep(.015,.36,network),1.55);
 vec3 transmission=exp(-vec3(3.7,1.28,.98)*path);
 vec3 col=lining*transmission+vec3(.012,.21,.255)*(1.-transmission);
 float glint=pow(max(dot(N,normalize(E+L)),0.),88.);
 float fresnel=.022+.62*pow(1.-clamp(dot(N,E),0.,1.),4.);
 col=mix(col,vec3(.87,.95,1.),fresnel)+vec3(.68,.79,.72)*glint+vec3(.08,.13,.12)*crests;
 vec2 hull=p-vec2(carve,runner-.035);float contact=exp(-4.*dot(hull*vec2(2.7,1.55),hull*vec2(2.7,1.55)));col*=1.-.38*contact*wake;
 float behind=runner-p.y;float channel=abs(abs(p.x-carve)-(.25+.36*max(0.,behind)));
 float v=(1.-smoothstep(.025,.13,channel))*(1.-smoothstep(.15,1.8,behind))*smoothstep(-.15,.08,behind);
 float bow=abs(length(vec2((p.x-carve)*1.6,(p.y-runner)*.82))-.53);
 float edge=min(1.-abs(p.x),extent-abs(p.y));float froth=(v+.62*(1.-smoothstep(.02,.13,bow)))*wake;
 float bubbles=0.;
 for(int i=0;i<8;i++){
   float a=t-trail[i].x;
   if(a>=0. && a<1.65){
     vec2 offset=p-trail[i].zy;
     float side=abs(offset.x)-(.21+.29*a+.037*sin(13.*offset.y+3.*a));
     float streak=exp(-side*side*125.-offset.y*offset.y*22.);
     bubbles=max(bubbles,streak*(1.-smoothstep(.08,1.65,a)));
   }
 }
 froth+=.64*bubbles*smoothstep(.20,.82,ripple)+.22*(1.-smoothstep(.006,.06,edge));
 col=mix(col,vec3(.89,1.,.95),clamp(froth*(.65+.55*ripple),0.,.93));
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
 }`,
  })
  const g = new T.PlaneGeometry(2.01, 2 * half, 23, 37)
  g.rotateX(-PI / 2)
  const water = mesh(parent, g, mat, 0, waterLine, 0)
  water.castShadow = false
  water.userData.ownFx = true
  const crowns = splashCrowns(parent, uniforms)
  let previousProgress = 0,
    nextTrail = 0,
    lastTrailZ = -20
  return (t, wake, progress) => {
    if (progress < previousProgress) {
      for (const entry of [...uniforms.impacts.value, ...uniforms.trail.value]) entry.set(-20, 0, 0)
      lastTrailZ = -20
      nextTrail = 0
    }
    previousProgress = progress
    const { z = -20, x = 0, strength = 0, hit } = wake ?? {}
    if (hit !== undefined) uniforms.impacts.value[hit].set(t, z, x)
    crowns.visible = uniforms.impacts.value.some((event) => t >= event.x && t - event.x < 0.52)
    if (strength > 0.55 && Math.abs(z - lastTrailZ) >= 0.17) {
      uniforms.trail.value[nextTrail].set(t, z - 0.2, x)
      nextTrail = (nextTrail + 1) % uniforms.trail.value.length
      lastTrailZ = z
    }
    uniforms.clock.value = t
    uniforms.carve.value = x
    uniforms.runner.value = z
    uniforms.wake.value = strength
  }
}
// A single annular light sheet renders both moving heads and their fading tails.
export function junctionHalo(parent) {
  const uniforms = {
    clock: { value: 0 },
    tone: { value: new T.Color(0xff951d) },
  }
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms,
    vertexShader: `varying vec2 disc;
      void main(){disc=(uv-.5)*4.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 disc; uniform float clock;uniform vec3 tone;
      void main(){
        float radius=length(disc);
        float angle=atan(disc.y,disc.x);
        float along=mod(clock*2.45-angle,3.14159265);
        float head=exp(-along*along*28.);
        float tail=exp(-along*1.7);
        float d=abs(radius-1.415);
        float tight=1.-smoothstep(.025,.048,d);
        float soft=exp(-d*d*88.);
        float a=(.16*soft+tail*(.75*tight+.48*soft));
        if(a<.012) discard;
        vec3 c=mix(tone,vec3(1.,.85,.47),head*.85*tight);
        gl_FragColor=vec4(c,clamp(a,0.,.97));
        #include <colorspace_fragment>
      }`,
  })
  const surface = mesh(parent, new T.PlaneGeometry(4, 4), material)
  surface.rotation.x = -PI / 2
  surface.castShadow = surface.receiveShadow = false
  surface.renderOrder = 2
  surface.userData.ownFx = true
  return (t, waiting) => {
    uniforms.clock.value = t
    surface.visible = waiting
  }
}

// Crossed sheets share a turbulent density field. Alpha shading keeps the flame readable in the white studio.
export function flameBank(parent, emitters, exhaust = false) {
  const pos = [],
    uv = [],
    seed = [],
    deadline = [],
    idx = []
  emitters.forEach(({ x, y, z, width, height, quench = 2 }, i) => {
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
        deadline.push(quench)
      }
      idx.push(base, base + 1, base + 2, base + 2, base + 1, base + 3)
    }
  })
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setAttribute('aQuench', new T.Float32BufferAttribute(deadline, 1))
  g.setAttribute('aSeed', new T.Float32BufferAttribute(seed, 1))
  g.setIndex(idx)
  const uniforms = {
    clock: { value: 0 },
    strength: { value: 1 },
    work: { value: 0 },
    jet: { value: +exhaust },
  }
  const material = new T.ShaderMaterial({
    uniforms,
    side: T.DoubleSide,
    transparent: true,
    depthWrite: false,
    vertexShader: `
 attribute float aSeed,aQuench; uniform float work;varying float s,burn;varying vec2 st;void main(){st=uv;s=aSeed;burn=1.-smoothstep(aQuench-.018,aQuench+.062,work);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:
      `uniform float clock,strength,jet;varying float s,burn;varying vec2 st;` +
      noise +
      `
 void main(){if(burn<.02)discard;float y=st.y/max(.01,strength*burn),x=st.x*2.-1.;float n=fbm(vec2(x*2.6+s,y*4.5-clock*3.6));float n2=fbm(vec2(x*4.1+s*2.,y*9.-clock*5.3));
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
  return (t, intensity, progress = 0) => {
    uniforms.work.value = progress
    flame.visible = intensity > 0.015
    uniforms.clock.value = t
    uniforms.strength.value = intensity
  }
}

export function windPennants(parent) {
  const meshCount = 2,
    segments = 15,
    positions = new Float32Array(meshCount * (segments + 1) * 6),
    indices = [],
    colors = []
  for (let n = 0; n < meshCount; n++)
    for (let i = 0; i <= segments; i++) {
      const light = i < 3 || (i >= 9 && i <= 12)
      for (const shade of [0.86, 1])
        colors.push(
          (light ? 0.94 : 0.81) * shade,
          (light ? 0.79 : 0.26) * shade,
          (light ? 0.47 : 0.085) * shade,
        )
      if (i === segments) continue
      const j = (n * (segments + 1) + i) * 2
      indices.push(j, j + 1, j + 2, j + 2, j + 1, j + 3)
    }
  const g = new T.BufferGeometry()
  g.setIndex(indices)
  g.setAttribute('position', new T.BufferAttribute(positions, 3).setUsage(T.DynamicDrawUsage))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  const pennants = mesh(parent, g, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }))
  pennants.castShadow = false
  pennants.frustumCulled = false
  pennants.userData.ownFx = true
  return (t) => {
    for (let n = 0; n < meshCount; n++)
      for (let i = 0; i <= segments; i++) {
        const u = i / segments,
          crest = 1.7 * n + u * 8.5 - t * 12.3
        const x = 1.105 + 0.67 * u,
          y = 1.12 - 0.108 * u + 0.11 * u * Math.sin(crest)
        const z = (n ? 0.7 : -0.7) + 0.092 * u * Math.sin(crest * 0.8 + u)
        for (let edge = 0; edge < 2; edge++) {
          const k = ((n * (segments + 1) + i) * 2 + edge) * 3,
            s = edge * 2 - 1
          positions[k] = x
          positions[k + 1] = y + s * (0.043 - 0.025 * u) * Math.cos(0.55 * Math.sin(crest))
          positions[k + 2] = z + s * 0.028 * Math.sin(crest)
        }
      }
    g.attributes.position.needsUpdate = true
  }
}

export function magneticPrint(scene, side) {
  const uniforms = { power: { value: 0 }, clock: { value: 0 } }
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms,
    vertexShader: `varying vec2 st;void main(){st=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `uniform float power,clock;varying vec2 st;
      void main(){
        float r=length(st*vec2(1.16,.94)),az=atan(st.y,st.x);
        float hoop=exp(-1050.*(r-.72)*(r-.72));
        float tracks=smoothstep(.25,.62,abs(cos(3.*az+.34*sin(clock*8.))));
        float a=power*(hoop*tracks*.9+.24*exp(-7.*r*r));
        if(a<.015)discard;gl_FragColor=vec4(mix(vec3(.075,.55,.59),vec3(.73,1.,.93),hoop*.78),a);
        #include <colorspace_fragment>
      }`,
  })
  const ring = mesh(scene, new T.PlaneGeometry(0.64, 0.67), material)
  ring.name = side < 0 ? 'Left magnetic contact' : 'Right magnetic contact'
  ring.rotation.x = -PI / 2
  ring.castShadow = false
  ring.renderOrder = 2
  ring.visible = false
  return (power, t, point, heading) => {
    ring.visible = power > 0.015
    if (!ring.visible) return
    ring.rotation.set(-PI / 2, 0, heading, 'YXZ')
    ring.position.copy(point)
    uniforms.power.value = power
    uniforms.clock.value = t
  }
}

// The liquid column connects the hose to its moving impact point even between individual droplets.
export function foamStream(scene) {
  const g = new T.CylinderGeometry(1, 1, 1, 12, 12, true),
    yAxis = new T.Vector3(0, 1, 0),
    direction = new T.Vector3()
  const uniforms = { clock: { value: 0 }, pressure: { value: 0 }, distance: { value: 1 } }
  const mat = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    vertexShader: `uniform float clock,pressure,distance;varying vec2 st;
      void main(){
        float k=position.y+.5;
        float bulge=.8+.2*sin(18.*k-clock*16.+position.z*2.);
        float r=(.022+.115*pow(k,1.4))*bulge*pressure;
        vec3 q=vec3(position.x*r,k*distance,position.z*r);
        q.x+=.025*k*sin(clock*12.+10.*k);q.z+=.018*k*cos(clock*10.+11.*k);
        vec4 w=modelMatrix*vec4(q,1.);w.y+=.032*4.*k*(1.-k);
        st=vec2(uv.x,k);gl_Position=projectionMatrix*viewMatrix*w;
      }`,
    fragmentShader:
      `uniform float clock,pressure;varying vec2 st;` +
      noise +
      `
      void main(){
        float n=fbm(vec2(st.x*8.,st.y*9.-clock*6.));
        float a=pressure*(1.-.48*st.y)*(.21+.60*smoothstep(.19,.79,n));
        vec3 c=mix(vec3(.53,.75,.72),vec3(.99,1.,.93),.25+.72*n);
        gl_FragColor=vec4(c,a);
        #include <colorspace_fragment>
      }`,
  })
  const jet = mesh(scene, g, mat)
  jet.visible = jet.castShadow = jet.receiveShadow = false
  jet.frustumCulled = false
  jet.renderOrder = 3
  return (strength, from, to, t, front = 1) => {
    jet.visible = strength > 0.001
    if (!jet.visible) return
    direction.subVectors(to, from)
    uniforms.distance.value = direction.length() * front
    uniforms.clock.value = t
    uniforms.pressure.value = strength
    jet.quaternion.setFromUnitVectors(yAxis, direction.normalize())
    jet.position.copy(from)
  }
}

export function chargeDisplay(parent, door) {
  const uniforms = { energy: { value: 0 }, clock: { value: 0 } }
  const common = {
    uniforms,
    toneMapped: false,
    vertexShader:
      'varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  }
  const gauge = new T.ShaderMaterial({
    ...common,
    fragmentShader: `
    uniform float energy,clock; varying vec2 st;
    float rect(vec2 p,vec2 h){vec2 d=abs(p)-h;return 1.-smoothstep(-.013,.013,max(d.x,d.y));}
    void main(){
      vec2 p=st-.5;
      vec3 off=vec3(.013,.024,.027), red=vec3(.98,.038,.012);
      vec3 litColor=mix(vec3(.025,.85,.88),vec3(.13,.98,.26),smoothstep(.85,1.,energy));
      vec3 tint=energy<=0.?red:litColor;
      float frame=rect(p+vec2(.02,0.),vec2(.43,.42))-rect(p+vec2(.02,0.),vec2(.412,.345));
      float cap=rect(p-vec2(.44,0.),vec2(.027,.16));
      float sx=(st.x-.086)*6.36;
      float slot=clamp(floor(sx),0.,4.);
      float bar=rect(vec2(fract(sx)-.5,p.y),vec2(.40,.26))*step(.085,st.x)*step(st.x,.87);
      float fill=clamp(energy*5.-slot,0.,1.);
      float scan=.75+.25*cos(clock*8.-slot);
      vec3 cell=mix(vec3(.05,.068,.069),litColor*(energy>=1.?1.:scan),fill);
      float warn=energy<=0.?.82+.16*sin(clock*3.):1.;
      float slash=energy<=0.?(1.-smoothstep(.016,.033,abs(p.x+p.y*.72)))*rect(p,vec2(.21,.32)):0.;
      frame=max(frame,slash);
      gl_FragColor=vec4(mix(mix(off,cell,bar),tint*warn,max(frame,cap)),1.);
      #include <colorspace_fragment>
    }`,
  })
  const conduit = new T.ShaderMaterial({
    ...common,
    fragmentShader: `
    uniform float energy,clock; varying vec2 st;
    void main(){
      float reached=smoothstep(st.y-.10,st.y+.01,energy*1.12);
      float flow=.5+.5*cos((st.y*2.5-clock*1.45)*6.28318);
      vec3 c=energy<=0.?vec3(.07,.022,.014):mix(vec3(.02,.04,.045),mix(vec3(.015,.55,.78),vec3(.15,1.,.29),smoothstep(.90,1.,energy))*(energy>=1.?1.:.55+.75*flow),reached);
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`,
  })
  for (const face of [-1, 1]) {
    const badge = mesh(door, new T.PlaneGeometry(1.15, 0.47), gauge, 0, 1.6, face * 0.123)
    badge.rotation.y = face < 0 ? PI : 0
    badge.castShadow = badge.receiveShadow = false
    badge.userData.ownGeometry = true
    for (const x of [-1, 0, 1]) {
      const panel = mesh(
        parent,
        new T.PlaneGeometry(x ? 0.096 : 1.65, x ? 2.33 : 0.29),
        x ? conduit : gauge,
        x,
        x ? 1.4 : 2.81,
        face * (x ? 0.225 : 0.252),
      )
      panel.rotation.y = face < 0 ? PI : 0
      panel.castShadow = panel.receiveShadow = false
      panel.userData.ownGeometry = true
      if (face === 1 && x >= 0) panel.userData.ownFx = true
    }
  }
  return (energy, t) => {
    uniforms.energy.value = energy
    uniforms.clock.value = t
  }
}

export function burnerBed(parent, half) {
  const uniforms = {
    clock: { value: 0 },
    progress: { value: 0 },
    ports: { value: burnerPorts.map((port, i) => new T.Vector3(port.x, port.z, quenchTime(i))) },
  }
  const material = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `varying vec2 surface;void main(){surface=vec2(position.x,-position.y);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:
      `varying vec2 surface;uniform vec3 ports[9];uniform float clock,progress;` +
      noise +
      `
    void main(){
      float heat=0.,wet=0.,foam=0.;
      float grain=noise2(surface*13.)+.4*noise2(surface*31.);
      for(int i=0;i<9;i++){
        vec2 q=surface-ports[i].xy;
        float d=length(q*vec2(1.,.93));
        float cooled=smoothstep(ports[i].z-.018,ports[i].z+.062,progress);
        heat+=exp(-11.*d*d)*(1.-cooled)*(.80+.20*sin(clock*10.+float(i)*2.));
        float rim=(.31+.11*grain)*sqrt(cooled);
        wet=max(wet,cooled*(1.-smoothstep(rim,rim+.065,d)));
        foam=max(foam,cooled*(1.-smoothstep(rim-.035,rim+.012,d)));
      }
      float bubbles=noise2(surface*68.);
      vec3 suds=mix(vec3(.64,.78,.73),vec3(.99,1.,.94),smoothstep(.16,.86,bubbles*.55+grain*.45));
      vec3 c=mix(vec3(1.,.26,.028),vec3(.25,.34,.31),wet);
      c=mix(c,suds,foam);
      float alpha=max(min(.62,heat*.56),max(.64*wet,.96*foam));
      if(alpha<.018)discard;gl_FragColor=vec4(c,alpha);
      #include <colorspace_fragment>
    }`,
  })
  const layer = mesh(parent, new T.PlaneGeometry(1.99, 2 * half), material, 0, 0.05, 0)
  layer.rotation.x = -PI / 2
  layer.castShadow = false
  layer.userData.ownFx = true
  return (t, p) => {
    uniforms.clock.value = t
    uniforms.progress.value = p
  }
}

// A braided line goes slack in flight, pulls straight under load and coils back towards the glove.
export function flexibleLine(scene, hose = false) {
  const rings = 24,
    sides = 7,
    verts = new Float32Array((rings + 1) * sides * 3),
    cols = [],
    indices = []
  for (let i = 0; i <= rings; i++)
    for (let j = 0; j < sides; j++) {
      const dark = (i + j) % 4 === 0
      if (hose) cols.push(dark ? 0.033 : 0.062, dark ? 0.039 : 0.07, dark ? 0.042 : 0.071)
      else cols.push(dark ? 0.16 : 0.61, dark ? 0.09 : 0.37, dark ? 0.045 : 0.14)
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
