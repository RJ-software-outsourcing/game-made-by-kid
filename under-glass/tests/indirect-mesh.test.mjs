import {closeGrains} from '../src/grain-lod.js'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {THREE,vec,rng} from '../src/core.js'
import {pebbleSurface} from '../src/shape.js'
import {reflectedGravel} from '../src/indirect-mesh.js'

function sample(count=700){
  const scene=new THREE.Scene(),material=new THREE.MeshBasicMaterial()
  const g=pebbleSurface(.2,.97,new THREE.Euler())
  const bed=new THREE.InstancedMesh(g,material,count)
  const ids=new THREE.InstancedBufferAttribute(new Uint16Array(count*3),3)
  bed.name='Bed 4'
  const r=rng(684),m=new THREE.Matrix4()
  for(let i=0;i<count;i++){
    m.makeRotationFromEuler(new THREE.Euler(r(0,6),r(0,6),r(0,6)))
    m.scale(vec(r(.02,.9),r(.03,.4),r(.02,.28)))
    m.elements[1]+=r(-.22,.22)
    m.setPosition(r(-15.2,15.2),r(-.09,4),r(-10.2,10.2))
    bed.setMatrixAt(i,m)
    bed.setColorAt(i,new THREE.Color(i/count,r(),.6))
    ids.setXYZ(i,1200+i,0,39000-i)
  }
  g.setAttribute('grainIndex',ids)
  scene.add(bed)
  const camera=new THREE.PerspectiveCamera(58,1.45,.05,55)
  camera.position.set(-1,7.5,1)
  camera.setViewOffset(1240,856,6,44,1182,773)
  const aim=(x,y,z)=>{
    camera.lookAt(x,y,z)
    camera.updateMatrixWorld()
  }
  return {camera,aim,bed,g,ids,select:reflectedGravel(scene,material)}
}
test('glass and water passes retain chart addresses and all potentially visible gravel',()=>{
  const {camera,aim,bed,g,ids,select}=sample()
  const {count,instanceMatrix,instanceColor}=bed,index=g.index
  const {position}=g.attributes
  const box=new THREE.Box3(),mat=new THREE.Matrix4(),p=vec()
  const lo=vec(-14.999,.015,-9.999),hi=vec(14.999,Infinity,9.999)
  const bounds=[]
  for(let i=0;i<count;i++){
    bed.getMatrixAt(i,mat)
    box.makeEmpty()
    for(let j=0;j<position.count;j++){
      box.expandByPoint(p.fromBufferAttribute(position,j).applyMatrix4(mat).clamp(lo,hi))
    }
    bounds.push(box.clone())
  }
  for(let i=0;i<36;i++){
    const angle=i*Math.PI/18
    aim(Math.sin(angle)*8,i%4?1:11,Math.cos(angle)*8)
    const f=new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    select(true)
    select.cull(camera)
    assert.ok(bed.count<count)
    assert.ok(bed.geometry.index.count<index.count)
    const attr=bed.geometry.attributes.grainIndex,present=new Set()
    for(let k=0;k<bed.count;k++){
      const j=attr.getY(k)-1
      assert.ok(!present.has(j))
      present.add(j)
      assert.equal(attr.getX(k),ids.getX(j))
      assert.equal(attr.getZ(k),ids.getZ(j))
      assert.equal(bed.instanceColor.getX(k),instanceColor.getX(j))
      for(let s=0;s<16;s++)assert.equal(bed.instanceMatrix.array[k*16+s],instanceMatrix.array[j*16+s])
    }
    bounds.forEach((box,j)=>{
      if(f.intersectsBox(box))assert.ok(present.has(j),'missing '+j+' at angle '+i)
    })
    const v=bed.instanceMatrix.version
    select.cull(camera)
    assert.equal(bed.instanceMatrix.version,v)
    select(false)
    assert.equal(bed.geometry,g)
    assert.equal(bed.count,count)
    assert.equal(bed.geometry.index,index)
    assert.equal(bed.instanceMatrix,instanceMatrix)
    assert.equal(bed.instanceColor,instanceColor)
  }
})
test('dirty intervals survive culled draws between opposing camera angles',()=>{
  const {camera,aim,bed,select}=sample()
  select(true)
  aim(-3,0,8)
  select.cull(camera)
  const data=[bed.instanceMatrix,bed.instanceColor,bed.geometry.attributes.grainIndex]
  const uploaded=data.map(a=>a.array.slice())
  data.forEach(a=>a.clearUpdateRanges())
  let widest=0
  for(const target of [[1,0,1],[-1,1,-4],[8,2,3],[0,9,0]]){
    aim(...target)
    select.cull(camera)
    widest=Math.max(widest,bed.count)
  }
  assert.ok(widest>bed.count)
  data.forEach((a,i)=>{
    assert.equal(a.updateRanges.length,1)
    const {start,count}=a.updateRanges[0]
    uploaded[i].set(a.array.subarray(start,start+count),start)
    assert.deepEqual(uploaded[i],a.array)
  })
  select(false)
})

// The display camera maintains independent coarse and fine lists. Put
// the stone back in exactly the same slot after it has rolled out of view.
test('a gravel layer at rest issues no writes and rolling updates survive a hidden frame',()=>{
  const scene=new THREE.Scene(),material=new THREE.MeshBasicMaterial()
  const g=pebbleSurface(.13,.97,new THREE.Euler())
  const body=new THREE.InstancedMesh(g,material,2)
  const m=new THREE.Matrix4(),vecA=vec(0,1,0)
  scene.add(body)
  function place(k,x,z){
    m.makeScale(.1,.1,.1)
    m.setPosition(x,1,z)
    body.setMatrixAt(k,m)
    body.setColorAt(k,new THREE.Color(.42,.7,.5))
    body.instanceMatrix.needsUpdate=true
  }
  place(0,0,-3.8)
  place(1,0,5)
  const pools=closeGrains(scene,material,()=>new THREE.MeshBasicMaterial())
  const c=new THREE.PerspectiveCamera(51,1,.02,30)
  const groups=scene.children.filter(o=>o.geometry.attributes.selection)
  function aim(z,side=-1){
    c.position.copy(vecA).setZ(z)
    c.lookAt(0,1,z+side)
    c.updateMatrixWorld()
    pools.select(c)
    const chosen=groups.filter(x=>x.visible)
    assert.equal(chosen.length,1)
    const o=chosen[0]
    assert.equal(o.count,1)
    assert.equal(o.geometry.attributes.selection.getX(0),+(side>0))
    pools.restore(c)
    return o
  }
  const far=aim(0),near=aim(-1.6)
  assert.notEqual(far,near)
  const versions=o=>[o.instanceMatrix,o.instanceColor,o.geometry.attributes.selection].map(a=>a.version)
  const stable=versions(near)
  assert.equal(aim(-1.6),near)
  assert.deepEqual(versions(near),stable)
  assert.equal(aim(-1.55),near)
  assert.deepEqual(versions(near),[stable[0],stable[1],stable[2]+1])
  aim(0,1)
  place(0,.29,-3.77)
  aim(0,1)
  const o=aim(-1.6)
  assert.equal(o,near)
  assert.equal(o.instanceMatrix.array[12],Math.fround(.29))
  assert.ok(o.instanceMatrix.version>stable[0])
  assert.equal(aim(0).instanceMatrix.array[12],Math.fround(.29))
})
