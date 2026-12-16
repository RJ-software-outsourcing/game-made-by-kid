// Run with a touch/coarse pointer, interactive resolution and standard
// output. Both draws keep the same visible indices, reflection updates,
// animation time, output format and first sample of the temporal resolve.
export function compareLeaves({fx,tick}){
  const {draw,exterior,renderer}=fx
  if(!exterior||fx.output.active)throw Error('Expected a compact WebGL 2 studio in standard display mode')
  const gl=renderer.getContext()
  const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight
  const basic=new Uint8Array(w*h*4),split=new Uint8Array(w*h*4)
  let frame,used=0
  const deferred=exterior.draw
  try{
    fx.draw=f=>{frame=f}
    tick(0)
    fx.draw=draw
    if(frame.index<0)throw Error('Select an exterior pane')
    for(const pixels of [basic,split]){
      exterior.draw=function(scene,camera,...args){
        if(pixels===basic){
          renderer.render(scene,camera)
          return true
        }
        used++
        return deferred(scene,camera,...args)
      }
      draw({...frame,full:true})
      draw({...frame,full:false})
      gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
    }
  }finally{
    fx.draw=draw
    exterior.draw=deferred
  }
  if(used!==1||!fx.exterior)throw Error('The foliage pass did not run')
  let total=0,peak=0,n4=0,n16=0,n64=0,n128=0,x,y
  for(let i=0;i<basic.length;i+=4){
    const r=Math.abs(basic[i]-split[i]),g=Math.abs(basic[i+1]-split[i+1]),b=Math.abs(basic[i+2]-split[i+2])
    const gap=Math.max(r,g,b)
    total+=r+g+b
    if(gap>peak){peak=gap;x=i/4%w;y=h-1-Math.floor(i/4/w)}
    n4+=+(gap>4)
    n16+=+(gap>16)
    n64+=+(gap>64)
    n128+=+(gap>128)
  }
  return {w,h,mae:total/(w*h*3),peak,n4,n16,n64,n128,x,y,error:gl.getError()}
}
