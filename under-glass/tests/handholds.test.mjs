import test from 'node:test'
import assert from 'node:assert/strict'
import {THREE,vec,filterZ,pumps} from '../src/core.js'
import {suitScale} from '../src/space.js'
import {Diver} from '../src/diver.js'
import {Habitat,foamTop} from '../src/habitat.js'
import {buildDiver} from '../src/suit.js'

// Descending the bed on the way in takes a small suit below the
// overhang. A taller one encounters the outermost lip directly.
function approach(w,scale,cx,bearing=0){
  const d=new Diver(w,scale)
  const radius=scale===1?3.48:2.974
  d.place(cx-radius*Math.sin(bearing),filterZ+radius*Math.cos(bearing),bearing+.083)
  return d
}

function step(d,dt,t,keys,event){
  const {world,p}=d
  const {x,y,z}=p
  for(const pad of world.pads)pad.advance(dt)
  d.integrate(dt,t,keys,event)
  const speed=Math.hypot(x-p.x,y-p.y,z-p.z)/dt
  assert.ok(speed<=7.26,`unphysical displacement at ${t}, ${speed}`)
  for(const b of d.body){
    const gap=world.distance(b.pos)-b.radius
    assert.ok(gap>-.002,`overlap at ${t} near ${world.surface}, ${gap}`)
  }
}

test('both filters can be climbed from below and from the sides, without jets or jumps',()=>{
  const w=new Habitat()
  for(const scale of [suitScale,1])for(const cx of pumps)for(const hz of [30,60,120]){
    for(const [bearing,delay] of [[0,.5],[-.61,.3],[.61,.75]]){
      const d=approach(w,scale,cx,bearing)
      let grips=0,under=false,done=false
      for(let i=0;i<hz*10.5;i++){
        step(d,1/hz,i/hz,{z:1,climb:i/hz>=delay},event=>{if(event==='grip')grips++})
        if(d.underLip)under=true
        assert.ok(!d.flying)
        if(d.grounded&&d.p.y-d.boots>foamTop-.183){done=true;break}
      }
      const where=`scale ${scale}, ${hz} Hz, column ${cx}, angle ${bearing}`
      assert.ok(done&&grips>0,where)
      if(scale===suitScale&&bearing===0)assert.ok(under,where)
      for(const pad of w.pads)for(let k=0;k<hz*2;k++)pad.advance(1/hz)
    }
  }
})

test('descending, dropping or switching to thrust all release the previous hold',()=>{
  const w=new Habitat()
  for(const cx of pumps)for(const hz of [30,60,120])for(const action of ['release','down','fly']){
    const d=approach(w,suitScale,cx)
    let i=0
    while(d.p.y<10.3&&i<hz*7)step(d,1/hz,i++/hz,{z:1,climb:true})
    assert.ok(d.climbing&&d.p.y>=10.3)
    const y=d.p.y,end=i+(action==='down'?5:1.5)*hz
    const input=action==='release'?{}:{climb:true,down:action==='down',boost:action==='fly'}
    while(i<end){
      step(d,1/hz,i++/hz,input)
      assert.equal(d.flying,action==='fly')
      if(action!=='down')assert.ok(!d.climbing&&!d.underLip)
    }
    if(action==='fly')assert.ok(d.p.y>y+2)
    else assert.ok(d.p.y<y-(action==='down'?5.35:.15))
  }
})

test('planted hands, sleeves and boot bumpers follow the rendered bones through a climb',()=>{
  const w=new Habitat(),u=suitScale,pt=vec(),q=new THREE.Quaternion()
  const rig=buildDiver(new THREE.Scene(),new THREE.MeshBasicMaterial())
  const previous=[new THREE.Quaternion(),new THREE.Quaternion()]
  function check(n,p,r,info){
    const gap=w.distance(p)/u-r
    assert.ok(gap>-.003,`${n} overlaps ${w.surface} by ${-gap} at ${info}`)
    return gap
  }
  for(const [x,z,steps] of [[4.35,-4.821,500],[10.75,-4.74,500],[0,9.66,152],[.4,9.66,155],[-3.031,9.66,215]]){
    const d=new Diver(w,u)
    d.place(x,z,0)
    const grips=[0,0],feet=[0,0]
    for(let i=0;i<steps;i++){
      const id=x+'/'+i
      step(d,1/60,i/60,{z:1,climb:i>30})
      rig.animate(1/60,i/60,d)
      rig.model.updateMatrixWorld()
      check('visor',pt.set(0,.744,-.113).applyMatrix4(rig.mask.matrixWorld),.12,id)
      check('breather',pt.set(0,.63,-.216).applyMatrix4(rig.mask.matrixWorld),.039,id)
      for(const [j,l] of rig.limbs.entries()){
        const flex=rig.model.userData.fingers.getComponent(j)
        assert.ok(flex>=0&&flex<1)
        l.elbow.getWorldQuaternion(q)
        const delta=previous[j].angleTo(q)
        previous[j].copy(q)
        if(!d.climbing)continue
        const gap=check('hand',l.hand.pos,.066,id)
        assert.ok(pt.set(0,-.373,0).applyMatrix4(l.elbow.matrixWorld).distanceTo(l.hand.pos)<.0008)
        if(flex>.82){
          assert.ok(gap<.049,`closed over empty water ${gap}, ${id}`)
          grips[j]++
        }
        if(x>0&&z<0)assert.ok(delta<.48,`wrist flip at ${id} of ${delta}`)
        check('elbow',l.elbow.getWorldPosition(pt),.082,id)
        check('knee',l.knee.getWorldPosition(pt),.098,id)
        check('heel',l.heel.pos,.072,id)
        check('instep',l.boot.pos,.081,id)
        if(check('toe',pt.set(0,-.042,-.203).applyMatrix4(l.ankle.matrixWorld),.024,id)<.05)feet[j]++
        for(let k=1;k<=3;k++){
          check('sleeve',pt.set(0,-.373*k/4,0).applyMatrix4(l.elbow.matrixWorld),.069,id)
          check('arm',pt.set(0,-.313*k/4,0).applyMatrix4(l.bicep.matrixWorld),.074,id)
          check('shin',pt.set(0,-.389*k/4,0).applyMatrix4(l.knee.matrixWorld),.076,id)
          check('leg',pt.set(0,-.407*k/4,0).applyMatrix4(l.hip.matrixWorld),.095,id)
        }
      }
    }
    if(z<0){
      assert.ok(grips.every(n=>n>50),grips.join(','))
      assert.ok(feet.every(n=>n>98),feet.join(','))
    }
  }
})
