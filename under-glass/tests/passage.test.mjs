import test from 'node:test'
import assert from 'node:assert/strict'
import {vec,X,Z,TOP} from '../src/core.js'
import {Colony,shellPose} from '../src/colony.js'
import {Diver} from '../src/diver.js'
import {Habitat} from '../src/habitat.js'
import {inWater} from '../src/passage.js'

// A pass through an open cell may have a different entry and exit
// clearance. Check the whole animated abdomen, not only its centroid.
test('a departure from a ledge can be reversed without turning inside the rods',()=>{
  const world=new Habitat(),d=new Diver(world),c=new Colony(world,d)
  for(const [id,dx,dy,dz,time] of [[19,.139,.857,-.154,4.47],[27,1.021,1.01,-.174,4.65],[26,-.711,1.218,-.753,3.68]]){
    const a=c.animals.find(a=>a.id===id)
    const all=c.animals
    c.animals=[a]
    a.ledge=true
    a.delay=time
    a.pass.leave(a)
    a.goal.copy(a.home).add(vec(dx,dy,dz))
    inWater(a)
    a.mode='swim'
    assert.ok(Math.abs(a.goal.x)<X&&Math.abs(a.goal.z)<Z&&a.goal.y<TOP)
    let far=0,used=false,back=false,step=0,error=0
    for(let i=0;i<720;i++){
      c.tick(1/60,i/60+19.47,d)
      step=Math.max(step,a.old.distanceTo(a.p))
      error=Math.max(error,-c.clearance(a,.01))
      far=Math.max(far,a.p.distanceTo(a.home))
      if(a.mode==='return'&&a.pass.count>0)used=true
      if(used&&a.mode==='moss'&&a.p.distanceTo(a.home)<.157){back=true;break}
    }
    assert.ok(far>.32,`did not depart ${id} ${far}`)
    assert.ok(back,`no return ${id} ${far} ${used} ${a.p.toArray()}`)
    assert.ok(step<.114,`stride ${id} ${step}`)
    assert.ok(error<.0031,`intersection ${id} ${error}`)
    c.animals=all
  }
})

// Recorded single-animal contacts. No prior path, recent perch, or
// motion estimate is available when starting at these checkpoints.
test('opposing contacts at glass, lattice and ledge allow a short sculling stroke',()=>{
  const world=new Habitat(),d=new Diver(world),c=new Colony(world,d)
  const all=c.animals
  const samples=[
    [27,[13.94988,4.10236,6.80502],[-0.01162,0.02747,-0.29417,0.95529],[14.75315,3.29895,6.81866],[0.43299,-0.50047,0.01739],105.1739143078614,41,4],
    [19,[11.959,4.997,9.639],[0.132,-0.213,0.114,0.961],[11.805,4.093,9.788],[-0.216,-0.231,0],81.2103,36,4],
    [27,[14.479,3.544,6.708],[-0.029,0.059,-0.542,0.838],[14.753,3.299,6.819],[0,0,0],173.1485,66,1.717],
    [26,[-14.521,4.014,6.928],[0.347,0.499,0.2,0.769],[-14.693,2.602,7.637],[0,-1.188,0.672],273.0309,105,3.733]
  ]
  for(const [id,p,q,goal,v,phase,t,delay] of samples){
    const a=all[id]
    c.animals=[a]
    a.mode='return'
    a.ledge=true
    a.p.fromArray(p)
    a.q.fromArray(q).normalize()
    a.goal.fromArray(goal)
    a.vel.fromArray(v)
    a.gait=phase
    a.delay=delay
    a.curl=0
    shellPose(a)
    let far=0,step=0,turn=0,error=0
    const start=a.p.clone()
    for(let i=1;i<=540;i++){
      c.tick(1/60,i/60+t,d)
      far=Math.max(far,start.distanceTo(a.p))
      step=Math.max(step,a.p.distanceTo(a.old))
      turn=Math.max(turn,a.q.angleTo(a.prior))
      error=Math.max(error,-c.clearance(a,.01))
    }
    assert.ok(far>.26,`pinned ${id} ${far}`)
    assert.ok(step<.067&&turn<.16,`abrupt pose ${id} ${step}, ${turn}`)
    assert.ok(error<.0031,`shell ${id} ${error}`)
  }
})

test('a closed return route yields to an intervening obstacle',()=>{
  const w=new Habitat(),d=new Diver(w),c=new Colony(w,d)
  const a=c.animals[19],p=a.p.clone()
  a.pass.leave(a)
  a.p.y+=.231
  a.mode='return'
  for(let i=0;i<28;i++)a.pass.steer(a,1/60)
  assert.equal(a.pass.count,0)
  assert.ok(a.p.distanceTo(p)>.23)
})
