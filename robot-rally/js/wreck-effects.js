import * as T from '../vendor/three.module.js'

export function wreckStyle(match, side) {
  const b=match.robots[side].build
  return (match.seed + match.tick + 11*b.chassis + 5*(b.shell+1) + 7*(b.weapon+1)) % 3
}

// Each sheet always faces the lens. Noise is evaluated on this small patch of
// screen only. Time and per-puff phase keep the silhouettes from repeating.
function plume(scene,fire) {
  const mat=new T.ShaderMaterial({
    uniforms:{clock:{value:0}},transparent:true,depthWrite:false,
    blending:fire?T.AdditiveBlending:T.NormalBlending,
    vertexShader:`varying vec2 uvw; varying float phase;
      void main(){uvw=uv;phase=instanceMatrix[0].y;
        vec4 eye=modelViewMatrix*vec4(instanceMatrix[3].xyz,1.);
        eye.xy+=position.xy*vec2(instanceMatrix[0].x,instanceMatrix[1].y);
        gl_Position=projectionMatrix*eye;}`,
    fragmentShader:`varying vec2 uvw; varying float phase; uniform float clock;
      float hash(vec2 p){return fract(sin(dot(p,vec2(27.17,91.71)))*4378.71);}
      float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
      void main(){vec2 p=uvw*2.-1.;vec2 v=p*2.9+vec2(phase*11.,phase*19.-clock*${fire?'3.0':'0.75'});
        float grain=noise(v)*.65+noise(v*2.1)*.24+noise(v*4.4)*.11;
        ${fire?`p.x+=.18*sin(p.y*4.+phase*17.+clock*5.)*(.6+.4*p.y);
          float core=1.-length(vec2(p.x*(1.6+.65*p.y),p.y))+.53*(grain-.48);
          vec3 color=mix(vec3(1.,.085,.008),vec3(1.,.62,.05),smoothstep(.19,.61,core));
          color=mix(color,vec3(1.,.95,.69),smoothstep(.57,.89,core));
          gl_FragColor=vec4(color,smoothstep(.04,.42,core)*(.84-phase*.40));`:
          `float density=smoothstep(.03,.53,1.-length(p)+.72*(grain-.52));
          gl_FragColor=vec4(mix(vec3(.10,.095,.093),vec3(.49,.47,.44),grain*.83+.17*uvw.y),
          density*(1.-smoothstep(.57,1.,phase))*.48);`}
        #include <colorspace_fragment>
      }`
  })
  const mesh=new T.InstancedMesh(new T.PlaneGeometry(1,1),mat,32)
  mesh.count=0;mesh.frustumCulled=false;mesh.renderOrder=fire?5:4
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  scene.add(mesh)
  return mesh
}

const up=new T.Vector3(0,1,0),down=new T.Vector3(0,-1,0)
const axes=[new T.Vector3(1,0,0),up,new T.Vector3(0,0,1)]
// The real geometry is re-used. Each object rotates around its own center,
// with its shortest axis vertical and its lowest vertex resting on the deck.
function shatter(model,scene,bot,style) {
  model.group.updateWorldMatrix(true,true)
  const pieces=[],v=new T.Vector3(),box=new T.Box3()
  for(const {node,geometry} of model.shadowParts()) {
    if(!geometry.attributes.position?.count) continue
    geometry.computeBoundingBox()
    const center=geometry.boundingBox.getCenter(new T.Vector3())
    const mesh=new T.Mesh(geometry,node.material)
    mesh.morphTargetInfluences?.forEach((_,i)=>mesh.morphTargetInfluences[i]=node.morphTargetInfluences?.[i]||0)
    const pivot=new T.Group()
    node.matrixWorld.decompose(pivot.position,pivot.quaternion,pivot.scale)
    pivot.position.copy(center).applyMatrix4(node.matrixWorld)
    mesh.position.copy(center).negate()
    pivot.add(mesh);scene.add(pivot)
    mesh.castShadow=true
    const span=geometry.boundingBox.getSize(v).multiply(pivot.scale)
    const axis=span.x<span.y && span.x<span.z?0:span.z<span.y?2:1
    const n=pieces.length, angle=n*2.39996+bot.heading+.81*style
    const endQ=new T.Quaternion().setFromUnitVectors(axes[axis],n%2?up:down)
    endQ.premultiply(new T.Quaternion().setFromAxisAngle(up,angle))
    box.makeEmpty()
    const positions=geometry.attributes.position
    for(let i=0;i<positions.count;i++){
      mesh.getVertexPosition(i,v).sub(center).multiply(pivot.scale).applyQuaternion(endQ)
      box.expandByPoint(v)
    }
    const start=pivot.position.clone(),radial=.32+(n%6)*.17+style*.08
    const end=new T.Vector3(
      T.MathUtils.clamp(start.x+(start.x-bot.x)*.48+radial*Math.cos(angle),-5.7,5.7),
      .014-box.min.y,
      T.MathUtils.clamp(start.z+(start.z-bot.z)*.48+radial*Math.sin(angle),-4.0,4.0))
    pieces.push({pivot,start,end,startQ:pivot.quaternion.clone(),endQ,angle,duration:.53+.07*(n%5)+Math.min(.36,start.y*.14)})
  }
  model.group.visible=false
  return {pieces,model}
}

