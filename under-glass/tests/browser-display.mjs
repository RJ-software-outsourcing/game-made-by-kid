// Optional browser diagnostic. Must run in a secure origin with WebGPU.
// Capture the actual presentation texture at submission, before display
// composition or OS tone mapping. Nothing here is imported by the game.
export async function measureExtended(output) {
  if(!navigator.gpu)return {webgpu:false}
  const get=GPUCanvasContext.prototype.getCurrentTexture
  const submit=GPUQueue.prototype.submit
  let frame,device,done,reported=false
  const result=new Promise(resolve=>done=resolve)
  let timeout=setTimeout(()=>done({timeout:true}),7000)
  GPUCanvasContext.prototype.getCurrentTexture=function(){
    const image=get.call(this)
    if(this.canvas.id==='extended'){
      frame=image
      device=this.getConfiguration().device
    }
    return image
  }
  GPUQueue.prototype.submit=function(commands){
    if(!frame||reported)return submit.call(this,commands)
    reported=true
    const {width:w,height:h,format}=frame
    const stride=Math.ceil(w*8/256)*256
    const read=device.createBuffer({size:stride*h,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ})
    const copy=device.createCommandEncoder()
    copy.copyTextureToBuffer({texture:frame},{buffer:read,bytesPerRow:stride},[w,h])
    submit.call(this,[...commands,copy.finish()])
    read.mapAsync(GPUMapMode.READ).then(()=>{
      const data=new Uint16Array(read.getMappedRange())
      let peak=0,high=0,zeros=0,alphaFail=0,invalid=0
      const mean=Array(6).fill(0)
      const half=x=>(x&1023|1024)*Math.pow(2,(x>>10)-25)
      for(let y=0;y<h;y++)for(let x=0;x<w;x++){
        let index=y*stride/2+x*4
        if(data[index+3]!==0x3c00)alphaFail++
        const a=Math.max(data[index],data[index+1],data[index+2])
        if(a>=0x7c00){invalid++;continue}
        if(a>0x3c00)high++
        if(a===0)zeros++
        peak=Math.max(peak,a)
        for(let j=0;j<3;j++)mean[(y<h/2?0:3)+j]+=half(data[index+j])
      }
      read.unmap()
      read.destroy()
      done({format,w,h,peak:half(peak),high,zeros,alphaFail,invalid,mean:mean.map(v=>+(v*2/w/h).toFixed(3))})
    },e=>done({error:String(e)}))
  }
  try{
    await output.select('extended')
    if(output.failed)return {webgpu:true,supported:false}
    return await result
  } finally {
    clearTimeout(timeout)
    GPUCanvasContext.prototype.getCurrentTexture=get
    GPUQueue.prototype.submit=submit
  }
}
