import test from 'node:test'
import assert from 'node:assert/strict'
import {THREE} from '../src/core.js'
import {restingShadows} from '../src/resting.js'

function setup(){
  const create=kind=>{
    const layers=new THREE.Layers()
    layers.enable(1);layers.enable(2)
    return {layers,userData:{shadowRefresh:kind},instanceMatrix:{version:1}}
  }
  const stones=create('rolling'),foam=create('foam'),suit=create()
  const retained=restingShadows()
  for(const obj of [stones,foam,suit])retained.track(obj)
  const check=(t,dent,refresh,expected)=>{
    const objects=[stones,foam,suit]
    const frame=retained.begin(t,dent,refresh)
    try{
      assert.deepEqual([frame,...objects.map(o=>o.layers.mask)],[...expected,7])
    }finally{
      retained.end()
    }
    for(const o of objects)assert.equal(o.layers.mask,7)
  }
  return {check,stones}
}

test('resting shadows preserve main view, headlight and actor masks',()=>{
  const {check}=setup()
  check(0,false,true,[true,13,13])
  check(.01,false,false,[false,13,13])
  check(.02,true,false,[true,13,7])
  check(.04,true,false,[false,13,7])
  check(.33,false,true,[true,13,7])
  check(.65,false,false,[false,13,7])
  check(.68,false,true,[true,13,13])
})

test('stone transforms leave the retained map immediately and stay live across a bounce',()=>{
  const {check,stones}=setup()
  check(1,false,true,[true,13,13])
  stones.instanceMatrix.version++
  check(1.01,false,false,[true,7,13])
  stones.instanceMatrix.version++
  check(1.02,false,false,[false,7,13])
  check(1.32,false,true,[true,7,13])
  check(1.42,false,true,[true,13,13])
  stones.instanceMatrix.version++
  check(1.43,true,false,[true,7,7])
  check(1.43,true,false,[false,7,7])
  check(.1,false,false,[true,13,13])
})
