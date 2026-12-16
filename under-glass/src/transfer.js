// Staging queue for browsers where copying a WebGL canvas into WebGPU
// blocks the rest of the frame. Accept both half floats and packed display pixels.
// Wait for the GPU fence between animation callbacks. Never spin, wait
// synchronously or let an overdue read accumulate a backlog of frames.
export function halfFrames(gl,show,fail,resume,now=()=>performance.now(),pool=null){
  const target=gl.PIXEL_PACK_BUFFER
  let slots=[],w=0,h=0,buf=null,alarm=null,tail=0,done=0,shown=0,dropped=0,again=false
  let upload=null,previousRow=0,blocked=0,lastCheck=0
  const release=slot=>{
    if(slot.fence)gl.deleteSync(slot.fence)
    slot.fence=null
  }
  function reset(){
    clearTimeout(alarm)
    alarm=null
    for(const s of slots){release(s);gl.deleteBuffer(s.pbo)}
    again=false
    slots.length=0
    buf=null
    upload?.dispose()
    upload=null
    blocked=lastCheck=0
  }
  function schedule(){
    if(!alarm)alarm=setTimeout(flush,3)
  }
  function flush(){
    clearTimeout(alarm)
    alarm=null
    try{
      let latest
      for(const slot of slots){
        if(!slot.fence)continue
        const result=gl.clientWaitSync(slot.fence,0,0)
        if(result===gl.WAIT_FAILED)throw Error('HDR fence failed')
        if(result===gl.TIMEOUT_EXPIRED){
          // WebKit may suspend JavaScript between submission and the
          // first poll, for instance when a tablet switches apps. Only
          // credit normal polling intervals to a persistently busy GPU.
          const at=now()
          slot.wait+=Math.min(40,Math.max(0,at-slot.checkedAt))
          slot.checkedAt=at
          if(slot.wait>=1200)throw Error('Display fence timed out')
          schedule();continue
        }
        if(slot.id>(latest?.id||done)){
          if(latest)release(latest)
          latest=slot
        }else release(slot)
      }
      if(!latest)return
      const pixels=upload?upload.take():buf
      if(!pixels){
        const at=now()
        if(lastCheck)blocked+=Math.min(40,Math.max(0,at-lastCheck))
        lastCheck=at
        if(blocked>=1200)throw Error('Display upload timed out')
        schedule()
        return
      }
      blocked=lastCheck=0
      release(latest)
      gl.bindBuffer(target,latest.pbo)
      try{gl.getBufferSubData(target,0,pixels)}
      finally{gl.bindBuffer(target,null)}
      done=latest.id
      upload?.send()
      show(buf,w,h)
      shown++
      if(again){again=false;resume()}
    }catch(e){reset();fail(e)}
  }
  function size(width,height){
    if(slots.length&&width===w&&height===h)return
    reset()
    w=width;h=height
    if(pool){
      upload=pool(w,h)
      previousRow=gl.getParameter(gl.PACK_ROW_LENGTH)
    }else buf=new Uint16Array(w*h*4)
    for(let i=0;i<2;i++){
      const pbo=gl.createBuffer()
      gl.bindBuffer(target,pbo)
      gl.bufferData(target,upload?upload.row*h*(upload.compact?4:8):buf.byteLength,gl.STREAM_READ)
      slots.push({pbo,fence:null,id:-1})
    }
    gl.bindBuffer(target,null)
  }
  function push(width,height){
    size(width,height)
    const s=slots.find(x=>!x.fence)
    if(!s){
      // Keep the most recent result on the colour attachment and try
      // once a PBO is free. Overwriting an in-flight transfer can
      // starve a browser with more than two frames in its GPU queue.
      dropped++
      again=true
      return
    }
    again=false
    s.id=++tail
    gl.bindBuffer(target,s.pbo)
    const pad=upload&&upload.row!==(previousRow||w)
    if(pad)gl.pixelStorei(gl.PACK_ROW_LENGTH,upload.row)
    try{gl.readPixels(0,0,w,h,gl.RGBA,upload?.compact?gl.UNSIGNED_BYTE:gl.HALF_FLOAT,0)}
    finally{
      if(pad)gl.pixelStorei(gl.PACK_ROW_LENGTH,previousRow)
      gl.bindBuffer(target,null)
    }
    s.fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
    if(!s.fence)throw Error('HDR queue unavailable')
    gl.flush()
    s.checkedAt=now()
    s.wait=0
    schedule()
  }
  return {push,reset,get stats(){return [tail,done,shown,dropped]}}
}

// A mapped WebGPU buffer doubles as the readback destination. Padded
// rows let WebGL and WebGPU share the same layout, even in portrait.
// Start with one upload, add a second only while the first is in use.
// A temporarily full queue leaves the newest frame behind its GL fence.
export function displayPool(device,context,width,height,convert=null){
  const compact=!!convert
  const stride=compact?4:8,align=256/stride
  const row=Math.ceil(width/align)*align
  const bytesPerRow=row*stride,size=bytesPerRow*height
  const PixelArray=compact?Uint8Array:Uint16Array
  let error,closed=false,current
  const uploads=[]
  function take(){
    if(error)throw error
    let slot=uploads.find(item=>item.ready)
    if(!slot){
      if(uploads.length===2)return null
      const buffer=device.createBuffer({
        size,usage:GPUBufferUsage.COPY_SRC|GPUBufferUsage.MAP_WRITE,mappedAtCreation:true
      })
      slot={buffer}
      uploads.push(slot)
    }
    slot.ready=false
    current=slot
    return new PixelArray(slot.buffer.getMappedRange())
  }
  function send(){
    const slot=current,{buffer}=slot
    current=null
    buffer.unmap()
    const {canvas}=context
    if(canvas.width!==width||canvas.height!==height){
      canvas.width=width
      canvas.height=height
    }
    const encoder=device.createCommandEncoder()
    if(compact)convert.send(encoder,{buffer,bytesPerRow})
    else encoder.copyBufferToTexture({buffer,bytesPerRow},{texture:context.getCurrentTexture()},[width,height])
    device.queue.submit([encoder.finish()])
    buffer.mapAsync(GPUMapMode.WRITE).then(()=>{
      if(!closed)slot.ready=true
    },reason=>{if(!closed)error=reason||Error('Display buffer unavailable')})
  }
  function dispose(){
    closed=true
    convert?.dispose()
    for(const slot of uploads)slot.buffer.destroy()
    uploads.length=0
    current=null
  }
  return {row,take,send,dispose,compact}
}
