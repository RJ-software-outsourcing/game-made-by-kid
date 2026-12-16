import {test} from 'node:test'
import assert from 'node:assert/strict'
import {select,combine} from '../tools/revise.mjs'

function vertex(x,normal=2,material=8){
  const b=Buffer.alloc(20)
  b.writeFloatLE(x,0);b.writeFloatLE(4.99,4);b.writeFloatLE(-.241,8)
  b.writeInt16LE(normal,12);b.writeUInt16LE(material,18)
  return b
}
test('surface edits keep duplicate records, orientations and indices in both caches',()=>{
  const old=Buffer.concat([vertex(.5,3),vertex(8),vertex(.5,3),vertex(.5,4),vertex(4)])
  const next=Buffer.concat([vertex(.5,3),vertex(.5,3),vertex(.5,4),vertex(.5,7),vertex(8),vertex(4,2,10)])
  const {map,subset}=select(old,next,0)
  assert.deepEqual(Array.from(map),[0,2,3,-1,1,-2])
  assert.deepEqual(subset,Buffer.concat([vertex(.5,7),vertex(4,2,10)]))
  for(const bytes of [2,4]){
    const data=keys=>Buffer.concat(keys.map(x=>Buffer.alloc(bytes,x)))
    const old=data([39,22,67,89,90]),fresh=data([103,81])
    assert.deepEqual(combine(map,old,fresh,bytes),data([39,67,89,103,22,81]))
    assert.throws(()=>combine(map,old,fresh.subarray(bytes),bytes))
  }
})
test('a removed leaf invalidates the surfaces it used to shade',()=>{
  const old=Buffer.concat([vertex(3),vertex(5.049),vertex(4.923),vertex(1)])
  const next=Buffer.concat([vertex(3.053),vertex(4.923),vertex(1)])
  const {map,subset}=select(old,next,.322)
  assert.deepEqual(Array.from(map),[-1,-2,3])
  assert.deepEqual(subset,next.subarray(0,40))
})
