import test from 'node:test'
import assert from 'node:assert/strict'
import {vec,TOP,outlet} from '../src/core.js'
import {Habitat} from '../src/habitat.js'
import {Currents} from '../src/currents.js'
import {Diver} from '../src/diver.js'

function setup(){
  const w=new Habitat()
  const player=new Diver(w)
  const grid=w.currents=new Currents(w)
  return {w,player,grid}
}

test('projection closes solid faces, reduces divergence, and dissipates a pulse',()=>{
  const {grid:g,player}=setup()
  const p=vec(-.6,14,-.25)
  const {width,height}=g.surface.image
  const row=width+2,plane=row*(height+2)
  function divergence(){
    const {u,v,w,fluid}=g
    let e=0
    for(const i of fluid)e+=(u[i]-u[i-1]+v[i]-v[i-row]+w[i]-w[i-plane])**2
    return Math.sqrt(e/fluid.length)
  }
  g.impulse(p,vec(.17,-4.6,.11),2.0)
  const initial=divergence()
  g.project()
  assert.ok(initial>.01 && divergence()<.13*initial)
  assert.ok(g.sample(p,vec()).y< -1)
  for(let k=0;k<180;k++)g.tick(1/60,k/60,player,[])
  assert.ok(g.sample(p,vec()).length()<.086)
  assert.ok(g.sample(vec(outlet.x,TOP-.67,outlet.z+1.23),vec()).z>.2)
  for(const i of g.fluid){
    if(!g.open[i+1])assert.equal(Math.abs(g.u[i]),0)
    if(!g.open[i+row])assert.equal(Math.abs(g.v[i]),0)
    if(!g.open[i+plane])assert.equal(Math.abs(g.w[i]),0)
  }
})

test('a running jet stirs the water below the suit, including after release',()=>{
  const {grid,player}=setup()
  player.place(.68,-.85,0,15.32)
  player.thrust=1
  player.pose()
  const probe=player.jet.clone()
  probe.y-=.62
  for(let k=0;k<44;k++)grid.tick(1/60,k/60,player,[])
  const running=grid.sample(probe,vec()).y
  assert.ok(running<-.31,String(running))
  player.thrust=0
  for(let k=44;k<52;k++)grid.tick(1/60,k/60,player,[])
  const residual=grid.sample(probe,vec()).y
  assert.ok(residual>running&&residual<-.044)
})

test('a shrimp tail flick displaces water, a paused clock preserves it',()=>{
  const {grid,player}=setup()
  const a={p:vec(.43,14.16,.65),vel:vec(-4.4,.07,.11),size:1.12,startle:.27}
  for(let k=0;k<14;k++)grid.tick(1/60,k/60,player,[a])
  const current=grid.sample(a.p,vec())
  assert.ok(current.x>.12)
  grid.tick(0,0,player,[a])
  assert.deepEqual(grid.sample(a.p,vec()),current)
})


test('the sprig floats, turns when pushed, and clears the diver and waterline',async()=>{
  const {Raft}=await import('../src/raft.js')
  const w=new Habitat(),player=new Diver(w),raft=new Raft(w)
  function run(steps){
    for(let j=0;j<steps;j++){
      raft.advance(1/90,j/90,player,[])
      assert.ok(raft.velocity.length()<2.71)
    }
  }
  run(450)
  assert.ok(Math.abs(raft.center.y-TOP)<.073)
  const origin=raft.center.clone(),angle=raft.yaw
  player.place(origin.x-.48,origin.z,0,18.448)
  let pulses=0
  raft.disturb=()=>pulses++
  run(43)
  assert.ok(raft.center.distanceTo(origin)>.384)
  assert.ok(Math.abs(raft.yaw-angle)>.125&&pulses>0)
  for(const n of raft.nodes){
    const p=n.anchor.clone().applyQuaternion(raft.basis).add(raft.center)
    assert.ok(player.touch.every(b=>b.pos.distanceTo(p)>b.radius+n.r-.003))
    assert.ok(p.y+n.r<TOP+.004)
  }
  player.reset()
  run(425)
  assert.ok(Math.abs(raft.center.y-TOP)<.072)
  assert.ok(raft.velocity.length()<.14)
})

test('a diagonal sweep visits every open cell once and solves exactly the same pressure',()=>{
  const {grid:g}=setup()
  assert.deepEqual(g.sweep.slice().sort(),g.fluid)
  const {width,height}=g.surface.image,row=width+2,plane=row*(height+2)
  for(let j=0;j<33;j++){
    const p=vec(12*Math.cos(7.12*j),14+5*Math.cos(2*j),8*Math.sin(5.1*j))
    g.impulse(p,vec(.8,.2,-.5),2.3)
  }
  g.project()
  const p=new Float32Array(g.pressure.length)
  for(let iter=0;iter<10;iter++){
    for(const i of g.fluid){
      p[i]=(p[i-1]+p[i+1]+p[i-row]+p[i+row]+p[i-plane]+p[i+plane]-g.div[i])*g.fraction[i]
    }
  }
  assert.deepEqual(g.pressure,p)
})

test('the trilinear wake mask includes strong current on and between all faces',async()=>{
  const {rng}=await import('../src/core.js')
  const {grid:g}=setup(),r=rng(92012)
  const point=vec(),force=vec()
  for(let j=0;j<128;j++){
    point.set(r(-15,15),r(0,TOP),r(-10,10))
    g.impulse(point,force.set(r(-2,2),r(-2,2),r(-2,2)),r(1,2))
  }
  g.project()
  assert.equal(g.ready,true)
  let hot=0,quiet=0
  for(let j=0;j<65000;j++){
    point.set(r(-16,16),r(-1,TOP+1),r(-11,11))
    const included=g.alert[g.bin(point)]
    if(!included)quiet++
    if(g.sample(point,force.setScalar(0)).lengthSq()>.035){
      assert.ok(included)
      hot++
    }
  }
  assert.ok(hot>70&&quiet>10000)
  g.impulse(point,force.set(.8,0,0),1)
  assert.equal(g.ready,false)
})
