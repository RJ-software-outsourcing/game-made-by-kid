import {anchors} from './anchors.js'
import {cmPerUnit,THREE,vec,rng,smooth,sat,min,max,mesh,terrain,materials as M} from './core.js'
import {plantMotion} from './flora.js'
import {guideLeaf} from './clearance.js'

// The plans and light fields use the same 30 x 20 x 20 survey grid.
// A 45 x 30 x 30 cm tank gives a 1.91 cm explorer 50% more clearance
// between rigid objects, without moving landmarks in the four photographs.
export {cmPerUnit}
export const suitScale=1/cmPerUnit

// The planting seen by a diver. Retain every occupied twig and thin whole
// plants at the roots. This changes the collision tree, wake, ray tracer,
// shadows and rendered triangles together. No per-fragment transparency.
export function sampleBeds(stems,shapes){
  const tags=new Uint32Array(stems.length)
  for(const g of shapes){
    const {pigment,params}=g.attributes
    for(let i=0;i<params.count;i++)tags[params.getZ(i)]|=1<<pigment.getW(i)
  }
  const selection=[]
  const rngSelect=rng(91514),grid=new Map()
  const key=(x,y,z)=>x+128*y+8192*z
  const portal=(p,x,z,r)=>1-smooth(r*.32,r,Math.hypot(p.x-x,p.z-z))
  for(const stem of stems){
    const {base,tip,perch,id,len,radius}=stem
    const m=tags[id]
    const fern=m&1<<M.blade,heart=m&1<<M.leaf,curl=m&1<<M.thallus,bryo=m&1<<M.moss
    const patch=stem.base.clone().lerp(tip,.28)
    // Leave broad channels from the dive point to the sand, from the
    // grotto to the white stones, and on both sides of the sponge filter.
    const path=max(
      (1-smooth(.62,2.58,Math.abs(patch.z+.819)))*smooth(-11.83,-8.2,patch.x)*smooth(8.6,5.81,patch.x),
      portal(patch,-3.39,3.88,3.1),portal(patch,-3.271,7.843,2.44),
      portal(patch,-2.289,-.765,3.623),portal(patch,6.48,3.031,2.742),
      portal(patch,9.57,4.659,2.877),portal(patch,7.439,-4.169,2.174),
      portal(patch,-5.844,-5.261,2.881),portal(patch,10.494,-3.455,2.039))
    const boundary=max(smooth(10.61,14.4,Math.abs(patch.x)),smooth(6.49,9.44,Math.abs(patch.z)))
    const density=(fern?.591:heart?.517:curl?.258:bryo?.282:len>2.76?.535:.325)
      *(.967+.218*boundary)*(1-.769*path)
    const scale=perch?1:sat(rngSelect(.462,.63)+.059*boundary-.087*path
      +(fern?.058:heart?.031:curl?-.03:0),.361,.723)
    const distance=(fern?.474:heart?.402:curl?.252:bryo?.129:.131)
      *(.926+1.26*path)*(1+.097*min(1,Math.abs(radius)))
    if(rngSelect()>density&&!perch)continue
    const x=Math.floor(2*patch.x),y=Math.floor(2*patch.y),z=Math.floor(2*patch.z)
    let allow=true
    for(let i=x-1;allow&&i<=x+1;i++)
    for(let j=y-1;allow&&j<=y+1;j++)
    for(let k=z-1;allow&&k<=z+1;k++){
      const list=grid.get(key(i,j,k))
      if(!list)continue
      for(const old of list){
        if(patch.distanceToSquared(old.patch)<(.5*(old.distance+distance))**2){allow=false;break}
      }
    }
    if(!allow&&!perch)continue
    const cell=key(x,y,z)
    if(!grid.has(cell))grid.set(cell,[])
    grid.get(cell).push({patch,distance})
    selection.push({stem,scale})
  }
  return selection
}

