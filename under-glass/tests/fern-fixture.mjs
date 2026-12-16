import {vec} from '../src/core.js'
import {ferns} from '../src/fern.js'
import {Shape} from '../src/shape.js'
import {rootOnSponge,trainStem,trainLeaves} from '../src/clearance.js'

// Build the real pleated blades without the rest of the tank. Preserve the
// original grouping and spring metadata for both the GPU and contact tests.
export function fernSamples(){
  let group=new Shape()
  const stems=[],groups=[]
  const flush=()=>{if(group.length)groups.push(group);group=new Shape()}
  function add(base,tip,radius,rigidity,spine,lobes){
    const id=stems.length,axis=tip.clone().sub(base)
    stems.push({id,base,tip,radius,rigidity,spine,lobes,axis,len:axis.length(),
      bend:vec(),force:vec(),rate:vec(),contact:null,contactRadius:0,frame:0})
    return id
  }
  ferns(()=>group,flush,add)
  flush()
  for(const s of stems)trainStem(s)
  for(const g of groups)trainLeaves(g,stems)
  const rooted=stems.filter(s=>rootOnSponge(s.base))
  if(rooted.length!==1)throw Error('Expected one upper-disc rhizome')
  const crown=rooted[0],points=[]
  for(const g of groups)for(let i=0;i<g.length;i++){
    if(g.aux[i*4+2]===crown.id)
      points.push({p:vec().fromArray(g.xyz,i*3),weight:g.aux[i*4+3]})
  }
  return {stems,crown,groups,points}
}
