import {THREE,vec,flow,outlet,TOP,cos,sin,exp,sat,rng,min,max} from './core.js'

const vertex=`
attribute vec3 info;
uniform float height;
varying vec3 air;
void main(){
  vec4 p=modelViewMatrix*vec4(position,1.);
  float size=height*projectionMatrix[1][1]*info.x/max(.05,-p.z);
  gl_PointSize=clamp(size,1.,98.);
  gl_Position=projectionMatrix*p;
  air=vec3(info.y,info.z*smoothstep(.07,.78,-p.z)*min(1.,size),size);
}`
const fragment=`
varying vec3 air;
uniform float daylight;
void main(){
  vec2 p=2.*gl_PointCoord-1.;
  float d=length(p);
  if(d>1.)discard;
  float rim=smoothstep(.5,.918,d);
  float k=air.x;
  float a=air.y;
  vec3 c;
  if(k>.5){
    float shine=exp(-39.*dot(p+vec2(.27,.56),p+vec2(.27,.56)));
    c=mix(vec3(.018,.062,.086),vec3(.42,.67,.65),rim);
    c+=vec3(2.86,3.12,2.99)*shine+vec3(.47,.76,.71)*max(0.,p.y)*rim;
    a*=.19+.53*rim+.77*shine;
  }else if(k<-.5){
    c=vec3(.54,.39,.19);
    a*=(1.-d)*(1.-d);
  }else{
    c=vec3(.96,1.,.74);
    a*=1.-d*d;
  }
  c*=.21+.79*daylight;
  gl_FragColor=vec4(c,a*(1.-smoothstep(.88,1.,d)));
}`
export function particles(fx,world){
  const count=2100,field=1390,rand=rng(732)
  const list=Array.from({length:count},(_,i)=>({
    p:vec(rand(-14.91,14.91),rand(1,19.34),rand(-9.91,9.91)),v:vec(),
    radius:i<field?rand(.003,.016):0,opacity:rand(.12,.77),k:0,age:0,ttl:0
  }))
  const g=new THREE.BufferGeometry()
  const pos=new THREE.BufferAttribute(new Float32Array(count*3),3)
  const info=new THREE.BufferAttribute(new Float32Array(count*3),3)
  g.setAttribute('position',pos)
  g.setAttribute('info',info)
  const height=fx.uniforms.rasterHeight
  const mat=new THREE.ShaderMaterial({
    uniforms:{height,daylight:fx.uniforms.daylight},vertexShader:vertex,fragmentShader:fragment,
    transparent:true,depthWrite:false,blending:THREE.NormalBlending
  })
  const dots=new THREE.Points(g,mat)
  dots.renderOrder=4;dots.frustumCulled=false
  fx.scene.add(dots)
  let cursor=field,breath=1,run=0,jet=0,filter=0
  const wind=vec(),source=vec(),dir=vec()
  function spawn(origin,v,r,k,ttl,opacity=1){
    const b=list[cursor++]
    if(cursor===count)cursor=field
    b.p.copy(origin);b.v.copy(v)
    b.k=k;b.radius=r;b.age=0;b.ttl=ttl;b.opacity=opacity
  }
  function event(type,p,power){
    if(type==='surface')fx.disturb(p,run,.24)
    if(type==='land'||type==='step'){
      for(let i=0;i<14*power;i++){
        dir.set(rand(-1,1),rand(.11,1.68),rand(-1,1)).multiplyScalar(.78*power)
        spawn(p,dir,rand(.048,.179),-1,rand(.57,1.89),.48)
      }
    }
    if(type==='foam'){
      for(let i=0;i<15+power*5;i++){
        dir.set(rand(-1,1),rand(.11,1.38),rand(-1,1))
        spawn(p,dir,rand(.009,.055),1,rand(.89,3.41))
      }
    }
  }
  function update(dt,t,diver,animals){
    run=t
    breath-=dt
    if(breath<0){
      breath=rand(2.46,4.32)
      source.copy(diver.p).addScaledVector(diver.axis,.193*diver.scale);source.y+=.694*diver.scale
      for(let i=0;i<11;i++){
        dir.set(rand(-.42,.42),rand(.43,1.32),rand(-.47,.47)).addScaledVector(diver.vel,.45)
        spawn(source,dir,rand(.013,.063),1,rand(3.6,9))
      }
    }
    jet+=dt*diver.thrust*66
    while(jet>=1){
      jet--
      for(const s of [-1,1]){
        source.copy(diver.jet)
        source.x+=s*.16*diver.scale*cos(diver.heading);source.z+=s*.16*diver.scale*sin(diver.heading)
        dir.copy(diver.wash).multiplyScalar(rand(1,1.54));dir.x+=rand(-.71,.71);dir.z+=rand(-.87,.87)
        spawn(source,dir,rand(.009,.061),1,rand(.53,1.97))
      }
    }
    filter+=dt*17
    while(filter>1){
      filter--
      source.set(outlet.x+rand(-.36,.36),outlet.y+rand(-.32,.08),outlet.z+.736)
      dir.set(rand(-.65,.65),rand(-.43,.78),rand(1.35,3.51))
      spawn(source,dir,rand(.018,.074),1,3)
    }
    for(let i=0;i<count;i++){
      const b=list[i],{p,v}=b
      if(i<field){
        flow(p,t,wind,world.currents)
        p.addScaledVector(wind,dt);p.y-=dt*.081
        if(p.y<.92||p.y>TOP||Math.abs(p.z)>10||Math.abs(p.x)>15)p.set(rand(-14.98,14.98),19.34,rand(-9.98,9.98))
        const l=p.distanceToSquared(diver.p)
        if(l<3)p.addScaledVector(diver.vel,dt*.41/(1+l))
        if((i+Math.floor(t*61))%9===0||l<1){
          const gap=world.distance(p)
          if(gap<0)p.addScaledVector(world.normal,min(.173,.008-gap))
        }
        info.setXYZ(i,b.radius,0,b.opacity)
      }else if(b.age>=b.ttl){
        info.setXYZ(i,0,0,0)
        continue
      }else{
        b.age+=dt
        flow(p,t,wind,world.currents)
        v.lerp(wind,1-exp(-dt*2.46))
        v.y+=dt*(b.k===1?3.72+21*b.radius:-.28)
        v.x+=dt*.32*sin(t*9+i)
        p.addScaledVector(v,dt)
        if(p.y>=TOP-.02){
          fx.disturb(p,t,b.radius*1.64)
          b.age=b.ttl
        }else{
          const gap=world.distance(p)-b.radius
          if(gap<0){
            p.addScaledVector(world.normal,-gap)
            v.addScaledVector(world.normal,-min(0,v.dot(world.normal)))
            if(world.normal.y<-.65)v.x+=dt*1.22
          }
        }
        info.setXYZ(i,b.radius*(b.k===1?1:.29+2*b.age),b.k,b.opacity*sat(2.41*(1-b.age/b.ttl)))
      }
      pos.setXYZ(i,p.x,p.y,p.z)
    }
    pos.needsUpdate=info.needsUpdate=true
  }
  return {event,update}
}