// Choose the same affine transform for every point on a shoot. Guide
// through narrow solid gaps only after this transform. The mapping of
// the stalk and its branches therefore stays continuous.
export function reshape(p,root,scale,offset){
  p.sub(root).multiplyScalar(scale).add(root)
  if(offset)p.add(offset)
  // A long bent leaf may have been growing around a curved obstacle.
  // Moving its tip closer to its root must not push it inside the foam.
  if(p.z< -4.72&&p.x>1.276||p.x>9.291&&p.z>3.557||
     p.x< -11.94&&p.y>12&&p.z>5.816) guideLeaf(p,root)
  return p
}
function seedling(s,scale){
  if(s.perch)return s
  const offset=anchors[s.id],root=s.base
  const base=root.clone(),tip=reshape(s.tip.clone(),root,scale,offset)
  if(offset)base.add(offset)
  const axis=vec().subVectors(tip,base)
  const spine=s.spine?.map(v=>reshape(v.clone(),root,scale,offset))
  const lobes=s.lobes?.map(b=>{
    const p=reshape(vec(b.x,b.y,b.z),root,scale,offset)
    return {x:p.x,y:p.y,z:p.z,w:b.w,r:b.r*scale}
  })
  return {id:s.id,base,tip,axis,spine,lobes,len:axis.length(),radius:s.radius*scale,
    rigidity:s.rigidity*(1.137-.108*scale),contactRadius:0,frame:0,contact:null,
    bend:vec(),rate:vec(),force:vec()}
}
export function subset(g,scales,stems){
  const {position,pigment,params,normal}=g.attributes
  const n=position.count
  const table=new Int32Array(n)
  let count=0,faces=0
  for(let i=0;i<n;i++)table[i]=scales[params.getZ(i)]>0?count++:-1
  if(!count)return
  const src=g.index.array
  for(let i=0;i<src.length;i+=3)if(table[src[i]]>=0)faces+=3
  const index=new (count<65536?Uint16Array:Uint32Array)(faces)
  const p=vec(),out=new THREE.BufferGeometry()
  let k=0
  for(let i=0;i<src.length;i+=3)if(table[src[i]]>=0){
    index[k++]=table[src[i]];index[k++]=table[src[i+1]];index[k++]=table[src[i+2]]
  }
  out.setIndex(new THREE.BufferAttribute(index,1))
  const alt=g.userData.secondary
  if(alt){
    const reduced=new index.constructor(alt.length)
    let n=0
    for(let i=0;i<alt.length;i+=3)if(table[alt[i]]>=0){
      reduced[n++]=table[alt[i]];reduced[n++]=table[alt[i+1]];reduced[n++]=table[alt[i+2]]
    }
    out.userData.secondary=reduced.slice(0,n)
  }
  for(const [name,a] of Object.entries({position,pigment,params,normal})){
    const q=a.itemSize,buffer=new a.array.constructor(count*q)
    for(let i=0;i<n;i++){
      const j=table[i]
      if(j<0)continue
      if(a===position){
        p.fromBufferAttribute(a,i)
        const id=params.getZ(i)
        if(scales[id]!==1)reshape(p,stems[id].base,scales[id],anchors[id])
        p.toArray(buffer,j*q)
      }else for(let b=0;b<q;b++)buffer[j*q+b]=a.array[i*q+b]
    }
    out.setAttribute(name,new THREE.BufferAttribute(buffer,q,a.normalized))
  }
  out.computeBoundingBox()
  out.computeBoundingSphere()
  out.boundingSphere.radius+=1.7
  return out
}
export function sparseMotion(world,fx,stems,scales){
  const active=[],byID=new Array(stems.length)
  for(const stem of stems)if(scales[stem.id]){
    const p=seedling(stem,scales[stem.id])
    byID[p.id]=p
    active.push(p)
  }
  return plantMotion(world,fx,active,[],byID)
}
export function openCanopy(scene,world,fx,dense){
  const {plants,shapes}=dense
  const accepted=sampleBeds(plants,shapes)
  const scales=new Float64Array(plants.length),byID=new Array(plants.length)
  const active=[],fronds=[]
  for(const {stem,scale} of accepted){
    const p=seedling(stem,scale)
    scales[p.id]=scale
    byID[p.id]=p
    active.push(p)
  }
  for(const g of shapes){
    const sub=subset(g,scales,plants)
    if(sub){fronds.push(sub);mesh(scene,sub,fx.plant)}
  }
  const sparse=plantMotion(world,fx,active,fronds,byID)
  dense.activate()
  return sparse
}

export function plantings(fx,dense,sparse,lighting){
  let active=dense
  function choose(interior){
    const next=interior?sparse:dense
    if(active===next)return
    active=next
    active.activate()
    fx.selectOpen(interior)
    lighting?.(interior)
  }
  function clearSight(view,dt){
    choose(view.mode!=='tank')
    return active.clearSight(view,dt)
  }
  return {
    dense,sparse,choose,clearSight,
    get shapes(){return active.shapes},get plants(){return active.plants},
    get active(){return active.active},get byID(){return active.byID},
    update(dt,t,diver,animals){return active.update(dt,t,diver,animals)}
  }
}
