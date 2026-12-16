import {intervals,restorePack,occluders} from './exposed.js'
import {asset,unpack} from './archive.js'
import {release as discard} from './storage.js'
import {THREE} from './core.js'
import {catalogue,motionWindow} from './coverage.js'

// Four eyes above the water, four behind each side wall, one above
// the foliage for the moving shadows. The cache stores triangle flags,
// never images. A free camera and the full-quality passes bypass it.
export const directions=13
export function decodeReturns(bytes){
  if(bytes.length<20)throw Error('Short reflection mask')
  const v=new DataView(bytes.buffer,bytes.byteOffset)
  const count=v.getUint32(4,true),views=v.getUint16(18,true)
  if(v.getUint32(0,true)!==0x4e544552||v.getUint16(16,true)!==1||v.getUint16(12,true)!==1||
    !views||views>=(1<<directions)||!count||2*count+20!==bytes.length)throw Error('Invalid reflection mask')
  const mask=new Uint16Array(bytes.buffer,bytes.byteOffset+20,count)
  return {mask,views,hash:v.getUint32(8,true),samples:v.getUint16(14,true)}
}
export async function loadReturns(){
  if(!globalThis.DecompressionStream)return null
  const file=await asset('assets/returns.bin')
  if(!file.ok)return null
  return decodeReturns(await unpack(file,h=>20+2*h.getUint32(4,true)))
}

// Traverse just the set bits in each mask, twice. Keep one index when
// a second one would duplicate most of a group. A zero index count
// hides that group for this view only.
function allocate({index,mesh,start,count,g},mask,views,release){
  const lengths=new Uint32Array(directions)
  for(let k=start;k<start+count;k++){
    for(let bits=mask[k]&views;bits;bits&=bits-1)lengths[31-Math.clz32(bits&-bits)]+=3
  }
  const choices=new Array(directions),cursor=new Uint32Array(directions)
  let needed=0,bytes=0
  for(let i=0;i<directions;i++){
    const n=lengths[i]
    if(!(views&1<<i)||n>index.length*.77)continue
    if(!n){choices[i]=null;continue}
    const short=new THREE.BufferAttribute(new index.constructor(n),1)
    bytes+=short.array.byteLength
    if(release)short.onUpload(discard)
    choices[i]=short
    needed|=1<<i
  }
  if(needed)for(let k=0,j=0;k<count;k++,j+=3){
    for(let bits=mask[start+k]&needed;bits;bits&=bits-1){
      const b=31-Math.clz32(bits&-bits),c=cursor[b],out=choices[b].array
      out[c]=index[j];out[c+1]=index[j+1];out[c+2]=index[j+2]
      cursor[b]+=3
    }
  }
  return {mesh,plant:true,geometry:g,full:g.index,choices,bytes,intervals:intervals(g)}
}

function passes(growth,views,packs,occupied){
  const motion=motionWindow(growth,occupied)
  const changed=[]
  const info={enabled:true,draw,stats:new Array(directions),bytes:packs.reduce((n,p)=>n+p.bytes,0)}
  function draw(renderer,scene,camera,frame,id){
    if(!info.enabled||!frame||frame.full||frame.photo||!(views&1<<id)||
         (id!==12&&(!(frame.index>=0)||frame.correction!==1))||
         !motion.begin(frame,camera,id))return renderer.render(scene,camera)
    let total=0,selected=0
    for(const p of packs){
      if(!p.mesh.visible)continue
      const pick=p.choices[id]
      total+=p.full.count
      if(pick===undefined){selected+=p.full.count;continue}
      selected+=motion.select(p,pick)
      changed.push(p)
    }
    info.stats[id]=[total/3,selected/3,motion.holes]
    try{return renderer.render(scene,camera)}
    finally{
      for(const p of changed)restorePack(p)
      changed.length=0
    }
  }
  return info
}

export function reflectedPlants(foliage,material,growth,cache,release=true,prepare){
  if(!cache)return null
  foliage.secondary(true)
  try{
    const {entries,hash,count}=catalogue({children:foliage.batches.map(b=>b.object)},{plant:material},1)
    if(hash!==cache.hash||count!==cache.mask.length){
      console.warn('Reflection visibility has changed. Keeping every secondary triangle.')
      return null
    }
    const packs=entries.map(e=>allocate(e,cache.mask,cache.views,release))
    if(prepare)for(const p of packs)for(const index of p.choices)if(index)prepare(index)
    return passes(growth,cache.views,packs,occluders(entries,cache.mask,3,directions,growth))
  }finally{foliage.secondary(false)}
}
