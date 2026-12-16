import {screen as raster} from './shaders.js'
import {halfFrames,displayPool} from './transfer.js'
import {THREE} from './core.js'

// WebGL 2 can render floating-point colour but its default framebuffer
// quantizes to eight bits. Carry two adjacent opaque pixels across the
// WebGL / WebGPU boundary. No synchronous pixel reads or 8-bit clipping.
// The bridge uses matching sRGB color spaces and no interpolation.
const encoder=/* glsl */`
uniform sampler2D frame;
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy);
  vec3 c=texelFetch(frame,ivec2(p.x>>1,p.y),0).rgb;
  vec3 n=floor(clamp(c*.5,0.,1.)*65535.+.5);
  vec3 bytes=((p.x&1)==0)?floor(n/256.):mod(n,256.);
  gl_FragColor=vec4(bytes/255.,1.);
}
`
const decoder=/* wgsl */`
@group(0) @binding(0) var packedColor: texture_2d<f32>;

@vertex fn fullScreen(@builtin(vertex_index) i: u32)->@builtin(position) vec4f {
  let x=f32(i & 1u)*4.0-1.0;
  let y=f32(i >> 1u)*4.0-1.0;
  return vec4f(x,y,0,1);
}

@fragment fn unpack(@builtin(position) pos: vec4f)->@location(0) vec4f {
  let p=vec2i(pos.xy)*vec2i(2,1);
  let hi=textureLoad(packedColor,p,0).rgb;
  let lo=textureLoad(packedColor,p+vec2i(1,0),0).rgb;
  return vec4f((hi*256.0+lo)*(2.0/257.0),1.0);
}

// The RGB channels carry the high bytes. The remaining 3/3/2 bits
// travel in alpha, outside the composited page. Output stays opaque.
@fragment fn compact(@builtin(position) pos: vec4f)->@location(0) vec4f {
  let bytes=round(textureLoad(packedColor,vec2i(pos.xy),0)*255.0);
  let a=u32(bytes.a);
  let lo=vec3f(f32(a&7u),f32((a>>3u)&7u),f32(a>>6u));
  let bits=vec3f(8.0,8.0,4.0);
  return vec4f((bytes.rgb*bits+lo)*(2.0/(256.0*bits-1.0)),1.0);
}
`

async function surface(){
  if(!navigator.gpu)return null
  const adapter=await navigator.gpu.requestAdapter({powerPreference:'high-performance'})
  if(!adapter)return null
  const canvas=document.createElement('canvas')
  canvas.id='extended'
  canvas.style.pointerEvents='none'
  canvas.setAttribute('aria-hidden','true')
  const context=canvas.getContext('webgpu')
  if(!context?.getConfiguration)return null
  const device=await adapter.requestDevice()
  try{
    device.pushErrorScope('validation')
    const format='rgba16float'
    const usage=GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.COPY_SRC|GPUTextureUsage.COPY_DST
    context.configure({device,format,usage,toneMapping:{mode:'extended'},alphaMode:'opaque',colorSpace:'srgb'})
    const config=context.getConfiguration()
    const error=await device.popErrorScope()
    if(error)throw error
    if(config?.format!==format||config.toneMapping?.mode!=='extended'){
      device.destroy()
      return null
    }
    const module=device.createShaderModule({code:decoder})
    const link=entryPoint=>device.createRenderPipelineAsync({
      layout:'auto',
      vertex:{module,entryPoint:'fullScreen'},
      fragment:{module,entryPoint,targets:[{format}]}
    })
    const [pipeline,recover]=await Promise.all([link('unpack'),link('compact')])
    let texture,group
    function present(source,w,h){
      if(!texture||canvas.width!==w||canvas.height!==h){
        texture?.destroy()
        canvas.width=w
        canvas.height=h
        texture=device.createTexture({
          size:[w*2,h],format:'rgba8unorm',
          usage:GPUTextureUsage.COPY_DST|GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING
        })
        group=device.createBindGroup({layout:pipeline.getBindGroupLayout(0),entries:[{binding:0,resource:texture.createView()}]})
      }
      device.queue.copyExternalImageToTexture({source},{texture,colorSpace:'srgb'},[w*2,h])
      const command=device.createCommandEncoder()
      submit(command,pipeline,group)
      device.queue.submit([command.finish()])
    }
    function submit(command,shader,resources){
      const pass=command.beginRenderPass({colorAttachments:[{
        view:context.getCurrentTexture().createView(),loadOp:'clear',storeOp:'store',
        clearValue:{r:0,g:0,b:0,a:1}
      }]})
      pass.setPipeline(shader)
      pass.setBindGroup(0,resources)
      pass.draw(3)
      pass.end()
    }
    function pool(w,h,packed){
      texture?.destroy()
      texture=group=null
      if(!packed)return displayPool(device,context,w,h)
      const words=device.createTexture({
        size:[w,h],format:'rgba8unorm',
        usage:GPUTextureUsage.COPY_DST|GPUTextureUsage.TEXTURE_BINDING
      })
      const resources=device.createBindGroup({
        layout:recover.getBindGroupLayout(0),entries:[{binding:0,resource:words.createView()}]
      })
      return displayPool(device,context,w,h,{
        send(command,source){
          command.copyBufferToTexture(source,{texture:words},[w,h])
          submit(command,recover,resources)
        },
        dispose(){words.destroy()}
      })
    }
    function dispose(){
      texture?.destroy()
      device.destroy()
      canvas.remove()
    }
    return {canvas,present,device,dispose,pool}
  }catch(e){
    device.destroy()
    throw e
  }
}

