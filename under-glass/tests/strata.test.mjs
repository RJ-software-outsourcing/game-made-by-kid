import {test} from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {readFileSync} from 'node:fs'
import {THREE,vec} from '../src/core.js'
import {Habitat} from '../src/habitat.js'
import {Diver} from '../src/diver.js'
import {Colony,shellPose} from '../src/colony.js'
import {readStrata,grainHash} from '../src/strata.js'
import {grainBeds} from '../src/landscape.js'
import {indexGrains,grainCover} from '../src/tarsi.js'

const bytes=gunzipSync(readFileSync(new URL('../assets/strata.bin',import.meta.url)))
const field=readStrata(bytes)
const world=new Habitat()
const beds=new THREE.Scene()
const meshes=grainBeds(beds,world,new THREE.MeshBasicMaterial())
const grid=indexGrains(beds)
const incidents=[
  {id:35,p:[-14.21124,3.19187,-.2028],q:[.11161,-.57364,-.14494,.79842],
    gait:82.2931077,tail:[-14.48363,3.43476,-1.00866],mode:'settle'},
  {id:44,p:[-8.2333,4.19284,1.52304],q:[.25268,-.76526,.16034,.56994],
    gait:337.4385477,tail:[-8.0438,4.30595,.81959],mode:'graze'}
]

// Independent, double-sided distance to the rendered triangles. Count
// intersections with an oblique test ray to identify an embedded centre.
function clearance(part){
  const p=part.pos,ray=new THREE.Ray(p,vec(.173,.983,.166).normalize())
  const tr=new THREE.Triangle(),sample=vec()
  let gap=Infinity
  for(const set of grid.cells.values())for(const s of set){
    if(s.p.distanceToSquared(p)>(s.bound+part.radius+.08)**2)continue
    const geometry=s.pile.fine,index=geometry.index.array
    const pos=geometry.attributes.position
    let hits=0
    for(let k=0;k<index.length;k+=3){
      tr.a.fromBufferAttribute(pos,index[k]).applyMatrix4(s.transform)
      tr.b.fromBufferAttribute(pos,index[k+1]).applyMatrix4(s.transform)
      tr.c.fromBufferAttribute(pos,index[k+2]).applyMatrix4(s.transform)
      tr.closestPointToPoint(p,sample)
      gap=Math.min(gap,sample.distanceTo(p)-part.radius)
      if(ray.intersectTriangle(tr.a,tr.b,tr.c,false,sample))hits++
    }
    if(hits%2)return -part.radius
  }
  return gap
}

test('bed samples match the rendered transformation set and a truncated field cannot replace it',()=>{
  assert.equal(field.key,grainHash(meshes))
  assert.throws(()=>readStrata(bytes.subarray(0,bytes.length-1)))
  const saved=meshes[0].instanceMatrix.array[3]
  meshes[0].instanceMatrix.array[3]=19
  assert.notEqual(field.key,grainHash(meshes))
  meshes[0].instanceMatrix.array[3]=saved
  for(const x of [-15,-14.6,0,14.96,15])for(const z of [-10,0,9,10]){
    let previous=-1
    for(const r of [.01,.017,.05,.092,.141,.25]){
      const n=vec(0,1,0)
      const h=field.sample(x,z,r,n)
      assert.ok(h>=previous-1e-5&&h<1.42)
      assert.ok(n.y>0&&Math.abs(n.lengthSq()-1)<1e-6)
      previous=h
    }
  }
})

test('replay two grazing poses with embedded tails and verify every section against the independent fine mesh',()=>{
  const colony=new Colony(world,new Diver(world))
  world.strata=field
  try{
    for(const sample of incidents){
      const a=colony.animals[sample.id]
      a.mode=sample.mode;a.gait=sample.gait;a.curl=0
      a.p.fromArray(sample.p)
      a.q.fromArray(sample.q).normalize()
      shellPose(a)
      const tail=a.shell[0]
      assert.ok(tail.pos.distanceTo(vec(...sample.tail))<.0001)
      assert.ok(clearance(tail)<-.02)
      assert.ok(colony.resolve(a))
      assert.ok(a.p.distanceTo(vec(...sample.p))<.17)
      for(const part of a.shell)assert.ok(clearance(part)>=0,'embedded segment '+a.id+' at '+part.x)
    }
  }finally{world.strata=null}
})

test('a short camera segment responds to an isolated rotated grain and remains clear above the bank',()=>{
  const p=vec(-7.9166,4.2807,.8178)
  assert.equal(grainCover(grid,p.clone().addScalar(.4),p.clone().addScalar(-.4),.056),1)
  assert.equal(grainCover(grid,vec(-8.3,9,.6),vec(-7.8,9,.83),.056),0)
})
