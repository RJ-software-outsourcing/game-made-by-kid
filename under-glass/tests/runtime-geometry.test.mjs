import test from 'node:test'
import assert from 'node:assert/strict'
import {THREE,vec,rng,mesh} from '../src/core.js'
import {Shape,pebbleSurface} from '../src/shape.js'
import {subdivide,closeGrains} from '../src/grain-lod.js'
import {layout,assignOcclusion,chart} from '../src/occlusion.js'
import {groupShoots} from '../src/shoals.js'

const camera=()=>{
  const c=new THREE.PerspectiveCamera(53,1,.03,120)
  c.updateMatrixWorld()
  return c
}
const equalVector=(a,b)=>assert.ok(a.distanceTo(b)<2e-6,JSON.stringify([a,b]))
test('first frame of a mineral transition retains coarse positions, normals and tint',()=>{
  const geometry=pebbleSurface(3,.71,new THREE.Euler(.6,.2,-.7))
  assert.equal(geometry.attributes.position.count,chart)
  const fine=subdivide(geometry)
  const a=vec(),b=vec()
  for(let i=0;i<chart;i++){
    const j=Math.floor(i/10)*90+(i%10)*3
    for(const [name,extra] of [['normal','simpleN'],['position','simpleP'],['pigment','simpleTint']]){
      a.fromBufferAttribute(geometry.attributes[name],i)
      // Refined geometric normals are recomputed on the finer triangles.
      if(name==='position')equalVector(a,b.fromBufferAttribute(fine.attributes[name],j))
      equalVector(a,b.fromBufferAttribute(fine.attributes[extra],j))
    }
    assert.equal(geometry.attributes.pigment.getW(i),fine.attributes.pigment.getW(j))
  }
})

test('each fixed particle retains its initial colour and baked chart after culling, LOD and movement',()=>{
  const scene=new THREE.Scene(),material=new THREE.MeshBasicMaterial()
  const geom=pebbleSurface(1.3,.87,new THREE.Euler())
  const m=new THREE.InstancedMesh(geom,material,5)
  const matrix=new THREE.Matrix4()
  const points=[[0,.17,-1.3],[30,.17,-4],[0,.17,-12],[0,.17,2],[0,.17,-3]]
  for(let i=0;i<5;i++){
    m.setMatrixAt(i,matrix.makeScale(.181,.15,.15).setPosition(...points[i]))
    m.setColorAt(i,new THREE.Color(i*.14,.7-i*.13,.53))
  }
  scene.add(m)
  const id=layout([],[m])
  assert.equal(id.count,chart*5)
  const data=Uint8Array.from({length:id.count*2},(_,i)=>i%256)
  const uniforms={stoneVisibility:{value:null}}
  assert.ok(assignOcclusion({...id,data},[],[m],uniforms))
  const atlas=uniforms.stoneVisibility.value.image
  for(let i=0;i<id.count*2;i++)assert.equal(atlas.data[2*chart+i],data[i])
  const level=closeGrains(scene,material,()=>new THREE.MeshBasicMaterial())
  const c=camera()
  function sample(expected){
    level.select(c)
    assert.equal(m.visible,false)
    assert.equal(c.layers.isEnabled(4),true)
    const seen=[]
    for(const o of scene.children)if(o!==m&&o.visible){
      for(let i=0;i<o.count;i++){
        const choice=o.geometry.attributes.selection
        const index=choice.getX(i)
        seen.push(index)
        assert.equal(choice.getZ(i),index+1)
        assert.equal(!!o.geometry.attributes.simpleP,choice.getY(i)>0)
        o.getMatrixAt(i,matrix)
        equalVector(vec().setFromMatrixPosition(matrix),vec(...points[index]))
        for(let j=0;j<3;j++)assert.equal(o.instanceColor.array[i*3+j],m.instanceColor.array[index*3+j])
      }
    }
    assert.deepEqual(seen.sort(),expected)
    level.restore(c)
    assert.equal(m.visible,true)
    assert.equal(c.layers.isEnabled(4),false)
  }
  sample([0,2,4])
  c.position.z=-2
  c.updateMatrixWorld()
  sample([2,4])
  m.setMatrixAt(2,matrix.makeTranslation(18,12,21))
  assert.notEqual(layout([],[m]).key,id.key)
})

test('spatial batching keeps every directed triangle and normalized per-vertex attribute intact',()=>{
  const scene=new THREE.Scene(),material=new THREE.MeshBasicMaterial()
  const shapes=[],plants=[],r=rng(237)
  let g=new Shape()
  function flush(){
    const geometry=g.finish()
    const v=new Uint8Array(geometry.attributes.position.count*2)
    for(let i=0;i<v.length;i++)v[i]=r(0,255)
    geometry.setAttribute('visibility',new THREE.BufferAttribute(v,2,true))
    shapes.push(geometry)
    mesh(scene,geometry,material)
    g=new Shape()
  }
  for(let i=0;i<211;i++){
    const base=vec(r(-7,7),r(-.6,.6),i%2?-7:7),tip=base.clone().add(vec(0,2,0))
    plants.push({base,tip,bend:vec()})
    g.kind=i%2?8:29
    g.hose(Array.from({length:29},(_,j)=>base.clone().lerp(tip,j/28)),.12,[74,183,15],12,(v,j,u)=>[u,v,i,v])
    if(i===100)flush()
  }
  flush()
  const digest=shapes=>{
    const byId=new Uint32Array(plants.length)
    let total=0
    for(const g of shapes){
      const {params,normal,visibility}=g.attributes
      assert.equal(visibility.normalized,true)
      assert.equal(normal.normalized,true)
      for(let j=0;j<g.index.count;j++){
        const v=g.index.array[j],id=params.array[4*v+2]
        const pos=g.attributes.position.array
        const h=pos[3*v]*8192+pos[3*v+1]*256+pos[3*v+2]
        byId[id]=Math.imul(16777619,byId[id]^Math.round(h)^normal.array[v*3]^visibility.array[2*v+1])
        total++
      }
    }
    return {total,byId:Array.from(byId)}
  }
  const prior=digest(shapes)
  const group=groupShoots(scene,material,{shapes,plants})
  assert.ok(group.batches.length>2)
  assert.deepEqual(digest(shapes),prior)
  group.update(vec())
  group.cull(camera())
  const hidden=scene.children.filter(o=>!o.visible)
  assert.ok(hidden.length>=1&&hidden.length<scene.children.length)
  group.all()
  assert.ok(scene.children.every(o=>o.visible))
})
