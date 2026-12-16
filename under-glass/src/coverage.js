import {intervals,expose,restorePack,occluders} from './exposed.js'
import {asset,unpack} from './archive.js'
import {release as afterUpload} from './storage.js'
import {contiguous} from './finishes.js'
import {THREE} from './core.js'

// Exact observation stations have a fixed eye. A small table of potentially
// visible index ranges lets the primary draw skip geometry hidden behind
// multiple layers of rock, ceramic and leaves. Swept and freely moving cameras
// do not rely on these sets. No colour or depth maps are loaded.
export const packetSize=24
export const packet=packetSize*3
export function catalogue(scene,fx,packetSizeOverride=packetSize){
  const packet=3*packetSizeOverride
  const entries=[]
  let start=0,hash=0x811c9dc5
  function add(value){hash=Math.imul(hash^value,16777619)}
  for(const mesh of scene.children){
    if(!mesh.isMesh||mesh.layers.isEnabled(1))continue
    const plant=mesh.material===fx.plant
    const pile=mesh.material===fx.aggregate&&mesh.isInstancedMesh
    if(!plant&&!pile&&mesh.material!==fx.solid)continue
    const g=mesh.geometry,index=g.index.array,pos=g.attributes.position.array
    const count=pile?mesh.count:Math.ceil(index.length/packet)
    add(index.length);add(pos.length);add(count)
    if(g.userData.samples)for(const v of g.userData.samples)add(v)
    else for(let j=13;j<pos.length;j+=451)add(Math.round(pos[j]*1024))
    for(let j=17;j<index.length;j+=427)add(index[j])
    if(pile){
      const a=mesh.instanceMatrix.array
      for(let j=12;j<a.length;j+=127)add(Math.round(a[j]*1024))
    }
    entries.push({mesh,plant,pile,start,count,g,index})
    start+=count
  }
  return {entries,count:start,hash:hash>>>0}
}

export async function loadCoverage(file='assets/coverage.bin'){
  if(!globalThis.DecompressionStream)return null
  const response=await asset(file)
  if(!response.ok)return null
  return decodeCoverage(await unpack(response,h=>20+h.getUint32(4,true)))
}
export function decodeCoverage(bytes){
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
  const group=view.getUint16(12,true)
  if(bytes.length<20||view.getUint32(0)!==0x43554c4c||view.getUint16(16,true)!==1||
    view.getUint32(4,true)+20!==bytes.length||![packetSize,1].includes(group))
    throw Error('Invalid visibility table')
  return {packetSize:group,hash:view.getUint32(8,true),samples:view.getUint16(14,true),views:view.getUint16(18,true),mask:bytes.subarray(20)}
}
export function stationPass(scene,fx,cache,growth,discard=false,prepare){
  if(!cache)return null
  const span=cache.packetSize||packetSize,packet=3*span
  const {hash,count,entries}=catalogue(scene,fx,span)
  if(cache.hash!==hash||cache.mask.length!==count){
    console.warn('Visibility tables do not match the tank. Using the full mesh.')
    return null
  }
  const result={enabled:true,active:false,mask:discard?null:cache.mask,select,restore,stats:null}
  const occupied=occluders(entries,cache.mask,packet,4,growth)
  const routes=new Array(4)
  function makeRoute(view){
    const packs=[],grains=new Map(),bit=1<<view
    let total=0,selected=0
    for(const {mesh,pile,index,count,start,g,plant} of entries){
      const bytes=cache.mask.subarray(start,start+count)
      if(pile){
        let length=0
        for(let k=0;k<count;k++)if(bytes[k]&bit)length++
        total+=index.length*count
        selected+=index.length*length
        if(length===count)continue
        // Keep the original instance order, material and sort key,
        // including for grains touching the same pane at equal depth.
        const chunk=(source,width)=>new THREE.InstancedBufferAttribute(new source.array.constructor(length*width),width)
        const instanceMatrix=chunk(mesh.instanceMatrix,16),instanceColor=chunk(mesh.instanceColor,3)
        const ids=new Uint16Array(length*3)
        let next=0
        for(let k=0;k<count;k++)if(bytes[k]&bit){
          const src=mesh.instanceMatrix.array,colour=mesh.instanceColor.array
          instanceMatrix.array.set(src.subarray(k*16,k*16+16),next*16)
          instanceColor.array.set(colour.subarray(k*3,k*3+3),next*3)
          ids[next*3]=g.attributes.grainIndex.getX(k)
          ids[next*3+1]=k+1
          ids[next*3+2]=g.attributes.grainIndex.getZ(k)
          next++
        }
        const geometry=g.clone()
        geometry.setAttribute('grainIndex',new THREE.InstancedBufferAttribute(ids,3))
        grains.set(mesh,{full:{geometry:g,instanceMatrix:mesh.instanceMatrix,instanceColor:mesh.instanceColor,count},
          part:{geometry,instanceMatrix,instanceColor,count:length}})
        continue
      }
      let length=0
      for(let k=0;k<count;k++)if(bytes[k]&bit)length+=Math.min(packet,index.length-packet*k)
      total+=index.length;selected+=length
      if(length===index.length)continue
      const short=new index.constructor(length)
      let cursor=0
      for(let k=0;k<count;k++)if(bytes[k]&bit){
        const end=Math.min(index.length,(k+1)*packet)
        for(let j=k*packet;j<end;j++)short[cursor++]=index[j]
      }
      const atlas=new THREE.BufferAttribute(short,1)
      // Both source arrays may be retired by the first shadow draw.
      // Annotate every station's mask while the surface tags are in RAM.
      if(mesh.name==='Hardscape'&&g.attributes.pigment)
        atlas.finishes=contiguous(g.attributes.pigment.array,short)
      if(discard)atlas.onUpload(afterUpload)
      if(plant||atlas.finishes)prepare?.(atlas)
      packs.push({mesh,plant,geometry:g,full:g.index,atlas,visible:true,intervals:plant?intervals(g):null})
    }
    return {packs,grains,bit,total:total/3,selected:selected/3}
  }
  // Compact buffers can release their JS arrays on the first upload.
  // Resolve all requested routes while their source indices are live.
  // Changing panes later doesn't require another full mesh scan.
  if(discard){
    for(let i=0;i<4;i++)if(cache.views&1<<i)routes[i]=makeRoute(i)
    entries.length=0
  }
  const motion=motionWindow(growth,occupied)
  let route
  function select(frame,camera){
    const i=frame.index
    result.stats=null
    if(!result.enabled||frame.full||!(i>=0&&i<=3)||frame.correction!==1||
       !(cache.views&(1<<i))||frame.zoom<.74)return null
    if(!motion.begin(frame,camera,i))return null
    route=routes[i]??=makeRoute(i)
    result.stats={view:i,total:route.total,selected:route.selected,holes:motion.holes}
    result.active=true
    for(const [mesh,buffers] of route.grains)Object.assign(mesh,buffers.part)
    for(const pack of route.packs){
      result.stats.selected+=(motion.select(pack,pack.atlas)-pack.atlas.count)/3
    }
    return route
  }
  function restore(){
    if(!result.active)return
    for(const pack of route.packs)restorePack(pack)
    for(const [mesh,buffers] of route.grains)Object.assign(mesh,buffers.full)
    result.active=false
  }
  return result
}

