import {THREE} from './core.js'

// Three disjoint bands share the same compact MRT. An even origin keeps
// neighbouring derivative samples in the same raster quad. The viewport
// moves, but the perspective, receiver depths and subpixel jitter do not.
export function bandWidth(width){
  return 2*Math.ceil(width/6)
}
export function leafPass(renderer,material,plant){
  const gl=renderer.getContext()
  if(gl.getParameter(gl.MAX_DRAW_BUFFERS)<2||gl.getParameter(gl.MAX_COLOR_ATTACHMENTS)<2)return null
  const store=new THREE.WebGLMultipleRenderTargets(2,2,2,{
    type:THREE.UnsignedIntType,format:THREE.RGBAIntegerFormat,
    minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter,
    depthTexture:new THREE.DepthTexture(2,2,THREE.UnsignedIntType)
  })
  for(const t of store.texture)t.internalFormat='RGBA32UI'
  const record=material({...plant.defines,WRITE_LEAF:1})
  record.glslVersion=THREE.GLSL3
  record.defaultAttributeValues=plant.defaultAttributeValues
  const bandX={value:0}
  const resolve=material({...plant.defines,READ_LEAF:1},false,{
    bandX,leafA:{value:store.texture[0]},leafB:{value:store.texture[1]},leafZ:{value:store.depthTexture}
  })
  resolve.vertexShader='void main(){gl_Position=vec4(position,1.);}'
  const triangle=new THREE.BufferGeometry()
  triangle.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3))
  const screen=new THREE.Mesh(triangle,resolve)
  screen.frustumCulled=false
  const bounds=new THREE.Box3(),vp=new THREE.Matrix4(),scissor=new THREE.Vector4()
  const active=[]
  let valid=false
  function reset(){
    if(valid){store.dispose();valid=false}
  }
  function draw(scene,camera,target,batches){
    const {width:w,height:h}=target
    const width=bandWidth(w)
    if(store.width!==width||store.height!==h)valid=false
    store.setSize(width,h)
    scissor.copy(target.scissor)
    const {scissorTest}=target,previous=scene.overrideMaterial,mask=camera.layers.mask
    const {autoClear,autoClearColor}=renderer
    vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    let complete=false
    try{
      for(const b of batches){
        if(!b.object.visible)continue
        // b.box already includes the current deflection, water flow,
        // the camera corridor and potential displacement by the suit.
        bounds.copy(b.box).applyMatrix4(vp)
        b.from=.5*w*(1+bounds.min.x)-1
        b.to=.5*w*(1+bounds.max.x)+1
        active.push(b)
      }
      for(let x=0;x<w;x+=width){
        for(const b of active)b.object.visible=b.to>=x&&b.from<=x+width
        store.viewport.set(-x,0,w,h)
        renderer.setRenderTarget(store)
        if(!valid){
          if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE){
            store.dispose()
            return false
          }
          valid=true
        }
        // Only the depth sentinel is read for untouched pixels. Never
        // issue a floating-point colour clear against integer attachments.
        camera.layers.set(7)
        scene.overrideMaterial=record
        renderer.autoClearColor=false
        renderer.render(scene,camera)
        renderer.autoClearColor=autoClearColor
        camera.layers.mask=mask
        scene.overrideMaterial=previous
        target.scissor.set(x,0,Math.min(width,w-x),h)
        target.scissorTest=true
        renderer.setRenderTarget(target)
        bandX.value=x
        renderer.render(screen,camera)
      }
      // The target now contains lit leaves and their depth. Compose
      // stones, glass, shrimp and the suit against that same surface.
      target.scissor.copy(scissor)
      target.scissorTest=scissorTest
      renderer.setRenderTarget(target)
      renderer.autoClear=false
      for(const b of active)b.object.visible=false
      renderer.render(scene,camera)
      complete=true
    }finally{
      for(const b of active)b.object.visible=true
      active.length=0
      renderer.autoClear=autoClear
      renderer.autoClearColor=autoClearColor
      if(!complete){
        target.scissor.copy(scissor)
        target.scissorTest=scissorTest
        scene.overrideMaterial=previous
        camera.layers.mask=mask
        renderer.setRenderTarget(target)
      }
    }
    return true
  }
  return {draw,reset,programs:[record,resolve]}
}
