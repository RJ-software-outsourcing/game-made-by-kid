import {test} from 'node:test'
import assert from 'node:assert/strict'
import {vec,terrain} from '../src/core.js'
import {Habitat} from '../src/habitat.js'
import {packedSeam,grainTiles,grainScale} from '../src/talus.js'
import {polish} from '../src/grain-lod.js'

test('the embedded fraction stays inside the support grid on the steep gravel bank',()=>{
  const w=new Habitat()
  const grid={getY(i){
    return Math.fround(terrain((2*(i%119)/118-1)*14.788,(1-2*Math.floor(i/119)/78)*9.788)-.088)
  }}
  const {mesh,groups}=packedSeam(grid,w)
  assert.ok(groups.length>4000)
  const v=vec(),tiles=grainTiles(groups),seen=new Set()
  let highest=-Infinity
  for(const {box,stones} of tiles)for(const stone of stones){
    assert.equal(groups[stone.id],stone)
    assert.ok(!seen.has(stone.id))
    seen.add(stone.id)
    for(let i=0;i<mesh.attributes.position.count;i++){
      v.fromBufferAttribute(mesh.attributes.position,i).applyMatrix4(stone.matrix)
      assert.ok(box.containsPoint(v))
      highest=Math.max(highest,v.y-w.height(v.x,v.z))
    }
  }
  assert.equal(seen.size,groups.length)
  assert.ok(highest<0&&highest>-.01)
})

test('mineral details converge to the continuous base before leaving their near pass',()=>{
  for(const shape of [grainScale,d=>polish(d,.3)]){
    let previous=shape(0)
    assert.equal(previous,1)
    for(let i=1;i<1400;i++){
      const v=shape(.01*i)
      assert.ok(v>=0&&v<=previous&&previous-v<.01)
      previous=v
    }
    assert.equal(previous,0)
  }
})
