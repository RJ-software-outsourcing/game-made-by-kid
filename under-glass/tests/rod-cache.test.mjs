import test from 'node:test'
import assert from 'node:assert/strict'
import {vec,rng} from '../src/core.js'
import {RodCache} from '../src/rod-cache.js'
import {Habitat,poles} from '../src/habitat.js'

test('subcell queries reproduce every full distance, surface and contact normal at the lattice',()=>{
  const world=new Habitat(),r=rng(9043)
  const reference={query:bin=>bin}
  const cache=new RodCache(127)
  // Remove any cells populated when seeding the gravel.
  for(const cells of [world.bins,world.closeBins])for(const bin of cells.values())delete bin.neighbours
  const normal=vec(),p=vec()
  function compare(range){
    world.rodCache=reference
    const distance=world.distance(p,'contact',range)
    const name=world.surface
    normal.copy(world.normal)
    world.rodCache=cache
    const accelerated=world.distance(p,'contact',range)
    assert.equal(accelerated,distance)
    assert.equal(world.surface,name)
    assert.ok(normal.equals(world.normal))
  }
  for(const [a,b] of poles){
    for(const u of [0,.52,1]){
      p.copy(a).lerp(b,u)
      compare(.39);compare(Infinity)
    }
  }
  for(let i=0;i<5400;i++){
    p.set(r(9,15),r(2,9),r(3.4,10))
    if(i%5===0)p.x=Math.floor(p.x*4)*.25
    for(const range of [.19,Infinity])compare(range)
    p.x+=1e-4
    compare(Infinity)
  }
  let retained=0
  for(const cells of [world.bins,world.closeBins])for(const bin of cells.values())retained+=bin.neighbours?.size||0
  assert.equal(retained,cache.ring.length)
})
