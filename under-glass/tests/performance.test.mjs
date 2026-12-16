import {test} from 'node:test'
import assert from 'node:assert/strict'
import {THREE,vec,mesh} from '../src/core.js'
import {Shape,pebbleSurface} from '../src/shape.js'
import {Secondary} from '../src/secondary.js'
import {fronds} from '../src/fronds.js'
import {reflectedGravel} from '../src/indirect-mesh.js'
import {pixelRatio,pressureScale} from '../src/resolution.js'
import {halfFrames} from '../src/transfer.js'
import {groupShoots} from '../src/shoals.js'

test('adaptive display counts physical pixels and raises quality only after a stable interval',()=>{
  for(const [w,h] of [[1180,820],[1024,1366],[820,1180],[390,844],[320,240],[3840,2160]]){
    const ratio=(mode,scale=1)=>pixelRatio(w,h,2,scale,mode,true)
    assert.ok(ratio('smooth')<=ratio('auto'))
    assert.ok(w*h*ratio('smooth')**2<=967681)
    assert.ok(w*h*ratio('auto')**2<=1580001)
    for(const name of ['ultra','native']){
      assert.ok(w*h*ratio(name)**2<=8294401)
      assert.equal(ratio(name,.5),ratio(name))
      assert.deepEqual(pressureScale(.63,name,14,2),[1,0])
    }
  }
  const [low]=pressureScale(1,'auto',25,0)
  assert.ok(low<1)
  assert.deepEqual(pressureScale(low,'auto',59,0),[low,1])
  assert.ok(pressureScale(low,'auto',59,1)[0]>low)
  assert.deepEqual(pressureScale(1,'auto',46,1),[1,0])
  assert.ok(pressureScale(1,'smooth',41,0)[0]<1)
})

test('half-float queue never overwrites pending bytes and delivers a last paused frame',async()=>{
  const pending=new Set(),frames=[]
  let bound,last,error,id=0,unlocked=false,queue
  const gl={
    PIXEL_PACK_BUFFER:1,TIMEOUT_EXPIRED:2,WAIT_FAILED:3,
    createBuffer(){return {id:++id}},
    bindBuffer(t,b){bound=b},
    bufferData(){},
    deleteBuffer(b){pending.delete(b)},
    readPixels(){assert.ok(!pending.has(bound));pending.add(bound);last=bound},
    fenceSync(){return last},
    clientWaitSync(){return unlocked?0:2},
    getBufferSubData(t,offset,pixels){pixels.fill(bound.id)},
    deleteSync(b){pending.delete(b)},
    flush(){}
  }
  let resolve
  const complete=new Promise(r=>resolve=r)
  queue=halfFrames(gl,(data,w,h)=>{
    assert.equal(data.length,4*w*h)
    frames.push(data[0])
    if(frames.length===2)resolve()
  },e=>{error=e;resolve()},()=>queue.push(12,6))
  try{
    for(let j=0;j<7;j++)queue.push(12,6)
    assert.deepEqual(queue.stats,[2,0,0,5])
    unlocked=true
    let alarm
    try{await Promise.race([complete,new Promise(r=>{alarm=setTimeout(r,1600)})])}
    finally{clearTimeout(alarm)}
    assert.equal(error,undefined)
    assert.deepEqual(frames,[2,1])
    assert.deepEqual(queue.stats,[3,3,2,5])
    unlocked=false
    queue.push(1,1)
    queue.push(2,2)
    assert.equal(pending.size,1)
  }finally{queue.reset()}
  assert.equal(pending.size,0)
})

test('auxiliary indices leave the complete botanical mesh and its illumination addressing invariant',()=>{
  const scene=new THREE.Scene(),material=new THREE.MeshBasicMaterial()
  const plants=[],shapes=[]
  for(const Type of [Shape,Secondary]){
    const g=new Type()
    for(let id=0;id<4;id++){
      const base=vec(id,0,0),tip=vec(id,2,0)
      if(Type===Secondary)plants.push({base,tip,bend:vec()})
      g.hose(Array.from({length:14},(_,j)=>base.clone().lerp(tip,j/13)),.05,[36,150,67],9,(v,j,u)=>[u,v,id,v])
      const start=g.length
      const [points,indices]=fronds[id]
      for(const [x,y] of points)g.point(vec(id+x/627,y/627,0),[34,154,7],[x/627,y/627,id,1])
      if(g.leaf)g.leaf(start,points,indices)
      else for(const i of indices)g.index.push(start+i)
    }
    shapes.push(g.finish())
  }
  const [reference,active]=shapes
  assert.deepEqual(active.index.array,reference.index.array)
  for(const k in active.attributes)assert.deepEqual(active.attributes[k].array,reference.attributes[k].array)
  mesh(scene,active,material)
  const group=groupShoots(scene,material,{plants,shapes:[active]})
  const g=group.batches[0].object.geometry,original=g.index
  group.secondary(true)
  assert.ok(g.index.count<original.count*.45)
  for(let k=0;k<g.index.count;k+=3){
    const [a,b,c]=g.index.array.subarray(k,k+3)
    const ids=g.attributes.params
    assert.ok(Math.max(a,b,c)<ids.count)
    assert.equal(ids.getZ(a),ids.getZ(b))
    assert.equal(ids.getZ(b),ids.getZ(c))
  }
  group.secondary(false)
  assert.equal(g.index,original)
})

test('a reflected grain references the same chart as its full-resolution counterpart',()=>{
  const scene=new THREE.Scene(),material=new THREE.MeshBasicMaterial()
  const g=pebbleSurface(.2,.97,new THREE.Euler())
  const actor=new THREE.InstancedMesh(g,material,4)
  scene.add(actor)
  const full=g.index
  const select=reflectedGravel(scene,material)
  select(true)
  assert.ok(g.index.count<full.count*.4)
  assert.equal(actor.count,4)
  assert.ok(Math.max(...g.index.array)<80)
  select(false)
  assert.equal(g.index,full)
})

test('a suspended page does not forfeit HDR, while a persistently unsignalled fence still times out',async()=>{
  for(const hang of [false,true]){
    let clock=0,polls=0,finish
    const result=new Promise(r=>{finish=r})
    const gl={
      PIXEL_PACK_BUFFER:1,TIMEOUT_EXPIRED:2,WAIT_FAILED:3,
      createBuffer(){return {}},
      bindBuffer(){},bufferData(){},deleteBuffer(){},readPixels(){},
      fenceSync(){return {}},deleteSync(){},flush(){},getBufferSubData(){},
      clientWaitSync(){
        clock+= ++polls===1?12300:40
        return hang||polls===1?this.TIMEOUT_EXPIRED:0
      }
    }
    const q=halfFrames(gl,()=>finish('shown'),e=>finish(e.message),()=>{},()=>clock)
    let timer
    try{
      q.push(8,8)
      const outcome=await Promise.race([result,new Promise(r=>{timer=setTimeout(r,2400)})])
      assert.equal(outcome,hang?'Display fence timed out':'shown')
      assert.equal(polls,hang?30:2)
    }finally{clearTimeout(timer);q.reset()}
  }
})
