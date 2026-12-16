import {THREE} from './core.js'
import {retire} from './storage.js'

// All the vertices of a stem move with the same spring. Its unused fourth
// component can name the first texel in a local dictionary. Keep each
// pigment (including the indirect light tag) and both packed UV words
// exactly, sharing repeated values across all the stems on that page.
const limit=65536
const width=2048
const mask=2*limit-1

export function marks(bends,drop=true){
  const spring=bends.image.data
  const addresses=new Uint32Array(mask+1)
  const pages=[]
  let offset=-limit,used=limit,page
  function begin(){
    offset+=limit
    page=new Uint32Array(limit)
    pages.push(page)
    used=0
  }
  function intern(value){
    let key=Math.imul(value^(value>>>16),0x85ebca6b)
    key=(key^(key>>>16))&mask
    while(addresses[key]>offset){
      const entry=addresses[key]-1-offset
      if(page[entry]===value)return entry
      key=(key+1)&mask
    }
    page[used]=value
    addresses[key]=offset+used+1
    return used++
  }
  function add(g){
    const a=g.attributes
    const ids=a.shoot.data.array,params=a.params.array,pigment=a.pigment.array
    const colour=new Uint32Array(pigment.buffer,pigment.byteOffset,pigment.length/4)
    const coords=new Uint32Array(params.buffer,params.byteOffset,params.length/2)
    // Close-up leaflets are appended *after* neighbouring stems, but
    // follow their original spring. Group the spans without reordering
    // any vertices, indices or visibility ranges.
    const spans=new Map()
    let first=0
    while(first<colour.length){
      let last=first+1
      const stem=ids[4*first+3]
      while(last<colour.length&&ids[4*last+3]===stem)last++
      let span=spans.get(stem)
      if(!span){span=[0];spans.set(stem,span)}
      span[0]+=last-first
      span.push(first,last)
      first=last
    }
    for(const [stem,span] of spans){
      // Reserve two words per vertex before starting any of its spans.
      if(span[0]>limit/2)throw Error('Stem exceeds the leaf page')
      if(used+2*span[0]>limit)begin()
      spring[stem*4+3]=offset
      for(let k=1;k<span.length;k+=2){
        const end=span[k+1]
        for(let i=span[k];i<end;i++){
          const u=coords[i]
          params[i*2]=intern(colour[i])
          params[i*2+1]=intern(u)
        }
      }
    }
    g.deleteAttribute('pigment')
    if(drop)retire(pigment)
  }
  function finish(){
    if(!pages.length)return null
    const height=Math.ceil((offset+used)/width)
    const data=new Uint32Array(height*width)
    for(let i=0;i<pages.length;i++){
      data.set(i===pages.length-1?pages[i].subarray(0,used):pages[i],i*limit)
      retire(pages[i])
    }
    retire(addresses)
    bends.needsUpdate=true
    const table=new THREE.DataTexture(new Uint8Array(data.buffer),width,height,THREE.RGBAFormat)
    table.needsUpdate=true
    return table
  }
  return {add,finish}
}
