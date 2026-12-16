import {test} from 'node:test'
import assert from 'node:assert/strict'
import {THREE,vec} from '../src/core.js'
import {leafPass,bandWidth} from '../src/leaf-pass.js'

test('band boundaries are even, disjoint and cover odd and portrait framebuffers',()=>{
  for(let w=1;w<=4096;w++){
    const width=bandWidth(w)
    let covered=0,bands=0
    for(let x=0;x<w;x+=width){
      assert.equal(x%2,0)
      assert.equal(x,covered)
      covered+=Math.min(width,w-x)
      bands++
    }
    assert.equal(covered,w)
    assert.ok(bands<=3)
    assert.ok(width*3-w<6)
  }
})

function studio(){
  const scene=new THREE.Scene(),camera=new THREE.OrthographicCamera(-1,1,1,-1,.1,8)
  camera.layers.enable(6)
  camera.updateMatrixWorld()
  const output=new THREE.WebGLRenderTarget(911,1312)
  const displayed=output.scissor.clone()
  const gl={FRAMEBUFFER_COMPLETE:1,status:1,getParameter(){return 2},checkFramebufferStatus(){return this.status}}
  const batches=[-.8,.64,.84,0].map((x,i)=>({
    object:{visible:i!==3},box:new THREE.Box3(vec(x-.22,-.1,-2),vec(x+.24,.1,-1))
  }))
  const trace=[]
  const renderer={
    getContext:()=>gl,autoClear:true,autoClearColor:true,target:output,
    setRenderTarget(t){this.target=t},
    render(object,c){
      if(this.fail===trace.length)throw Error('interrupted')
      if(object!==scene){
        assert.equal(this.target,output)
        assert.ok(output.scissorTest)
        assert.ok(this.autoClearColor)
        const [x,y,w,h]=output.scissor.toArray()
        assert.equal(object.material.uniforms.bandX.value,x)
        trace.push([x,y,w,h])
      }else if(this.target===output){
        assert.equal(this.autoClear,false)
        assert.equal(scene.overrideMaterial,null)
        assert.equal(c.layers.mask,65)
        assert.equal(output.scissorTest,false)
        trace.push(batches.map(b=>+b.object.visible))
      }else{
        assert.equal(c.layers.mask,128)
        assert.ok(scene.overrideMaterial.defines.WRITE_LEAF)
        assert.equal(this.autoClearColor,false)
        assert.equal(this.target.width,304)
        trace.push(batches.map(b=>+b.object.visible))
      }
    }
  }
  const material=(defines,t,uniforms)=>({defines,uniforms})
  const pass=leafPass(renderer,material,{defines:{FLORA:1}})
  function clean(){
    assert.deepEqual(batches.map(b=>b.object.visible),[true,true,true,false])
    assert.equal(renderer.target,output)
    assert.equal(renderer.autoClear,true)
    assert.equal(renderer.autoClearColor,true)
    assert.equal(camera.layers.mask,65)
    assert.equal(scene.overrideMaterial,null)
    assert.equal(output.scissorTest,false)
    assert.ok(output.scissor.equals(displayed))
  }
  return {gl,pass,renderer,trace,clean,render:()=>pass.draw(scene,camera,output,batches)}
}

test('the short last band restores the target before drawing non-botanical geometry',()=>{
  const {trace,render,clean}=studio()
  assert.equal(render(),true)
  clean()
  assert.deepEqual(trace,[
    [1,0,0,0],[0,0,304,1312],[0,0,0,0],[304,0,304,1312],
    [0,1,1,0],[608,0,303,1312],[0,0,0,0]
  ])
})

test('absent integer attachments and interrupted draws leave every renderer layer reusable',()=>{
  const {renderer,gl,render,trace,clean}=studio()
  gl.status=0
  assert.equal(render(),false)
  clean()
  gl.status=1
  for(let k=0;k<7;k++){
    renderer.fail=k
    trace.length=0
    assert.throws(render,/interrupted/)
    clean()
  }
  renderer.fail=-1
  assert.equal(render(),true)
  clean()
})
