import test from 'node:test'
import assert from 'node:assert/strict'
import {THREE} from '../src/core.js'
import {marks} from '../src/leaf-marks.js'

function packet(parts,seed=0){
  const n=parts.reduce((sum,[,size])=>sum+size,0)
  const g=new THREE.BufferGeometry()
  const data=new Int16Array(n*4),uv=new Uint16Array(n*2),colour=new Uint8Array(n*4)
  let i=0
  for(const [id,k] of parts){
    for(let end=i+k;i<end;i++){
      const j=i+seed
      data[i*4+3]=id
      uv[i*2]=j&65535
      uv[i*2+1]=(j*7+50033)&65535
      colour.set([j&255,(j>>8)&255,182,((j&7)<<5)|29],i*4)
    }
  }
  g.setAttribute('shoot',new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(data,4),1,3))
  g.setAttribute('params',new THREE.BufferAttribute(uv,2))
  g.setAttribute('pigment',new THREE.BufferAttribute(colour,4))
  return {g,uv:uv.slice(),colour:colour.slice(),data}
}

function verify(texture,springs,samples){
  const atlas=texture.image.data
  assert.equal(texture.image.width,2048)
  let n=0,mismatch=0
  for(const {g,uv,colour,data} of samples){
    const address=g.attributes.params.array
    assert.equal(g.attributes.pigment,undefined)
    for(let k=0;k<address.length;k+=2){
      const stem=data[2*k+3],page=springs.image.data[4*stem+3]
      const c=(page+address[k])*4,u=(page+address[k+1])*4
      const a=atlas[u]+256*atlas[u+1],b=atlas[u+2]+256*atlas[u+3]
      if(a!==uv[k]||b!==uv[k+1])mismatch++
      for(let j=0;j<4;j++)if(atlas[c+j]!==colour[2*k+j])mismatch++
      n++
    }
  }
  assert.ok(n>0)
  assert.equal(mismatch,0)
}

test('the packed leaf pages keep appended close-focus leaflets and their original stems on the same page',()=>{
  const displacement=new Float32Array(128*256*4).fill(.25)
  const springs={image:{data:displacement}}
  const palette=marks(springs)
  const a=packet([[7,11683],[32767,2457],[3,19541],[32767,9643]])
  const b=packet([[5,29832],[84,18757]],127)
  palette.add(a.g)
  palette.add(b.g)
  const t=palette.finish()
  verify(t,springs,[a,b])
  assert.ok(displacement[3*4+3]>displacement[32767*4+3])
  for(let i=0;i<displacement.length;i++)if((i&3)!==3)assert.equal(displacement[i],.25)
})

test('colours and parametric coordinates share repeated words without sharing active springs',()=>{
  const springs={image:{data:new Float32Array(256*4)}},palette=marks(springs)
  const samples=Array.from({length:48},(_,i)=>packet([[i,1000]]))
  for(const {g} of samples)palette.add(g)
  const t=palette.finish()
  assert.equal(t.image.height,1)
  verify(t,springs,samples)
})
