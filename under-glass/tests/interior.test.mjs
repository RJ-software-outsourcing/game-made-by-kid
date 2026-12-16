import test from 'node:test'
import assert from 'node:assert/strict'
import {THREE,vec,rng} from '../src/core.js'
import {interior,partitionSurface,runsFor} from '../src/interior.js'

function randomGeometry(Type,n,seed){
  const g=new THREE.BufferGeometry(),p=new Float32Array(n*9)
  const r=rng(seed)
  for(let i=0;i<n;i++){
    const x=r(-14,14),y=r(0,18),z=r(-9,9)
    for(let j=i*9;j<i*9+9;j+=3){
      p[j]=x+r(-.3,.3)
      p[j+1]=y+r(-.3,.3)
      p[j+2]=z+r(-.3,.3)
    }
  }
  g.setAttribute('position',new THREE.BufferAttribute(p,3))
  g.setIndex(new THREE.BufferAttribute(Type.from({length:n*3},(_,i)=>i),1))
  return g
}

test('short and long packets are lossless even when adjacent faces straddle the whole tank',()=>{
  for(const [Type,count] of [[Uint16Array,3398],[Uint32Array,33621],[Uint16Array,0],[Uint32Array,1]]){
    const g=randomGeometry(Type,count,8714),{index,regions}=partitionSurface(g,43)
    assert.equal(index.array.constructor,Type)
    const seen=new Set(),p=vec()
    let last=0
    for(const region of regions){
      assert.equal(region.start,last)
      for(let i=region.start;i<region.start+region.count;i+=3){
        const first=index.array[i]
        assert.ok(!seen.has(first))
        seen.add(first)
        assert.equal(first%3,0)
        for(let j=0;j<3;j++){
          assert.equal(index.array[i+j],first+j)
          p.fromBufferAttribute(g.attributes.position,first+j)
          assert.ok(region.box.containsPoint(p))
        }
      }
      last+=region.count
    }
    assert.equal(seen.size,count)
    assert.equal(last,index.count)
  }
})

test('the draw budget can bridge a hidden gap but never suppress a visible packet',()=>{
  const g=randomGeometry(Uint32Array,10115,86894)
  const {index,regions}=partitionSurface(g,18)
  const cols=new Map(regions.map(({box},i)=>[box,i]))
  for(const cap of [1,5,32,48]){
    const r=runsFor(regions,cap)
    for(const mod of [0,1,2,3,11,19]){
      const f={intersectsBox(box){return mod>0&&cols.get(box)%mod===0}}
      const n=r.trim(f)
      assert.ok(n<=cap)
      const coverage=new Uint8Array(index.count)
      for(let i=0;i<n;i++){
        assert.ok(r.ends[i]>r.starts[i])
        if(i>0)assert.ok(r.starts[i]>r.ends[i-1])
        coverage.fill(1,r.starts[i],r.ends[i])
      }
      if(!mod)assert.equal(n,0)
      for(const {box,start,count} of regions){
        if(!f.intersectsBox(box))continue
        assert.ok(coverage[start]&&coverage[start+count-1])
      }
    }
  }
})

test('sectors share one index per pass and never replace the foot solver or a station index',()=>{
  const g=randomGeometry(Uint32Array,18464,3142)
  const fixed=g.index,copy=fixed.array.slice()
  g.userData.secondary=copy.slice(0,28398)
  const s=new THREE.Scene(),original=new THREE.Mesh(g)
  s.add(original)
  const cuts=interior(s,original)
  assert.ok(cuts.pieces.length>1)
  const camera=new THREE.PerspectiveCamera(53,1,.03,82)
  camera.position.set(2,9,31)
  camera.updateMatrixWorld()
  cuts.cull(camera)
  assert.ok(!original.visible)
  const primary=cuts.pieces[0].geometry.index
  assert.equal(primary.count,copy.length)
  for(const o of cuts.pieces){
    assert.equal(o.geometry.index,primary)
    assert.equal(o.geometry.attributes,g.attributes)
  }
  cuts.secondary(true)
  cuts.cull(camera)
  assert.ok(cuts.pieces.every(o=>!o.visible))
  assert.ok(s.children.some(o=>o.visible&&o.geometry.index.count===28398))
  cuts.secondary(false)
  cuts.cull(camera,true)
  assert.ok(original.visible)
  assert.ok(s.children.every(o=>o===original||!o.visible))
  cuts.borrow()
  assert.equal(g.index,primary)
  cuts.restore()
  assert.equal(g.index,fixed)
  assert.deepEqual(g.index.array,copy)
  const view=new THREE.BufferAttribute(copy.slice(0,300),1)
  g.setIndex(view)
  cuts.borrow()
  assert.equal(g.index,view)
  cuts.restore()
  assert.equal(g.index,view)
})
