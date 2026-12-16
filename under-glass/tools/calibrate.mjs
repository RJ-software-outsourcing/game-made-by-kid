// Rebuild only the residual lens parameters from measured geometry.
// The input is the tabulated 3-D survey. No image pixels or colours are read.
import {writeFileSync} from 'node:fs'
import {frames} from '../tests/registration.mjs'
import {principal,radial,vignette} from '../src/calibration.js'
import {rocks} from '../src/habitat.js'
import {filterZ} from '../src/core.js'
import {project} from '../src/optics.js'

// A weakly conformal lens keeps magnification similar along perpendicular
// axes. Fit a smooth residual in the oblique part of the pane, holding
// the surveyed rays fixed. The objective combines displacement from the
// strip lens with the Cauchy-Riemann residuals for its first derivatives.
function relax(i,points,terms){
  const w=1254,h=1254,x0=0,x1=w,y0=787,y1=h
  const strength=123,spacing=64,step=8,margin=18
  const nodes=[]
  for(let k=0;k<terms.length;k+=4){
    if(terms[k+1]<y0-180||terms[k+1]>y1+180||terms[k]<x0-180||terms[k]>x1+180)continue
    nodes.push([terms[k],terms[k+1]])
  }
  for(let y=y0+margin;y<=y1-margin;y+=spacing)for(let x=x0+margin;x<=x1-margin;x+=spacing){
    if(nodes.every(([u,v])=>(u-x)**2+(v-y)**2>24**2))nodes.push([x,y])
  }
  const n=2*nodes.length
  const eq=Array.from({length:n},()=>new Float64Array(n+1))
  function loss(at,row,rhs,wt){
    for(let j=0;j<at.length;j++){
      const r=eq[at[j]],a=wt*row[j]
      r[n]+=a*rhs
      for(let k=0;k<at.length;k++)r[at[k]]+=a*row[k]
    }
  }
  function base(x,y){
    const [p,q]=principal(i,x,y)
    const mask=vignette(i,x,y)
    let a=p,b=q
    for(let k=0;k<terms.length;k+=4){
      const f=radial(x,y,terms[k],terms[k+1])*mask
      a+=f*terms[k+2];b+=f*terms[k+3]
    }
    return [a,b]
  }
  const d=1
  function sample(x,y,hold=false){
    const idx=[],idy=[],values=[],dx=[],dy=[]
    const m=vignette(i,x,y),mx=vignette(i,x+d,y),my=vignette(i,x,y+d)
    for(let k=0;k<n/2;k++){
      const [a,b]=nodes[k]
      if(Math.abs(x-a)>180+d||Math.abs(y-b)>180+d)continue
      const f=radial(x,y,a,b)*m
      const u=(radial(x+d,y,a,b)*mx-f)/d,v=(radial(x,y+d,a,b)*my-f)/d
      if(!f&&!u&&!v)continue
      idx.push(2*k);idy.push(2*k+1)
      values.push(f);dx.push(u);dy.push(v)
    }
    if(!idx.length)return
    if(Array.isArray(hold)){
      const [p,q]=base(x,y)
      loss(idx,values,hold[0]-p,10423)
      loss(idy,values,hold[1]-q,21774)
      return
    }
    const outside=Math.max(y0-y,y-y1,x0-x,x-x1,0)
    const edge=Math.min(x,y,w-x,h-y)
    const fixed=hold?1e10:1+Math.min(400,outside*outside*.06)+Math.max(0,68-edge)**2*.073
    loss(idx,values,0,fixed);loss(idy,values,0,fixed)
    if(hold||outside>62||edge<18)return
    const [p,q]=base(x,y),[a,b]=base(x+d,y),[c,e]=base(x,y+d)
    const weight=strength*strength*clamp((edge-23)/51)*clamp((y-y0+23)/56)
    const both=idx.concat(idy)
    loss(both,dx.concat(dy.map(a=>-a)),((e-q)-(a-p))/d,weight)
    loss(both,dy.concat(dx),((q-b)+(p-c))/d,weight)
  }
  for(const {target} of points)sample(...target,true)
  // The jade pebble has a straight major axis. Preserve the whole
  // axis as well as the surveyed centre through the refracting wall.
  const jade=rocks.find(s=>s.jade&&s.r.z>s.r.x)
  for(let j=-6;j<=6;j++){
    if(!j)continue
    const t=j/6,dz=-jade.r.z*t
    sample(746+101*t,967+10.5*t,project(i,jade.p.x,jade.p.y+dz*jade.sz,jade.p.z+dz))
  }
  for(let y=12;y<=h-12;y+=step)for(let x=12;x<=w-12;x+=step)sample(x,y)
  // The small coefficient prior keeps overlapping basis functions stable.
  for(let i=0;i<n;i++)eq[i][i]+=.041
  for(let i=0;i<n;i++){
    const row=eq[i],den=row[i]
    if(!(den>0))throw Error('Singular lens')
    for(let j=i;j<=n;j++)row[j]/=den
    for(let r=0;r<n;r++)if(r!==i){
      const q=eq[r],s=q[i]
      if(!s)continue
      for(let j=i;j<=n;j++)q[j]-=s*row[j]
    }
  }
  const out=terms.slice()
  for(let j=0;j<n/2;j++){
    const [x,y]=nodes[j]
    let at=out.findIndex((k,l)=>!(l%4)&&k===x&&out[l+1]===y)
    if(at<0){at=out.length;out.push(x,y,0,0)}
    for(let k=0;k<2;k++)out[at+k+2]=+(out[at+k+2]+eq[2*j+k][n]).toFixed(6)
  }
  return out
}
function clamp(u){return Math.max(0,Math.min(1,u))}

