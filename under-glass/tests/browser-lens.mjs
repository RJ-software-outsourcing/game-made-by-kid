// Run from a local browser test after the first frame. Use the same GLSL,
// texture, precision and WebGL context as the display pass. The only
// results read back are the sample positions. No reference bitmaps.
import {THREE} from '../src/core.js'
import {screen,lens} from '../src/shaders.js'
import {forward} from '../src/calibration.js'
import {frames,stats} from './registration.mjs'

export function measureLens({renderer,uniforms}){
  const n=24
  const target=new THREE.WebGLRenderTarget(n,1,{type:THREE.FloatType,depthBuffer:false})
  const coordinates=Array.from({length:n},()=>new THREE.Vector2())
  const controller={
    lensGrid:uniforms.lensGrid,
    strength:{value:1},
    lensIndex:{value:0},
    frameSize:{value:new THREE.Vector4()},
    item:{value:coordinates}
  }
  const program=new THREE.ShaderMaterial({
    uniforms:controller,vertexShader:screen,
    fragmentShader:lens+`
      uniform vec2 item[24];
      void main(){
        vec2 p=item[int(gl_FragCoord.x)];
        vec2 offset=offsetAt(p/frameSize.xy);
        gl_FragColor=vec4(p+offset,0.,1.);
      }
    `,depthWrite:false,depthTest:false
  })
  const quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),program)
  quad.frustumCulled=false
  const raw=new Float32Array(4*n),ortho=new THREE.Camera(),results=[]
  const previous=renderer.getRenderTarget()
  renderer.setRenderTarget(target)
  try{
    for(const {width,height,points,i} of frames){
      if(points.length>n)throw Error('Too many points')
      controller.lensIndex.value=i
      controller.frameSize.value.set(width,height,1,1)
      points.forEach((p,k)=>coordinates[k].set(p.target[0],height-p.target[1]))
      renderer.render(quad,ortho)
      renderer.readRenderTargetPixels(target,0,0,n,1,raw)
      const errors=points.map(({label,target},k)=>{
        const [x,y]=forward(i,raw[k*4],height-raw[k*4+1])
        return {label,error:Math.hypot(x-target[0],y-target[1])}
      })
      results.push(...errors)
    }
  }finally{
    renderer.setRenderTarget(previous)
    target.dispose();quad.geometry.dispose();program.dispose()
  }
  return {stats:stats(results),worst:results.sort((a,b)=>b.error-a.error).slice(0,3)}
}
