import {release as afterUpload} from './storage.js'
import {packFronds} from './leaf-buffer.js'
import {THREE,vec,max,min,mesh} from './core.js'

export function visitStems(g,receive){
  const ids=g.attributes.params.array,indices=g.index.array
  const aux=g.userData.secondary
  let t=0,v=0,r=0
  while(v<ids.length/4){
    const first=v,start=t,offset=r,id=ids[v*4+2]
    while(v<ids.length/4&&ids[4*v+2]===id)v++
    while(t<indices.length&&indices[t]<v)t++
    if(aux)while(r<aux.length&&aux[r]<v)r++
    receive({g,id,first,count:v-first,start,length:t-start,offset,size:r-offset})
  }
}

// Keep leaves sharing a spring together. The original generation order
// alternates banks and spans several panes. Split the longest spatial
// axis at a vertex-weighted median, retaining every triangle and normal.
export function splitShoots(shapes,plants,emit){
  const spans=[]
  function measure(s){
    const stem=plants[s.id]
    s.mid=vec().lerpVectors(stem.base,stem.tip,.5)
    s.ordinal=spans.length
    spans.push(s)
  }
  for(const g of shapes)visitStems(g,measure)
  const bounds=new THREE.Box3(),extent=vec()
  function split(entries){
    bounds.makeEmpty()
    let total=0,indices=0,reduced=0
    for(const s of entries){
      bounds.expandByPoint(s.mid)
      total+=s.count
      indices+=s.length
      reduced+=s.size
    }
    bounds.getSize(extent)
    const extentMax=max(extent.x,extent.y,extent.z)
    if(entries.length>1&&(total>60600||total>25500&&extentMax>4.66)){
      const k=extentMax===extent.x?'x':extentMax===extent.y?'y':'z'
      entries.sort((a,b)=>a.mid[k]-b.mid[k])
      let count=0,cut=0
      while(count<total*.5&&cut<entries.length-1)count+=entries[cut++].count
      split(entries.slice(0,cut))
      split(entries.slice(cut))
      return
    }
    emit(entries,total,indices,reduced)
  }
  split(spans)
}
export function groupShoots(scene,material,vegetation,storage=null){
  const {shapes}=vegetation
  const plants=vegetation.byID||vegetation.plants
  const batches=[],source=shapes.slice()
  const old=scene.children.filter(o=>o.material===material)
  for(const o of old)scene.remove(o)
  shapes.length=0
  function emit(entries,total,indices,reduced){
    const geom=new THREE.BufferGeometry()
    for(const [name,source] of Object.entries(entries[0].g.attributes)){
      const dim=source.itemSize
      const buffer=new source.array.constructor(total*dim)
      let k=0
      for(const s of entries){
        buffer.set(s.g.attributes[name].array.subarray(s.first*dim,(s.first+s.count)*dim),k)
        k+=s.count*dim
      }
      geom.setAttribute(name,new THREE.BufferAttribute(buffer,dim,source.normalized))
    }
    const index = new Uint16Array(indices)
    const aux=reduced?new Uint16Array(reduced):null
    let cursor=0,v=0,r=0
    for(const s of entries){
      const a=s.g.index.array,offset=v-s.first
      for(let j=s.start;j<s.length+s.start;j++)index[cursor++]=a[j]+offset
      if(s.size){
        const raw=s.g.userData.secondary
        for(let j=s.offset;j<s.size+s.offset;j++)aux[r++]=raw[j]+offset
      }
      v+=s.count
    }
    geom.setIndex(new THREE.BufferAttribute(index,1))
    geom.computeBoundingBox()
    geom.computeBoundingSphere()
    install(geom,Uint16Array.from(entries,e=>e.id),aux,storage?.compact)
  }
  function install(geom,ids,aux,compact){
    if(storage)packFronds(geom,compact,storage.release)
    if(storage?.release)geom.index.onUpload(afterUpload)
    const object=mesh(scene,geom,material)
    object.frustumCulled=false
    const box=geom.boundingBox
    const base=box.max.y>13.4&&box.min.x<11&&box.max.x>4?.454:.094
    const light=aux?new THREE.BufferAttribute(aux,1):null
    if(storage?.release&&light)light.onUpload(afterUpload)
    batches.push({box,base,ids,object,relaxed:box.clone(),full:geom.index,light})
    shapes.push(geom)
  }
  if(vegetation.grouped){
    for(const {geom,ids,aux} of vegetation.grouped)install(geom,ids,aux,false)
    vegetation.grouped=null
    vegetation.chart=null
  }else splitShoots(source,plants,emit)
  const frustum=new THREE.Frustum(),vp=new THREE.Matrix4()
  const swimmer=vec()
  function update(suit,offsets){
    swimmer.copy(suit)
    for(const b of batches){
      let reach=0
      for(let j=0;j<b.ids.length;j++){
        const id=b.ids[j],bend=plants[id].bend,k=4*id
        const sway=bend.lengthSq()
        const shift=offsets?offsets[k]**2+offsets[k+1]**2+offsets[k+2]**2:0
        if(shift>0||sway>0)reach=max(reach,Math.sqrt(sway)+Math.sqrt(shift))
      }
      b.object.userData.deflection=reach
      const close=b.relaxed.distanceToPoint(suit)<2.4+reach
      b.box.copy(b.relaxed).expandByScalar(reach+b.base+(close?.58:0))
    }
  }
  function cull(camera){
    frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    for(const b of batches)b.object.visible=frustum.intersectsBox(b.box)&&(!set.trim||set.trim(b,frustum,swimmer))
  }
  function all(){
    for(const b of batches){
      b.object.visible=true
      if(set.trim)b.object.geometry.setDrawRange(0,Infinity)
    }
  }
  function secondary(use){
    for(const b of batches)if(b.light){
      const keep=b.relaxed.max.y>13.91
      b.object.geometry.index=use&&!keep?b.light:b.full
    }
  }
  const set={batches,update,cull,all,secondary,trim:null}
  return set
}
