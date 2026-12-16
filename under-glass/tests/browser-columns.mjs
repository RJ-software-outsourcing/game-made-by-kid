// Render three estimates from one paused frame, holding exposure,
// geometry, light probes, depth, history and animation time fixed.
export function compareColumns({fx,view,shrimp,plants},w=980,h=654,lamp=false){
 const {uniforms,renderer,output}=fx
 if(!fx.hdr||output.active)throw Error('Requires the half-float renderer with SDR output')
 fx.resize(w,h,1,'auto')
 const gl=renderer.getContext(),width=gl.drawingBufferWidth,height=gl.drawingBufferHeight
 const A=new Uint8Array(width*height*4),B=A.slice(),C=A.slice()
 const render=renderer.render,present=output.present
 const frame=view.frame(0,false)
 plants.clearSight(view,.25)
 shrimp.update(fx.camera)
 const shot={...fx.lastFrame,...frame,t:1.645,full:false,photo:false,lamp:lamp?1:0,daylight:lamp?.095:1}
 fx.draw(shot)
 fx.draw(shot)
 let reference
 try{
  output.present=()=>{
   if(!uniforms.column.value)throw Error('No grid')
   function read(a){
    present()
    gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,a)
   }
   uniforms.column.value=0
   read(A)
   renderer.render=function(scene,camera){
    const m=scene.material
    if(m?.uniforms!==uniforms||!m.fragmentShader.includes('filmSamples'))return render.call(this,scene,camera)
    const shader=m.fragmentShader
    reference=new m.constructor({uniforms,vertexShader:m.vertexShader,depthTest:false,depthWrite:false,
      fragmentShader:shader.replace('int steps=interactive>.5?6:12;','int steps=128;')})
    if(shader===reference.fragmentShader)throw Error('Failed to set up the fine integral')
    scene.material=reference
    try{return render.call(this,scene,camera)}finally{scene.material=m}
   }
   read(C)
   if(!reference)throw Error('Missing fine pass')
   renderer.render=render
   uniforms.column.value=1
   read(B)
  }
  fx.draw(shot)
 }finally{
  renderer.render=render
  output.present=present
  reference?.dispose()
 }
 if(gl.getError()!==gl.NO_ERROR)throw Error('Film readback failed')
 function deviations(p){
   let sum=0,rms=0,peak=0,x=0,y=0
   const histogram=new Uint32Array(256)
   for(let i=0;i<p.length;i+=4){
    let d=0
    for(let j=i;j<i+3;j++){
      const diff=Math.abs(p[j]-C[j])
      d=Math.max(d,diff)
      sum+=diff;rms+=diff*diff
    }
    histogram[d]++
    if(d>peak){peak=d;x=i/4%width;y=height-1-Math.floor(i/(4*width))}
   }
   let n=0,p99
   for(let i=0;i<histogram.length;i++){
     n+=histogram[i]
     if(n>=.99*width*height){p99=i;break}
   }
   const k=width*height*3
   return [+((sum/k).toFixed(4)),+Math.sqrt(rms/k).toFixed(4),p99,peak,x,y]
 }
 return [deviations(A),deviations(B)]
}
