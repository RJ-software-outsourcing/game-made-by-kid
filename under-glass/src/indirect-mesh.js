import {markInstances} from './storage.js'
import {bedScreen,stoneBounds} from './bed-screen.js'
import {THREE} from './core.js'

// A reflected bead typically occupies only a few pixels. Re-use a closed
// shell of the same source vertices. In particular gl_VertexID still
// addresses the correct baked chart, and the active grain still moves.
export function reflectedGravel(scene,material){
  const table=[],piles=[]
  const vp=new THREE.Matrix4(),frustum=new THREE.Frustum()
  let active=false,screen
  for(const o of scene.children){
    if(o.material!==material||!o.isInstancedMesh)continue
    const g=o.geometry
    if(!g.userData.pebble||g.attributes.position.count!==80)continue
    const index=[]
    const rings=[0,2,3,5,7],sides=[0,2,3,5,7,8,0]
    for(let j=1;j<rings.length;j++)for(let i=1;i<sides.length;i++){
      const a=10*rings[j-1],b=10*rings[j]
      const x=sides[i-1],y=sides[i]
      index.push(a+x,a+y,b+x,b+x,a+y,b+y)
    }
    const reduced=new THREE.Uint16BufferAttribute(index,1)
    table.push({g,full:g.index,reduced})
    if(o.name.startsWith('Bed ')&&g.attributes.grainIndex?.itemSize===3)piles.push([o,reduced])
  }
  const packs=[]
  function change(use){
    active=use
    if(!use)for(const p of packs)p.restore()
    for(const b of table)b.g.index=use?b.reduced:b.full
  }
  change.cull=camera=>{
    if(!active||!piles.length)return
    if(!packs.length){
      const bed=scene.getObjectByName('Hardscape')
      if(bed)screen=bedScreen(bed.geometry.attributes.position)
      for(const [o,reduced] of piles)packs.push(mirrorPile(o,reduced))
    }
    const mask=screen?.clear(camera)?screen:null
    frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    for(const p of packs)p.trim(frustum,mask,camera.position)
  }
  return change
}

// Return a compact instance list for a single mirror. The local projection
// is the one actually passed to WebGL, including the reflection guard band.
// Only pack the fixed bed. The loose chips can move between mirror draws.
export function mirrorPile(mesh,reduced){
  const g=mesh.geometry,attr=g.attributes.grainIndex,count=mesh.count
  const matrices=mesh.instanceMatrix.array,paint=mesh.instanceColor.array
  const ids=attr.array
  const hull=stoneBounds(g,g,matrices)
  const full={geometry:g,count,instanceMatrix:mesh.instanceMatrix,instanceColor:mesh.instanceColor}
  const geo=new THREE.BufferGeometry().setIndex(reduced)
  for(const [key,a] of Object.entries(g.attributes))geo.setAttribute(key,a)
  geo.boundingSphere=g.boundingSphere
  const dynamic=(Type,n)=>new THREE.InstancedBufferAttribute(new Type(n*count),n).setUsage(THREE.DynamicDrawUsage)
  const transform=dynamic(Float32Array,16),color=dynamic(Float32Array,3),chart=dynamic(Uint16Array,3)
  geo.setAttribute('grainIndex',chart)
  const buffers=[transform,color,chart]
  const compact={geometry:geo,count:0,instanceMatrix:transform,instanceColor:color}
  // Preserve the object's full sphere across successive mirror passes.
  // A sphere computed on the first subset could hide later reflections.
  if(!mesh.boundingSphere)mesh.computeBoundingSphere()
  function restore(){if(mesh.geometry===geo)Object.assign(mesh,full)}
  const point=new THREE.Vector3()
  function trim(frustum,screen,eye){
    const dest=transform.array,ink=color.array,key=chart.array
    let n=0,from=count,last=0
    const p=point
    const planes=frustum.planes
    for(let i=0;i<count;i++){
      const a=i*16,b=i*3
      // Clamp is nonexpansive. Clamping the centre as in the vertex
      // stage preserves the box even for beads just outside the cut.
      const x=Math.max(-14.999,Math.min(14.999,matrices[a+12]))
      const y=Math.max(.015,matrices[a+13])
      const z=Math.max(-9.999,Math.min(9.999,matrices[a+14]))
      const dx=hull[b],dy=hull[b+1],dz=hull[b+2]
      let k=0
      for(;k<6;k++){
        const {normal:q,constant}=planes[k]
        if(q.x*(q.x<0?x-dx:x+dx)+q.y*(q.y<0?y-dy:y+dy)+q.z*(q.z<0?z-dz:z+dz)+constant<0)break
      }
      if(k<6)continue
      if(screen&&screen.hidden(eye,p.set(x,y,z),dx,dy,dz))continue
      if(key[3*n+1]!==i+1){
        if(n<from)from=n
        last=n+1
        for(let j=0;j<16;j++)dest[16*n+j]=matrices[a+j]
        for(let j=0;j<3;j++)ink[3*n+j]=paint[b+j]
        key[3*n]=ids[b]
        key[3*n+1]=i+1
        key[3*n+2]=ids[b+2]
      }
      n++
    }
    if(last>from)for(const buffer of buffers)markInstances(buffer,from,last)
    compact.count=n
    Object.assign(mesh,compact)
  }
  return {restore,trim}
}
