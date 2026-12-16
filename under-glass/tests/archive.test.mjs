import test from 'node:test'
import assert from 'node:assert/strict'
import {gzipSync} from 'node:zlib'
import {asset,embedded,table,unpack} from '../src/archive.js'

function chunks(data,step,offset=3){
  let position=0
  const storage=new Uint8Array(offset+data.length+2)
  storage.set(data,offset)
  return new ReadableStream({
    pull(controller){
      const size=Math.min(step,data.length-position)
      if(!size){controller.close();return}
      controller.enqueue(storage.subarray(offset+position,offset+position+size))
      position+=size
    }
  })
}

test('streamed tables keep one exact view even across unaligned header and payload boundaries',async()=>{
  const body=Uint8Array.from({length:407},(_,j)=>17*j+181)
  new DataView(body.buffer).setUint32(4,body.length,true)
  const size=v=>v.getUint32(4,true)
  for(const step of [1,2,3,4,5,7,11,15,16,17,29,64,32768]){
    const data=await table(chunks(body,step),size)
    assert.deepEqual(data,body)
    assert.equal(data.buffer.byteLength,body.length)
    assert.equal(data.byteOffset,0)
  }
  const gzip=gzipSync(body)
  const decoded=await unpack(new Response(chunks(gzip,17)),size)
  assert.deepEqual(decoded,body)
})

test('incomplete, oversized and damaged cache data are rejected before use',async()=>{
  const data=new Uint8Array(37)
  for(const n of [0,1,15,16,35]){
    await assert.rejects(table(chunks(data.subarray(0,n),5),()=>37),/Incomplete/)
  }
  for(const n of [0,1,15,37.1,Number.MAX_SAFE_INTEGER,NaN]){
    await assert.rejects(table(chunks(data,11),()=>n),/Invalid/)
  }
  await assert.rejects(table(chunks(data,2),()=>36),/Oversized/)
  const damaged=gzipSync(data)
  damaged[damaged.length-6]^=0x40
  await assert.rejects(unpack(new Response(damaged),()=>37))
})

test('the portable reader frees each block, including on cancellation, with no network access',async t=>{
  assert.ok(!embedded('assets/transport.bin'))
  const doc=Object.getOwnPropertyDescriptor(globalThis,'document')
  const blocks=new Map()
  t.after(()=>{if(doc)Object.defineProperty(globalThis,'document',doc);else delete globalThis.document})
  const key='under-glass-8'
  const install=()=>{
    for(let i=0;i<7;i++){
      const id=key+'-'+i
      blocks.set(id,{
        textContent:Buffer.from([i,i+1,i+2]).toString('base64'),
        hasAttribute:k=>k==='data-last'&&i===6,
        remove:()=>blocks.delete(id)
      })
    }
  }
  Object.defineProperty(globalThis,'document',{configurable:true,value:{getElementById:key=>blocks.get(key)}})
  install()
  const path='#'+key
  const res=await asset(path)
  assert.deepEqual(new Uint8Array(await res.arrayBuffer()),Uint8Array.from({length:21},(_,i)=>Math.floor(i/3)+i%3))
  assert.equal(blocks.size,0)
  install()
  const reader=(await asset(path)).body.getReader()
  assert.deepEqual((await reader.read()).value,new Uint8Array([0,1,2]))
  assert.ok(blocks.size>0&&blocks.size<7)
  await reader.cancel()
  assert.equal(blocks.size,0)
  await assert.rejects((await asset(path)).arrayBuffer(),/Missing/)
})
