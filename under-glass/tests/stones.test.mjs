import {test} from 'node:test'
import assert from 'node:assert/strict'
import {vec,sin,cos,TAU,PI,rng} from '../src/core.js'
import {Habitat,rocks} from '../src/habitat.js'
import {stoneDistance,stonePoint,stoneExtent} from '../src/pebbles.js'

test('the tilted white shore and both long green stones use the drawn surface for contact',()=>{
  const random=rng(927162)
  const w=new Habitat()
  for(const s of rocks){
    if(!s.jade&&!s.chalk)continue
    const bound=stoneExtent(s)
    for(let j=0;j<512;j++){
      const u=random(0,TAU),v=random(-.5*PI,.5*PI)
      const local=vec(cos(v)*cos(u),sin(v),cos(v)*sin(u)).multiply(s.r)
      const point=stonePoint(local,s)
      for(const a of ['x','y','z'])assert.ok(Math.abs(point[a])<=bound[a]+1e-8)
      point.add(s.p)
      const normal=vec(),temp=vec()
      assert.ok(Math.abs(stoneDistance(point,s,normal))<2e-6)
      for(const t of [-.0005,.0005]){
        const q=point.clone().addScaledVector(normal,t)
        const d=stoneDistance(q,s,temp)
        assert.ok(Math.abs(d-t)<.000011)
        assert.ok(normal.dot(temp)>.998)
      }
      if(j%3)continue
      const offset=point.addScaledVector(normal,random(-.08,.414))
      const full=w.distance(offset,false)
      const localDistance=w.distance(offset,false,.41)
      assert.ok(Math.abs(Math.min(.41,full)-localDistance)<1e-8)
    }
  }
})
