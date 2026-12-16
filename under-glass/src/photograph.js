import {THREE,vec,max,min,cos,sin} from './core.js'
import {lenses,paneCamera} from './optics.js'
import {post,screen,tone} from './shaders.js'
import {encodeEXR} from './exr.js'

// The reference stations have a native film gate. In free orbit and in
// the water keep the player's actual framing, including portrait screens.
export function gate(frame,aspect,scale=2){
  const station=frame.index>=0&&frame.correction===1&&frame.zoom===1
  const dims=station?lenses[frame.index]:[aspect,1]
  let factor=station?scale:scale*min(1920/max(aspect,1),Math.sqrt(2073600/aspect))
  factor=min(factor,4096/max(dims[0],dims[1]),Math.sqrt(8294400/(dims[0]*dims[1])))
  return {station,width:max(1,Math.round(dims[0]*factor)),height:max(1,Math.round(dims[1]*factor))}
}

// Each pair of samples is symmetric about the optical axis. Combine a
// sunflower aperture and an independent subpixel sequence. Moving the
// principal point keeps the focal plane fixed as the eye traverses the iris.
export function exposurePhase(i,n){
  if(n===1)return [0,0,0,0]
  const a=i>>1,sign=i%2?-1:1
  const radius=Math.sqrt((2*a+1)/n)*sign
  const angle=a*2.399963229728653+.193
  const x=(a*.7548776662466927+.245)%1-.5
  const y=(a*.5698402909980532+.849)%1-.5
  return [radius*cos(angle),radius*sin(angle),sign*x,sign*y]
}
const shift=vec()
export function eyeSample(camera,base,phase,aperture,focus,width,height){
  const [x,y,jx,jy]=phase
  const u=x*aperture,v=y*aperture
  camera.position.copy(base.position).add(shift.set(u,v,0).applyQuaternion(base.quaternion))
  const m=camera.projectionMatrix.copy(base.projectionMatrix).elements
  m[8]-=u*m[0]/focus+2*jx/width
  m[9]-=v*m[5]/focus+2*jy/height
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
  camera.updateMatrixWorld()
}

const display=/* glsl */`
varying vec2 st;
uniform sampler2D exposed;
uniform sampler2D grain;
void main(){
  vec3 linear=texture2D(exposed,st).rgb;
  vec3 col=film(linear);
  float grainValue=texture2D(grain,gl_FragCoord.xy/512.).g;
  gl_FragColor=vec4(col+.006*(grainValue-.5),1.);
}
`

export function lensSetup(frame,gate,amount){
  const fixed=gate.station
  const i=frame.index
  if(fixed)return {
    aperture:amount*[.053,.121,.306,.063][i],
    focus:lenses[i][5]+[3.8,4.8,5.18,4.16][i]
  }
  return {aperture:amount*(i>=0?.046:frame.macro?.019:.013),focus:max(.15,frame.focus)}
}

function makeQuad(geometry,uniforms,fragmentShader,add){
  const opts=add?{
    transparent:true,blending:THREE.CustomBlending,
    blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,blendEquation:THREE.AddEquation,
  }:{}
  const material=new THREE.ShaderMaterial({
    vertexShader:screen,fragmentShader,uniforms,...opts,depthTest:false,depthWrite:false
  })
  const mesh=new THREE.Mesh(geometry,material)
  mesh.frustumCulled=false
  return mesh
}

export function flipRows(width,height,pixels){
  const stride=width*4
  const top=new Uint8Array(stride)
  for(let i=0;i<Math.floor(height/2);i++){
    const a=i*stride,b=(height-i-1)*stride
    top.set(pixels.subarray(a,a+stride))
    pixels.copyWithin(a,b,b+stride)
    pixels.set(top,b)
  }
  return pixels
}

export async function makeFile({width,height,pixels,format}){
  if(format==='exr'){
    return new Blob([encodeEXR(width,height,pixels)],{type:'image/x-exr'})
  }
  const canvas=document.createElement('canvas')
  canvas.width=width;canvas.height=height
  const rgb=new Uint8ClampedArray(pixels.buffer,pixels.byteOffset,pixels.byteLength)
  const ctx=canvas.getContext('2d',{alpha:false})
  ctx.putImageData(new ImageData(rgb,width,height),0,0)
  try{
    return await new Promise((resolve,reject)=>canvas.toBlob(
      blob=>blob?resolve(blob):reject(new Error('PNG encoding failed')),'image/png'
    ))
  }finally{canvas.width=canvas.height=1}
}

function waitFrame(){
  return new Promise(resolve=>requestAnimationFrame(resolve))
}

