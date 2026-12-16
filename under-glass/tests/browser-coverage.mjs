// Both versions are drawn from exactly the same animation state and lights.
// Use an SDR canvas so the comparison is in display codes, independently
// of WebGPU support. Repeat each pass to measure temporal variation too.
export function compareDraws({fx,tick}){
  const {renderer,draw,coverage}=fx
  const gl=renderer.getContext()
  if(fx.output.active||!coverage)throw Error('Expected standard display and a visibility table')
  let frame
  fx.draw=args=>{frame=args}
  try{tick(0)}finally{fx.draw=draw}
  const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight
  const pixels=new Uint8Array(w*h*4),start=performance.now()
  function render(full){
    draw({...frame,full})
    gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
    return pixels.slice()
  }
  function difference(a,b){
    let peak=0,real=0,n8=0,n32=0,n64=0,n128=0,sum=0,x,y
    for(let k=0;k<a.length;k+=4){
      let red=Math.abs(a[k]-b[k]),green=Math.abs(a[k+1]-b[k+1]),blue=Math.abs(a[k+2]-b[k+2])
      const v=Math.max(red,green,blue)
      if(v){
        if(v>peak){peak=v;x=(k>>2)%w;y=h-1-Math.floor((k>>2)/w)}
        real++;n8+=+(v>8);n32+=+(v>32);n64+=+(v>64);n128+=+(v>128)
        sum+=red+green+blue
      }
    }
    return {peak,x,y,real,n8,n32,n64,n128,mae:+(sum/(w*h*3)).toFixed(7)}
  }
  render(true)
  const base=render(true),full=render(true),quick=render(false),same=render(false)
  return {resolution:[w,h],stats:coverage.stats,full:difference(base,full),mask:difference(full,quick),
     repeat:difference(quick,same),elapsed:Math.round(performance.now()-start),error:gl.getError()}
}
