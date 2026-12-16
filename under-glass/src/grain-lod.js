import {markInstances} from './storage.js'
import {THREE,vec,max,sat,smooth} from './core.js'
import {packedSeam,grainTiles,grainScale} from './talus.js'
import {bedScreen,stoneBounds} from './bed-screen.js'
import {pebbleSurface} from './shape.js'

// Preserve topology at the switch: the extra vertices begin on the exact
// coarse triangle and converge towards the eroded surface as it gets closer.
export function subdivide(base,steps=3){
  const fine=pebbleSurface(...base.userData.pebble,steps)
  const kind=base.attributes.pigment.getW(0)
  const cols=steps*10,rows=steps*7
  for(let k=0;k<fine.attributes.position.count;k++)fine.attributes.pigment.setW(k,kind)
  for(const name of ['position','normal','pigment']){
    const low=base.attributes[name],target=new Float32Array(fine.attributes[name].count*3)
    const a=vec(),b=vec(),c=vec(),d=vec()
    let v=0
    for(let j=0;j<=rows;j++)for(let i=0;i<cols;i++){
      const x=Math.floor(i/steps),y=Math.min(6,Math.floor(j/steps))
      const u=i/steps-x,t=j/steps-y
      const left=x+10*y,right=(x+1)%10+10*y
      a.fromBufferAttribute(low,left)
      b.fromBufferAttribute(low,right)
      c.fromBufferAttribute(low,left+10)
      d.fromBufferAttribute(low,right+10)
      if(u+t<=1)a.multiplyScalar(1-u-t).addScaledVector(b,u).addScaledVector(c,t)
      else a.copy(d).multiplyScalar(u+t-1).addScaledVector(b,1-t).addScaledVector(c,1-u)
      a.toArray(target,v);v+=3
    }
    fine.setAttribute(name==='position'?'simpleP':name==='normal'?'simpleN':'simpleTint',new THREE.BufferAttribute(target,3))
  }
  return fine
}
// The footing solver uses the same transition as the rendered stone.
export function polish(distance,radius){
  return 1-smooth(19.7,26.5,distance/radius)
}

function pool(scene,geometry,material,size){
  const mesh=new THREE.InstancedMesh(geometry,material,size)
  mesh.frustumCulled=false
  mesh.layers.set(4)
  mesh.count=0
  // The original index keeps the colour and mineral coordinates stable
  // while grains roll or cross from one detail level to the other.
  const selection=new THREE.InstancedBufferAttribute(new Float32Array(size*3),3)
  selection.array.fill(-1)
  geometry.setAttribute('selection',selection)
  mesh.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(size*3),3)
  const buffers=[mesh.instanceMatrix,mesh.instanceColor,selection]
  for(const buffer of buffers)buffer.setUsage(THREE.DynamicDrawUsage)
  scene.add(mesh)
  return {mesh,buffers,from:Infinity,to:0,start:Infinity,end:0}
}

// Keep the instance streams independent. At close range many grains
// stay in the same order while only their subdivision blend changes.
function finish(group){
  const {mesh,buffers,from,to,start,end}=group
  mesh.visible=mesh.count>0
  if(to>from){
    markInstances(buffers[0],from,to)
    markInstances(buffers[1],from,to)
  }
  markInstances(buffers[2],Math.min(from,start),Math.max(to,end))
  group.from=group.start=Infinity
  group.to=group.end=0
}

