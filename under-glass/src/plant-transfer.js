import {THREE,vec} from './core.js'

// The worker and main thread exchange only data, with transferable buffers.
// Positions for contact tests stay in double precision even when rendered
// leaves use half-word geometry. The spring tree is built only on the main
// thread and points at the same stems as the two lighting arrangements.
export function recordShoots(stems){
  const size=stems.reduce((n,s)=>n+11+3*(s.spine?.length||0)+5*(s.lobes?.length||0),0)
  const data=new Float64Array(size)
  let i=0
  for(const s of stems){
    s.base.toArray(data,i);s.tip.toArray(data,i+3)
    i+=6
    data[i++]=s.radius
    data[i++]=s.rigidity
    data[i++]=s.perch?1:0
    data[i++]=s.spine?.length??-1
    data[i++]=s.lobes?.length??-1
    if(s.spine)for(const v of s.spine){v.toArray(data,i);i+=3}
    if(s.lobes)for(const p of s.lobes){
      data[i++]=p.x;data[i++]=p.y;data[i++]=p.z
      data[i++]=p.w;data[i++]=p.r
    }
  }
  return data
}

export function readShoots(data){
  const plants=[]
  let i=0
  while(i<data.length){
    const base=vec().fromArray(data,i),tip=vec().fromArray(data,i+3)
    const axis=tip.clone().sub(base)
    i+=6
    const radius=data[i++],rigidity=data[i++],perch=data[i++]
    const track=data[i++],n=data[i++]
    const spine=track<0?null:[],lobes=n<0?null:[]
    for(let j=0;j<track;j++){spine.push(vec().fromArray(data,i));i+=3}
    for(let j=0;j<n;j++)lobes.push({x:data[i++],y:data[i++],z:data[i++],w:data[i++],r:data[i++]})
    const stem={base,tip,axis,len:axis.length(),radius,rigidity,spine,lobes,contactRadius:0,
      bend:vec(),rate:vec(),force:vec(),id:plants.length,frame:0,contact:null}
    if(perch)stem.perch=true
    plants.push(stem)
  }
  if(i!==data.length)throw Error('Short spring buffer')
  return plants
}

export function readMesh(packet){
  const {index,attributes,bounds,sphere,samples}=packet
  const g=new THREE.BufferGeometry()
  g.setIndex(new THREE.BufferAttribute(index,1))
  for(const [key,values,size,normalize] of attributes)g.setAttribute(key,new THREE.BufferAttribute(values,size,normalize))
  if(bounds)g.boundingBox=new THREE.Box3(vec().fromArray(bounds),vec().fromArray(bounds,3))
  if(sphere)g.boundingSphere=new THREE.Sphere(vec().fromArray(sphere),sphere[3])
  if(samples)g.userData.samples=samples
  if(packet.secondary)g.userData.secondary=packet.secondary
  if(packet.foothold)g.userData.foothold=packet.foothold
  return g
}

function transferList(){
  const owned=new Set()
  function claim(array){
    if(array)owned.add(array.buffer)
    return array
  }
  function pack(g,aux){
    const attributes=Object.entries(g.attributes).map(([key,a])=>[key,claim(a.array),a.itemSize,a.normalized])
    const bounds=g.boundingBox?[...g.boundingBox.min.toArray(),...g.boundingBox.max.toArray()]:null
    const sphere=g.boundingSphere?[...g.boundingSphere.center.toArray(),g.boundingSphere.radius]:null
    return {index:claim(g.index.array),attributes,bounds,sphere,aux:claim(aux),samples:claim(g.userData.samples)}
  }
  return {owned,pack,claim}
}
export function packTank(shapes){
  const {owned,pack,claim}=transferList()
  const data=shapes.map(g=>({...pack(g),secondary:claim(g.userData.secondary),foothold:claim(g.userData.foothold)}))
  return {data,buffers:[...owned]}
}

export function packBeds(planting,offset,compact,source=0){
  const {owned,pack,claim}=transferList()
  function packet(bed){
    return {samples:claim(bed.chart.samples),groups:bed.grouped.map(b=>b.geom.index?pack(b.geom,b.aux):null)}
  }
  const data={
    offset,compact,source,stems:claim(recordShoots(planting.dense.plants)),
    dense:packet(planting.dense),sparse:packet(planting.sparse),
    perches:planting.feedingSites.shapes.map(g=>pack(g))
  }
  return {data,buffers:[...owned]}
}
