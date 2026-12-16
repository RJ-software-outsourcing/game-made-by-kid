import test from 'node:test'
import assert from 'node:assert/strict'
import {THREE,rng,vec} from '../src/core.js'
import {footGrid,partition,hardscapeRay} from '../src/foot-grid.js'
import {packTank,readMesh} from '../src/plant-transfer.js'

function sample(){
  const g=new THREE.BufferGeometry(),indices=[],positions=[]
  const r=rng(1771)
  for(let i=0;i<1337;i++){
    const x=i<610?-.57:r(-5,6),y=i<610?3.121:r(1,6),z=i<610?2.491:r(-7,1)
    for(let j=0;j<3;j++){
      indices.push(indices.length)
      positions.push(x+r(.001,.09),y+r(.001,.07),z+r(.005,.079))
    }
  }
  g.setIndex(indices)
  g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3))
  return g
}

test('footing index survives transfer, long triangle runs and rolling contact stamps',()=>{
  const g=sample()
  g.userData.foothold=footGrid(g)
  const packed=packTank([g])
  const before=g.userData.foothold.byteLength
  // A repeated run longer than one byte is split, never truncated.
  const cells=g.userData.foothold
  assert.ok(cells.subarray(cells[7]).some(row=>(row&255)===255))
  const copy=readMesh(structuredClone(packed.data,{transfer:packed.buffers})[0])
  assert.equal(g.userData.foothold.byteLength,0)
  assert.equal(copy.userData.foothold.byteLength,before)
  const visit=partition(copy)
  const r=rng(521),p=vec(),a=vec()
  const xyz=copy.attributes.position
  const rows=[]
  const cell=(v)=>Math.floor(v*3)
  for(let i=0;i<xyz.count;i+=3){
    const b=new THREE.Box3()
    for(let j=i;j<i+3;j++)b.expandByPoint(a.fromBufferAttribute(xyz,j).multiplyScalar(3).floor())
    rows.push(b)
  }
  for(let k=0;k<525;k++){
    if(k%13===0||k>=509)p.set(-.54,3.127,2.498)
    else p.set(r(-7,7),r(-1,7),r(-8,2))
    const radius=r(.04,.99),seen=new Set()
    visit(p,radius,(a,b,c)=>{
      assert.equal(b,a+1)
      assert.equal(c,a+2)
      assert.ok(!seen.has(a))
      seen.add(a)
    })
    const box=new THREE.Box3()
    for(const s of [-radius,radius])box.expandByPoint(vec(cell(p.x+s),cell(p.y+s),cell(p.z+s)))
    for(let i=0;i<rows.length;i++)assert.equal(seen.has(3*i),box.intersectsBox(rows[i]))
  }
})

test('camera rays agree with double-sided triangle hits across occupied and empty cells',()=>{
  const r=rng(4888),g=sample(),ray=new THREE.Ray()
  const positions=g.attributes.position
  const a=vec(),b=vec(),c=vec(),out=vec()
  const hit=hardscapeRay(g)
  let positives=0
  for(let k=0;k<280;k++){
    const i=Math.floor(r(0,positions.count/3))*3
    a.fromBufferAttribute(positions,i)
    b.fromBufferAttribute(positions,i+1)
    c.fromBufferAttribute(positions,i+2)
    if(k<6)ray.direction.set(0,0,0).setComponent(k%3,k<3?1:-1)
    else ray.direction.set(r(-1,1),r(-1,1),r(-1,1)).normalize()
    ray.origin.copy(a).add(b).add(c).multiplyScalar(1/3)
      .addScaledVector(ray.direction,-r(.061,6.81))
    const reach=r(2.7,9.83)
    let nearest=reach
    for(let j=0;j<positions.count;j+=3){
      a.fromBufferAttribute(positions,j)
      b.fromBufferAttribute(positions,j+1)
      c.fromBufferAttribute(positions,j+2)
      if(ray.intersectTriangle(a,b,c,false,out))nearest=Math.min(nearest,out.distanceTo(ray.origin))
    }
    if(nearest<reach)positives++
    const actual=hit(ray.origin,ray.direction,reach)
    assert.ok(Math.abs(nearest-actual)<1e-6,nearest+' != '+actual)
  }
  assert.ok(positives>140)
  assert.equal(hit(vec(),vec(),0),0)
  assert.equal(hit(vec(),vec(),1),1)
})

test('the lens stops on the actual outer bark, including the two blocked grazing shots',async()=>{
  const {tankGeometry}=await import('../src/landscape.js')
  const {Habitat}=await import('../src/habitat.js')
  const g=tankGeometry(false)[0]
  const hit=hardscapeRay(g),world=new Habitat()
  for(const [origin,point] of [
    [[-8.312,7.936,-5.879],[-8.533,4.911,-5.431]],
    [[-10.058,6.672,-4.077],[-12.141,5.729,-5.494]]
  ]){
    const from=vec(...origin),target=vec(...point)
    const axis=target.clone().sub(from).normalize()
    assert.ok(world.distance(from)>.045)
    const d=hit(from,axis,.28)
    assert.ok(d<.099&&d>.026)
    const reverse=axis.clone().negate(),arm=from.distanceTo(target)
    const clipped=hit(target,reverse,arm+.1)-.109
    assert.ok(clipped<arm-.1&&clipped>1.9)
    assert.equal(hit(target,reverse,clipped),clipped)
  }
})