// Leave the live canvas intact. The capture uses the full model, regardless
// of the current real-time quality setting. Freeze simulation, light and
// reflections while taking sub-exposures, then resolve the sensor once.
export function stills(renderer,camera,ortho,quad,targets,draw,reflect,hdr){
  const uniforms=quad.material.uniforms
  const weight={value:1},exposed={value:null}
  const lens=makeQuad(quad.geometry,{...uniforms,sampleWeight:weight},
    '#define PHOTOGRAPH 1\n'+post,true)
  const film=makeQuad(quad.geometry,{exposed,extended:{value:0},grain:uniforms.grain,meter:uniforms.meter,macro:uniforms.macro,adapting:uniforms.adapting},tone+display,false)
  let busy=false
  async function capture(frame,{scale=2,amount=1,samples=16,format='png',progress,signal}={}){
    if(!frame||busy)throw Error('Not ready for a photograph')
    if(format!=='png'&&format!=='exr')throw Error('Unknown photo format')
    if(!hdr&&format==='exr')throw Error('HDR buffers are unavailable')
    if(![1,4,8,16,32,64,128].includes(samples))throw Error('Unsupported exposure count')
    if(!hdr)samples=1
    const spec=gate(frame,camera.aspect,scale)
    const {width,height,station}=spec
    const {aperture,focus}=lensSetup(frame,spec,amount)
    const saved=camera.clone(),savedTarget=renderer.getRenderTarget()
    const restore=targets.map(t=>[t,t.width,t.height,t.samples])
    const oldHeight=uniforms.rasterHeight.value
    const oldSize=uniforms.texel.value.clone()
    const oldColor=renderer.getClearColor(new THREE.Color())
    const oldAlpha=renderer.getClearAlpha()
    const oldAuto=renderer.autoClear
    const sensor=new THREE.WebGLRenderTarget(width,height,{
      type:hdr?THREE.HalfFloatType:THREE.UnsignedByteType,depthBuffer:false
    })
    let resolved
    function check(){
      if(signal?.aborted)throw new DOMException('Exposure cancelled','AbortError')
      if(renderer.getContext().isContextLost())throw Error('Graphics context lost')
    }
    function size(t,w,h,s){
      if(t.samples!==s&&t.width===w&&t.height===h)t.dispose()
      t.samples=s
      t.setSize(w,h)
    }
    busy=true
    try{
      check()
      for(const t of targets)size(t,width,height,samples===1?min(4,renderer.capabilities.maxSamples):0)
      uniforms.texel.value.set(1/width,1/height)
      uniforms.rasterHeight.value=height
      if(station)paneCamera(camera,frame.index,width/height)
      const base=camera.clone()
      renderer.setRenderTarget(sensor)
      renderer.setClearColor(0,0)
      renderer.clear()
      weight.value=1/samples
      reflect.invalidate()
      const shot={...frame,full:true,photo:true,reuse:false}
      for(let k=0;k<samples;k++){
        check()
        eyeSample(camera,base,exposurePhase(k,samples),aperture,focus,width,height)
        shot.reuse=k>0
        draw(shot)
        renderer.setRenderTarget(sensor)
        renderer.autoClear=false
        try{renderer.render(lens,ortho)}finally{renderer.autoClear=oldAuto}
        progress?.(k+1,samples)
        if(samples>1)await waitFrame()
      }
      check()
      let pixels
      if(format==='exr'){
        pixels=new Uint16Array(width*height*4)
        renderer.readRenderTargetPixels(sensor,0,0,width,height,pixels)
      }else{
        resolved=new THREE.WebGLRenderTarget(width,height,{depthBuffer:false})
        renderer.setRenderTarget(resolved)
        exposed.value=sensor.texture
        renderer.render(film,ortho)
        pixels=new Uint8Array(width*height*4)
        renderer.readRenderTargetPixels(resolved,0,0,width,height,pixels)
        flipRows(width,height,pixels)
      }
      check()
      return {width,height,pixels,samples,format}
    }finally{
      camera.copy(saved)
      camera.updateMatrixWorld()
      renderer.setRenderTarget(savedTarget)
      renderer.setClearColor(oldColor,oldAlpha)
      renderer.autoClear=oldAuto
      exposed.value=null
      sensor.dispose()
      resolved?.dispose()
      for(const [target,w,h,samples] of restore)size(target,w,h,samples)
      uniforms.texel.value.copy(oldSize)
      uniforms.rasterHeight.value=oldHeight
      reflect.invalidate()
      busy=false
    }
  }
  return {capture,get busy(){return busy}}
}
