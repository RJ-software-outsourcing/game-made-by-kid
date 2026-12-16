import {asset,unpack} from './archive.js'
import {expandPalette} from './light-palette.js'
import {THREE,terrain} from './core.js'

// The rest-pose cache stores an angular light response at each vertex.
// The whole mesh moves with its preintegrated local occlusion. Directional
// shadows, the lamp and footprints are evaluated separately, in motion.
export function surfaceKey(count,position){
  let h=0x811c9dc5
  for(let i=3;i<count;i+=107){
    for(let j=0;j<3;j++)h=Math.imul(h^Math.round(position(i,j)*1024),16777619)
  }
  return h>>>0
}

// A fixed stone has a 10 × 8 chart. The same base chart is bilinearly
// extended over its extra triangles from inside the tank. Index zero is
// reserved for mobile grains whose lighting needs to follow their pose.
export const chart=80,chartsPerRow=16
export function bedMeshes(scene){
  return scene.children.filter(o=>o.isInstancedMesh&&o.name.startsWith('Bed '))
}

export function layout(shapes,piles=[],extra=null){
  const countStatic=shapes.reduce((n,g)=>n+g.attributes.position.count,0)
  const surfaces=countStatic+(extra?.count||0)
  const stones=piles.reduce((n,m)=>n+m.count,0)
  const count=surfaces+stones*chart
  let first=0,index=0,offset=surfaces,pile=0
  const key=surfaceKey(count,(i,j)=>{
    if(i>=countStatic&&i<surfaces)return extra.samples[Math.floor((i-countStatic)/107)*3+j]
    if(i<countStatic){
      let a=shapes[index].attributes.position
      while(i>=first+a.count){
        first+=a.count
        a=shapes[++index].attributes.position
      }
      return a.array[(i-first)*3+j]
    }
    let m=piles[pile]
    while(i>=offset+chart*m.count){
      offset+=chart*m.count
      m=piles[++pile]
    }
    // Include the complete transforms and the object-space position.
    // No dependence on rounding of a CPU vs GPU matrix multiply.
    const k=Math.floor((i-offset)/chart),v=(i-offset)%chart
    const a=m.geometry.attributes.position.array
    const transform=m.instanceMatrix.array
    return a[3*v+j]+transform[16*k+j+12]+transform[16*k+(v%3)*4+j]
  })
  return {count,key,stones,surfaces}
}

export async function loadOcclusion(path='assets/canopy.bin'){
  if(!globalThis.DecompressionStream)return null
  const file=await asset(path)
  if(!file.ok)throw Error('Could not load the canopy lighting')
  return decodeOcclusion(await unpack(file,h=>{
    const count=h.getUint32(4,true),version=h.getUint16(14,true)
    return version===3?count:version===2?20+count*6:16+count*2
  }))
}

export function decodeOcclusion(bytes){
  const meta=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
  if(bytes.length<16||meta.getUint32(0)!==0x4c454146)throw Error('Invalid canopy lighting')
  const count=meta.getUint32(4,true),key=meta.getUint32(8,true)
  const samples=meta.getUint16(12,true),version=meta.getUint16(14,true)
  if(version===3)return expandPalette(bytes,meta)
  const header=version===2?20:16,stride=version===2?6:2
  if((version!==1&&version!==2)||!count||header+stride*count!==bytes.length)
    throw Error('Invalid canopy lighting')
  const data=bytes.subarray(header,header+2*count)
  for(let i=2;i<data.length;i++)data[i]+=data[i-2]
  if(version===1)return {count,key,samples,data}
  const paths=meta.getUint16(16,true),depth=meta.getUint16(18,true)
  const incident=bytes.subarray(header+2*count)
  for(let i=4;i<incident.length;i++)incident[i]+=incident[i-4]
  return {count,key,samples,data,incident,paths,depth}
}

export function assignOcclusion(cache,geometries,piles=[],uniforms,extra=null){
  let start=1
  for(const m of piles){
    if(m.geometry.attributes.position.count!==chart)throw Error('Unexpected mineral chart size')
    // Bake overburden once per grain. This is the vertical distance to
    // the free surface, independent of camera orientation and normal.
    // x is the irradiance chart. y is reserved for compacted batches.
    const ids=new Uint16Array(m.count*3),matrices=m.instanceMatrix.array
    for(let i=0;i<m.count;i++){
      const t=16*i+12
      const depth=terrain(matrices[t],matrices[t+2])-matrices[t+1]
      ids[i*3]=start++
      ids[i*3+2]=Math.round(Math.max(0,depth)*4096)
    }
    m.geometry.setAttribute('grainIndex',new THREE.InstancedBufferAttribute(ids,3))
  }
  if(!cache)return false
  const {count,key,stones}=layout(geometries,piles,extra)
  // A stale bake must never scramble the light on a changed planting.
  if(cache.count!==count||key!==cache.key){
    console.warn('Lighting cache does not match the current geometry. Using the volume probe field only.')
    return false
  }
  let offset=0
  for(const g of geometries){
    const end=offset+2*g.attributes.position.count
    g.setAttribute('visibility',new THREE.Uint8BufferAttribute(cache.data.subarray(offset,end),2,true))
    if(cache.incident)g.setAttribute('bounce',new THREE.Uint8BufferAttribute(cache.incident.subarray(offset*2,end*2),4,true))
    offset=end
  }
  if(extra){
    extra.scatter(cache,offset/2)
    offset+=2*extra.count
  }
  if(stones){
    const width=chart*chartsPerRow,height=Math.ceil((stones+1)/chartsPerRow)
    if(height>2048||stones>=65535)throw Error('Mineral visibility atlas is full')
    const texels=new Uint8Array(2*width*height)
    texels.set(cache.data.subarray(offset),2*chart)
    const atlas=new THREE.DataTexture(texels,width,height,THREE.RGFormat)
    atlas.needsUpdate=true
    uniforms.stoneVisibility.value=atlas
    if(cache.incident){
      const radiance=new Uint8Array(4*width*height)
      radiance.set(cache.incident.subarray(offset*2),4*chart)
      const irradiance=new THREE.DataTexture(radiance,width,height,THREE.RGBAFormat)
      irradiance.needsUpdate=true
      uniforms.stoneBounce.value=irradiance
    }
  }
  if(cache.incident)uniforms.perVertex.value=1
  return true
}
