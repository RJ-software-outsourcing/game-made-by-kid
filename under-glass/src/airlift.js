import {THREE,vec,materials} from './core.js'

// Reuse the original attributes, bends and lighting. The last surface
// across the airlift wins the depth test in exactly the same place as in
// the shadow, reflection and collision passes.
export function liftIndex(source){
  const tag=source.attributes.pigment.array,index=source.index.array
  const ids=[]
  for(let i=0;i<index.length;i+=3){
    if(tag[index[i]*4+3]!==materials.amber)continue
    ids.push(index[i],index[i+1],index[i+2])
  }
  const g=new THREE.BufferGeometry()
  g.attributes=source.attributes
  g.setIndex(new THREE.BufferAttribute(new index.constructor(ids),1))
  const box=new THREE.Box3(),p=vec()
  for(const id of ids)box.expandByPoint(p.fromBufferAttribute(source.attributes.position,id))
  g.boundingBox=box
  g.boundingSphere=box.getBoundingSphere(new THREE.Sphere())
  return g
}

export function airlift(uniforms,material){
  const surface=material({SOFTBOX:1,AIRLIFT:1})
  const resolve=material({SOFTBOX:1,AIRLIFT:1})
  resolve.fragmentShader=`
    uniform sampler2D acrylicLayer;
    uniform vec2 texel;
    void main(){
      vec4 c=texture2D(acrylicLayer,gl_FragCoord.xy*texel);
      gl_FragColor=vec4(c.rgb/max(c.a,.01),1.);
    }`
  const assembly=new THREE.Group()
  const frustum=new THREE.Frustum()
  let lift,rim,bevel
  function bind(source,edge){
    lift=new THREE.Mesh(liftIndex(source),surface)
    lift.name='Transmitted airlift'
    lift.frustumCulled=false
    assembly.add(lift)
    if(edge){
      rim=edge
      bevel=new THREE.Mesh(rim.geometry,surface)
      bevel.name='Transmitted mitre'
      assembly.add(bevel)
    }
  }
  function prepare(eye,exterior){
    const inView=!!lift&&frustum.setFromProjectionMatrix(uniforms.primaryVP.value)
      .intersectsBox(lift.geometry.boundingBox)
    uniforms.openTube.value=+inView
    if(lift)lift.visible=inView
    // Only an oblique view through both panes can see through an arris.
    const diagonal=!!(exterior&&rim?.visible&&Math.abs(eye.x)>15.5&&Math.abs(eye.z)>10.5)
    if(bevel)bevel.visible=diagonal
    if(diagonal)rim.visible=false
    return inView||diagonal
  }
  function restore(){
    uniforms.openTube.value=0
    if(bevel?.visible)rim.visible=true
  }
  // Read the lit scene, then restore both colour and physical depth with
  // the identical transformed vertices. Reuse the shell attachment.
  function draw(renderer,camera,scene,layer){
    const clear=renderer.autoClear
    renderer.setRenderTarget(layer)
    renderer.setClearColor(0x000000,0)
    renderer.render(assembly,camera)
    for(const mesh of assembly.children)mesh.material=resolve
    renderer.autoClear=false
    try{
      renderer.setRenderTarget(scene)
      renderer.render(assembly,camera)
    }finally{
      renderer.autoClear=clear
      for(const mesh of assembly.children)mesh.material=surface
    }
  }
  return {prepare,draw,bind,surface,resolve,restore}
}
