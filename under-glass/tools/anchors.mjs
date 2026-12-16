// Replant the shortened underwater shoots against the actual triangles.
// The coarse contact fields guide motion. Here a root can fall BETWEEN
// the physical proxy and the surface of an individual piece of gravel.
import {readFileSync,writeFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {THREE,vec,terrain,materials as M} from '../src/core.js'
import {rootOnSponge} from '../src/clearance.js'
import {Habitat} from '../src/habitat.js'
import {buildPlants} from '../src/flora.js'
import {buildTank} from '../src/landscape.js'
import {sampleBeds,reshape} from '../src/space.js'
import {partition} from '../src/foot-grid.js'

const check=process.argv.includes('--check')
const offsets=check?(await import('../src/anchors.js')).anchors:[]
const scene=new THREE.Scene(),world=new Habitat()
const material=new THREE.MeshBasicMaterial()
const fx={secondary:true,solid:material,plant:material,aggregate:material,clear:material}
const [decor]=buildTank(scene,world,fx)
const {plants,shapes}=buildPlants(new THREE.Scene(),world,fx)
const entries=sampleBeds(plants,shapes)
const byID=[]
for(const row of entries){
  byID[row.stem.id]=row
  row.anchor=vec()
  row.count=0
  row.dist=Infinity
}
// Sample the first ring of each shoot. These are the fixed vertices
// at the bottom of the local bend envelope, not necessarily the pivot.
const p=vec()
for(const g of shapes){
  const {position,params}=g.attributes
  for(let i=0;i<params.count;i++){
    if(params.getW(i)>1e-5)continue
    const row=byID[params.getZ(i)]
    if(!row||row.stem.perch)continue
    const {base}=row.stem
    reshape(p.fromBufferAttribute(position,i),base,row.scale)
    const dist=p.distanceTo(base)
    if(offsets[row.stem.id])p.add(offsets[row.stem.id])
    if(dist+.12<row.dist){row.count=0;row.anchor.set(0,0,0)}
    row.dist=Math.min(dist,row.dist)
    if(dist<=row.dist+.047){
      row.anchor.add(p)
      row.count++
    }
  }
}
const near=partition(decor)
const tri=new THREE.Triangle(),point=vec(),normal=vec(),delta=vec()
const {min,max,sqrt,abs}=Math
const grains=[]
for(const o of scene.children)if(o.isInstancedMesh){
  const {geometry}=o
  if(!geometry.boundingSphere)geometry.computeBoundingSphere()
  for(let i=0;i<o.count;i++){
    const matrix=new THREE.Matrix4()
    o.getMatrixAt(i,matrix)
    grains.push({matrix,geometry,sphere:geometry.boundingSphere.clone().applyMatrix4(matrix)})
  }
}
const grainsAt=new Map(),key=(x,z)=>x*100+z
for(const grain of grains){
  const {center:c,radius:r}=grain.sphere
  for(let x=Math.floor(c.x-r);x<=Math.floor(c.x+r);x++)
  for(let z=Math.floor(c.z-r);z<=Math.floor(c.z+r);z++){
    const id=key(x,z)
    if(!grainsAt.has(id))grainsAt.set(id,[])
    grainsAt.get(id).push(grain)
  }
}
let target,score,axis=vec(),closest=vec(),type
const pos=decor.attributes.position,tag=decor.attributes.pigment
function test(material){
  tri.closestPointToPoint(target,point)
  const d=point.distanceToSquared(target)
  if(d>=score)return
  tri.getNormal(normal)
  if(normal.lengthSq()<.99)return
  score=d
  closest.copy(point)
  axis.copy(normal)
  type=material
}
function solid(a,b,c){
  tri.a.fromBufferAttribute(pos,a)
  tri.b.fromBufferAttribute(pos,b)
  tri.c.fromBufferAttribute(pos,c)
  test(tag.getW(a))
}
function nearest(root,r){
  target=root;score=r*r;type=0
  near(root,r,solid)
  const x=Math.floor(root.x),z=Math.floor(root.z)
  for(let u=x-1;u<=x+1;u++)for(let v=z-1;v<=z+1;v++){
    const pile=grainsAt.get(key(u,v))
    if(!pile)continue
    for(const {geometry:g,sphere,matrix} of pile){
      if(sphere.center.distanceToSquared(root)>(sphere.radius+sqrt(score))**2)continue
      const p=g.attributes.position,index=g.index.array
      for(let j=0;j<index.length;j+=3){
        tri.a.fromBufferAttribute(p,index[j]).applyMatrix4(matrix)
        tri.b.fromBufferAttribute(p,index[j+1]).applyMatrix4(matrix)
        tri.c.fromBufferAttribute(p,index[j+2]).applyMatrix4(matrix)
        test(-1)
      }
    }
  }
  return type!==0
}
if(check){
  // Verify the exact selection used at runtime, including feeding stems
  // and the unrounded scales. Equal counts can still hide a swapped ID.
  const source=readFileSync(new URL('../assets/order.bin',import.meta.url))
  const {scales}=JSON.parse(gunzipSync(source))
  if(scales.length!==entries.length)throw Error('Dive shoot count out of date')
  for(let i=0;i<entries.length;i++){
    const {stem,scale}=entries[i]
    if(scales[i][0]!==stem.id||scales[i][1]!==scale)throw Error('Dive shoot out of date at '+i)
  }
  // Test the final, quantised transforms against both support descriptions.
  // A shader bend weight of zero keeps this first ring fixed in current.
  let unsupported=0,tested=0,settled=0
  for(const row of entries){
    const {stem,count}=row
    if(stem.perch){
      if(offsets[stem.id])throw Error('A feeding site moved')
      continue
    }
    tested++
    if(offsets[stem.id])settled++
    const a=count?row.anchor.divideScalar(count):stem.base
    const d=world.distance(a)
    if(rootOnSponge(stem.base)&&(offsets[stem.id]||world.surface!=='foam'||Math.abs(d)>.008))
      throw Error('Detached sponge root '+stem.id)
    if(d<=.038)continue
    if(!nearest(a,min(.525,max(.116,abs(d)+.077)))&&!nearest(a,1.51))throw Error('No support '+stem.id)
    const gap=delta.subVectors(a,closest).dot(axis)
    if(gap>.038){
      console.error('Exposed root',stem.id,d,gap)
      unsupported++
    }
  }
  if(unsupported||settled!==offsets.filter(Boolean).length)throw Error('Root contacts out of date')
  console.log({tested,settled,unsupported,perches:entries.length-tested,selected:scales.length})
}else{
  const shifts=[]
  let worst=0
  for(const row of entries){
    if(row.stem.perch)continue
    const {stem,count}=row
    const a=count?row.anchor.divideScalar(count):stem.base
    const d=world.distance(a),site=world.surface
    // The filter cap is deformable and is excluded from the static
    // triangle search. Keep its live root in the same material frame.
    if(rootOnSponge(stem.base)){
      if(site!=='foam'||Math.abs(d)>.008)throw Error('Missing support for the filter fern '+stem.id)
      continue
    }
    // Fully buried roots can be in the void between two surface
    // grains, under the ceramic lip or inside a fork of the wood.
    if(d<-.029&&site!=='wood'&&site!=='bed')continue
    if(site==='bed'&&a.y<terrain(a.x,a.z)-.087)continue
    if(!nearest(a,min(.525,max(.116,abs(d)+.077)))&&!nearest(a,1.51))throw Error('No support '+stem.id)
    const gap=delta.subVectors(a,closest).dot(axis)
    if(gap<-.002||gap<.004&&d<-.007)continue
    // A low relief scaly bark needs extra engagement. Leave the
    // upper plant and all the flexible attachments in the same frame.
    const embed=type===M.root?.037:type===M.ceramic?.026:.022
    delta.subVectors(closest,a).addScaledVector(axis,-embed)
    worst=max(worst,delta.length())
    shifts.push([stem.id,...delta.toArray().map(x=>Math.round(x*32768))])
  }
  const rows=shifts.map(v=>'  '+v.join(',')).join(',\n')
  writeFileSync(new URL('../src/anchors.js',import.meta.url),
    '// Rebuild with node tools/anchors.mjs after changing the hardscape or the dive planting.\n'+
    '// Each row is a retained shoot ID followed by its root translation in units of 1/32768.\n'+
    'import {vec} from "./core.js"\nconst rows=[\n'+rows+'\n]\n'+
    'export const anchors=[]\nfor(let i=0;i<rows.length;i+=4)anchors[rows[i]]=vec(rows[i+1]/32768,rows[i+2]/32768,rows[i+3]/32768)\n')
  console.log(shifts.length,'roots reseated. Maximum displacement',worst)
}
