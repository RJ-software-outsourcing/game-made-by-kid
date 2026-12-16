import test from 'node:test'
import assert from 'node:assert/strict'
import {THREE,vec,filterZ} from '../src/core.js'
import {lenses,paneCamera,project,trace} from '../src/optics.js'
import {meter} from './raster.mjs'
import {forward,unwarp,frameScale,correctedPick} from '../src/calibration.js'
import {frames,stats} from './registration.mjs'
import {profilePixels,clayDistance} from '../src/ceramic.js'

const error=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
const camera=new THREE.PerspectiveCamera()

test('all four sensor planes preserve the traced coordinates when resized and zoomed',()=>{
  for(const {i,width,height,points} of frames){
    for(const aspect of [width/height,16/9,4/3,9/16,.41,2.87])for(const zoom of [1,.56,1.31]){
      paneCamera(camera,i,aspect,undefined,0,zoom)
      const [xs,ys]=frameScale(i,aspect,zoom)
      for(const {target,p,label} of points){
        const [u,v]=target
        const ndc=[(2*u/width-1)*xs,(1-2*v/height)*ys]
        const ray=correctedPick(i,aspect,zoom,1,...ndc)
        const point=vec(...p).project(camera)
        assert.ok(error(ray,[point.x,point.y])<1e-6,[i,label,aspect,zoom].join(' / '))
      }
      for(let u of [0,.3,.5,1])for(let v of [0,.22,.75,1]){
        const point=trace(i,u*width,v*height,-6.11).project(camera)
        assert.ok(error([point.x,point.y],[(u*2-1)*xs,(1-2*v)*ys])<1e-8)
      }
    }
  }
})
test('an uncorrected camera and a corrected camera have the same selection logic',()=>{
  for(let i=0;i<4;i++){
    const [width,height]=lenses[i]
    for(const amount of [0,.381,1]){
      for(const [x,y] of [[-.9,-.95],[.28,.68],[0,0],[.18,-.27],[1,1]]){
        const a=correctedPick(i,width/height,1,amount,x,y)
        const [u,v]=unwarp(i,(1+x)*width*.5,(1-y)*height*.5)
        const b=[x+amount*(u*2/width-1-x),y+amount*(1-v*2/height-y)]
        assert.ok(error(a,b)<1e-9)
      }
    }
  }
})

test('lens grid has no folded cells or discontinuities, including near the glass edges',()=>{
  const packed=meter()
  const results=[]
  for(const {i,points} of frames){
    const {dx,dy,m,n,node:read,sample:shader,display}=packed[i]
    const det=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
    let lowest=Infinity
    for(let j=0;j<n-1;j++)for(let k=0;k<m-1;k++){
      const a=read(k,j),b=read(k+1,j),c=read(k,j+1),d=read(k+1,j+1)
      lowest=Math.min(lowest,det(a,b,c),det(d,c,b),det(c,a,d),det(b,d,a))
    }
    assert.ok(lowest/(dx*dy)>.23,'Non-monotone lens '+i)
    for(const {raw,target} of points){
      const z=shader(...target)
      results.push({error:error(display(...raw),target)})
      assert.ok(error(z,raw)<.19)
    }
  }
  const s=stats(results)
  console.log('Sampled RG16F lens, error in sensor pixels',s)
  assert.ok(s.mean<.075&&s.worst<.25)
})

test('the ceramic profile stays registered away from the 6 fitted anchors',()=>{
  const anchors=frames[0].points.filter(p=>p.category==='profile')
  const rest=profilePixels.filter(q=>!anchors.some(p=>error(p.target,q)<.5))
  const output=rest.map(q=>{
    const point=trace(0,...q,8.98)
    return {error:error(forward(0,...project(0,...point.toArray())),q)}
  })
  const s=stats(output)
  console.log('Other traced contour points, error in sensor pixels',s)
  assert.ok(s.mean<2&&s.worst<7)
})

// The projected lip alone cannot guarantee an opening. A distant wall
// that is too thick can cover almost a third of the visible passage.
test('the through-cut stays open right out to the measured inner contour',()=>{
  const rayClear=(x,y)=>{
    const [u,v]=unwarp(0,x,y)
    const a=trace(0,u,v,0),b=trace(0,u,v,10)
    const p=vec()
    for(let i=0;i<=224;i++){
      p.lerpVectors(a,b,i/224)
      if(clayDistance(p.x,p.y,p.z)<0)return false
    }
    return true
  }
  // Read independently between points on the leading edge. These are
  // boundaries of the ceramic, before foreground plants and soil.
  for(const [x,y] of [[561,599],[573,586],[581,579],[589,574],[593,573],[601,572],
    [609,574],[617,574],[625,572],[633,572],[645,571],[653,574],[661,578],
    [669,585],[677,597],[685,603],[689,605],[693,608]]){
    assert.ok(!rayClear(x,y-4)&&rayClear(x,y+4),'inner roof near '+[x,y])
  }
  for(const [y,left,right] of [[627,546,700],[645,543,703],[659,546,702],
    [672,552,698],[687,563,693],[700,575,688],[712,582,683],[728,591,680],
    [743,601,681],[759,613,684]]){
    assert.ok(!rayClear(left-5,y)&&!rayClear(right+5,y),'outer returns at '+y)
    for(let x=left+4;x<=right-4;x++)assert.ok(rayClear(x,y),'blocked ray at '+[x,y])
  }
})

test('the side view preserves the walls of the riser between measured collars',()=>{
  const {sample,display}=meter()[2]
  // Trace all scan lines between the waterline and the lower collar.
  // A few exact endpoints alone could still conceal a bent tube.
  const centre=7.55
  for(const [x,z] of [[1024,filterZ+.724],[1072,filterZ],[1119,filterZ-.724]]){
    const u=project(2,centre,16,z)[0]
    for(let y=75;y<=210;y++){
      const [,v]=sample(x,y)
      assert.ok(Math.abs(display(u,v)[0]-x)<.7,`bent riser at ${x},${y}`)
    }
  }
  const v=project(2,centre,15.731,filterZ)[1]
  for(let x=1024;x<=1119;x++){
    const [u]=sample(x,210)
    assert.ok(Math.abs(display(u,v)[1]-210)<.7,`crooked collar at ${x}`)
  }
})
