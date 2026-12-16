// Complete exposed plant edges after merging the pose sweeps. Both
// endpoints of an edge must appear in this view. Use the frozen source
// bits for each ring so projection order has no effect.
import {readFileSync,writeFileSync} from 'node:fs'
import {gunzipSync,gzipSync} from 'node:zlib'
import {catalogue,decodeCoverage} from '../src/coverage.js'
import {sceneAtRest} from './visibility.mjs'
import {groupShoots} from '../src/shoals.js'

const [,,input,output,mode]=process.argv
if(!input||!output||mode&&mode!=='--adaptive')throw Error('Usage: node tools/fringe.mjs merged.bin coverage.bin [--adaptive]')
const raw=gunzipSync(readFileSync(input))
const {mask,hash,packetSize}=decodeCoverage(raw)
const {scene,fx,growth}=sceneAtRest()
groupShoots(scene,fx.plant,growth)
const book=catalogue(scene,fx,packetSize)
if(hash!==book.hash||book.count!==mask.length||packetSize!==1)throw Error('Expected matching single-triangle masks')
const counts=[0,0,0,0]
// Near-silhouette misses in the moving sweeps concentrate in three
// families. Keep a second ring for fern edges seen end-on, wavy
// leaves from the right, and flexible moss tips in front.
function secondRing(g,i){
  const kind=g.attributes.pigment.getW(i)
  if(kind===9)return 0b1010
  if(kind===24)return 0b0100
  if(kind===10 && Math.round(g.attributes.params.getW(i)*255)>119)return 0b0001
  return 0
}
function sweep(second){
  for(const {index,start,count,plant,g} of book.entries){
    if(!plant)continue
    const included=new Uint8Array(g.attributes.position.count)
    for(let j=0,t=0;j<count;j++,t+=3){
      const m=mask[start+j]
      included[index[t]]|=m
      included[index[t+1]]|=m
      included[index[t+2]]|=m
    }
    for(let j=0,t=0;j<count;j++,t+=3){
      const m=start+j
      const a=included[index[t]],b=included[index[t+1]],c=included[index[t+2]]
      let more=((a&b)|(a&c)|(b&c))&~mask[m]
      if(second&&more)more&=secondRing(g,index[t])
      mask[m]|=more
      for(let view=0;more>>view;view++)counts[view]+=(more>>view)&1
    }
  }
}
sweep(false)
if(mode)sweep(true)
console.log({counts})
writeFileSync(output,gzipSync(raw,{level:9}))
