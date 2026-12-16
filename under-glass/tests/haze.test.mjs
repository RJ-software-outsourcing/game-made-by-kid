import test from 'node:test'
import assert from 'node:assert/strict'
import {distances,slots,integrate,alongRay} from '../src/water-path.js'
import {hazeGrid} from '../src/haze-grid.js'

test('the same water intervals cover the full diagonal and every foreground distance exactly once',()=>{
  const edge=Math.hypot(30,20,20)
  assert.ok(distances.at(-1)>edge)
  assert.equal(distances[0],0)
  const writes=[...integrate.matchAll(/interval\(([.\d]+),([.\d]+)\)/g)].map(a=>a.slice(1).map(Number))
  assert.equal(writes.length,2*slots.length)
  const reads=[...alongRay.matchAll(/,d,vec3\(([,\d.]+)\)/g)].map(a=>a[1].split(',').map(Number))
  for(const [k,[a,b]] of writes.entries()){
    assert.ok(b>a)
    assert.equal(a,distances[k])
    assert.equal(b,distances[k+1])
    assert.deepEqual(reads[k>>1].slice(k%2,k%2+2),[a,b])
  }
  for(const d of [...distances,...Array.from({length:4096},(_,i)=>edge*i/4096)]){
    let length=0
    for(const [a,b] of writes)length+=(b-a)*Math.max(0,Math.min(1,(d-a)/(b-a)))
    assert.ok(Math.abs(length-d)<1e-9)
  }
})

function gridFor(limit=4,complete=true){
  let draws=0,target
  const gl={
    MAX_DRAW_BUFFERS:1,MAX_COLOR_ATTACHMENTS:2,FRAMEBUFFER_COMPLETE:3,
    getParameter:()=>limit,checkFramebufferStatus:()=>complete?3:0
  }
  const renderer={getContext:()=>gl,render:()=>draws++,setRenderTarget:t=>{target=t}}
  const uniforms=Object.fromEntries(slots.map(name=>[name,{value:null}]))
  const grid=hazeGrid(renderer,uniforms,{})
  return {grid,uniforms,get draws(){return draws},get target(){return target}}
}

test('the light grid follows orientation, releases its attachments and can resume',()=>{
  const state=gridFor()
  const {grid,uniforms}=state
  for(let k=0;k<3;k++){
    const [w,h]=k===1?[821,1180]:[1180,821]
    assert.ok(grid.draw(w,h))
    const t=state.target
    assert.equal(t.width,Math.ceil(w/8))
    assert.equal(t.height,Math.ceil(h/8))
    assert.equal(t.depthBuffer,false)
    assert.equal(t.texture.length,4)
    for(const [i,name] of slots.entries())assert.equal(t.texture[i],uniforms[name].value)
    if(k===1){
      let disposed=0
      t.addEventListener('dispose',()=>disposed++)
      grid.reset()
      grid.reset()
      assert.equal(disposed,1)
      for(const name of slots)assert.equal(uniforms[name].value,null)
    }
  }
  assert.equal(state.draws,3)
})

test('unsupported water targets switch back to the full-frame integral',()=>{
  assert.equal(gridFor(2).grid,null)
  const s=gridFor(4,false)
  assert.equal(s.grid.draw(1180,820),false)
  assert.equal(s.grid.draw(820,1180),false)
  assert.equal(s.draws,0)
  assert.equal(s.target,null)
  for(const k of slots)assert.equal(s.uniforms[k].value,null)
})
