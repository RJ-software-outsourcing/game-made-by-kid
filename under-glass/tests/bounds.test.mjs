import {test} from 'node:test'
import assert from 'node:assert/strict'
import {rng,vec,TOP} from '../src/core.js'
import {Habitat} from '../src/habitat.js'
import {springTree} from '../src/springs.js'

test('the short range grid preserves every exact contact, normal and material',()=>{
  const w=new Habitat(),r=rng(588902),p=vec(),n=vec()
  const materials=new Set()
  for(let i=0;i<115000;i++){
    const reach=r(.006,.41)
    p.set(r(-15,15),r(.1,TOP),r(-10,10))
    if(i%3===0)p.y=w.height(p.x,p.z)+r(-.17,.31)
    if(i%5===0)p.set(r(8.7,15),r(2.3,9.98),r(4.1,9.84))
    const bed=r.pick([false,true,'contact','boot'])
    const full=w.distance(p,bed),label=w.surface,layer=w.pad
    n.copy(w.normal)
    const local=w.distance(p,bed,reach)
    assert.ok(Math.abs(Math.min(reach,full)-local)<1e-9)
    if(full<reach-1e-7){
      materials.add(label)
      assert.equal(w.surface,label)
      assert.equal(w.pad,layer)
      assert.ok(n.distanceToSquared(w.normal)<1e-10)
    }
  }
  for(const label of ['bed','lattice','glass','foam','riser','wood','cave','surface','box'])assert.ok(materials.has(label),label)
})

test('the spring tree retains contacts on bent tips, curved midribs and straight stems',()=>{
  const r=rng(15971),rnd=k=>vec(r(-k,k),r(-k,k),r(-k,k))
  const stems=Array.from({length:1327},(_,id)=>{
    const base=rnd(7.5),tip=rnd(1.73).add(base)
    const spine=id%2===0?[base,rnd(.85).add(base),rnd(.72).add(tip),tip]:null
    return {id,base,tip,spine,bend:vec(),radius:r(.005,.128)}
  })
  const lookup=springTree(stems),probe=vec(),active=new Set()
  for(let i=0;i<7;i++){
    active.clear()
    for(const s of stems){
      s.bend.setScalar(0)
      if(r()>.32){s.bend.copy(rnd(1.68));active.add(s)}
    }
    lookup.refit(active)
    for(const s of stems){
      const path=s.spine||[s.base,s.tip]
      for(const progress of [0,r(),r(),1]){
        const u=progress*(path.length-1)
        const first=Math.min(Math.floor(u),path.length-2)
        probe.copy(path[first]).lerp(path[first+1],u-first).addScaledVector(s.bend,progress)
        const radius=r(.001,.55)
        probe.addScaledVector(rnd(1).normalize(),(radius+s.radius)*.999)
        assert.ok(lookup.query(probe,radius).includes(s))
      }
    }
  }
})

test('a brushing contact follows a bent side lobe outside the span of the midrib',async()=>{
  const {sampleLobe,lobeContact}=await import('../src/springs.js')
  const s={base:vec(0,0,0),tip:vec(0,1,0),radius:.09,id:0,bend:vec(.35,.04,1.21),lobes:[]}
  const point=vec(1.97,.639,.131),weight=.716
  sampleLobe(s.lobes,point,weight,.077)
  const tree=springTree([s]),delta=vec(1.77,0,.15)
  tree.refit([s])
  const p=point.clone().addScaledVector(s.bend,weight).add(vec(.181,0,0))
  assert.ok(tree.query(p,.108).includes(s))
  assert.equal(lobeContact(s,p,.108,delta),weight)
  assert.ok(Math.abs(delta.length()-.181)<1e-7)
  assert.ok(Math.abs(.108+s.contactRadius-delta.length()-.004)<1e-7)
  assert.deepEqual(tree.query(p.clone().addScalar(3),.108),[])
})

test('the leaf broad phase matches direct sphere contacts at all bend weights',async()=>{
  const {sampleLobe,lobeContact}=await import('../src/springs.js')
  const rand=rng(7842339)
  let hits=0,misses=0
  for(let i=0;i<71;i++){
    const s={radius:rand(.02,.34),bend:vec(),lobes:[]}
    for(let k=0;k<=80+i;k++){
      const w=k/(80+i)
      sampleLobe(s.lobes,vec(rand(-.64,.64),w*3,rand(-.87,.87)),w,rand(.02,.41))
    }
    for(let j=0;j<68;j++){
      s.bend.set(rand(-1.74,1.8),rand(-.96,.92),rand(-1.15,1.37))
      const p=vec(rand(-1.44,1.44),rand(-.53,3.29),rand(-1.73,1.73))
      const r=rand(.04,.41)
      const target=vec(rand(-.75,.82),rand(-.57,.82),rand(-.74,.62))
      const delta=target.clone(),point=vec()
      let depth=Math.max(0,r+s.radius-target.length()),weight=-1,radius=0
      for(const b of s.lobes){
        point.set(p.x-b.x,p.y-b.y,p.z-b.z).addScaledVector(s.bend,-b.w)
        const gap=r+b.r-point.length()
        if(gap<depth)continue
        depth=gap;target.copy(point);weight=b.w;radius=b.r
      }
      const actual=lobeContact(s,p,r,delta)
      assert.equal(actual,weight)
      assert.ok(delta.distanceTo(target)<1e-10)
      if(weight>=0){hits++;assert.equal(s.contactRadius,radius)}
      else misses++
    }
  }
  assert.ok(hits>1200&&misses>1200)
})

test('a ceramic contact keeps its exact slope when the caller reuses the sample vector',async()=>{
  const {clayDistance,caveGradient}=await import('../src/ceramic.js')
  const w=new Habitat(),probe=vec(),want=vec(),rand=rng(920441)
  let count=0
  for(let i=0;i<4000;i++){
    probe.set(rand(-13.2,2.4),rand(4.2,12.1),rand(1.3,9.3))
    w.distance(probe,true,.338)
    if(w.surface!=='cave')continue
    caveGradient(clayDistance,probe,want)
    probe.set(9,13,-8)
    assert.deepEqual(w.normal,want)
    assert.deepEqual(w.normal,want)
    count++
  }
  assert.ok(count>300)
})
