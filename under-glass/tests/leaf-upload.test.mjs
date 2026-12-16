import {test} from 'node:test'
import assert from 'node:assert/strict'
import {THREE,vec,rng} from '../src/core.js'
import {interleaveLeaves} from '../src/leaf-upload.js'
import {packFronds} from '../src/leaf-buffer.js'

test('compact leaf upload preserves plant IDs, motion, normals and light',()=>{
  const random=rng(1873),n=24000
  const g=new THREE.BufferGeometry()
  const norm=new Int16Array(n*3),uv=new Float32Array(n*4),ps=new Float32Array(n*3)
  const v=vec(),w=vec()
  for(let i=0;i<n;i++){
    v.set(random(-1,1),random(-1,1),random(-1,1)).normalize()
    if(i<6)v.setScalar(0).setComponent(i>>1,i%2?1:-1)
    v.multiplyScalar(32767).toArray(norm,i*3)
    ps.set([random(-15,15),random(.3,19.6),random(-10,10)],i*3)
    uv.set([random(-8.9,10.1),random(),Math.floor(random(0,32764)),random()],4*i)
  }
  g.setAttribute('position',new THREE.BufferAttribute(ps,3))
  g.setAttribute('normal',new THREE.BufferAttribute(norm,3,true))
  g.setAttribute('params',new THREE.BufferAttribute(uv,4))
  const vis=Uint8Array.from({length:n*2},()=>random(0,256))
  g.setAttribute('visibility',new THREE.BufferAttribute(vis,2,true))
  packFronds(g,true,false)
  const {position:q,normal:source,params:raw}=g.attributes
  const tight=g.clone()
  interleaveLeaves(tight,true)
  interleaveLeaves(g,false)
  const {position,shoot,params,coating}=g.attributes
  assert.deepEqual(tight.attributes.position.data.array,position.data.array)
  assert.deepEqual(tight.attributes.params.array,params.array)
  assert.deepEqual(tight.attributes.coating.array,coating.array)
  assert.equal(tight.attributes.position.data,tight.attributes.shoot.data)
  assert.equal(position.data,shoot.data)
  for(let i=0;i<n;i++){
    assert.equal(position.getX(i),q.getX(i))
    assert.equal(position.getY(i),q.getY(i))
    assert.equal(position.getZ(i),q.getZ(i))
    assert.equal(shoot.getX(i),uv[i*4+2])
    const a=params.getX(i),b=params.getY(i)
    const u=((a%64)+(b%64)*64-2048)/192
    assert.ok(Math.abs(u-raw.getX(i)/2048)<=.5/192+1e-6)
    assert.ok(Math.abs((a>>6)/1023-raw.getY(i)/32767)<=.5/1023+1e-6)
    assert.ok(Math.abs((b>>6)/1023-raw.getW(i)/32767)<=.5/1023+1e-6)
    assert.equal(coating.getZ(i),vis[i*2])
    assert.equal(coating.getW(i),vis[i*2+1])
    const x=(coating.getX(i)-128)/127,y=(coating.getY(i)-128)/127
    const z=1-Math.abs(x)-Math.abs(y),t=Math.max(0,-z)
    v.set(x+(x<0?t:-t),y+(y<0?t:-t),z).normalize()
    w.fromBufferAttribute(source,i)
    assert.ok(v.angleTo(w)<.017)
  }
})
