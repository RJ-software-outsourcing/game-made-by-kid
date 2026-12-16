import test from 'node:test'
import assert from 'node:assert/strict'
import {halfFrames,displayPool} from '../src/transfer.js'

// Model two native queues running independently. Padded RGBA16F rows
// must stay correctly oriented when a narrow tablet frame is rotated.
function bridge(){
  const maps=[],buffers=[],copies=[],seen=[]
  const texture={},canvas={width:1,height:1},context={canvas,getCurrentTexture:()=>texture}
  const device={
    createBuffer({size,mappedAtCreation}){
      const bytes=new ArrayBuffer(size)
      let ready=mappedAtCreation
      const b={
        getMappedRange(){assert.ok(ready);return bytes},
        unmap(){assert.ok(ready);ready=false},
        mapAsync(){
          assert.ok(!ready)
          return new Promise((ok,fail)=>maps.push({ok(){ready=true;ok()},fail}))
        },
        destroy(){b.retired=true},bytes
      }
      buffers.push(b)
      return b
    },
    createCommandEncoder(){
      let queued
      return {
        copyBufferToTexture({buffer,bytesPerRow},dest,dims){
          assert.equal(dest.texture,texture)
          assert.equal(bytesPerRow%256,0)
          assert.deepEqual(dims,[canvas.width,canvas.height])
          assert.equal(buffer.bytes.byteLength,canvas.height*bytesPerRow)
          queued={buffer,bytesPerRow}
        },
        finish(){return queued}
      }
    },
    queue:{submit(items){
      const {buffer,bytesPerRow}=items[0]
      copies.push(buffer)
      const data=new Uint16Array(buffer.bytes)
      const at=y=>data[y*bytesPerRow/2+4*canvas.width-1]
      seen.push([at(0),at(canvas.height-1)])
    }}
  }
  return {device,context,maps,buffers,copies,seen,pool:(w,h)=>displayPool(device,context,w,h)}
}
function constants(t){
  for(const key of ['GPUBufferUsage','GPUMapMode']){
    const original=Object.getOwnPropertyDescriptor(globalThis,key)
    if(original)continue
    Object.defineProperty(globalThis,key,{value:{MAP_WRITE:2,COPY_SRC:4,WRITE:2},configurable:true})
    t.after(()=>delete globalThis[key])
  }
}
test('display uploads are bounded, recycled only when writable, and retired across resize',async t=>{
  constants(t)
  const {pool,maps,buffers,copies,seen}=bridge()
  const q=pool(35,5)
  assert.equal(q.row,64)
  for(let i=1;i<=2;i++){
    const pixels=q.take()
    for(let y=0;y<5;y++)pixels.fill(i+y,y*4*64,y*4*64+35*4)
    q.send()
  }
  assert.equal(q.take(),null)
  assert.equal(buffers.length,2)
  assert.deepEqual(seen,[[1,5],[2,6]])
  maps[1].ok()
  await Promise.resolve()
  q.take().fill(17)
  q.send()
  assert.equal(copies[1],copies[2])
  q.dispose()
  assert.ok(buffers.every(b=>b.retired))
  const vertical=pool(96,133)
  maps[0].fail(Error('already resized'))
  maps[2].ok()
  await Promise.resolve()
  vertical.take().fill(777)
  vertical.send()
  assert.deepEqual(seen.at(-1),[777,777])
  assert.notEqual(copies[3],copies[1])
  maps[3].fail(Error('lost'))
  await Promise.resolve()
  assert.throws(()=>vertical.take(),/lost/)
  vertical.dispose()
})

