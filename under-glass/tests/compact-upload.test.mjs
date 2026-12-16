import {test} from 'node:test'
import assert from 'node:assert/strict'
import {THREE,vec,rng} from '../src/core.js'
import {packRelief} from '../src/relief-upload.js'
import {leafLights,lightLimit} from '../src/leaf-lights.js'
import {interleaveLeaves} from '../src/leaf-upload.js'

test('the compact canopy table restores all six light bytes, including overflow samples',()=>{
  const full=65536+137
  assert.equal(leafLights(0),null)
  assert.equal(leafLights(lightLimit+1),null)
  const table=leafLights(full)
  const packed=[]
  for(let start=0;start<2;start++){
    const n=start?684:65536
    const g=new THREE.BufferGeometry()
    const light=new Uint8Array(n*2),pigment=new Uint8Array(n*4),bounce=new Uint8Array(n*4)
    for(let i=0;i<n;i++){
      const key=i+(start?full-n:0)
      light[i*2]=key
      light[i*2+1]=key>>8
      bounce[i*4]=key>>16
      bounce[i*4+1]=178
      bounce[i*4+2]=97
      bounce[i*4+3]=125
      pigment[i*4+3]=i%2?29:10
    }
    for(const [name,buffer,d] of [
      ['position',new Int16Array(n*3),3],['params',new Int16Array(n*4),4],
      ['normal',new Int8Array(n*3),3],['pigment',pigment,4],
      ['visibility',light.slice(),2],['bounce',bounce.slice(),4]
    ])g.setAttribute(name,new THREE.BufferAttribute(buffer,d))
    interleaveLeaves(g,true,table)
    assert.equal(g.attributes.bounce,undefined)
    packed.push({a:g.attributes,n,light,bounce})
  }
  const {data,width,height}=table.finish().image
  assert.equal(width,1024)
  assert.equal(height,Math.ceil(full/512))
  for(const {a,n,light,bounce} of packed){
    const film=a.coating.array
    for(let i=0;i<n;i++){
      const tag=a.pigment.getW(i)
      assert.equal(tag%32,i%2?29:10)
      const id=film[i*4+2]+film[i*4+3]*256+((tag>>5)-1)*65536
      for(let k=0;k<4;k++)assert.equal(data[8*id+k],bounce[4*i+k])
      for(let k=0;k<2;k++)assert.equal(data[8*id+4+k],light[2*i+k])
    }
  }
})

test('hardscape upload keeps the contact surface and bounds channel and normal error',()=>{
  const n=18000,g=new THREE.BufferGeometry(),s=rng(84)
  const p=new Float32Array(3*n),q=new Float32Array(4*n),normal=new Int16Array(3*n)
  const v=vec()
  for(let i=0;i<n;i++){
    v.set(s(-1,1),s(-1,1),s(-1,1)).normalize()
    if(i<6)v.setScalar(0).setComponent(i>>1,i%2?-1:1)
    v.multiplyScalar(32767).round().toArray(normal,i*3)
    q.set([s(-1.001,19.312),s(-1,6.78),s(-1.25,1.25),i%6],i*4)
  }
  g.setAttribute('normal',new THREE.BufferAttribute(normal,3,true))
  g.setAttribute('position',new THREE.BufferAttribute(p,3))
  g.setAttribute('params',new THREE.BufferAttribute(q,4))
  const invalid=g.clone()
  invalid.attributes.params.array[4]=24
  assert.equal(packRelief(invalid),false)
  assert.ok(invalid.attributes.params.array instanceof Float32Array)
  assert.equal(packRelief(g,false),true)
  assert.equal(g.attributes.position.array,p)
  const {params:a,normal:oct}=g.attributes
  assert.equal(oct.itemSize,2)
  const reference=vec()
  for(let i=0;i<n;i++){
    assert.ok(Math.abs((a.getX(i)-3456)/3072-q[i*4])<.000163)
    assert.ok(Math.abs((a.getY(i)-9216)/8192-q[i*4+1])<.000062)
    assert.ok(Math.abs((a.getZ(i)-32768)/24576-q[i*4+2])<.000021)
    assert.equal(a.getW(i)-1024,i%6)
    const x=oct.getX(i),y=oct.getY(i),z=1-Math.abs(x)-Math.abs(y)
    const t=Math.max(0,-z)
    v.set(x+(x<0?t:-t),y+(y<0?t:-t),z).normalize()
    assert.ok(v.distanceTo(reference.fromArray(normal,i*3).normalize())<.000067)
  }
})
