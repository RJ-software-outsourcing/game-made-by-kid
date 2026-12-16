import test from 'node:test'
import assert from 'node:assert/strict'
import {gzipSync} from 'node:zlib'
import {encodeLight} from '../tools/compact-canopy.mjs'
import {decodeOcclusion,loadOcclusion} from '../src/occlusion.js'
import {codeBegin} from '../src/light-palette.js'

function sources(n=2456){
  const cache={count:n,key:0x73bd9b72,samples:256,paths:1024,depth:8}
  const data=new Uint8Array(n*2),incident=new Uint8Array(n*4)
  for(let i=0;i<n;i++){
    const k=i%6===5?i:0
    data[i*2]=63+k*17
    data[i*2+1]=234-k*11
    for(let j=0;j<4;j++)incident[i*4+j]=(43+k*j*11+j*21)%256
  }
  return {...cache,data,incident}
}

function verify(a,b){
  for(const key of ['count','key','samples','paths','depth'])assert.equal(a[key],b[key])
  for(const key of ['data','incident']){
    assert.equal(a[key].length,b[key].length)
    for(let i=0;i<a[key].length;i++){
      const x=a[key][i],y=b[key][i]
      if(key==='data'&&!(i%2))assert.ok(Math.abs(x-y)<=10)
      else{
        assert.ok(Math.abs(x-y)<=14)
        assert.ok(Math.abs(x*x-y*y)<=2320)
      }
    }
  }
}

test('two-byte light indices and exact exceptions survive streaming gzip',async()=>{
  const original=sources()
  const {bytes,escaped}=encodeLight(original,27)
  assert.ok(escaped>0&&escaped<original.count/2)
  const decoded=await loadOcclusion('data:application/octet-stream;base64,'+gzipSync(bytes).toString('base64'))
  verify(original,decoded)
})

test('decoding rejects wrong lengths, missing exceptions and corrupt indices',()=>{
  const {bytes}=encodeLight(sources(130),8)
  const truncated=bytes.subarray(0,-3)
  assert.throws(()=>decodeOcclusion(truncated),/Invalid canopy/)
  const invalid=Buffer.from(bytes)
  invalid.writeUInt16LE(65535,codeBegin)
  assert.throws(()=>decodeOcclusion(invalid),/Invalid canopy/)
})

test('a palette that covers every colour retains every channel byte',()=>{
  const src=sources(360)
  const {bytes,escaped}=encodeLight(src)
  assert.equal(escaped,0)
  const d=decodeOcclusion(bytes)
  assert.deepEqual([...d.data],[...src.data])
  assert.deepEqual([...d.incident],[...src.incident])
})
