import test from 'node:test'
import assert from 'node:assert/strict'
import {vec,THREE} from '../src/core.js'
import {gait,joints,poseLegs} from '../src/tarsi.js'
import {leg,resting,paddle} from '../src/swimmers.js'
import {section} from '../src/shrimp.js'
import {Shape} from '../src/shape.js'

test('both feeding pairs take turns lifting from the bed, without stretching or disconnecting',()=>{
  const state=gait()
  const a={size:1,p:vec(2,4.23,-3),q:new THREE.Quaternion(),foot:new Float32Array(6),
    vel:vec(),beat:0,gait:0,curl:0,mode:'graze',dir:vec(1),up:vec(0,1)}
  const eye=vec(2,4,-1)
  const query=(a,legs)=>{for(const leg of legs)leg.high=-.252}
  const high=[-1,-1,-1,-1],low=[0,0,0,0]
  const anchors=state.legs.map((l,k)=>joints(k>>1,k%2?1:-1))
  const previous=state.legs.map(()=>vec()),a1=vec(),a2=vec()
  let lengthError=0,fast=0
  for(let i=0;i<630;i++){
    a.gait=i*.045
    poseLegs(a,state,query,eye,i/60)
    for(let k=6;k<10;k++){
      const l=state.legs[k],base=anchors[k]
      a1.copy(base[0])
      for(let u=1;u<=5;u++){
        a2.addVectors(base[u],l.links[u])
        lengthError=Math.max(lengthError,Math.abs(a1.distanceTo(a2)-base[u].distanceTo(base[u-1])))
        a1.copy(a2)
      }
      if(i)fast=Math.max(fast,a1.distanceTo(previous[k]))
      previous[k].copy(a1)
      high[k-6]=Math.max(high[k-6],a1.y)
      low[k-6]=Math.min(low[k-6],a1.y)
    }
  }
  assert.ok(lengthError<1e-7,String(lengthError))
  assert.ok(fast<.033,String(fast))
  for(const h of high)assert.ok(h>-.061)
  for(const h of low)assert.ok(h<-.242)
})

test('bristles, hinge covers and both lobes of the swimmerets follow their own joints',()=>{
  const colour=[242,203,98],geometry=new Shape()
  const triplet=[]
  geometry.point=function(p,c,uv){
    triplet.push(this.part.slice())
    return Shape.prototype.point.call(this,p,c,uv)
  }
  for(let side of [-1,1])for(let i=0;i<5;i++){
    triplet.length=0
    leg(geometry,i,side,colour,colour,colour)
    assert.ok(triplet.length>300)
    for(const [flag,u,bone,part] of triplet){
      assert.equal(flag,6)
      assert.equal(bone,i*2+(side>0?1:0))
      assert.ok(part>=0&&part<=4&&u>=0&&u<=1)
    }
    const rest=joints(i,side)
    for(let j=0;j<6;j++){
      const mirror=resting[i*6+j].clone()
      mirror.z*=side
      assert.ok(mirror.distanceTo(rest[j])<1.e-7)
    }
    triplet.length=0
    const x=-.092-i*.114
    paddle(geometry,i,side,section(x),true,colour,colour)
    for(const [flag,v,x0,y] of triplet){
      assert.equal(flag,1)
      assert.equal(x,x0)
      assert.ok(v>=0&&v<=1&&Math.abs(y)<.34)
    }
  }
})
