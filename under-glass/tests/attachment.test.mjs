import {test} from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {THREE,vec} from '../src/core.js'
import {anchors} from '../src/anchors.js'
import {gait,joints,footprint} from '../src/tarsi.js'

test('dive roots still reach real gravel, bark and ceramic without displacing the twelve feeding branches',()=>{
  const path=fileURLToPath(new URL('../tools/anchors.mjs',import.meta.url))
  const report=execFileSync(process.execPath,[path,'--check'],{encoding:'utf8'})
  assert.match(report,/tested: 4668\b/)
  assert.match(report,/perches: 12\b/)
  assert.match(report,/selected: 4680\b/)
  assert.match(report,/unsupported: 0\b/)
  const offsets=anchors.filter(Boolean)
  assert.equal(offsets.length,1664)
  assert.match(report,new RegExp('settled: '+offsets.length+'\\b'))
})

test('all ten distal shadows follow the visible ends of the articulated legs in the shrimp frame',()=>{
  const state=new WeakMap(),centre=new THREE.Vector4()
  const tips=Array.from({length:10},()=>vec())
  const animal=(size,i)=>({
    size,p:vec(3.05+i,6.71-i*.24,-2.36*i),
    q:new THREE.Quaternion().setFromEuler(new THREE.Euler(1.79*i,-.432*i,.689*i))
  })
  for(const a of [animal(1.19,1),animal(2.33,2)]){
    const {legs}=gait()
    state.set(a,legs)
    for(const [i,l] of legs.entries())l.move.set(.006*i,.083-.019*i,i%2?.022:-.034)
    for(let j=0;j<4;j++){
      a.p.z+=.173
      a.q.multiply(new THREE.Quaternion().setFromAxisAngle(vec(1,0,0),-.49))
      legs[j+3].move.y+=.06
      footprint(a,state.get(a),centre,tips)
      assert.equal(centre.w,1/a.size)
      assert.ok(vec().copy(centre).equals(a.p))
      for(let i=0;i<10;i++){
        const k=joints(i>>1,i%2?1:-1)[5].add(legs[i].links[5])
        const measured=tips[i].clone().sub(a.p).applyQuaternion(a.q.clone().invert()).divideScalar(a.size)
        assert.ok(k.distanceTo(measured)<1e-12)
      }
    }
    footprint(a,undefined,centre,tips)
    assert.equal(centre.w,0)
  }
  centre.w=1
  footprint(null,null,centre,tips)
  assert.equal(centre.w,0)
})
