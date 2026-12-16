import test from 'node:test'
import assert from 'node:assert/strict'
import {THREE,vec} from '../src/core.js'
import {eyeAt,nearEye,withdraw} from '../src/cornea.js'
import {Colony,shellPose,shellSegments} from '../src/colony.js'
import {sightLines} from '../src/sight.js'
import {Habitat} from '../src/habitat.js'
import {Diver} from '../src/diver.js'
import {View} from '../src/camera.js'
import {Gravel} from '../src/gravel.js'

function swimmer(size=1){
  const q=new THREE.Quaternion().setFromEuler(new THREE.Euler(.68,-1.42,.32))
  const a={size,p:vec(-2,1,3),dir:vec(),up:vec(),curl:.41,gait:.11,
    q,shell:shellSegments(size,true),stalks:new THREE.Vector2()}
  shellPose(a)
  return a
}
test('the lens, moving eyes and head contacts share a rotated local frame',()=>{
  for(const size of [.532,1,1.746])for(const side of [-1,1]){
    const a=swimmer(size)
    const eye=a.shell.find(s=>s.side===side)
    const other=eyeAt(vec(),a,-side)
    const normal=vec(0,0,-side).applyQuaternion(a.q)
    const camera=a.p.clone().addScaledVector(normal,-3)
    const start=nearEye(vec(),a,camera)
    assert.ok(eye.pos.distanceTo(start)<1e-8)
    assert.equal(withdraw(a,eye,normal.clone().negate(),.025,vec()),false)
    assert.equal(withdraw(a,eye,normal,.012*size,vec()),true)
    const t=eye.pos.clone()
    assert.ok(t.distanceTo(start)>.012*size)
    assert.ok(nearEye(vec(),a,camera).distanceTo(t)<1e-8)
    shellPose(a)
    assert.ok(t.distanceTo(eye.pos)<1e-8)
    assert.ok(other.distanceTo(eyeAt(vec(),a,-side))<1e-8)
    assert.ok(withdraw(a,eye,normal,2,vec()))
    assert.equal(withdraw(a,eye,normal,2,vec()),false)
    assert.equal(a.stalks.length(),1)
    assert.ok(a.shell.at(-1).x>eye.x)
  }
})

test('sight lines include loose grains only between the lens and cornea',()=>{
  const gravel=Object.create(Gravel.prototype)
  gravel.bins=new Map()
  gravel.ceiling=0
  const s={p:vec(.118,2,-.53),cell:null,r:.105}
  gravel.index(s)
  const eye=vec(0,2,-.41),lens=vec(0,2,-1.66)
  assert.equal(gravel.crosses(lens,eye,.02),true)
  assert.equal(gravel.crosses(lens,eye,.005),false)
  s.p.z=-.16
  gravel.index(s)
  assert.equal(gravel.crosses(lens,eye,.04),false)
  s.p.set(0,3,-1.85)
  gravel.index(s)
  eye.y=lens.y=3
  assert.equal(gravel.crosses(lens,eye,.04),false)
  s.p.set(-.012,3,-1.71)
  gravel.index(s)
  assert.equal(gravel.crosses(lens,eye,.04),true)
})

test('changing the camera heading clears fixed leaf bases without unrooting a shoot',()=>{
  const base=vec(.01,-.1,.62),tip=vec(.01,1.8,.62)
  const plant={id:0,base,len:1.9,bend:vec(),radius:.136,spine:[base,base.clone().setY(0),...Array(7).fill(tip)]}
  const sparse=[plant]
  const fx={uniforms:{sight:{}}}
  const assess=sightLines(fx,sparse,new Map([[0,sparse]]),{key:()=>0}).obscured
  const eye=vec()
  assert.ok(assess(vec(0,0,2),eye,1)>.94)
  assert.equal(assess(vec(2,0,0),eye,1),0)
  assert.equal(assess(vec(0,0,-2),eye,1),0)
  assert.equal(assess(vec(0,0,.36),eye,1),0)
  assert.equal(plant.bend.lengthSq(),0)
  fx.uniforms.sight.value.dispose()
})


test('acquiring a golden back in the lattice finds a view through an open cell',()=>{
  const world=new Habitat(),player=new Diver(world),colony=new Colony(world,player)
  // Frame at 117.05 s. The closer pane permits a full-length camera arm
  // but a diagonal strut intersects the line to the near eye.
  const a=colony.animals[27]
  a.mode='return'
  a.p.set(14.30258506,4.39875028,5.93151767)
  a.q.set(-.2670304886,.901197907,-.012945643,.34112968).normalize()
  a.gait=266.992018
  a.stalks.set(0,1)
  a.curl=0
  shellPose(a)
  const camera=new THREE.PerspectiveCamera(55,1,.03,160)
  const view=new View({camera},world,player,colony,{},new Gravel(world))
  for(const aspect of [548/752,752/548,1,820/1180]){
    camera.aspect=aspect
    view.lens(a.id)
    view.frame(0,false)
    const eye=nearEye(vec(),a,camera.position)
    const d=camera.position.distanceTo(eye)
    const dir=eye.clone().sub(camera.position).normalize()
    assert.ok(world.ray(camera.position,dir,d-.034,.025)>d-.04)
    for(const i of [0,9,10]){
      const v=a.shell[i].pos.clone().project(camera)
      assert.ok(Math.abs(v.x)<.96&&Math.abs(v.y)<.96)
    }
  }
})

test('the diagonal under a lattice junction keeps both eyes and the telson in frame',async()=>{
  const {tankGeometry}=await import('../src/landscape.js')
  const world=new Habitat(),player=new Diver(world),colony=new Colony(world,player)
  const a=colony.animals[27]
  a.mode='return'
  a.p.set(13.94988,4.10236,6.80502)
  a.q.set(-0.01162,0.02747,-0.29417,0.95529).normalize()
  a.gait=105.1739143078614
  a.curl=0
  shellPose(a)
  const camera=new THREE.PerspectiveCamera(55,1,.03,160)
  const view=new View({camera},world,player,colony,{},new Gravel(world),null,tankGeometry(false)[0])
  for(const aspect of [1.5,1,548/752,820/1180]){
    camera.aspect=aspect
    view.lens(a.id)
    for(let j=0;j<5;j++){
      const frame=view.frame(j?1/60:0,false)
      assert.ok(frame.focus/a.size>1.49,`arm ${aspect} at ${frame.focus}`)
      const eye=nearEye(vec(),a,camera.position)
      const dir=eye.clone().sub(camera.position),d=dir.length()
      dir.normalize()
      assert.ok(world.ray(camera.position,dir,d-.034,.025)>d-.04)
      assert.ok(view.detail(camera.position,dir,d-.034)>d-.046)
      for(const part of a.shell){
        const v=part.pos.clone().project(camera)
        assert.ok(v.z<1&&v.z>0&&Math.abs(v.x)<.94&&Math.abs(v.y)<.94,`frame ${aspect} ${part.x} ${v.x},${v.y}`)
      }
    }
  }
})
