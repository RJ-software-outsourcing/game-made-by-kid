// The foliage and the moving casters share the same light projection.
// Retain dry, settled geometry in the former between updates. Evict it
// on the first moving frame, before adding the actors to the depth copy.
export function restingShadows(){
  const objects=[]
  let last=-Infinity
  function track(mesh){
    const kind=mesh.userData.shadowRefresh
    if(!kind)return
    const matrix=kind==='rolling'?mesh.instanceMatrix:null
    objects.push({mesh,matrix,version:matrix?.version,stamp:-Infinity,static:false,mask:0})
  }
  function begin(t,dented,renew){
    if(t<last){
      renew=true
      for(const entry of objects)entry.stamp=-Infinity
    }
    last=t
    for(const entry of objects){
      const matrix=entry.matrix
      const changed=matrix?matrix.version!==entry.version:dented
      if(changed){
        entry.stamp=t
        if(matrix)entry.version=matrix.version
        if(entry.static)renew=true
      }
    }
    for(const entry of objects){
      // Allow a moment between two bounces. Rapidly moving grains
      // should not repeatedly invalidate a large shadow map.
      if(renew)entry.static=t-entry.stamp>.31
      if(!entry.static)continue
      const layers=entry.mesh.layers
      entry.mask=layers.mask
      layers.disable(1)
      layers.enable(3)
    }
    return renew
  }
  function end(){
    for(const entry of objects)if(entry.static)entry.mesh.layers.mask=entry.mask
  }
  return {track,begin,end}
}
