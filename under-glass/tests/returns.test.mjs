import {test} from 'node:test'
import assert from 'node:assert/strict'
import {THREE,X,Z,TOP,vec} from '../src/core.js'
import {lenses,paneCamera} from '../src/optics.js'
import {decodeReturns,reflectedPlants} from '../src/returns.js'
import {catalogue} from '../src/coverage.js'
import {reflectedCamera} from '../tools/reflected.mjs'

test('each reflected frustum covers all viable glass, substrate and plant points from the actual eye',()=>{
  for(let j=0;j<13;j++){
    const mirror=reflectedCamera(j)
    if(j!==12){
      const i=j%4
      for(const ratio of [1/2,lenses[i][0]/lenses[i][1],16/9,7/3]){
        const camera=new THREE.PerspectiveCamera()
        for(const zoom of [.47,1,1.375]){
          paneCamera(camera,i,ratio,undefined,0,zoom)
          const axis=j<4?'y':i===0||i===3?'x':'z'
          const extent=j<4?TOP:(axis==='x'?X:Z)*(j<8?-1:1)
          const eye=camera.position
          eye[axis]=2*extent-eye[axis]
          assert.ok(eye.distanceTo(mirror.position)<1e-9)
        }
      }
    }
    for(const x of [-X,X])for(const y of [0,TOP])for(const z of [-Z,Z]){
      const q=vec(x,y,z).project(mirror)
      // The orthographic shadow camera itself trims the outer corners.
      if(j!==12)assert.ok(Math.max(Math.abs(q.x),Math.abs(q.y),Math.abs(q.z))<1)
      else assert.ok(Math.abs(q.z)<1)
    }
  }
})

function faces(){
  const geometry=new THREE.BufferGeometry()
  geometry.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0,1,0,0,1,1,0,0,1,0],3))
  geometry.setIndex([0,1,2,1,2,3,2,3,0])
  geometry.computeBoundingBox()
  const material=new THREE.MeshBasicMaterial()
  const object=new THREE.Mesh(geometry,material)
  const scene=new THREE.Scene()
  scene.add(object)
  const full=geometry.index,alternate=new THREE.Uint16BufferAttribute([1,2,3,0,1,2],1)
  const foliage={batches:[{object}],secondary(enable){geometry.index=enable?alternate:full}}
  foliage.secondary(true)
  const {count,hash}=catalogue(scene,{plant:material},1)
  foliage.secondary(false)
  assert.equal(count,2)
  const bits=(1<<13)-1,active=new Set()
  const response=reflectedPlants(foliage,material,{active},{views:bits,hash,mask:Uint16Array.of(1,1<<12)},false)
  assert.equal(geometry.index,full)
  foliage.secondary(true)
  const frame={index:0,correction:1,zoom:1}
  return {active,object,geometry,alternate,scene,response,frame}
}

test('reflection mask restores the secondary index, empties and hidden batches after each pass, including exceptions',()=>{
  const {response,frame,geometry,object,alternate,scene}=faces()
  const camera=reflectedCamera(0)
  function draw(id,ctx=frame){
    response.draw({render(){
      assert.equal(object.visible,id!==1)
      if(object.visible)assert.deepEqual(Array.from(geometry.index.array),id===0?[1,2,3]:[0,1,2])
    }},scene,camera,ctx,id)
    assert.equal(geometry.index,alternate)
    assert.equal(object.visible,true)
  }
  draw(0);draw(1);draw(12)
  assert.throws(()=>response.draw({render(){throw Error('simulated failure')}},scene,camera,frame,0),/simulated failure/)
  assert.equal(geometry.index,alternate)
  object.visible=false
  response.draw({render(){assert.equal(object.visible,false)}},scene,camera,frame,1)
  assert.equal(object.visible,false)
})

test('return passes expand the model for a crossing diver, disturbed shoots, free orbit and high quality captures',()=>{
  const {active,object,response,scene,frame,geometry,alternate}=faces()
  const camera=reflectedCamera(0)
  const draw=props=>response.draw({render(){
    assert.equal(object.visible,true)
    assert.equal(geometry.index,alternate)
  }},scene,camera,{...frame,...props},1)
  for(const f of [{correction:.92},{full:true},{index:-1},{photo:true},{diver:{p:vec(.1,.2,1),foliage:1}}])draw(f)
  active.add({tip:vec(.3,.5,1),base:vec(.03,.06,1),bend:vec(.4,.22,0),radius:.2})
  draw({})
  active.clear()
  object.userData.deflection=.26
  draw({})
})

test('secondary mask rejects short, mismatched, malformed and unsupported data',()=>{
  const b=Buffer.alloc(28)
  b.write('RETN')
  b.writeUInt32LE(4,4)
  b.writeUInt16LE(1,12)
  b.writeUInt16LE(40,14)
  b.writeUInt16LE(1,16)
  b.writeUInt16LE(8191,18)
  b.writeUInt16LE(4097,22)
  assert.deepEqual(Array.from(decodeReturns(b).mask),[0,4097,0,0])
  for(const n of [0,16,20,25,27])assert.throws(()=>decodeReturns(b.subarray(0,n)))
  for(const j of [0,4,12,16,19]){
    const bad=Buffer.from(b)
    bad[j]^=0x80
    assert.throws(()=>decodeReturns(bad))
  }
})
