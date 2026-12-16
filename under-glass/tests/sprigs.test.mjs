import {test} from 'node:test'
import assert from 'node:assert/strict'
import {THREE,vec} from '../src/core.js'
import {Shape} from '../src/shape.js'
import {perches} from '../src/perches.js'
import {groupShoots} from '../src/shoals.js'
import {refineSprigs} from '../src/branchlets.js'

for(const compact of [false,true])test(`feeding sprigs use the visible triangles for a foothold (compact = ${compact})`,()=>{
  const shape=new Shape(),plants=[]
  perches(shape,(base,tip)=>plants.push({base,tip,bend:vec(),perch:true})-1)
  const coarse=shape.finish(),n=coarse.attributes.position.count
  for(const [name,size] of [['visibility',2],['bounce',4]]){
    const bytes=Uint8Array.from({length:n*size},(_,i)=>207+i%31)
    coarse.setAttribute(name,new THREE.BufferAttribute(bytes,size,true))
  }
  const group=groupShoots(new THREE.Scene(),new THREE.MeshBasicMaterial(),{shapes:[coarse],plants},{compact})
  refineSprigs(group,plants,{compact})
  const counts=Array(plants.length).fill(0)
  for(const {object,full,light} of group.batches){
    const g=object.geometry,a=g.attributes
    assert.ok(full.count>light.count)
    assert.equal(g.index,full)
    for(const att of Object.values(a))assert.equal(att.count,a.position.count)
    assert.ok(a.visibility.array.every(x=>x>=207))
    assert.ok(a.bounce.array.every(x=>x>=207))
    for(const v of full.array){
      const id=a.params.getZ(v)
      const foot=plants[id].footing
      assert.ok(foot)
      const j=foot.index.array[counts[id]++]
      const p=foot.attributes.position
      const scale=compact?1/2048:1
      assert.equal(a.position.getX(v)*scale,p.getX(j))
      assert.equal(a.position.getY(v)*scale+(compact?10:0),p.getY(j))
      assert.equal(a.position.getZ(v)*scale,p.getZ(j))
      assert.ok(Math.abs(a.params.getW(v)/(compact?32767:1)-foot.attributes.weight.getX(j))<1e-7)
    }
  }
  for(const [id,s] of plants.entries())assert.equal(s.footing.index.count,counts[id])
  group.secondary(true)
  group.secondary(false)
  for(const b of group.batches)assert.equal(b.object.geometry.index,b.full)
})
