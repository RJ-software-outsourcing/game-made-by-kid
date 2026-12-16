import {materials as m} from './core.js'

// Keep one shader per common opaque surface on the main camera. A
// compile-time material lets the driver discard the code for glass,
// wood fibres, foam cavities, etc. before allocating fragment registers.
// The generic shader remains available for mixed faces and reflections.
const kinds=[m.clay,m.quartz,m.root,m.ceramic,m.foam,m.pipe,m.lava]
export const family=new Uint8Array(256)
for(const id of kinds)family[id]=id

export function faceFamily(pigment,indices,i){
  const a=family[pigment[4*indices[i]+3]]
  if(!a)return 0
  return a===family[pigment[4*indices[i+1]+3]]&&a===family[pigment[4*indices[i+2]+3]]?a:0
}

// A station mask is already in source order. Do not copy its index
// buffer or change the ordering of coincident fragments.
export function contiguous(pigment,indices){
  const groups=[]
  for(let i=0;i<indices.length;){
    const start=i,materialIndex=faceFamily(pigment,indices,i)
    i+=3
    while(i<indices.length&&faceFamily(pigment,indices,i)===materialIndex)i+=3
    groups.push({start,count:i-start,materialIndex})
  }
  return groups
}

export function finishes(solid,create){
  const bank=[solid]
  for(const id of kinds){
    const program=create({SOFTBOX:1,FINISH:id})
    program.defaultAttributeValues.visibility=[1,.18]
    program.defaultAttributeValues.bounce=[-1,-1,-1,-1]
    bank[id]=program
  }
  const programs=kinds.map(k=>bank[k])
  const drawn=[]
  let foam,full
  function bind(scene){
    foam=scene.getObjectByName('Filter foam')
    full=scene.getObjectByName('Hardscape')
  }
  function assign(mesh){
    if(!mesh.visible)return
    const g=mesh.geometry,index=g.index
    const groups=index.finishes
    if(!groups)return
    const {start,count}=g.drawRange
    drawn.push(mesh)
    for(const group of groups){
      if(group.start>=start+count)break
      if(group.start+group.count<=start)continue
      if(group.start<=start&&group.start+group.count>=start+count){
        mesh.material=bank[group.materialIndex]
        return
      }
      // When a span crosses a material boundary, Three clips each
      // intersecting group against the geometry's existing draw range.
      mesh.material=bank
      g.groups.push(group)
    }
  }
  function apply(pieces,pane){
    if(foam)foam.material=bank[m.foam]
    if(pane)assign(full)
    else for(const mesh of pieces)assign(mesh)
  }
  function restore(){
    if(foam)foam.material=solid
    for(const mesh of drawn){
      mesh.material=solid
      mesh.geometry.groups.length=0
    }
    drawn.length=0
  }
  return {programs,bind,apply,restore}
}
