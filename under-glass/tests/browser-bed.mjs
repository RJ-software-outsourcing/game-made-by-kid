// Run only from the browser test harness, with a frozen camera and a
// standard display. Query visibility against the actual multisample
// depth buffer. A second render of another image may vary by a few
// display codes even when nothing moved. This test counts samples
// before exposure, tone mapping, and the glass compositing passes.
export async function checkBed(fx,frame,positiveControl=false){
  const {renderer:r,camera,scene,draw}=fx
  const gl=r.getContext(),main=r.render
  const eligible=()=>scene.children.filter(o=>o.isInstancedMesh&&o.geometry.attributes.selection)
  const sources=new Map(),omitted=[]
  let step=0,query,submitted=0,removed=0
  r.render=function(s,c){
    const result=main.call(r,s,c)
    if(s!==scene||c!==camera||!c.layers.isEnabled(4))return result
    if(!step++){
      for(const o of eligible()){
        const k=o.geometry.attributes.selection
        if(!o.visible||!o.count)continue
        const fields=[o.instanceMatrix,o.instanceColor,k]
        sources.set(o,fields.map(f=>f.array.slice(0,f.itemSize*o.count)))
        submitted+=o.count
      }
    }else{
      for(const o of eligible()){
        const {selection}=o.geometry.attributes
        const fields=[o.instanceMatrix,o.instanceColor,selection]
        const reduced=new Set()
        if(o.visible)for(let i=0;i<o.count;i++)reduced.add(selection.getX(i))
        const values=sources.get(o)
        let n=0
        if(values)for(let i=0;i<values[2].length;i+=3){
          if(!positiveControl&&reduced.has(values[2][i]))continue
          fields.forEach((f,j)=>{
            const len=f.itemSize,k=i/3*len
            f.array.set(values[j].subarray(k,k+len),n*len)
          })
          n++
        }
        o.count=n
        o.visible=n>0
        if(!n)continue
        removed+=n
        for(const b of fields){
          b.clearUpdateRanges()
          b.addUpdateRange(0,b.itemSize*n)
          b.needsUpdate=true
        }
        omitted.push(o.material)
        o.material.colorWrite=false
        o.material.depthWrite=false
      }
      // Layer four now holds only omitted stones. A positive control
      // replays every stone and should produce a signal on open ground.
      const mask=c.layers.mask,clear=r.autoClear
      c.layers.set(4)
      r.autoClear=false
      query=gl.createQuery()
      gl.beginQuery(gl.ANY_SAMPLES_PASSED,query)
      try{main.call(r,s,c)}finally{
        gl.endQuery(gl.ANY_SAMPLES_PASSED)
        r.autoClear=clear
        c.layers.mask=mask
        for(const m of omitted)m.colorWrite=m.depthWrite=true
      }
    }
    return result
  }
  try{
    draw({...frame,reuse:true,full:true})
    draw({...frame,reuse:true,full:false})
    r.render=main
    if(step!==2||!query)throw Error('Expected two primary views')
    gl.flush()
    for(let i=0;i<180;i++){
      await new Promise(requestAnimationFrame)
      if(gl.getQueryParameter(query,gl.QUERY_RESULT_AVAILABLE)){
        return {submitted,removed,visible:gl.getQueryParameter(query,gl.QUERY_RESULT),error:gl.getError()}
      }
    }
    throw Error('Occlusion query timed out')
  }finally{
    if(query)gl.deleteQuery(query)
    r.render=main
  }
}
