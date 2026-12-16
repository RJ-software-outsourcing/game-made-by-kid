import {test} from 'node:test'
import assert from 'node:assert/strict'
import {THREE,vec} from '../src/core.js'
import {Habitat} from '../src/habitat.js'
import {Gravel} from '../src/gravel.js'
import {Diver} from '../src/diver.js'
import {Colony} from '../src/colony.js'
import {makeShrimp} from '../src/shrimp.js'
import {suitScale} from '../src/space.js'

test('all sunlight casters match the active shell, including the actual eye weights and joint movements',()=>{
  const scene=new THREE.Scene(),world=new Habitat(),bed=new Gravel(world)
  const fx={material:()=>new THREE.ShaderMaterial(),aggregate:new THREE.MeshBasicMaterial()}
  bed.mount(scene,fx)
  const player=new Diver(world,suitScale)
  const {animals}=new Colony(world,player,null,bed)
  // The legs don't cast. Keep the stance solver out of this test.
  const clearWater={bedMax:-1,distance:()=>50}
  const school=makeShrimp(scene,fx,animals,null,clearWater,bed)
  const sun=scene.children.filter(o=>o.material?.defines?.SHELL_SHADOW)
  const c=new THREE.PerspectiveCamera(54,1.33,.05,150)
  const tested=new Set()
  for(const p of [vec(0,28,48),...animals.filter((_,i)=>i%6===0).map(a=>a.p),vec(0,28,48)]){
    c.position.copy(p)
    c.lookAt(p.x,p.y,p.z-1)
    c.updateMatrixWorld()
    school.update(c,1.12)
    scene.updateMatrixWorld()
    const accounted=new Set()
    for(const cluster of sun){
      assert.equal(cluster.visible,cluster.count>0)
      assert.equal(cluster.layers.mask,2)
      const {geometry:g,instanceMatrix:m}=cluster
      const {position,pose,motion}=g.attributes
      for(let k=0;k<cluster.count;k++){
        const index=animals.findIndex(a=>a.p.distanceTo(vec().fromArray(m.array,16*k+12))<.00001)
        assert.ok(index>=0&&!accounted.has(index))
        accounted.add(index)
        const {parts,root}=school.mounts[index],a=animals[index]
        assert.deepEqual([...m.array.subarray(16*k,16*k+16)],root.matrixWorld.toArray().map(Math.fround))
        assert.deepEqual([...motion.array.subarray(4*k,4*k+4)],[a.stalks.x,a.stalks.y,a.curl,a.gait].map(Math.fround))
        for(const j of [0,2]){
          assert.ok(parts[j].layers.isEnabled(2))
          assert.equal(parts[j].layers.isEnabled(1),false)
        }
        const body=parts[0].geometry,film=parts[2].geometry
        assert.equal(g.index.count,body.index.count+film.index.count)
        if(tested.has(g))continue
        tested.add(g)
        let base=0,start=0
        for(const region of [body,film]){
          const v=region.attributes
          assert.deepEqual(position.array.subarray(3*base,3*(base+v.position.count)),v.position.array)
          for(let i=0;i<v.pose.count;i++){
            assert.equal(pose.getX(base+i),v.pose.getX(i))
            assert.equal(pose.getY(base+i),v.pose.getY(i))
            assert.equal(pose.getZ(base+i),v.pose.getZ(i))
            assert.ok(v.pose.getX(i)===-1||v.pose.getX(i)===0)
          }
          for(const id of region.index.array)assert.equal(g.index.array[start++],base+id)
          base+=v.position.count
        }
      }
    }
    assert.equal(accounted.size,51)
  }
  assert.equal(tested.size,5)
})
