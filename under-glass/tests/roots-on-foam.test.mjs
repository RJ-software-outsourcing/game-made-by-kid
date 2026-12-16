import {test} from 'node:test'
import assert from 'node:assert/strict'
import {vec,up} from '../src/core.js'
import {Habitat,foamTop} from '../src/habitat.js'
import {plantMotion} from '../src/flora.js'
import {Diver} from '../src/diver.js'
import {fernSamples} from './fern-fixture.mjs'

test('the fern rests on the actual filter cap and responds to pressure only on its disc',()=>{
  const w=new Habitat(),pilot=new Diver(w),{stems,crown,points}=fernSamples()
  const uniforms={bends:{},padShoot:{}},motion=plantMotion(w,{uniforms},stems,[])
  const pad=w.pads[1].rings[8],away=w.pads[1].rings[7],root=crown.base.clone()
  assert.equal(uniforms.padShoot.value,crown.id)
  assert.ok(points.length>1000)
  assert.equal(root.y,foamTop)
  assert.ok(Math.abs(w.distance(root))<1e-6)
  assert.equal(w.surface,'foam')
  for(const {p} of points)assert.ok(w.distance(p)>-.001)
  const press=disc=>{
    const contact=disc===pad?root:root.clone().setY(foamTop-1.48)
    for(let j=0;j<32;j++){
      disc.press(contact,4,up)
      w.pads[1].advance(1/60)
      motion.update(1/60,j/60,pilot,[])
    }
    return crown.bend.y
  }
  const isolated=press(away)
  const down=press(pad)
  assert.ok(Math.abs(isolated)<.071&&down<isolated-.16,{isolated,down})
  for(let j=0;j<180;j++){
    w.pads[1].advance(1/60)
    motion.update(1/60,(j+32)/60,pilot,[])
  }
  assert.ok(crown.bend.length()<.084)
  assert.deepEqual(root,crown.base)
  assert.ok(pad.depth<.0001)
})

test('all exposed fern contacts avoid the sponge, stones and glass at rest',()=>{
  const w=new Habitat(),{stems,groups}=fernSamples(),p=vec()
  let examined=0
  for(const g of groups)for(let i=0;i<g.length;i++){
    const s=stems[g.aux[4*i+2]]
    p.fromArray(g.xyz,i*3)
    if(p.y<s.base.y+.882)continue
    const gap=w.distance(p,false,.1)
    examined++
    if(gap<-.006)assert.fail(`blade ${s.id} overlaps ${w.surface} by ${-gap}`)
  }
  assert.ok(examined>160000)
})
