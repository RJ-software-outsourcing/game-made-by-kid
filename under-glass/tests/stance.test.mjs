import test from 'node:test'
import assert from 'node:assert/strict'
import {THREE,vec} from '../src/core.js'
import {Colony} from '../src/colony.js'
import {Habitat} from '../src/habitat.js'
import {Diver} from '../src/diver.js'
import {Gravel} from '../src/gravel.js'
import {buildTank} from '../src/landscape.js'
import {endPoint,gait,joints,flex,poseLegs,support} from '../src/tarsi.js'
import {toePosition} from '../src/forage.js'

test('a planted foot can bend its knee without scaling the upper or lower leg',()=>{
  const d=vec(),offset=vec()
  for(let k=0;k<6;k++){
    const [a,,b,,,c]=joints(k>>1,k%2?1:-1)
    assert.ok(Math.abs(c.x-(.403-.287*(k>>1)))<1e-5)
    assert.equal(c.y,-.257)
    for(let n=0;n<101;n++){
      d.set(.018*Math.sin(n),.064*n/100,.01*Math.cos(n))
      flex(k,d,offset)
      const joint=b.clone().add(offset),tip=d.clone().add(c)
      assert.ok(Math.abs(b.distanceTo(a)-joint.distanceTo(a))<1e-6)
      assert.ok(Math.abs(b.distanceTo(c)-joint.distanceTo(tip))<1e-6)
    }
  }
})
test('walking legs open all five links on a long step without stretching a segment',()=>{
  const state=gait(),pose=vec(),last=vec(),s=vec()
  for(let k=0;k<6;k++){
    const leg=state.legs[k],rest=joints(k>>1,k%2?1:-1)
    for(let n=0;n<3000;n++){
      s.set(.093*Math.sin(n/7),.135*Math.cos(n/19),.092*Math.sin(n/11))
      leg.move.copy(s)
      flex(k,leg.move,leg.bend,leg.links)
      last.copy(rest[0])
      for(let i=1;i<=5;i++){
        pose.addVectors(rest[i],leg.links[i])
        assert.ok(Math.abs(pose.distanceTo(last)-rest[i].distanceTo(rest[i-1]))<1e-8)
        last.copy(pose)
      }
      assert.ok(last.distanceTo(pose.addVectors(leg.start,leg.move))<1e-8)
      if(pose.addVectors(leg.start,s).distanceTo(rest[0])<=.331)assert.ok(s.distanceTo(leg.move)<1e-8)
    }
  }
})
test('macro legs find the displaced triangles of the sponges, jade, pipe and fork',()=>{
  const scene=new THREE.Scene(),world=new Habitat(),diver=new Diver(world)
  const solid=new THREE.MeshBasicMaterial()
  const fx={solid,aggregate:solid,clear:solid}
  const objects=buildTank(scene,world,fx),gravel=new Gravel(world)
  gravel.mount(scene,fx)
  const colony=new Colony(world,diver)
  const footholds=support(scene,objects,world,gravel)
  const indices=[1,2,3,4,5,6,7,8,9,10,11,12,20,21,29,50]
  assert.equal(colony.amano.mode,'swim')
  assert.ok(colony.amano.p.distanceTo(vec(8,5.76,3.56))<.19)
  for(const id of indices){
    const a=colony.animals[id],state=gait()
    a.beat=0
    const eye=a.p.clone().addScaledVector(a.up,.9).addScaledVector(a.dir,2)
    poseLegs(a,state,footholds,eye,0)
    for(let k=0;k<6;k++){
      const leg=state.legs[k]
      assert.ok(leg.contact&&Number.isFinite(leg.high),'missing toe '+id+' / '+k)
      assert.ok(Math.abs(leg.high-leg.start.y-leg.move.y)<.0001,'foot misses triangle')
      const q=endPoint(a,leg,vec())
      if(id!==20&&id!==29)assert.ok(Math.abs(world.distance(q,false))<.033)
    }
    poseLegs(a,state,footholds,vec(0,10,73),0)
    for(let k=0;k<6;k++){
      const q=endPoint(a,state.legs[k],vec())
      assert.ok(q.distanceTo(toePosition(a,k,vec(),true,true))<1e-6,'exterior pose differs')
    }
  }
  const animal=colony.animals[21],state=gait()
  const pad=world.pads[1].rings[8]
  const eye=animal.p.clone().add(vec(.3,1,2))
  poseLegs(animal,state,footholds,eye,0)
  const q=endPoint(animal,state.legs[4],vec())
  pad.axis.set(0,1,0)
  pad.hit.copy(q)
  pad.depth=.087
  poseLegs(animal,state,footholds,eye,0)
  const deformed=endPoint(animal,state.legs[4],vec())
  assert.ok(q.y-deformed.y>.078&&q.y-deformed.y<=.088)
})
