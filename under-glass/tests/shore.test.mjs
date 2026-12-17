import {test} from 'node:test'
import assert from 'node:assert/strict'
import {vec} from '../src/core.js'
import {Diver} from '../src/diver.js'
import {Habitat,rocks} from '../src/habitat.js'
import {suitScale} from '../src/space.js'
import {stoneDistance} from '../src/pebbles.js'
import {project} from '../src/optics.js'
import {forward} from '../src/calibration.js'

test('the new outside course is supported beneath each stone, with an exposed crown',()=>{
  const world=new Habitat(),probe=vec(),normal=vec()
  const clasts=rocks.filter(q=>q.cap)
  assert.equal(clasts.length,22)
  for(const s of clasts){
    // Uniform directions on the ellipsoid. Check the collision hull,
    // including non-horizontal support by an adjacent boulder.
    let feet=0,crown=0
    for(let j=0;j<500;j++){
      const dy=1-2*(j+.5)/500
      probe.setFromSphericalCoords(1,Math.acos(dy),2.3999632*j).multiply(s.r).add(s.p)
      assert.ok(Math.abs(probe.x)<15&&Math.abs(probe.z)<10)
      let gap=probe.y-world.height(probe.x,probe.z)
      for(const b of rocks){
        if(s===b||Math.abs(probe.x-b.p.x)>b.r.x+.51||Math.abs(probe.z-b.p.z)>b.r.z+.51)continue
        gap=Math.min(gap,stoneDistance(probe,b,normal))
      }
      if(dy<-.49&&gap<0)feet++
      if(dy>.4&&gap>.025)crown++
    }
    assert.ok(feet>=16&&crown>58,`Contact at ${s.p.toArray()} lower ${feet}, upper ${crown}`)
  }
})

test('the long green rocks stay straight, including between optical control points',()=>{
  for(const s of rocks.filter(q=>q.jade)){
    const side=s.r.z>s.r.x
    const points=[]
    const i=side?2:0
    for(let j=0;j<=32;j++){
      const u=j/16-1
      const dx=side?0:s.r.x*u,dz=side?-s.r.z*u:0
      const xy=project(i,s.p.x+dx,s.p.y+dx*s.sx+dz*s.sz,s.p.z+dz)
      points.push(forward(i,...xy))
    }
    const [x,y]=points[0],[endX,endY]=points.at(-1)
    const slope=(endY-y)/(endX-x)
    for(const [a,b] of points)assert.ok(Math.abs(b-y-(a-x)*slope)<2.7)
  }
})

test('the narrow sand channel is traversable on foot and on jets, in both directions',()=>{
  const world=new Habitat()
  for(const rate of [90,120,144])for(const fly of [false,true])for(const dir of [1,-1]){
    for(const x of [-14.64,-14.576,-14.51,-14.437,-14.355,-14.256,-14.182]){
      const d=new Diver(world,suitScale)
      d.place(x,dir>0?.427:4.174,dir>0?Math.PI:0,fly?3.671:undefined)
      const input={z:1}
      const across=()=>dir===1?d.p.z>4.14:d.p.z<.49
      for(let j=0;j<rate*2&&!across();j++){
        input.boost=fly&&(j===0||d.p.y<3.58)
        d.integrate(1/rate,j/rate,input)
        for(const b of d.body){
          const gap=world.distance(b.pos,b.y<-.6*d.scale?'boot':true)-b.radius
          assert.ok(gap>=-.0004)
        }
      }
      assert.ok(across(),`Blocked at ${d.p.toArray()} with ${x}, ${dir}, ${fly}, ${rate}`)
      if(fly)assert.ok(d.flying)
    }
  }
})
