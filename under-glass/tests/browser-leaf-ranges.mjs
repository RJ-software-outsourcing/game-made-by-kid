import {THREE} from '../src/core.js'

// Re-submit only omitted triangles to the actual viewports. Disable depth,
// coverage and all colour writes, and replace the fragment stage with an
// opaque value. Any touched sample, even behind another leaf, is a miss.
export function testLeafRanges(fx,group){
  const {renderer:r,scene}=fx,gl=r.getContext(),render=r.render
  const probes=[],records=[]
  const v=new THREE.Matrix4(),f=new THREE.Frustum()
  const shader=new THREE.ShaderMaterial({
    defines:fx.plant.defines,vertexShader:fx.plant.vertexShader,
    uniforms:fx.plant.uniforms,side:THREE.DoubleSide,depthTest:false,
    colorWrite:false,depthWrite:false,
    fragmentShader:'void main(){gl_FragColor=vec4(1.);}'
  })
  let control=false
  const layer=13
  function check(c){
    const members=[],mask=c.layers.mask,clear=r.autoClear
    const kind=c===fx.camera?'main':c.layers.isEnabled(2)?'lamp':'mirror'
    f.setFromProjectionMatrix(v.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse))
    let submitted=0,skipped=0
    for(const b of group.batches){
      if(!f.intersectsBox(b.box))continue
      const o=b.object,g=o.geometry,len=g.index.count
      const {start,count}=g.drawRange
      const left=o.visible?start:len,right=o.visible?Math.min(start+count,len):len
      submitted+=len
      skipped+=left+len-right
      if(!control&&left===0&&right===len)continue
      members.push({o,mask:o.layers.mask,shown:o.visible,m:o.material,start,count,left,right,len})
    }
    if(!members.length)return
    const q=gl.createQuery()
    gl.beginQuery(gl.ANY_SAMPLES_PASSED,q)
    try{
      c.layers.set(layer)
      r.autoClear=false
      for(let k=0;k<(control?1:2);k++){
        for(const m of members){
          const {o,left,right,len}=m
          o.material=shader
          o.layers.set(layer)
          const n=control?len:k?len-right:left
          o.visible=n>0
          o.geometry.setDrawRange(k?right:0,n)
        }
        render.call(r,scene,c)
      }
      probes.push({q,kind,control,submitted:submitted/3,skipped:skipped/3})
    }finally{
      gl.endQuery(gl.ANY_SAMPLES_PASSED)
      c.layers.mask=mask
      r.autoClear=clear
      for(const m of members){
        m.o.visible=m.shown
        m.o.material=m.m
        m.o.layers.mask=m.mask
        m.o.geometry.setDrawRange(m.start,m.count)
      }
    }
  }
  r.render=function(s,c){
    const x=render.apply(this,arguments)
    if(s===scene&&c.isPerspectiveCamera&&(c.layers.isEnabled(0)||c.layers.isEnabled(2)))check(c)
    return x
  }
  function positive(on){control=on}
  async function finish(){
    r.render=render
    gl.flush()
    try{
      for(const {q,...row} of probes){
        for(let i=0;i<180&&!gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE);i++)
          await new Promise(requestAnimationFrame)
        if(!gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE))throw Error('Range test timeout')
        records.push({...row,hit:gl.getQueryParameter(q,gl.QUERY_RESULT),error:gl.getError()})
      }
      return records
    }finally{
      for(const p of probes)gl.deleteQuery(p.q)
      shader.dispose()
    }
  }
  return {positive,finish}
}
