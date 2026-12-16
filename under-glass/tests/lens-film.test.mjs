import test from 'node:test'
import assert from 'node:assert/strict'
import {THREE} from '../src/core.js'
import {lensFilm,apertureBounds} from '../src/lens-film.js'
import {temporal} from '../src/temporal.js'

test('a half-resolution lens footprint never interpolates with old frame pixels, including odd viewports',()=>{
  for(const [w,h] of [[1,1],[2,3],[9,6],[1536,1024],[1255,1255],[1197,832],[828,1197]]){
    const x=Math.ceil(w/2),y=Math.ceil(h/2)
    for(const [width,height] of [[w,h],[x,y]]){
      const [a,b,u,v]=apertureBounds(w,h,width,height)
      for(const t of [-.01,0,.25,.998,1,1.01]){
        const i=Math.min(a-u,Math.max(u,t*a))*width-.5
        const j=Math.min(b-v,Math.max(v,t*b))*height-.5
        assert.ok(i>=-1e-8&&i<=x-1+1e-8&&j>=-1e-8&&j<=y-1+1e-8)
      }
    }
    assert.equal(apertureBounds(w,h,x-1,y),null)
  }
})

function state(){
  const uniforms={
    texel:{value:new THREE.Vector2(1/821,1/615)},
    sceneColor:{value:{}},lensLayer:{value:null},lensWindow:{value:new THREE.Vector4(0,0,0,0)}
  }
  const renderer={autoClear:true,target:null,frames:[],
    setRenderTarget(t){this.target=t;this.region=t?.viewport.clone()},
    getContext(){return {FRAMEBUFFER_COMPLETE:1,checkFramebufferStatus:()=>1}},
    render(q){this.frames.push([this.target,this.region,q.material])}
  }
  const ortho=new THREE.Camera()
  const filter=lensFilm(renderer,uniforms,ortho,THREE.HalfFloatType)
  return {uniforms,renderer,filter,ortho}
}

test('a defocused shot borrows only the history that reprojection has finished reading',()=>{
  const {uniforms,renderer,filter,ortho}=state()
  const target=new THREE.WebGLRenderTarget(821,615)
  const pass=temporal(renderer,target,ortho)
  const lens=new THREE.PerspectiveCamera()
  const randomFrame={index:2,macro:false,daylight:1}
  pass.resize(true)
  for(let i=0;i<6;i++){
    assert.ok(pass.begin(lens,randomFrame))
    const source=pass.finish(lens)
    assert.notEqual(source,pass.spare.texture)
    uniforms.sceneColor.value=source
    const viewport=pass.spare.viewport.clone()
    filter.draw(821,615,pass.spare)
    assert.equal(uniforms.lensLayer.value,pass.spare.texture)
    assert.deepEqual(renderer.region.toArray(),[0,0,411,308])
    assert.deepEqual(pass.spare.viewport.toArray(),viewport.toArray())
    assert.equal(renderer.autoClear,true)
    assert.deepEqual(renderer.frames.at(-2)[1].toArray(),[0,0,821,615])
  }
  pass.resize(false)
  assert.equal(pass.spare,null)
  filter.draw(821,615,null)
  assert.deepEqual(renderer.region.toArray(),[0,0,411,308])
  filter.reset()
  assert.equal(uniforms.lensLayer.value,null)
  assert.deepEqual(uniforms.lensWindow.value.toArray(),[0,0,0,0])
})

test('the auxiliary lens leaves the source untouched and restores state after an interrupted draw',()=>{
  const {uniforms,renderer,filter}=state()
  const t=new THREE.WebGLRenderTarget(821,615)
  uniforms.sceneColor.value=t.texture
  filter.draw(821,615,t)
  assert.equal(renderer.frames.length,0)
  uniforms.sceneColor.value=null
  renderer.render=()=>{throw Error('context interrupted')}
  assert.throws(()=>filter.draw(821,615,t),/interrupted/)
  assert.equal(renderer.autoClear,true)
  assert.deepEqual(t.viewport.toArray(),[0,0,821,615])
  renderer.getContext=()=>({FRAMEBUFFER_COMPLETE:1,checkFramebufferStatus:()=>0})
  filter.draw(821,615,null)
  assert.equal(renderer.target,null)
  assert.equal(uniforms.lensLayer.value,null)
  filter.draw(821,615,null)
})
