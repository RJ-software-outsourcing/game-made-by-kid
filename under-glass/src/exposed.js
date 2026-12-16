import {THREE} from './core.js'

// When a moving frond opens a window into the next bed we may need
// geometry outside the normal visibility list. Locate that part in the
// full, immutable index. Contiguous faces usually share the same shoot.
// Keep bounding boxes only. All CPU leaf vertices can still be released.
const span=384*3
const records=new WeakMap()
export function intervals(shape){
  const index=shape.index
  let record=records.get(index)
  if(record)return record
  if(index.count<=span*2)return null
  const points=shape.attributes.position.array,ids=index.array
  const short=points instanceof Int16Array
  const k=short?1/2048:1,offset=short?10:0
  const count=Math.ceil(ids.length/span)
  record=new Float32Array(count*6)
  for(let i=0,h=0;i<ids.length;i+=span,h+=6){
    const end=Math.min(ids.length,i+span)
    let a=Infinity,b=-Infinity
    for(let j=i;j<end;j++){
      a=Math.min(a,ids[j])
      b=Math.max(b,ids[j])
    }
    let x=Infinity,y=x,z=x,X=-x,Y=X,Z=X
    for(let j=3*a;j<=3*b;j+=3){
      x=Math.min(x,points[j]);X=Math.max(X,points[j])
      y=Math.min(y,points[j+1]);Y=Math.max(Y,points[j+1])
      z=Math.min(z,points[j+2]);Z=Math.max(Z,points[j+2])
    }
    record[h]=k*x;record[h+1]=k*y+offset;record[h+2]=k*z
    record[h+3]=k*X;record[h+4]=k*Y+offset;record[h+5]=k*Z
  }
  records.set(index,record)
  return record
}

const drawSets=new WeakMap()
function overlap(pack,first,count){
  let extra=drawSets.get(pack.full)
  if(!extra){
    const geometry=new THREE.BufferGeometry()
    geometry.attributes=pack.geometry.attributes
    geometry.setIndex(pack.full)
    geometry.boundingSphere=pack.geometry.boundingSphere
    extra=new THREE.Mesh(geometry,pack.mesh.material)
    extra.frustumCulled=false
    extra.name='Newly exposed leaves'
    pack.mesh.add(extra)
    drawSets.set(pack.full,extra)
  }
  extra.geometry.setDrawRange(first,count)
  extra.layers.mask=pack.mesh.layers.mask
  extra.material=pack.mesh.material
  extra.visible=true
  pack.extra=extra
}

// All leaves in a packet experience the same height-weighted current.
// The margin includes angular sway, a possible brush by the suit and
// the stronger upward stream beside the outlet. Larger bends always
// go through the original mesh.
export function expose(pack,pick,box,intersects){
  const {mesh,geometry,full,intervals}=pack
  const total=full.count,usual=pick?.count||0
  if(!intervals)return total
  const margin=(mesh.userData.deflection||0)+.096
  function touches(i){
    box.min.fromArray(intervals,i)
    box.max.fromArray(intervals,i+3)
    box.expandByScalar(margin)
    if(box.max.y>13.4&&box.max.x>4&&box.min.x<11)box.max.z+=.49
    return intersects(box)
  }
  let start=0,end=intervals.length
  while(start<end&&!touches(start))start+=6
  if(start===end)return 0
  while(end>start+6&&!touches(end-6))end-=6
  const first=span*(start/6),last=Math.min(total,span*(end/6))
  const length=last-first
  if(length+usual>=total-1500)return total
  if(usual){
    // The original opaque triangles under the gap and the station's
    // ordinary visible set share vertices. The depth test handles overlap.
    overlap(pack,first,length)
    geometry.index=pick
  }else{
    geometry.setDrawRange(first,length)
    pack.clipped=true
  }
  return length+usual
}

export function restorePack(pack){
  if(pack.extra){pack.extra.visible=false;pack.extra=null}
  if(pack.clipped){pack.geometry.setDrawRange(0,Infinity);pack.clipped=false}
  pack.geometry.index=pack.full
  pack.mesh.visible=pack.visible
}
// Record the extents of each blade that can actually obscure another
// blade in a given view. A completely hidden stem cannot leave a new
// hole by itself. If a nearer occluder moves we still reopen its entire
// column. An approaching stem is always drawn through its displacing
// batch, independently of these bounds. No image samples are involved.
export function occluders(entries,mask,stride,views,growth){
  const count=growth?.byID?.length||growth?.plants?.length
  if(!count||!views)return null
  const bounds=new Int16Array(count*7*views).fill(32767)
  let bits=new Uint16Array(0)
  for(const e of entries){
    if(!e.plant)continue
    const {position,params}=e.g.attributes
    if(!params||!position)return null
    const p=position.array,uv=params.array
    if(position.count>bits.length)bits=new Uint16Array(position.count)
    else bits.fill(0,0,position.count)
    for(let k=0,j=0;k<e.count;k++,j+=stride){
      const flag=mask[e.start+k]
      if(!flag)continue
      const end=Math.min(e.index.length,j+stride)
      for(let t=j;t<end;t++)bits[e.index[t]]|=flag
    }
    const short=p instanceof Int16Array
    const scale=short?.125:256,yOffset=short?2560:0
    for(let j=0;j<position.count;j++){
      if(!bits[j])continue
      const id=uv[4*j+2]
      if(!(id>=0&&id<count))return null
      const amplitude=Math.round(uv[4*j+3]*(short?1:32767))
      const x=Math.round(p[3*j]*scale)
      const y=Math.round(p[3*j+1]*scale)+yOffset
      const z=Math.round(p[3*j+2]*scale)
      for(let flag=bits[j];flag;flag&=flag-1){
        const view=31-Math.clz32(flag&-flag),i=(view*count+id)*7
        bounds[i]=Math.min(bounds[i],x)
        bounds[i+1]=Math.min(bounds[i+1],y)
        bounds[i+2]=Math.min(bounds[i+2],z)
        bounds[i+3]=Math.min(bounds[i+3],-x)
        bounds[i+4]=Math.min(bounds[i+4],-y)
        bounds[i+5]=Math.min(bounds[i+5],-z)
        bounds[i+6]=Math.min(bounds[i+6],-amplitude)
      }
    }
  }
  return function occupied(view,id,box,travel){
    if(!Number.isInteger(id)||!(id>=0&&id<count))return null
    const i=(view*count+id)*7
    if(bounds[i]===32767||-bounds[i+6]*travel<.189*32767)return false
    box.min.fromArray(bounds,i).multiplyScalar(1/256)
    box.max.fromArray(bounds,i+3).multiplyScalar(-1/256)
    // The stationary visibility sweep covers many positions. Pad the
    // rest surface for capillary sway, spring motion and quantization.
    box.expandByScalar(.139)
    if(box.max.y>13.4&&box.min.x<11&&box.max.x>4)box.max.z+=.487
    return true
  }
}
