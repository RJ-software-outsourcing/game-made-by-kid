import test from 'node:test'
import assert from 'node:assert/strict'
import {firstMip} from '../tools/compact-gloss.mjs'
import {filterLobes} from '../tools/compact-field.mjs'

test('portable lighting integrates energy before perceptual encoding, independently per direction',()=>{
  const n=8
  const field=new Uint8Array(n**3*36)
  for(let d=0;d<6;d++){
    for(let i=0;i<field.length/6;i+=4){
      const j=d*field.length/6+i
      field[j]=i%8?0:255
      field[j+1]=i%8?16:112
      field[j+2]=43*d
      field[j+3]=255-d
    }
  }
  assert.deepEqual(filterLobes(field,n,n),field)
  const result=filterLobes(field,n,4)
  for(let i=0;i<result.length;i+=4){
    const d=Math.floor(i*6/result.length)
    assert.equal(result[i+2],43*d)
    assert.equal(result[i+3],255-d)
  }
  const mean=(data,j)=>{
    let energy=0
    for(let i=j;i<data.length;i+=4)energy+=data[i]**2
    return Math.sqrt(4*energy/data.length)
  }
  for(const channel of [0,1])assert.ok(Math.abs(mean(field,channel)-mean(result,channel))<.15)
  const regrid=filterLobes(field,n,6)
  for(let i=0;i<regrid.length;i+=4){
    const d=Math.floor(i*6/regrid.length)
    assert.equal(regrid[i+2],43*d)
    assert.equal(regrid[i+3],255-d)
  }
  assert.throws(()=>filterLobes(field,8,7))
})

test('reflection mip generation never blends different places in the tank',()=>{
  const layers=12,h=4,head=16+12*layers
  const bytes=new Uint8Array(head+8*layers*h*h)
  const v=new DataView(bytes.buffer)
  v.setUint32(0,0x53534c47,true)
  v.setUint32(4,h,true);v.setUint32(8,1024,true);v.setUint32(12,layers,true)
  for(let k=0;k<layers;k++){
    v.setFloat32(16+12*k,k/3,true)
    for(let j=0;j<2*h*h;j++){
      const c=10*j%19
      bytes.set([k,j,c,j%2?0:255],head+4*(k*h*h*2+j))
    }
  }
  const small=firstMip(bytes)
  const header=new DataView(small.buffer)
  assert.equal(header.getUint32(8,true),1024)
  assert.equal(header.getUint32(4,true),h/2)
  for(let k=0;k<layers;k++){
    assert.equal(header.getFloat32(16+12*k,true),Math.fround(k/3))
    const i=head+k*h*h*2
    assert.deepEqual([...small.slice(i,i+4)],[k,5,7,128])
    assert.equal(small[i+28],k)
    assert.equal(small[i+29],27)
  }
  assert.throws(()=>firstMip(bytes.subarray(0,-2)))
})
