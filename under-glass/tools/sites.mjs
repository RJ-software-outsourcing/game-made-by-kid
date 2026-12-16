// The closest triangle alone cannot distinguish a cavity from the inside
// of a solid. Check the signed field used by both swimmer and shrimp first.
import {writeFileSync} from 'node:fs'
import {Habitat} from '../src/habitat.js'
import {vec,rng} from '../src/core.js'

const world=new Habitat(),sites=[]
for(let id=0;id<12;id++){
  const r=rng(60293*id+21747)
  const x=10*(id%3-1),y=6.6+8.5*((id/3|0)%2),z=-5+10*(id/6|0)
  for(let k=0;k<256;k++){
    let p=k?null:vec(x,y,z)
    for(let trial=0;!p||world.distance(p)<.417;trial++){
      if(trial>1400)throw Error('No water within the capture cell')
      p=vec(x+r(-2.68,2.68),y+r(-1.92,2.74),z+r(-2.72,2.72))
    }
    sites.push(p.x,p.y,p.z)
  }
}
writeFileSync(process.argv[2],Buffer.from(new Float32Array(sites).buffer))
