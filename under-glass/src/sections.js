import {retire} from './storage.js'
// Two independent runs share an RNG reset in buildPlants. Numbering is
// part of the lighting and visibility address space, so the second run
// must keep its original stem numbers even while growing on its own.
export const fork=14893
export const sectionOf=id=>id<fork?1:2

// Give each spatial batch to the worker growing the most vertices in it.
// Only the minority needs a compact send buffer. Both sets write final
// indices and the original, unrounded survey samples.
export function owner(row){
  let balance=0
  for(let i=0;i<row.length;i+=5)
    balance+=(row[i+1]<fork?1:-1)*row[i+2]
  return balance>=0?1:2
}

function combine(a,b){
  if(!a&&!b)return
  if(a?.length!==b?.length)throw Error('Inconsistent sample sizes')
  // The ranges are disjoint. Preserve the representation of signed
  // zero and the exact bits of the unrounded float sample.
  const x=new Uint32Array(a.buffer,a.byteOffset,a.length)
  const y=new Uint32Array(b.buffer,b.byteOffset,b.length)
  for(let i=0;i<x.length;i++)x[i]|=y[i]
}

function fill(row,a,b){
  if(!a||!b)return a||b
  const side=owner(row)
  const full=side===1?a:b,part=side===1?b:a
  const [lo,hi]=[full.bounds,part.bounds]
  for(let j=0;j<3;j++){
    lo[j]=Math.min(lo[j],hi[j])
    lo[j+3]=Math.max(lo[j+3],hi[j+3])
  }
  combine(full.samples,part.samples)
  const streams=full.attributes.map(([name,array,size],i)=>{
    if(part.attributes[i][0]!==name)throw Error('Inconsistent foliage attributes')
    return [array,part.attributes[i][1],size]
  })
  let v=0,t=0,s=0,point=0,face=0,extra=0
  for(let i=0;i<row.length;i+=5){
    const n=row[i+2],m=row[i+3],q=row[i+4]
    if(sectionOf(row[i+1])!==side){
      for(const [dest,src,width] of streams)
        dest.set(src.subarray(point*width,(point+n)*width),v*width)
      full.index.set(part.index.subarray(face,face+m),t)
      if(q)full.aux.set(part.aux.subarray(extra,extra+q),s)
      point+=n;face+=m;extra+=q
    }
    v+=n;t+=m;s+=q
  }
  if(face!==part.index.length||extra!==(part.aux?.length||0))
    throw Error('Incomplete foliage ranges')
  // The two workers transfer ownership of these temporary ranges.
  // The renderer only receives the completed batch.
  for(const [,array] of part.attributes)retire(array)
  retire(part.index)
  retire(part.aux)
  return full
}

export function joinBeds(recipe,packets){
  const [a,b]=packets
  if(a.source!==1||b.source!==2||a.offset!==b.offset||a.compact!==b.compact)
    throw Error('Planting workers disagree')
  const stems=new Float64Array(a.stems.length+b.stems.length)
  stems.set(a.stems)
  stems.set(b.stems,a.stems.length)
  function merge(rows,first,last){
    combine(first.samples,last.samples)
    if(rows.length!==first.groups.length||rows.length!==last.groups.length)
      throw Error('Different batch layouts')
    const groups=rows.map((row,i)=>{
      const group=fill(row,first.groups[i],last.groups[i])
      first.groups[i]=last.groups[i]=null
      return group
    })
    return {groups,samples:first.samples}
  }
  return {offset:a.offset,compact:a.compact,stems,
    dense:merge(recipe.dense,a.dense,b.dense),sparse:merge(recipe.sparse,a.sparse,b.sparse),
    perches:a.perches.concat(b.perches)}
}