export function presentation(renderer,quad,ortho,hdr){
  const source=renderer.domElement
  const uniforms=quad.material.uniforms
  const media=matchMedia('(dynamic-range: high)')
  const gl=renderer.getContext()
  // Reading GL state midway through a frame can force a full command
  // round trip. Only the presentation pass changes this flag.
  const dither=gl.isEnabled(gl.DITHER)
  const limit=Math.min(renderer.capabilities.maxTextureSize,gl.getParameter(gl.MAX_VIEWPORT_DIMS)[0])
  let screen=null,frame=null,packer=null,initializing=null,failed=false
  let mode='auto',active=false,w=1,h=1,dirty=true,blocked=false
  const wanted=()=>hdr&&(mode==='extended'||(mode==='auto'&&media.matches))
  const redraw=()=>{dirty=true;api.changed?.()}
  const failure=(s,e)=>{
    if(s!==screen)return
    queue.reset()
    screen=null
    failed=true
    console.warn('Using standard display output.',e?.message||e)
    s?.dispose()
    source.style.opacity=''
    redraw()
  }
  async function detect(){
    if(screen||!wanted()||failed)return
    if(initializing)return initializing
    initializing=(async()=>{
      try{
        const s=await surface()
        if(s){
          screen=s
          s.device.lost.then(info=>failure(s,info))
          s.device.onuncapturederror=e=>failure(s,e.error)
        }else failed=true
      }catch(e){failure(null,e)}
      finally{initializing=null;redraw()}
    })()
    return initializing
  }
  // In browsers with the drawing-buffer storage API the direct canvas
  // copy is efficient. A second path overlaps the read with physics on
  // platforms where an external canvas copy blocks on every draw.
  // Prefer the direct path for very large frames to bound staging memory.
  let preferQueue=!gl.drawingBufferStorage,checked=false,queued=false,packed=false
  let attempts=0,published=0,delivered=0
  function mount(){
    if(!screen.canvas.isConnected){
      source.after(screen.canvas)
      source.style.opacity='0'
    }
  }
  const queue=halfFrames(gl,()=>{
    delivered++
    mount()
  },e=>{console.warn(e);preferQueue=false;redraw()},()=>{
    const saved=renderer.getRenderTarget()
    renderer.setRenderTarget(frame)
    try{queue.push(w,h)}finally{renderer.setRenderTarget(saved)}
  },undefined,(w,h)=>screen.pool(w,h,packed))
  function resize(width,height){w=width;h=height;dirty=true}
  function prepare(){
    const enable=wanted()&&!!screen
    const widthLimit=enable?Math.min(limit,screen.device.limits.maxTextureDimension2D):limit
    queue.reset()
    queued=preferQueue&&w*h<=2630000
    attempts=0
    published=delivered
    const multiplier=queued?1:2
    blocked=enable&&(multiplier*w>widthLimit||h>widthLimit)
    const use=enable&&!blocked
    packed=use&&queued&&!!uniforms.interactive.value
    uniforms.compactDisplay.value=+packed
    const outWidth=use?w*multiplier:w
    if(source.width!==outWidth||source.height!==h)renderer.setSize(outWidth,h,false)
    if(use){
      const type=packed?THREE.UnsignedByteType:THREE.HalfFloatType
      if(frame&&frame.texture.type!==type){
        frame.dispose()
        packer.material.dispose()
        frame=packer=null
      }
      if(!frame){
        frame=new THREE.WebGLRenderTarget(w,h,{type,depthBuffer:false})
        packer=new THREE.Mesh(quad.geometry,new THREE.ShaderMaterial({
          uniforms:{frame:{value:frame.texture}},vertexShader:raster,
          fragmentShader:encoder,depthWrite:false,depthTest:false
        }))
        packer.frustumCulled=false
      }
      frame.setSize(w,h)
    }else if(frame)frame.setSize(1,1)
    dirty=false
    uniforms.extended.value=+use
    uniforms.invert.value=+(queued&&use)
    active=use
  }
  function drawBytes(mesh){
    // An 8-bit dither in the low-byte attachment would change several
    // colour channels when the packed value is decoded.
    gl.disable(gl.DITHER)
    try{renderer.render(mesh,ortho)}finally{if(dither)gl.enable(gl.DITHER)}
  }
  function present(){
    if(dirty)prepare()
    if(active){
      try{
        renderer.setRenderTarget(frame)
        if(!checked&&queued&&!packed){
          checked=true
          if(gl.getParameter(gl.IMPLEMENTATION_COLOR_READ_TYPE)!==gl.HALF_FLOAT){
            preferQueue=false
            renderer.setRenderTarget(null)
            prepare()
            if(!active){
              renderer.render(quad,ortho)
              source.style.opacity=''
              screen.canvas.remove()
              delivered++
              return
            }
            renderer.setRenderTarget(frame)
          }
        }
        if(packed)drawBytes(quad)
        else renderer.render(quad,ortho)
        if(queued){
          try{queue.push(w,h)}finally{renderer.setRenderTarget(null)}
          // Some GPU queues run several frames ahead of the browser.
          // Measure the frames reaching the canvas, not the RAF count.
          if(++attempts>=30){
            if(delivered-published<20){preferQueue=false;redraw()}
            published=delivered
            attempts=0
          }
          return
        }
        renderer.setRenderTarget(null)
        drawBytes(packer)
        screen.present(source,w,h)
        delivered++
        mount()
        return
      }catch(e){
        failure(screen,e)
        prepare()
      }
    }
    renderer.setRenderTarget(null)
    renderer.render(quad,ortho)
    delivered++
    if(source.style.opacity){
      source.style.opacity=''
      document.getElementById('extended')?.remove()
    }
  }
  async function select(value){
    mode=value
    if(value==='extended')failed=false
    redraw()
    await detect()
  }
  const api={
    present,resize,select,detect,changed:null,get stats(){return queued&&active?queue.stats:null},get delivered(){return delivered},
    get compact(){return packed},get active(){return active},get mode(){return mode},
    get high(){return media.matches},get failed(){return failed||!hdr},
    get blocked(){return blocked}
  }
  media.addEventListener?.('change',()=>{redraw();detect()})
  return api
}
