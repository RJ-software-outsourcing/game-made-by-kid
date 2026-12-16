import test from 'node:test'
import assert from 'node:assert/strict'
import {THREE,vec} from '../src/core.js'
import {Gravel} from '../src/gravel.js'
import {Colony} from '../src/colony.js'
import {Habitat} from '../src/habitat.js'
import {Diver} from '../src/diver.js'
import {View} from '../src/camera.js'
import {tankGeometry} from '../src/landscape.js'
import {suitScale} from '../src/space.js'

const lanes=[[4.35,-4.79,0],[10.75,-4.79,0],[0,9.66,0],[-3.031,9.66,0],[-2.167,-1.366,2.482]]
function setup(details=null){
  const w=new Habitat(),d=new Diver(w,suitScale),c=new Colony(w,d)
  const camera=new THREE.PerspectiveCamera(55,1.45,.03,160),model={}
  const v=new View({camera},w,d,c,model,details?new Gravel(w):null,null,details)
  return {w,d,camera,v,model}
}

test('left and right turn the view on the spot without lag, drift on release or a jump at the pane',()=>{
  const {d,camera,v}=setup()
  const dir=vec()
  const tau=2*Math.PI
  const bearing=()=>{
    camera.getWorldDirection(dir)
    return Math.atan2(dir.x,-dir.z)
  }
  for(const hz of [30,60,120]){
    const rate=1.892/hz
    const steps=Math.ceil(tau/rate)
    for(const lane of [[0,9.66,0],[-3.03,9.65,0],[4.35,-4.68,0],lanes[4]])for(const sign of [-1,1]){
      d.reset()
      d.place(...lane)
      v.reset()
      for(let i=0;i<120;i++){
        d.integrate(1/hz,i/hz,{})
        v.frame(1/hz,false)
      }
      const {x,z}=d.p
      let prev=bearing()
      for(let i=0;i<steps+hz;i++){
        const pan=sign*Math.min(1,Math.max(0,tau/rate-i))
        d.integrate(1/hz,(i+120)/hz,{pan})
        v.frame(1/hz,i<steps)
        const yaw=bearing()
        const delta=Math.atan2(Math.sin(yaw-prev),Math.cos(yaw-prev))
        assert.ok(Math.abs(delta-pan*rate)<1e-6,`at ${lane}, ${hz} Hz, frame ${i}, yaw change ${delta}`)
        prev=yaw
      }
      assert.ok(Math.hypot(x-d.p.x,z-d.p.z)<.001)
    }
  }
})

test('both sponge lips, the terrace and the entry keep the climber in shot on wide and tall screens',()=>{
  const [details]=tankGeometry(true)
  const {w,d,camera,v,model}=setup(details)
  const dt=1/60,point=vec(),ray=vec(),last=vec()
  for(const aspect of [1.45,.74])for(const lane of lanes){
    camera.aspect=aspect
    d.reset()
    d.place(...lane)
    v.reset()
    for(let i=0;i<=480;i++){
      for(const pad of w.pads)pad.advance(dt)
      d.integrate(dt,i*dt,{z:1,climb:i>30})
      v.frame(dt,true)
      const msg=`at ${lane}, aspect ${aspect}, frame ${i}`
      assert.ok(model.visible,msg)
      point.copy(d.p)
      point.y+=.242*suitScale
      const r=ray.subVectors(point,camera.position).length()
      assert.ok(r>1.16*suitScale,msg)
      assert.ok(w.ray(camera.position,ray.normalize(),r,.018)>=r-.21*suitScale,msg)
      point.project(camera)
      assert.ok(Math.max(Math.abs(point.x),Math.abs(point.y))<.4&&Math.abs(point.z)<=1,msg)
      assert.ok(w.distance(camera.position)>.1,msg)
      if(i)assert.ok(camera.position.distanceTo(last)<.19,msg)
      last.copy(camera.position)
    }
  }
})
