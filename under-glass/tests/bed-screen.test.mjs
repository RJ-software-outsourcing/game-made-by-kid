import test from 'node:test'
import assert from 'node:assert/strict'
import {THREE,vec,rng,terrain} from '../src/core.js'
import {bedScreen,stoneBounds} from '../src/bed-screen.js'
import {pebbleSurface} from '../src/shape.js'
import {subdivide} from '../src/grain-lod.js'

const grid={getY(i){
  return Math.fround(terrain((2*(i%119)/118-1)*14.788,(1-2*Math.floor(i/119)/78)*9.788)-.088)
}}
const sight=bedScreen(grid)
const camera=new THREE.PerspectiveCamera(77,1.8,.03,160)
test('the bed must cover the eye and the entire near plane before occlusion is safe',()=>{
  camera.position.set(0,12,0)
  assert.ok(sight.clear(camera))
  for(const p of [[14.76,16,0],[0,2.4,-9.77],[0,.45,0],[15,1,10]]){
    camera.position.set(...p)
    assert.ok(!sight.clear(camera))
  }
})

function surface(x,z){
  if(Math.abs(x)>14.788||Math.abs(z)>9.788)return -Infinity
  const col=(x+14.788)*118/29.576,row=(9.788-z)*78/19.576
  const i=Math.min(117,Math.floor(col)),j=Math.min(77,Math.floor(row))
  const a=i+119*j,u=col-i,v=row-j
  const h=grid.getY
  return (u+v<=1)?
    h(a)*(1-u-v)+u*h(a+1)+v*h(a+119):
    h(a+120)*(u+v-1)+(1-u)*h(a+119)+(1-v)*h(a+1)
}
test('every corner behind a projected occluder has to be below the real triangulated surface',()=>{
  const r=rng(258770),p=vec(),s=vec(),q=vec(),v=vec()
  let n=0
  for(let i=0;i<6000;i++){
    const eye=camera.position
    eye.set(r(-14.66,14.66),r(2,19.4),r(-9.66,9.66))
    if(!sight.clear(camera))continue
    p.set(r(-15,15),r(.03,5.9),r(-10,10))
    if(i%3===0)p.x=i&1?14.843:-14.939
    if(i%3===1)p.z=i&1?9.796:-9.922
    s.set(r(.02,.43),r(.02,.31),r(.02,.43))
    if(!sight.hidden(eye,p,s.x,s.y,s.z))continue
    n++
    for(let k=0;k<8;k++){
      q.set(p.x+(k&1?s.x:-s.x),p.y+(k&2?s.y:-s.y),p.z+(k&4?s.z:-s.z))
      // Locate the footprint crossing independently for each ray.
      let l=0,h=1
      for(let j=0;j<20;j++){
        const t=(l+h)/2
        v.lerpVectors(eye,q,t)
        if(Math.abs(v.x)<14.788&&Math.abs(v.z)<9.788)l=t
        else h=t
      }
      // A steep bank may hide a grain even though the very last
      // sliver of the ray has already come back above it.
      let found=false
      for(let t=l;t>0;t-=.003){
        v.lerpVectors(eye,q,t)
        if(v.y<surface(v.x,v.z)){found=true;break}
      }
      assert.ok(found,JSON.stringify([i,k,p,s,eye,q]))
    }
  }
  assert.ok(n>1800,n)
})
test('bounds still enclose polished grains after arbitrary shear, scale and rotation',()=>{
  const r=rng(3434),p=vec(),v=vec()
  const g=pebbleSurface(2,.89,new THREE.Euler()),fine=subdivide(g)
  for(let i=0;i<157;i++){
    const m=new THREE.Matrix4()
    m.makeRotationFromEuler(new THREE.Euler(r(-2,2),r(-2,2),r(-2,2)))
    m.scale(v.set(r(.012,.38),r(.025,.43),r(.026,.32)))
    m.elements[1]+=r(-.73,.63)
    m.elements[9]+=r(-.42,.51)
    const size=stoneBounds(g,fine,m.elements)
    for(const mesh of [g,fine]){
      const a=mesh.attributes.position
      for(let k=0;k<a.count;k++){
        p.fromBufferAttribute(a,k).applyMatrix4(m)
        assert.ok(Math.abs(p.x)<size[0]&&Math.abs(p.y)<size[1]&&Math.abs(p.z)<size[2])
      }
    }
  }
})
