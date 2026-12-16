import {release as drop} from './storage.js'
import {immutable,fitField} from './transport.js'
import {assignOcclusion,bedMeshes} from './occlusion.js'

// The hardscape shares positions, normals and indices across both
// plantings. Only the incident light and visibility attributes change.
// Keep their original BufferAttribute identities so the GPU can reuse
// the two immutable buffers across repeated camera switches.
export function plantingLight(fx,solids,dense,sparse,exterior,interior){
  const beds=bedMeshes(fx.scene),uniforms=fx.uniforms
  // Once uploaded, the only CPU data sampled again are positions,
  // triangle indices and the two sponge-ring identifiers used for
  // footholds. Both planting states keep the same GPU buffers alive.
  if(fx.storage?.release){
    for(const g of solids){
      const a=g.attributes
      a.normal.onUpload(drop)
      a.pigment.onUpload(drop)
      if(g===solids[0])a.params.onUpload(drop)
    }
  }
  function prepare(growth,cache){
    const local={stoneVisibility:{value:null},stoneBounce:{value:null},perVertex:{value:0}}
    const valid=assignOcclusion(cache,[...solids,...growth.shapes],beds,local,growth.chart)
    if(valid&&fx.storage?.compact)growth.lightBound=cache.tableSize
    if(fx.storage?.release){
      immutable(local.stoneBounce.value)
      immutable(local.stoneVisibility.value)
    }
    const tables=solids.map(g=>({
      visibility:valid?g.attributes.visibility:null,
      bounce:valid&&cache.incident?g.attributes.bounce:null
    }))
    if(fx.storage?.release)for(const table of tables){
      table.visibility?.onUpload(drop)
      table.bounce?.onUpload(drop)
    }
    return ()=>{
      for(let i=0;i<solids.length;i++){
        const g=solids[i]
        for(const name of ['visibility','bounce']){
          const attribute=tables[i][name]
          if(attribute)g.setAttribute(name,attribute)
          else g.deleteAttribute(name)
        }
      }
      for(const key in local)uniforms[key].value=local[key].value
      uniforms.bakeWeight.value=+valid
    }
  }
  const planted=prepare(dense,exterior)
  const clear=prepare(sparse,interior)
  planted()
  return inside=>(inside?clear:planted)()
}

export function airLight(fx,sky,gloss){
  const u=fx.uniforms
  fitField(sky,fx.volumeLimit)
  const outdoor=sky?{
    radiance:u.radiance.value,fieldSize:u.fieldSize.value,stackDepth:u.stackDepth.value,bedLight:u.bedLight.value
  }:{}
  const indoor=sky?{radiance:sky.volume,fieldSize:sky.size,stackDepth:sky.stackDepth||0,bedLight:sky.bed}:{}
  if(gloss){
    outdoor.environment=u.environment.value
    outdoor.probePosition=u.probePosition.value
    indoor.environment=gloss.map
    indoor.probePosition=gloss.centres
  }
  return inside=>{
    const values=inside?indoor:outdoor
    for(const key in values)u[key].value=values[key]
  }
}
