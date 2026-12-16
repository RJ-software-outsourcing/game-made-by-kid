import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {decodeOcclusion} from '../src/occlusion.js'

const read=name=>readFileSync(new URL('../assets/'+name+'.bin',import.meta.url))
function compare(a,b,columns){
  assert.equal(a.length,b.length)
  const total=new Float64Array(columns),max=new Uint16Array(columns)
  for(let j=0;j<a.length;j++){
    const channel=j%columns,d=Math.abs(a[j]-b[j])
    total[channel]+=d
    if(max[channel]<d)max[channel]=d
  }
  for(let j=0;j<columns;j++){
    const mae=columns*total[j]/a.length
    assert.ok(max[j]<=14,`peak difference ${max[j]} on channel ${j}`)
    assert.ok(mae<2.5,`mean absolute difference ${mae} on channel ${j}`)
  }
}

for(const key of ['open-canopy']){
  test(`mobile ${key} preserves geometry, sampling history and bounded response in all six channels`,()=>{
    const original=read(key),tablet=read('mobile-'+key)
    const a=decodeOcclusion(gunzipSync(original)),b=decodeOcclusion(gunzipSync(tablet))
    for(const k of ['count','key','samples','paths','depth'])assert.equal(a[k],b[k],k)
    assert.ok(a.paths>=1024&&a.depth>=8)
    assert.ok(tablet.length<original.length*.67)
    compare(a.data,b.data,2)
    compare(a.incident,b.incident,4)
  })
}
