import {THREE} from './core.js'
import {foldX,foldY,foldZ} from './cornea.js'

// These are the two moving features of the opaque and cuticle layers.
// Share their deformation with the full, refractive surface shader.
export const followEyes=/* glsl */`
    if(pose.x<-.5){
      // Stalk roots remain attached. The cornea moves as one sphere.
      float reflex=pose.z>0.?stalks.y:stalks.x;
      float reach=max(pose.y,smoothstep(.462,.542,p.x));
      p+=vec3(${foldX},${foldY},${foldZ}*pose.z)*reflex*reach;
    }`

export const turnShell=/* glsl */`
    if(socket<-.12&&(pose.x<3.5||(pose.x>4.5&&pose.x<5.5))){
      float a=-socket-.12,angle=a*(1.86*flip+.027*sin(gait));
      vec2 d=vec2(p.x+.12,p.y);
      p.xy=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*d-vec2(.12,0.);
      #ifndef SHELL_SHADOW
        n.xy=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*n.xy;
      #endif
    }`

const vertexShader=/* glsl */`
  attribute vec3 pose;
  attribute vec4 motion;
  void main(){
    vec3 p=position;
    vec2 stalks=motion.xy;
    float flip=motion.z,gait=motion.w;
    ${followEyes}
    float socket=p.x;
    ${turnShell}
    vec3 worldPos=(instanceMatrix*vec4(p,1.)).xyz;
    gl_Position=projectionMatrix*viewMatrix*vec4(worldPos,1.);
  }
`

// The sun needs neither transparency nor the colour and normal streams.
// Reuse every triangle from the particular shell seen in this frame.
// Leave fins and hairs out just as in the individual shadow passes.
function shadowShape([body,,shell],capacity){
  const n=body.attributes.position.count+shell.attributes.position.count
  const xyz=new Float32Array(3*n),pose=new Int8Array(3*n)
  const index=new (n>=65535?Uint32Array:Uint16Array)(body.index.count+shell.index.count)
  let base=0,start=0
  for(const g of [body,shell]){
    const {position,pose:bones}=g.attributes
    xyz.set(position.array,3*base)
    for(let i=0;i<bones.count;i++){
      const k=(base+i)*3
      // Only the eyes (x=-1) and the unweighted shell (x=0)
      // occur in these layers. Preserve the side and reach exactly.
      pose[k]=bones.getX(i)
      pose[k+1]=bones.getY(i)
      pose[k+2]=bones.getZ(i)
    }
    for(let i=0;i<g.index.count;i++)index[start++]=g.index.array[i]+base
    base+=position.count
  }
  const geo=new THREE.BufferGeometry()
  geo.setIndex(new THREE.BufferAttribute(index,1))
  geo.setAttribute('position',new THREE.BufferAttribute(xyz,3))
  geo.setAttribute('pose',new THREE.BufferAttribute(pose,3))
  const motion=new THREE.InstancedBufferAttribute(new Float32Array(capacity*4),4)
  geo.setAttribute('motion',motion.setUsage(THREE.DynamicDrawUsage))
  return geo
}

export function shellShadows(scene,species,capacity){
  const surface=new THREE.ShaderMaterial({
    defines:{SHELL_SHADOW:1,SHRIMP:1},vertexShader,
    fragmentShader:'void main(){gl_FragColor=vec4(1.);}',
    side:THREE.DoubleSide,colorWrite:false
  })
  const matrix=new THREE.Matrix4()
  const schools=species.map(s=>{
    const g=shadowShape(s,capacity)
    const group=new THREE.InstancedMesh(g,surface,capacity)
    group.name='Shell shadows'
    group.layers.set(1)
    group.frustumCulled=false
    group.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    group.count=0
    scene.add(group)
    return group
  })
  function begin(){
    for(const group of schools)group.count=0
  }
  function include(slot,a,root){
    const group=schools[slot],k=group.count++
    group.setMatrixAt(k,matrix.compose(root.position,root.quaternion,root.scale))
    group.geometry.attributes.motion.setXYZW(k,a.stalks.x,a.stalks.y,a.curl,a.gait)
  }
  function end(){
    for(const group of schools){
      group.visible=group.count>0
      if(!group.visible)continue
      group.instanceMatrix.needsUpdate=true
      group.geometry.attributes.motion.needsUpdate=true
    }
  }
  return {begin,include,end}
}
