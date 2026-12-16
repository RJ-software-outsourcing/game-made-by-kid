import test from 'node:test'
import assert from 'node:assert/strict'
import {THREE,vec} from '../src/core.js'
import {eyeSample,exposurePhase,gate,lensSetup,flipRows} from '../src/photograph.js'
import {paneCamera,lenses} from '../src/optics.js'
import {encodeEXR} from '../src/exr.js'

test('native station image sizes and free camera aspect survive photography',()=>{
  for(const [index,[w,h]] of lenses.entries()){
    const frame={index,correction:1,zoom:1}
    for(const scale of [1,2]){
      const size=gate(frame,16/9,scale)
      assert.deepEqual(size,{station:true,width:scale*w,height:scale*h})
    }
    assert.equal(gate({...frame,zoom:.99},1.5).station,false)
    assert.equal(gate({...frame,correction:.99},1.5).station,false)
  }
  for(const aspect of [.32,.75,1.61,1.777,3.4]){
    const {width,height}=gate({index:-1},aspect)
    assert.ok(width*height<=8294400+3840)
    assert.ok(Math.abs(width/height-aspect)<.002)
  }
})

test('sampling the aperture shifts near rays, preserves the entire focal plane and averages to the original eye',()=>{
  const samples=32
  for(const [index,[w,h]] of lenses.entries()){
    const frame={index,correction:1,zoom:1}
    const base=new THREE.PerspectiveCamera()
    paneCamera(base,index,w/h)
    const camera=base.clone(),mean=vec()
    const spec=gate(frame,w/h)
    const {focus,aperture}=lensSetup(frame,spec,1)
    const point=base.localToWorld(vec(4,3,-focus))
    const near=base.localToWorld(vec(4,3,-focus*.87))
    const expected=point.clone().project(base)
    const reference=near.clone().project(base),ndc=vec()
    for(let i=0;i<samples;i++){
      const phase=exposurePhase(i,samples)
      assert.ok(Math.hypot(phase[0],phase[1])<=1)
      eyeSample(camera,base,phase,aperture,focus,spec.width,spec.height)
      mean.add(camera.position)
      const shift=vec(2*phase[2]/spec.width,2*phase[3]/spec.height,0)
      ndc.copy(point).project(camera).sub(shift)
      assert.ok(ndc.distanceTo(expected)<1e-11)
      ndc.copy(near).project(camera).sub(shift)
      assert.ok(ndc.distanceTo(reference)>1e-6)
    }
    assert.ok(mean.divideScalar(samples).distanceTo(base.position)<1e-11)
  }
})

test('PNG row orientation and uncompressed EXR channel and half-word order are preserved',()=>{
  for(const h of [2,3,6]){
    const bytes=Uint8Array.from({length:h*8},(_,i)=>i)
    const both=flipRows(2,h,bytes)
    assert.equal(both[5],8*(h-1)+5)
    assert.equal(both.at(-1),7)
    const input=Uint16Array.from({length:h*8},(_,i)=>0x4000+i)
    const {buffer}=encodeEXR(2,h,input)
    const stream=new DataView(buffer)
    assert.equal(stream.getUint32(0,true),20000630)
    assert.equal(stream.getUint32(4,true),2)
    let cursor=8
    function text(){
      let str=''
      while(stream.getUint8(cursor))str+=String.fromCharCode(stream.getUint8(cursor++))
      cursor++
      return str
    }
    const tags={}
    for(let name=text();name;name=text()){
      const type=text(),len=stream.getUint32(cursor,true)
      cursor+=4
      tags[name]={type,len,cursor}
      cursor+=len
    }
    assert.equal(tags.channels.type,'chlist')
    assert.equal(tags.channels.len,55)
    assert.equal(stream.getUint8(tags.compression.cursor),0)
    for(let y=0;y<h;y++){
      const row=Number(stream.getBigUint64(cursor+y*8,true))
      assert.equal(stream.getUint32(row,true),y)
      assert.equal(stream.getUint32(row+4,true),12)
      for(let channel=0;channel<3;channel++)for(let x=0;x<2;x++){
        const code=stream.getUint16(row+8+4*channel+2*x,true)
        assert.equal(code,input[(h-y-1)*8+4*x+2-channel])
      }
    }
  }
  assert.throws(()=>encodeEXR(2,2,new Uint8Array(16)))
})
