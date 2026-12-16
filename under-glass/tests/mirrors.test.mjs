import {test} from 'node:test'
import assert from 'node:assert/strict'
import {THREE,vec,X,Z} from '../src/core.js'
import {mirrors} from '../src/mirrors.js'

function fixture(){
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(76,1.5,.03,160)
  const rim=new THREE.Group()
  rim.name='Glass bevels'
  scene.add(rim)
  const calls=[]
  let target
  const renderer={
    setRenderTarget(t){target=t},setClearColor(){},
    render(s,cam){
      assert.equal(s,scene)
      calls.push({eye:cam.position.clone(),size:[target.width,target.height],vp:cam.projectionMatrix.clone().multiply(cam.matrixWorldInverse)})
    }
  }
  const rig=mirrors(renderer,scene,THREE.HalfFloatType,()=>{})
  camera.position.set(1,9,-.5)
  function shoot(dir,t=0,index=-1,mode='native',extra={}){
    camera.lookAt(dir.clone().add(camera.position))
    camera.updateMatrixWorld()
    calls.length=0
    rig.update(camera,{t,index,zoom:1,...extra},{},{},1,false,null,mode,true)
    assert.ok(calls.length||t>0)
  }
  return {rig,camera,shoot,calls}
}

test('a diver sees a distinct planar reflection in all four panes',()=>{
  const {rig,camera,shoot,calls}=fixture()
  for(const [name,axis,coordinate] of [['left','x',-X],['back','z',-Z],['right','x',X],['front','z',Z]]){
    rig.invalidate()
    const dir=vec()
    dir[axis]=Math.sign(coordinate)
    shoot(dir)
    const reflected=calls.find(c=>Math.abs(c.eye[axis]+camera.position[axis]-2*coordinate)<.001)
    assert.ok(reflected,name)
    assert.deepEqual(reflected.size,[512,352])
    assert.equal(reflected.vp.equals(rig.uniforms[name+'VP']),true)
    // A point on the mirror coincides with its reflected counterpart.
    const p=camera.position.clone().add(vec(.038,.057,.114))
    p[axis]=coordinate
    const a=p.clone().project(camera),b=p.applyMatrix4(reflected.vp)
    assert.ok(Math.abs(.846*a.x+b.x)<1e-6)
    assert.ok(Math.abs(.86*a.y-b.y)<1e-6)
  }
})

test('switching planting resets the glass cache without retaining the tall exterior resolution',()=>{
  const {rig,camera,shoot,calls}=fixture()
  camera.position.z=7.4
  for(const station of [0,-1,0,-1]){
    rig.invalidate()
    shoot(vec(0,0,-1),1.65,station)
    const glass=calls.find(c=>c.eye.x< -29)
    assert.ok(glass)
    assert.deepEqual(glass.size,station===0?[521,1304]:[512,352])
  }
  shoot(vec(0,0,-1),1.65)
  assert.equal(calls.length,0)
  shoot(vec(0,0,-1),.1)
  assert.ok(calls.length>=3,'resetting the simulation clock did not refresh the visible glass')
})

test('touch optics refresh all visible panes at a quality change and recover full detail for stills',()=>{
  const {rig,camera,shoot,calls}=fixture()
  camera.position.set(3.91,12.22,70)
  for(const [mode,flags,w,h,x,y] of [
    ['auto',{},1656,432,328,1016],['smooth',{},1280,388,304,912],
    ['smooth',{photo:true},2056,598,521,1304],
    ['auto',{},1656,432,328,1016],['auto',{full:true},2056,598,521,1304]
  ]){
    shoot(vec(0,0,-1),7,0,mode,flags)
    assert.equal(calls.length,3)
    assert.equal(rig.uniforms.reflection.image.width,w)
    assert.equal(rig.uniforms.reflection.image.height,h)
    for(const v of [rig.uniforms.leftGlass,rig.uniforms.rightGlass]){
      assert.equal(v.image.width,x)
      assert.equal(v.image.height,y)
    }
  }
  camera.position.set(0,12,.3)
  for(const mode of ['smooth','auto']){
    shoot(vec(0,.74,-1),7,-1,mode)
    assert.equal(rig.uniforms.reflection.image.width,mode==='smooth'?1056:1272)
    assert.equal(rig.uniforms.leftGlass.image.width,512)
    assert.equal(rig.uniforms.leftGlass.image.height,352)
  }
})
