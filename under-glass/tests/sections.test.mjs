import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {retire,release} from '../src/storage.js'
import {fork,sectionOf,owner,joinBeds} from '../src/sections.js'

test('retiring an upload never detaches another slice of a cache',()=>{
  const used=new Float32Array([1,2,3,4,5])
  const first=used.subarray(0,3)
  retire(first)
  assert.deepEqual([...used],[1,2,3,4,5])
  const attribute={array:used}
  release.call(attribute)
  assert.equal(attribute.array,null)
  if(typeof ArrayBuffer.prototype.transfer==='function')assert.equal(used.byteLength,0)
  assert.doesNotThrow(()=>retire(used))
})

test('a mixed batch has one owner, even when the two workers contribute equal amounts',()=>{
  const equal=[0,0,5,6,3,1,fork,5,3,3]
  assert.equal(owner(equal),1)
  assert.equal(sectionOf(fork-1),1)
  assert.equal(sectionOf(fork),2)
  const later=[0,7,3,6,3,1,fork+1,6,6,0]
  assert.equal(owner(later),2)
  assert.throws(()=>joinBeds({},[{source:2},{source:1}]),/disagree/)
})
