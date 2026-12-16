// In an instrumented touch build retain one copy of the two original
// attributes before ink.add(). Set oldTint to the original pigment and
// oldUV to the two unmodified UV words. Neither is kept in production.
export async function compareMarks({fx,plants,view}){
  const {THREE}=await import('../src/core.js')
  const {vertex}=await import('../src/shaders.js')
  const {renderer,uniforms}=fx
  const scene=new THREE.Scene(),eye=new THREE.Camera()
  const gl=renderer.getContext(),saved=renderer.getRenderTarget(),before=renderer.getClearColor(new THREE.Color()),a=renderer.getClearAlpha()
  const inject={value:0}
  const lookup=vertex.slice(vertex.indexOf('uniform sampler2D marks;'),vertex.indexOf('#else\nattribute vec4 pigment;'))
  const decoder=vertex.slice(vertex.indexOf('  int sprig=int(shoot);'),vertex.indexOf('#else\n  vec3 n=normal;',vertex.indexOf('  int sprig=int(shoot);')))
  const test=new THREE.ShaderMaterial({
    uniforms:{bends:uniforms.bends,marks:uniforms.marks,inject},
    vertexShader:lookup+`
      uniform sampler2D bends;
      uniform float inject;
      attribute float shoot;
      attribute vec2 params,oldUV;
      attribute vec4 oldTint;
      void main(){
        ${decoder}
        bool mismatch=any(notEqual(pigment,oldTint))||any(notEqual(leafUV,oldUV));
        if(inject>.5&&gl_VertexID==0)mismatch=true;
        gl_Position=vec4(mismatch?0.:3.,0.,0.,1.);
        gl_PointSize=1.;
      }
    `,
    fragmentShader:'void main(){gl_FragColor=vec4(1.);}',
    depthWrite:false,depthTest:false
  })
  const target=new THREE.WebGLRenderTarget(1,1,{depthBuffer:false})
  const output=[]
  try{
    for(const open of [false,true]){
      if(open)view.reset()
      else view.pane(0)
      plants.choose(open)
      const bank=open?plants.sparse:plants.dense
      scene.clear()
      let count=0
      for(const g of bank.shapes){
        const proxy=new THREE.BufferGeometry()
        for(const k of ['position','params','shoot','oldUV','oldTint']){
          if(!g.attributes[k])throw Error('Missing comparison data '+k)
          proxy.setAttribute(k,g.attributes[k])
        }
        // The renderer has released the JS position arrays. Sorting the
        // test draw must use the existing bounds as the real meshes do.
        proxy.boundingSphere=g.boundingSphere||new THREE.Sphere(new THREE.Vector3(),50)
        const points=new THREE.Points(proxy,test)
        points.frustumCulled=false
        scene.add(points)
        count+=g.attributes.position.count
      }
      const result=[]
      for(const control of [1,0]){
        inject.value=control
        renderer.setRenderTarget(target)
        renderer.setClearColor(0x000000,0)
        renderer.render(scene,eye)
        const n=renderer.info.render.points
        const bytes=new Uint8Array(4)
        renderer.readRenderTargetPixels(target,0,0,1,1,bytes)
        if(n!==count||!n||gl.getError()!==gl.NO_ERROR)throw Error('Vertex test skipped: '+n+' of '+count)
        result.push(bytes[0])
      }
      output.push([open,count,...result])
      if(result[0]!==255||result[1]!==0)throw Error('Mismatched words '+JSON.stringify(output))
    }
  }finally{
    test.dispose()
    target.dispose()
    renderer.setClearColor(before,a)
    renderer.setRenderTarget(saved)
  }
  return output
}