export class WreckEffects {
  constructor(scene) {
    this.scene=scene
    this.flame=plume(scene,true)
    this.smoke=plume(scene,false)
    this.batches=[this.smoke,this.flame]
    this.wrecks=new Map()
    this.matrix=new T.Matrix4()
    this.at=new T.Vector3()
  }
  clear() {
    for(const {model,pieces} of this.wrecks.values()) {
      model.group.visible=true
      for(const {pivot} of pieces) pivot.removeFromParent()
    }
    this.wrecks.clear()
    for(const mesh of this.batches) mesh.count=0
  }
  puff(batch,x,y,z,width,height,phase) {
    this.matrix.makeScale(width,height,1).setPosition(x,y,z)
    this.matrix.elements[1]=phase
    batch.setMatrixAt(batch.count++,this.matrix)
  }
  update(match,models,time,fall,reduced) {
    for(const batch of this.batches) batch.count=0
    for(const [side,bot] of match.robots.entries()) {
      const model=models[side],lost=bot.defeated
      if(lost) {
        if(!this.wrecks.has(side)) this.wrecks.set(side,shatter(model,this.scene,bot,wreckStyle(match,side)))
        for(const part of this.wrecks.get(side).pieces) {
          const t=Math.min(1,fall/part.duration), hop=Math.sin(Math.PI*t)
          part.pivot.position.lerpVectors(part.start,part.end,t*(2-t))
          part.pivot.position.y=T.MathUtils.lerp(part.start.y,part.end.y,t*t)+hop*(reduced?.18:.52)
          part.pivot.quaternion.slerpQuaternions(part.startQ,part.endQ,t)
          part.pivot.rotateY(hop*(reduced?.25:1.27))
        }
      }
      const ratio=bot.hp/bot.s.hp
      if(!lost && ratio>.86) continue
      model.group.localToWorld(model.getPartPosition('chassis',this.at))
      const main=this.wrecks.get(side)?.pieces[0]
      if(main) this.at.copy(main.pivot.position)
      const x=this.at.x+.13*Math.cos(bot.heading),y=this.at.y+.1,z=this.at.z-.13*Math.sin(bot.heading)
      const heat=lost?1:T.MathUtils.clamp((.86-ratio)/.74,0,1)
      for(let i=0,n=reduced?4:11;i<n;i++) {
        const phase=(time*(.65+.09*heat)+i/n)%1, spread=.08+phase*.22
        const size=(.19+phase*.61)*(.65+.58*heat)
        this.puff(this.smoke,x+phase*phase*.36+spread*Math.sin(i*2.3+time*.7),y+phase*(.58+heat*.83),
          z+spread*Math.cos(i*4.2),size,size*1.12,phase)
      }
      if(heat>.35) for(let i=0,n=reduced?3:7;i<n;i++) {
        const phase=(time*1.38+i/n)%1, size=(1-.72*phase)*(.19+.22*heat)
        this.puff(this.flame,x+.092*Math.sin(i*2.4+phase),y+phase*.40*heat,
          z+.073*Math.cos(2.4*i),size,size*1.73,phase)
      }
    }
    for(const batch of this.batches) {
      batch.visible=Boolean(batch.count)
      batch.material.uniforms.clock.value=time
      if(batch.visible) batch.instanceMatrix.needsUpdate=true
    }
  }
}
