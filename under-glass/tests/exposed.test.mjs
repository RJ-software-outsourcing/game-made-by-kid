import {test} from 'node:test'
import assert from 'node:assert/strict'
import {THREE,vec} from '../src/core.js'
import {intervals,occluders,restorePack} from '../src/exposed.js'
import {motionWindow} from '../src/coverage.js'

// A row of ten groups with a narrow gap opening over the centre.
// Positions use either worker format. The selected index is also
// shared by two passes, in the same order as the main renderer.
function example(short=false){
  const g=new THREE.BufferGeometry()
  const p=[],uv=[],indices=[]
  for(let i=0;i<10;i++){
    const x=i*2-9
    p.push(x-.31,9,0,x+.31,10,0,x,11,0)
    for(let j=0;j<3;j++)uv.push(0,.5,i,1)
    for(let n=0;n<768;n++)indices.push(i*3,i*3+1,i*3+2)
  }
  g.setAttribute('position',new THREE.Float32BufferAttribute(p,3))
  g.computeBoundingBox()
  if(short)g.setAttribute('position',new THREE.Int16BufferAttribute(p.map((x,i)=>(x-(i%3===1?10:0))*2048),3))
  g.setAttribute('params',short?new THREE.Int16BufferAttribute(uv.map((v,i)=>i%4===3?v*32767:v),4)
    :new THREE.Float32BufferAttribute(uv,4))
  g.setIndex(new THREE.Uint16BufferAttribute(indices,1))
  const mesh=new THREE.Mesh(g)
  const camera=new THREE.OrthographicCamera(-10,10,12,8,.01,200)
  camera.position.z=12
  camera.updateMatrixWorld()
  return {pack:{mesh,plant:true,geometry:g,full:g.index,intervals:intervals(g)},camera}
}

test('reopening a gap keeps the normal draw and all newly exposed faces',()=>{
  for(const compact of [true,false]){
    const {pack:p,camera}=example(compact)
    const {mesh,geometry:g,full}=p
    assert.equal(p.intervals,intervals(g))
    const motion=motionWindow()
    const frame={diver:{foliage:.28,p:vec(1,10,2),scale:.6}}
    assert.equal(motion.begin(frame,camera,0),true)
    const patch=5*768*3
    const includesHole=o=>o.geometry.drawRange.start<=patch&&
      o.geometry.drawRange.start+o.geometry.drawRange.count>=patch+768*3
    for(const pick of [null,new THREE.Uint16BufferAttribute([0,1,2],1),null]){
      const count=motion.select(p,pick)
      assert.ok(count>=768*3&&count<full.count*.6)
      assert.equal(mesh.visible,true)
      if(pick){
        assert.equal(g.index,pick)
        assert.equal(p.extra.geometry.attributes,g.attributes)
        assert.equal(p.extra.geometry.index,full)
        assert.ok(p.extra.visible&&includesHole(p.extra))
      }else assert.ok(includesHole(mesh))
      restorePack(p)
      assert.ok(mesh.children.every(o=>!o.visible))
      assert.equal(g.index,full)
      assert.deepEqual(g.drawRange,{start:0,count:Infinity})
    }
    mesh.userData.deflection=.8
    assert.equal(motion.select(p,null),full.count)
    restorePack(p)
    mesh.userData.deflection=0
    assert.ok(motion.begin({},camera,0))
    assert.equal(motion.select(p,null),0)
    assert.equal(mesh.visible,false)
    restorePack(p)
    assert.equal(mesh.visible,true)
  }
})

test('only a stem present in a given view can leave a gap in its normal visibility list',()=>{
  for(const compact of [true,false]){
    const {pack:p}=example(compact)
    const mask=new Uint8Array(7680)
    mask[0]=1
    mask[768]=3
    mask[5*768]=2
    const visible=occluders([{plant:true,index:p.full.array,count:7680,start:0,g:p.geometry}],
      mask,3,2,{plants:new Array(10)})
    const box=new THREE.Box3()
    assert.equal(visible(0,5,box,.6),false)
    assert.equal(visible(1,5,box,.6),true)
    assert.ok(box.containsPoint(vec(1,11,0)))
    assert.equal(visible(1,5,box,.01),false)
    assert.equal(visible(0,1,box,.9),true)
    assert.equal(visible(1,1,box,.9),true)
    assert.equal(visible(1,0,box,.5),false)
    assert.equal(visible(1,10,box,.5),null)
  }
})
