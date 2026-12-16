import test from 'node:test'
import assert from 'node:assert/strict'
import {vec} from '../src/core.js'
import {Habitat} from '../src/habitat.js'
import {Diver} from '../src/diver.js'
import {Colony,shellPose} from '../src/colony.js'
import {Gravel} from '../src/gravel.js'

test('grazing poses and landing poses clear loose pebbles as well as packed grains',()=>{
  const world=new Habitat(),diver=new Diver(world),bed=new Gravel(world)
  const colony=new Colony(world,diver,null,bed)
  function verify(){
    for(const a of colony.animals){
      for(const s of bed.near(a.p,a.size*1.14+.15)){
        for(const b of a.shell)assert.ok(s.p.distanceToSquared(b.pos)>=(s.r+b.radius-.0012)**2)
      }
    }
  }
  verify()
  for(let k=1;k<=120;k++){
    bed.tick(1/60,diver,colony.animals)
    colony.tick(1/60,k/60,diver,bed)
    verify()
  }
})

test('a tail strike moves a light chip farther than a heavy chip and clears both',()=>{
  const world=new Habitat(),diver=new Diver(world),bed=new Gravel(world)
  const colony=new Colony(world,diver,null,bed)
  const a=colony.animals[0]
  const s=bed.stones[0]
  const n=vec(0,.17,1).normalize()
  function tap(mass){
    a.q.identity()
    a.prior.copy(a.q);a.p.set(0,12,0);a.old.copy(a.p)
    a.vel.copy(n)
    shellPose(a)
    const tail=a.shell[2]
    s.mass=mass;s.vel.setScalar(0)
    s.p.copy(tail.pos).addScaledVector(n,tail.radius+s.r-.026)
    bed.index(s)
    assert.equal(bed.contacts(a,1/60),true)
    assert.ok(bed.live.has(s))
    assert.ok(s.vel.dot(n)>0)
    colony.slip(a,diver)
    for(const b of a.shell)assert.ok(s.p.distanceTo(b.pos)>s.r+b.radius-.001)
    assert.ok(a.old.distanceTo(a.p)<.035)
    return s.vel.dot(n)
  }
  assert.ok(tap(.41)>2*tap(2.7))
})
