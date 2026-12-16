// Collect actual draw calls from one frame. Run in the live browser
// harness with motion paused, immediately after switching to a close view.
export function countShells({fx,view,tick,shrimp},dt=0){
  const r=fx.renderer,draw=r.renderBufferDirect
  const sun=[],lamp=[],wet=[],body=[]
  try{
    r.renderBufferDirect=function(camera,scene,g,m,o){
      const s=m.defines
      if(s?.SHRIMP){
        if(s.SHELL_SHADOW)sun.push(o.count)
        else if(s.PASS_LAMP)lamp.push(o.id)
        else if(camera===fx.camera){
          if(s.CARAPACE)wet.push(o.id)
          else body.push(o.id)
        }
      }
      return draw.apply(this,arguments)
    }
    tick(dt)
  }finally{r.renderBufferDirect=draw}
  const id=view.mode==='lens'?view.lensId:-1
  const subject=id<0?null:shrimp.mounts[id].parts
  const targeted=!subject||wet.includes(subject[2].id)&&body.includes(subject[0].id)
  const count=sun.reduce((a,b)=>a+b,0)
  const error=r.getContext().getError()
  if(error||!targeted||count!==51||sun.length>5||body.some(k=>wet.includes(k)))
    throw Error(JSON.stringify({error,id,targeted,count,sun,wet,body}))
  return {id,targeted,count,groups:sun.length,lamp:lamp.length,wet:wet.length}
}