export function motionWindow(growth,occupied=null){
  const vp=new THREE.Matrix4(),screen=new THREE.Box3(),box=new THREE.Box3(),tip=new THREE.Vector3()
  // A shrimp or a jet can bend dozens of shoots at once. Track the
  // nearest deflection in each tile instead of giving up the visibility
  // set for the entire aquarium once there are many overlapping gaps.
  const side=168,openings=new Float64Array(side*side)
  const tile=u=>Math.max(0,Math.min(side-1,Math.floor((.5*u+.5)*side)))
  let holes=0,active=0,lo=0,hi=0,top=0,bottom=0
  function mark(camera){
    if(!active++){
      lo=bottom=side;hi=top=-1
      vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
      openings.fill(Infinity)
    }
    box.applyMatrix4(vp)
    const x0=tile(box.min.x),x1=tile(box.max.x),y1=tile(box.max.y),y0=tile(box.min.y)
    lo=Math.min(lo,x0);hi=Math.max(hi,x1);top=Math.max(top,y1);bottom=Math.min(bottom,y0)
    for(let y=y0;y<=y1;y++)for(let i=y*side+x0;i<=y*side+x1;i++){
      openings[i]=Math.min(openings[i],box.min.z)
    }
  }
  // A returned count includes the extra opaque triangles, even if
  // they share positions with the ordinary visibility pass.
  function select(pack,pick){
    pack.visible=pack.mesh.visible
    if(pack.plant){
      if(pack.mesh.userData.deflection>.204)return pack.full.count
      if(active&&intersects(screen.copy(pack.geometry.boundingBox))){
        const count=expose(pack,pick,screen,intersects)
        if(count)return count
      }
    }
    if(pick?.count)pack.geometry.index=pick
    else pack.mesh.visible=false
    return pick?.count||0
  }
  function intersects(screen){
    screen.applyMatrix4(vp)
    const x0=Math.max(lo,tile(screen.min.x)),x1=Math.min(hi,tile(screen.max.x))
    if(x0>x1)return false
    const y1=Math.min(top,tile(screen.max.y))
    for(let y=Math.max(bottom,tile(screen.min.y));y<=y1;y++)for(let i=y*side+x0;i<=y*side+x1;i++){
      if(screen.max.z>=openings[i])return true
    }
    return false
  }
  const axis=new THREE.Vector3()
  function begin(frame,camera,view){
    holes=active=0
    if(camera)axis.setFromMatrixColumn(camera.matrixWorld,2)
    const diver=frame.diver
    if(diver?.foliage>.115){
      if(!camera||!diver.p)return false
      holes++
      box.setFromCenterAndSize(diver.p,tip.set(2.02,3.12,2.02).multiplyScalar(diver.scale||1))
      mark(camera)
    }
    if(growth)for(const stem of growth.active)if(stem.bend.lengthSq()>.29*.29){
      if(!camera)return false
      holes++
      // Motion along a viewing ray leaves a smaller uncovered area. Retain
      // an allowance for the off-axis perspective at the rim of the tank.
      const axial=stem.bend.dot(axis)
      const travel=Math.sqrt(Math.max(0,stem.bend.lengthSq()-.832*axial*axial))
      const covered=occupied?.(view,stem.id,box,travel)
      if(covered===false)continue
      if(covered){mark(camera);continue}
      box.makeEmpty().expandByPoint(stem.base).expandByPoint(stem.tip)
      if(stem.spine)for(const point of stem.spine)box.expandByPoint(point)
      box.expandByPoint(tip.addVectors(stem.tip,stem.bend))
      box.expandByScalar(.106+stem.radius)
      mark(camera)
    }
    return true
  }
  return {begin,select,get holes(){return holes}}
}
