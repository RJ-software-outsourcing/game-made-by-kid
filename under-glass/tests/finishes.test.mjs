import test from 'node:test'
import assert from 'node:assert/strict'
import {THREE,materials as M,rng} from '../src/core.js'
import {finishes,contiguous} from '../src/finishes.js'
import {interior,partitionSurface} from '../src/interior.js'
import {catalogue,stationPass} from '../src/coverage.js'

function fixture(n=1406){
  const r=rng(749)
  const tags=[M.root,M.ceramic,M.amber,M.lava,M.pipe,M.quartz,M.channel,M.clay,M.root]
  const p=new Float32Array(9*n),c=new Uint8Array(12*n),expected=[]
  for(let j=0;j<n;j++){
    const kind=tags[Math.floor(j/17)%tags.length]
    const mixed=j%13===0
    const x=r(-7,7),z=r(-5,5)
    for(let k=0;k<3;k++){
      const v=j*3+k
      p[3*v]=x+(k===0?.013:0)
      p[3*v+1]=k===2?.02:0
      p[3*v+2]=z
      c[4*v+3]=mixed&&k===1?M.foam:kind
    }
    expected.push(mixed||kind===M.amber||kind===M.channel?0:kind)
  }
  const g=new THREE.BufferGeometry()
  g.setAttribute('position',new THREE.BufferAttribute(p,3))
  g.setAttribute('pigment',new THREE.BufferAttribute(c,4))
  g.setIndex(new THREE.BufferAttribute(Uint32Array.from({length:3*n},(_,i)=>i),1))
  return {g,expected}
}

test('specialised draws keep the source winding and route every mixed triangle through the full shader',()=>{
  const {g,expected}=fixture()
  const {index,regions}=partitionSurface(g,83,true)
  const original=contiguous(g.attributes.pigment.array,g.index.array)
  for(const [groups,idx] of [[index.finishes,index.array],[original,g.index.array]]){
    let cursor=0
    const visited=new Set()
    for(const {start,count,materialIndex} of groups){
      assert.equal(cursor,start)
      assert.ok(count>0&&count%3===0)
      for(let j=start;j<start+count;j+=3){
        const k=idx[j]
        assert.equal(k%3,0)
        assert.equal(idx[j+1],k+1)
        assert.equal(idx[j+2],k+2)
        assert.equal(expected[k/3],materialIndex)
        visited.add(k/3)
      }
      cursor+=count
    }
    assert.equal(cursor,idx.length)
    assert.equal(visited.size,expected.length)
  }
  assert.equal(regions.reduce((n,r)=>n+r.count,0),g.index.count)
  assert.equal(new Set(index.finishes.map(g=>g.materialIndex)).size,index.finishes.length)
})

test('all four station selections survive the first GPU upload and restore the original material',()=>{
  const {g}=fixture()
  const scene=new THREE.Scene(),solid=new THREE.ShaderMaterial()
  const foam=new THREE.Mesh(new THREE.BufferGeometry(),solid)
  foam.name='Filter foam'
  foam.layers.enable(1)
  const world=new THREE.Mesh(g,solid)
  world.name='Hardscape'
  scene.add(world,foam)
  const fx={solid}
  const {hash,count}=catalogue(scene,fx,1)
  const mask=Uint8Array.from({length:count},(_,i)=>15^(1<<(i%4)))
  const routes=stationPass(scene,fx,{hash,packetSize:1,mask,views:15},null,true)
  const materials=finishes(solid,defines=>new THREE.ShaderMaterial({defines}))
  materials.bind(scene)
  const sectors=interior(scene,world,true),full=g.index
  g.attributes.pigment.array=null
  for(const i of [1,2,0,3,3,2,0,1]){
    routes.select({index:i,zoom:1,correction:1})
    sectors.borrow()
    assert.notEqual(g.index,full)
    g.index.array=null
    materials.apply(sectors.pieces,true)
    assert.ok(Array.isArray(world.material))
    assert.equal(foam.material.defines.FINISH,M.foam)
    assert.equal(g.groups.reduce((n,v)=>n+v.count,0),g.index.count)
    assert.ok(g.groups.every(v=>world.material[v.materialIndex]))
    materials.restore()
    sectors.restore()
    routes.restore()
    assert.equal(foam.material,solid)
    assert.equal(world.material,solid)
    assert.equal(g.groups.length,0)
    assert.equal(g.index,full)
  }
})
