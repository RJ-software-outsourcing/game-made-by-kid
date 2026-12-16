import {THREE} from './core.js'
import {screen} from './shaders.js'

// Integrate a small three-pixel footprint in linear radiance first.
// Four bilinear taps give a smooth, separable aperture with finite
// support. Keep the depth lookup in the final pass at full resolution.
const lens=/* glsl */`
uniform sampler2D sceneColor;
uniform vec2 texel;
varying vec2 st;
void main(){
  vec2 r=texel*.716;
  vec2 q=vec2(r.x,-r.y);
  vec3 c=texture2D(sceneColor,st-r).rgb+texture2D(sceneColor,st+r).rgb
    +texture2D(sceneColor,st-q).rgb+texture2D(sceneColor,st+q).rgb;
  gl_FragColor=vec4(c*.25,1.);
}
`

// The temporal pass has finished reading the old history. Until the
// next frame it can hold a smaller auxiliary image. Never sample the
// unused border and never write into the current history.
export function apertureBounds(width,height,targetWidth,targetHeight){
  const w=Math.ceil(width*.5),h=Math.ceil(height*.5)
  if(targetWidth<w||targetHeight<h)return null
  return [w/targetWidth,h/targetHeight,.5/targetWidth,.5/targetHeight]
}
export function lensFilm(renderer,uniforms,ortho,half){
  const local=new THREE.WebGLRenderTarget(2,2,{type:half,depthBuffer:false})
  const shader=new THREE.ShaderMaterial({
    vertexShader:screen,fragmentShader:lens,depthTest:false,depthWrite:false,
    uniforms:{texel:uniforms.texel,sceneColor:uniforms.sceneColor}
  })
  const quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),shader)
  const viewport=new THREE.Vector4()
  quad.frustumCulled=false
  let failed=false,allocated=false
  function reset(){
    if(allocated)local.dispose()
    allocated=false
    uniforms.lensLayer.value=null
    uniforms.lensWindow.value.setScalar(0)
  }
  function draw(width,height,available){
    if(failed)return
    const w=Math.ceil(width*.5),h=Math.ceil(height*.5)
    const output=available||local
    if(output===local){
      if(w!==local.width||h!==local.height)allocated=false
      local.setSize(w,h)
    }
    const bounds=apertureBounds(width,height,output.width,output.height)
    if(!bounds||uniforms.sceneColor.value===output.texture)return
    const clear=renderer.autoClear
    viewport.copy(output.viewport)
    try{
      output.viewport.set(0,0,w,h)
      renderer.autoClear=false
      renderer.setRenderTarget(output)
      if(output===local&&!allocated){
        const gl=renderer.getContext()
        if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE){
          renderer.setRenderTarget(null)
          local.dispose()
          failed=true
          return
        }
        allocated=true
      }
      renderer.render(quad,ortho)
      uniforms.lensLayer.value=output.texture
      uniforms.lensWindow.value.fromArray(bounds)
    }finally{
      output.viewport.copy(viewport)
      renderer.autoClear=clear
    }
  }
  return {draw,reset,shader}
}