export function closeGrains(scene,plain,makeMaterial,world){
  const small=makeMaterial({AGGREGATE:1,SELECTED:1}),full=makeMaterial({AGGREGATE:1,SELECTED:1,FINE:1})
  const sources=scene.children.filter(o=>o.material===plain&&o.isInstancedMesh)
  const bed=world&&scene.getObjectByName('Hardscape')
  const surface=bed?bedScreen(bed.geometry.attributes.position):null
  const piles=sources.map(source=>{
    const count=source.count
    const coarse=pool(scene,source.geometry.clone(),small,count)
    const fine=pool(scene,subdivide(source.geometry),full,count)
    const data=source.instanceMatrix.array,colors=source.instanceColor.array
    const radii=new Float32Array(count)
    for(let i=0;i<count;i++){
      const j=16*i
      const sum=n=>data[j+n]**2+data[j+n+1]**2+data[j+n+2]**2
      radii[i]=Math.sqrt(max(sum(0),sum(4),sum(8)))
    }
    const bounds=surface&&source.name.startsWith('Bed ')?stoneBounds(source.geometry,fine.mesh.geometry,data):null
    // A chip can roll while it is hidden. Remember the version at each
    // individual destination slot until that chip returns to the frame.
    if(!bounds)for(const group of [coarse,fine])group.stamps=new Float64Array(count)
    return {source,count,coarse,fine,data,colors,radii,bounds}
  })
  const vp=new THREE.Matrix4(),frustum=new THREE.Frustum()
  const sphere=new THREE.Sphere(),p=sphere.center
  const selectSeam=world?mineralSeam(scene,world,small,frustum,sphere):null
  function select(camera,full=false){
    frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    camera.layers.enable(4)
    selectSeam?.(camera)
    const screen=!full&&surface?.clear(camera)
    for(const {source,count,coarse,fine,data,colors,radii,bounds} of piles){
      source.visible=false
      const revision=source.instanceMatrix.version
      coarse.mesh.count=fine.mesh.count=0
      for(let i=0;i<count;i++){
        const j=i*16,r=radii[i]
        p.fromArray(data,j+12)
        sphere.radius=r*1.64
        if(!frustum.intersectsSphere(sphere))continue
        if(screen&&bounds&&surface.hidden(camera.position,p,bounds[i*3],bounds[i*3+1],bounds[i*3+2]))continue
        const d=p.distanceTo(camera.position)
        const mix=polish(d,r)
        const group=mix>0?fine:coarse
        const k=group.mesh.count++
        const [matrix,paint,choice]=group.buffers
        if(choice.array[k*3]===i&&(!group.stamps||group.stamps[k]===revision)){
          // The stone remained in the same slot. A camera dolly can still
          // change the geometric transition, but never its colour or pose.
          if(choice.array[k*3+1]!==Math.fround(mix)){
            choice.array[k*3+1]=mix
            if(k<group.start)group.start=k
            group.end=k+1
          }
          continue
        }
        if(group.stamps)group.stamps[k]=revision
        for(let t=0;t<16;t++)matrix.array[16*k+t]=data[j+t]
        for(let t=0;t<3;t++)paint.array[3*k+t]=colors[3*i+t]
        choice.setXYZ(k,i,mix,source.geometry.attributes.grainIndex?.getX(i)??0)
        if(k<group.from)group.from=k
        group.to=k+1
      }
      finish(coarse)
      finish(fine)
    }
  }
  function restore(camera){
    camera.layers.disable(4)
    for(const source of sources)source.visible=true
  }
  return {select,restore}
}

function mineralSeam(scene,world,small,frustum,sphere){
  const p=sphere.center
  const bed=scene.getObjectByName('Hardscape')
  const grit=packedSeam(bed.geometry.attributes.position,world)
  const tiles=grainTiles(grit.groups)
  const seam=pool(scene,grit.mesh,small,grit.groups.length)
  seam.mesh.name='Mineral fines'
  const scales=new Float64Array(grit.groups.length)
  return function selectSeam(camera){
    const [matrix,paint,choice]=seam.buffers
    let k=0,first=Infinity,last=0,from=Infinity,to=0
    for(const tile of tiles){
      if(tile.box.distanceToPoint(camera.position)>10.336||!frustum.intersectsBox(tile.box))continue
      for(const stone of tile.stones){
        p.set(stone.x,stone.y,stone.z)
        sphere.radius=stone.w*1.4
        if(!frustum.intersectsSphere(sphere))continue
        const scale=grainScale(p.distanceTo(camera.position))
        if(scale<.004)continue
        const changed=choice.array[3*k]!==stone.id
        if(changed||scales[k]!==scale){
          const a=matrix.array
          stone.matrix.toArray(a,16*k)
          if(scale<1)for(let j=16*k;j<16*k+12;j++)a[j]*=scale
          scales[k]=scale
          if(k<first)first=k
          last=k+1
        }
        if(changed){
          paint.array.set(stone.color,k*3)
          choice.setXYZ(k,stone.id,0,-1)
          if(k<from)from=k
          to=k+1
        }
        k++
      }
    }
    seam.mesh.count=k
    seam.mesh.visible=k>0
    markInstances(matrix,first,last)
    markInstances(paint,from,to)
    markInstances(choice,from,to)
  }
}
