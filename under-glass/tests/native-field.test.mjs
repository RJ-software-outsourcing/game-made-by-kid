import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {readVolume,canUseBlocks} from '../src/atlas.js'
import {decodeLighting} from '../src/transport.js'

const read=file=>new Uint8Array(readFileSync(new URL('../assets/'+file+'.bin',import.meta.url)))
for(const name of ['transport','open-transport']){
  test('GPU '+name+' preserves probe coordinates, path count and uncompressed gravel chart',()=>{
    const data=read('gpu-'+name)
    // Also exercise an unaligned, non-owning view.
    const temp=new Uint8Array(data.length+73)
    temp.set(data,35)
    const a=readVolume(temp.subarray(35,35+data.length))
    const b=decodeLighting(gunzipSync(read('mobile-'+name)))
    for(const k of ['size','samples','bounces'])assert.equal(a[k],b[k])
    const entry=a.entry
    for(const k of ['width','height','depth'])assert.equal(entry[k],b.volume.image[k])
    assert.equal(entry.depth,6*entry.height)
    assert.equal(entry.height%4,0)
    assert.equal(entry.data.length,16*Math.ceil(entry.width/4)*(entry.height/4)*entry.depth)
    assert.ok(entry.data.length<b.volume.image.data.length*.26)
    assert.equal(a.w,b.bed.image.width)
    assert.equal(a.h,b.bed.image.height)
    assert.deepEqual(a.pixels,new Uint8Array(b.bed.image.data))
  })
}
test('reject truncated, padded, wrong block or mismatched volume data before upload',()=>{
  const bytes=read('gpu-transport')
  for(const k of [1,15,16,31,32,174,bytes.length-1])assert.throws(()=>readVolume(bytes.subarray(0,k)))
  const oversized=new Uint8Array(bytes.length+1)
  oversized.set(bytes)
  assert.throws(()=>readVolume(oversized))
  for(const i of [0,4,11,14,16,20,21,22,23,26,29,31]){
    const old=bytes[i]
    bytes[i]^=1
    assert.throws(()=>readVolume(bytes))
    bytes[i]=old
  }
})
test('a failed 3D probe restores the previous binding and releases the temporary object',()=>{
  const objects=[{},{}]
  const calls=[]
  let depth=504
  const gl={
    MAX_3D_TEXTURE_SIZE:1,TEXTURE_BINDING_3D:2,TEXTURE_3D:3,
    getExtension(){return {getSupportedProfiles:()=>['ldr']}},
    getParameter(name){return name===1?depth:objects[0]},
    createTexture(){return objects[1]},
    bindTexture(target,id){assert.equal(target,3);calls.push('bind '+objects.indexOf(id))},
    texParameteri(){},
    compressedTexImage3D(){calls.push('probe')},
    getError(){return 1280},
    deleteTexture(id){calls.push('drop '+objects.indexOf(id))}
  }
  const renderer={getContext:()=>gl}
  assert.equal(canUseBlocks(renderer),false)
  assert.deepEqual(calls,['bind 1','probe','drop 1','bind 0'])
  depth=256
  calls.length=0
  assert.equal(canUseBlocks(renderer),false)
  assert.equal(calls.length,0)
})