test('a pending paused frame survives GPU back pressure and restores WebGL pack state',async t=>{
  constants(t)
  const {pool,maps,buffers,copies,seen}=bridge()
  let bound,id=0,pitch=7,queued=0
  const gl={
    PIXEL_PACK_BUFFER:1,WAIT_FAILED:2,TIMEOUT_EXPIRED:3,PACK_ROW_LENGTH:9,
    createBuffer(){return {}},
    bindBuffer(target,buffer){bound=buffer},
    bufferData(target,len){bound.bytes=len},
    getParameter(p){assert.equal(p,this.PACK_ROW_LENGTH);return pitch},
    pixelStorei(p,v){assert.equal(p,this.PACK_ROW_LENGTH);pitch=v},
    readPixels(x,y,w,h){
      assert.equal(pitch,64)
      assert.equal(bound.bytes,pitch*h*8)
      bound.id=++id
    },
    fenceSync(){assert.equal(pitch,7);queued++;return {}},
    clientWaitSync(){return 0},
    getBufferSubData(target,offset,data){assert.equal(data.byteLength,bound.bytes);data.fill(bound.id)},
    deleteSync(){queued--},deleteBuffer(){},flush(){}
  }
  let queue,alarm
  try{
    await new Promise((resolve,reject)=>{
      alarm=setTimeout(()=>reject(Error('frame was lost')),3000)
      queue=halfFrames(gl,()=>{
        if(copies.length===3){resolve();return}
        queue.push(59,17)
        if(copies.length===2)setTimeout(()=>{
          const valid=queued===1&&buffers.length===2&&copies.length===2
          if(!valid)reject(Error('pending frame lost'))
          maps[0].ok()
        },35)
      },reject,()=>queue.push(59,17),undefined,pool)
      queue.push(59,17)
    })
    assert.deepEqual(seen,[[1,1],[2,2],[3,3]])
    assert.equal(queued,0)
    assert.equal(pitch,7)
    assert.equal(bound,null)
    assert.equal(copies[2],copies[0])
    assert.equal(buffers.length,2)
  }finally{
    clearTimeout(alarm)
    queue.reset()
    assert.ok(buffers.every(b=>b.retired))
  }
})

test('the compact display path transfers one 32-bit word per pixel and releases the padded surface',async t=>{
  constants(t)
  const {device,context,buffers,maps}=bridge()
  const frames=[]
  let retired=0,glBound,readType,alarm
  const pool=(width,height)=>displayPool(device,context,width,height,{
    send(command,source){
      const {bytesPerRow,buffer}=source
      const bytes=new Uint8Array(buffer.bytes)
      assert.equal(bytesPerRow,512)
      assert.equal(bytes.length,bytesPerRow*height)
      frames.push([bytes[3],bytes[bytesPerRow*(height-1)+width*4-1]])
      command.copyBufferToTexture(source,{texture:context.getCurrentTexture()},[width,height])
    },
    dispose(){retired++}
  })
  const gl={
    PIXEL_PACK_BUFFER:1,WAIT_FAILED:2,TIMEOUT_EXPIRED:3,PACK_ROW_LENGTH:9,UNSIGNED_BYTE:17,HALF_FLOAT:18,
    createBuffer(){return {}},
    bindBuffer(target,value){glBound=value},
    bufferData(target,length){glBound.length=length},
    getParameter(){return 0},pixelStorei(){},
    readPixels(x,y,w,h,mode,type){readType=type},
    fenceSync(){return {}},clientWaitSync(){return 0},
    getBufferSubData(target,offset,data){
      assert.ok(data instanceof Uint8Array)
      assert.equal(data.length,glBound.length)
      data.fill(182)
    },
    deleteSync(){},deleteBuffer(){},flush(){}
  }
  let queue
  try{
    await new Promise((resolve,reject)=>{
      alarm=setTimeout(()=>reject(Error('no compact display frame')),3000)
      queue=halfFrames(gl,resolve,reject,()=>{},undefined,pool)
      queue.push(81,27)
    })
    assert.equal(readType,gl.UNSIGNED_BYTE)
    assert.deepEqual(frames,[[182,182]])
    assert.equal(retired,0)
    queue.reset()
    maps[0].ok()
    assert.ok(buffers[0].retired)
    assert.equal(retired,1)
  }finally{
    clearTimeout(alarm)
    queue?.reset()
  }
})

test('the low byte preserves all eight bits across the extended display range',()=>{
  for(let i=0;i<=2047;i++){
    const words=[i,2047-i,i%1024]
    const bits=[8,8,4],high=words.map((x,k)=>Math.floor(x/bits[k]))
    const a=words[0]%8+(words[1]%8)*8+(words[2]%4)*64
    assert.ok(a>=0&&a<=255)
    const low=[a&7,(a>>3)&7,a>>6]
    assert.deepEqual(high.map((x,k)=>x*bits[k]+low[k]),words)
  }
})