// The riser is straight. Use the two tangents and the central axis
// between the measured collars to constrain the horizontal residual.
// Give the lower collar a common image height at all three marks.
function alignRiser(points,terms){
  const extra=[]
  for(const [x,z] of [[1024,filterZ+.724],[1048,filterZ+.362],[1072,filterZ],[1095.5,filterZ-.362],[1119,filterZ-.724]]){
    const [raw]=project(2,7.55,16,z)
    for(const y of [79,112,139,159,182,195,205,214]){
      if(points.some(q=>Math.hypot(q.target[0]-x,q.target[1]-y)<9))continue
      let h=principal(2,x,y)[1]
      const mask=vignette(2,x,y)
      for(let k=0;k<terms.length;k+=4)h+=mask*radial(x,y,terms[k],terms[k+1])*terms[k+3]
      const collar=project(2,7.55,15.731,z)[1]
      const weight=Math.max(0,Math.min(1,(y-162)/38))
      h+=(collar+.99*(y-210)-h)*weight
      extra.push({target:[x,y],raw:[raw,h]})
    }
  }
  return points.concat(extra)
}
function solve(i,points){
  const count=points.length
  const system=points.map(({target:[x,y],raw:[a,b]})=>{
    const [u,v]=principal(i,x,y),mask=vignette(i,x,y)
    return [...points.map(({target:[p,q]})=>radial(x,y,p,q)),(a-u)/mask,(b-v)/mask]
  })
  // Gauss-Jordan elimination of a compact, positive definite kernel.
  for(let j=0;j<count;j++){
    const row=system[j],diag=row[j]
    if(!(diag>1e-7))throw Error('Duplicate or coincident survey points')
    for(let k=j;k<count+2;k++)row[k]/=diag
    for(let d=0;d<count;d++)if(j!==d){
      const t=system[d],s=t[j]
      for(let k=j;k<count+2;k++)t[k]-=row[k]*s
    }
  }
  return system.flatMap((row,j)=>[...points[j].target,...row.slice(count).map(v=>+v.toFixed(6))])
}
const fit=frames.map(({i,points})=>{
  const terms=solve(i,points)
  if(i!==2)return terms
  const aligned=alignRiser(points,terms)
  return relax(i,aligned,solve(i,aligned))
})
const file='// Calculated by tools/calibrate.mjs. Each term is x, y, dx, dy in sensor pixels.\n'+
  'export const adjustments = [\n'+fit.map(terms=>'  '+JSON.stringify(terms)).join(',\n')+'\n]\n'
writeFileSync(new URL('../src/lens-fit.js',import.meta.url),file)
