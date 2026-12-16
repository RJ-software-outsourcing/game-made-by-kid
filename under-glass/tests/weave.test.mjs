import test from 'node:test'
import assert from 'node:assert/strict'
import {vec,rng,mix} from '../src/core.js'
import {taperDistance} from '../src/lattice.js'
import {mould,poles,weaveDistance,weaveTexture,growAroundWeave} from '../src/weave.js'
import {Shape} from '../src/shape.js'
import {Habitat} from '../src/habitat.js'

test('the tangent cone follows the actual swept radius along every tapered rod',()=>{
  const r=rng(557001),q=vec(),diff=vec()
  let count=0
  for(const [a,b,start,end] of poles){
    const axis=b.clone().sub(a),l=axis.lengthSq()
    assert.ok(l>(end-start)**2)
    for(let i=0;i<4;i++){
      const p=a.clone().lerp(b,r(-.3,1.3)).add(vec(r(-.3,.3),r(-.3,.3),r(-.3,.3)))
      const d=taperDistance(q.subVectors(p,a),axis,l,start,end)
      let reference=Infinity
      for(let j=0;j<=512;j++){
        const t=j/512
        const radius=mix(start,end,t)
        reference=Math.min(reference,diff.subVectors(p,a).addScaledVector(axis,-t).length()-radius)
      }
      assert.ok(d<=reference+1e-8&&reference-d<(Math.sqrt(l)+Math.abs(end-start))/1024+1e-8)
      count++
    }
  }
  assert.ok(count>3000)
})

test('smooth lattice joints share contact geometry with the rendered mesh',()=>{
  const ds=mould(),g=new Shape(),w=new Habitat()
  ds.emit(g,[56,55,57])
  const p=vec(),n=vec(),q=vec()
  let count=0,peak=0,normalErrors=0,missed=0
  for(let i=0;i<g.xyz.length;i+=3){
    p.fromArray(g.xyz,i)
    const d=weaveDistance(p,n)
    peak=Math.max(peak,Math.abs(d))
    if(n.lengthSq()<.99)normalErrors++
    if(i%27===0){
      q.copy(p).addScaledVector(n,.016)
      if(w.distance(q,false,.132)>.035)missed++
      growAroundWeave(q.copy(p).addScaledVector(n,-.033))
      if(weaveDistance(q)<-.001)missed++
    }
    count++
  }
  console.log({count,peak,normalErrors,missed})
  assert.ok(count>30000)
  assert.ok(peak<ds.h*.77)
  assert.equal(normalErrors,0)
  assert.equal(missed,0)
})

test('deflection texture matches the full contact grid on both sides of each strut',()=>{
  const grid=mould(),{image:{width:w,height:h,depth:d,data}}=weaveTexture()
  assert.deepEqual([w,h,d],grid.size)
  assert.equal(data.length,w*h*d)
  let count=0,peak=0,clipped=0
  for(let i=0;i<data.length;i++){
    if(grid.data[i]>.123)continue
    const encoded=(data[i]/255-.5)*.348
    if(!data[i])clipped++
    peak=Math.max(peak,Math.abs(encoded-grid.data[i]))
    count++
  }
  console.log({count,peak,clipped})
  assert.ok(count>370000)
  assert.equal(clipped,0)
  assert.ok(peak<.00069)
})

function sampler(texture){
  const {data,width:w,height:h,depth:d}=texture.image
  const cell=vec(),grid=mould()
  return p=>{
    cell.copy(p).sub(grid.low).multiplyScalar(1/grid.h)
    const x=Math.floor(cell.x),y=Math.floor(cell.y),z=Math.floor(cell.z)
    const a=cell.x-x,b=cell.y-y,c=cell.z-z
    let v=0
    for(let k=0;k<2;k++)for(let j=0;j<2;j++)for(let i=0;i<2;i++){
      const index=Math.max(0,Math.min(w-1,x+i))+w*(Math.max(0,Math.min(h-1,y+j))+
        h*Math.max(0,Math.min(d-1,z+k)))
      const weight=(i?a:1-a)*(j?b:1-b)*(k?c:1-c)/255
      v+=data[index]*weight
    }
    return (v-.5)*.348
  }
}

// Sample between texture coordinates, including near concave forks.
// Repeat the shader sweep from free space to a point behind each strut.
test('moving leaves stop at the first solid, including large deflections',()=>{
  const tex=sampler(weaveTexture()),g=new Shape()
  mould().emit(g,[53,52,53])
  const p=vec(),n=vec(),r=rng(441868),start=vec(),end=vec(),pace=vec(),q=vec()
  let count=0,missed=0,peak=0,crossings=0,clear=0
  for(let j=0;j<g.xyz.length;j+=3){
    p.fromArray(g.xyz,j)
    weaveDistance(p,n)
    start.copy(p).addScaledVector(n,r(.018,.213))
    growAroundWeave(start)
    end.copy(p).addScaledVector(n,-r(.004,.411))
    if(weaveDistance(end)>.04)clear++
    const travel=end.distanceTo(start)
    pace.subVectors(end,start).normalize()
    let free=0
    for(let k=0;k<14;k++){
      const gap=tex(q.copy(start).addScaledVector(pace,free))
      const step=Math.max(0,gap-.0036)*.72
      free=Math.min(free+step,travel)
      if(free>=travel||step<.0012)break
    }
    const penetration=-weaveDistance(q.copy(start).addScaledVector(pace,free))
    peak=Math.max(peak,penetration)
    if(penetration>.001)missed++
    // Validate the whole accepted movement against the finer CPU query.
    for(let t=.002;t<free;t+=.006){
      if(weaveDistance(q.copy(start).addScaledVector(pace,t))<-.001){crossings++;break}
    }
    count++
  }
  console.log({count,missed,peak,crossings,clear})
  assert.ok(clear>15000)
  assert.equal(missed,0)
  assert.equal(crossings,0)
})
