import {test} from 'node:test'
import assert from 'node:assert/strict'
import {vec,THREE} from '../src/core.js'
import {leafRanges} from '../src/leaf-ranges.js'
import {groupShoots} from '../src/shoals.js'
import {stripStep} from '../src/strips.js'

function bank(packed){
  const geo=new THREE.BufferGeometry()
  const pts=[],tri=[]
  for(let k=0;k<3;k++){
    const x=(k-1)*5
    pts.push(x,8,0,x+.2,8,0,x+.1,8.25,0)
    for(let i=0;i<stripStep;i++)tri.push(3*k+i%3)
  }
  const q=packed?new Int16Array(pts.map((x,i)=>(x-(i%3===1?10:0))*2048)):new Float32Array(pts)
  geo.setAttribute('position',new THREE.BufferAttribute(q,3))
  geo.setIndex(tri)
  geo.computeBoundingBox()
  geo.boundingBox.set(vec(-5,8,0),vec(5.2,8.25,0))
  const c=new THREE.PerspectiveCamera(48,1,.05,60)
  const aux=new Uint16Array(tri.slice(stripStep))
  const shoot={geom:geo,ids:[0],aux}
  const plants=[{bend:vec()}]
  const beds=groupShoots(new THREE.Scene(),new THREE.MeshBasicMaterial(),{shapes:[],plants,grouped:[shoot]})
  beds.trim=leafRanges(beds.batches)
  const testAt=(x,motion=0,suit=vec(0,0,0))=>{
    c.position.set(x,8.15,2)
    c.lookAt(x,8.15,0)
    c.updateMatrixWorld()
    plants[0].bend.set(motion,0,0)
    beds.update(suit)
    beds.cull(c)
    return beds.batches[0].object.visible?[geo.drawRange.start,geo.drawRange.count]:null
  }
  return {beds,geo,testAt}
}

test('the open planting only trims at restart boundaries in both index streams',()=>{
  for(const packed of [true,false]){
    const {beds,geo,testAt}=bank(packed)
    assert.deepEqual(testAt(0),[stripStep,stripStep])
    assert.deepEqual(testAt(5),[stripStep*2,stripStep])
    assert.equal(testAt(2),null)
    assert.deepEqual(testAt(2,1.13),[stripStep,stripStep])
    assert.equal(testAt(1.35),null)
    assert.deepEqual(testAt(1.35,0,vec(0,8.35,0)),[stripStep,stripStep])
    beds.secondary(true)
    assert.deepEqual(testAt(0),[0,stripStep])
    assert.deepEqual(testAt(5),[stripStep,stripStep])
    assert.equal(testAt(-5),null)
    // The light sees every eligible blade even if the last visible range
    // belonged to the primary camera.
    beds.all()
    assert.ok(beds.batches[0].object.visible)
    assert.deepEqual(geo.drawRange,{start:0,count:Infinity})
    beds.secondary(false)
    assert.deepEqual(testAt(-5),[0,stripStep])
    assert.deepEqual(testAt(0),[stripStep,stripStep])
  }
})
