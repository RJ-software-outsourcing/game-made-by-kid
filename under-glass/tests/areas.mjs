// Inspect crops of the game and reference in perceptual colour coordinates.
// Large differences locate candidates for inspection. They cannot establish
// that physical materials or three-dimensional shapes match.
import {createRequire} from 'node:module'
import {fileURLToPath} from 'node:url'
const sharp=createRequire(import.meta.url)('sharp')
const reference=fileURLToPath(new URL('./survey/',import.meta.url))
const srgb=Float64Array.from({length:256},(_,k)=>k<=10?k/3294.6:((k/255+.055)/1.055)**2.4)
const rounded=x=>Math.round(100*x)/100

function windows({data,info:{width,height}},step){
 const tiles=[]
 for(let y=0;y<height;y+=step)for(let x=0;x<width;x+=step){
   let l=0,a=0,b=0,v=0,n=0,r=0,g=0,t=0
   for(let i=y;i<Math.min(y+step,height);i++)for(let j=x;j<Math.min(x+step,width);j++){
     const u=3*(j+width*i)
     r+=data[u];g+=data[u+1];t+=data[u+2]
     const R=srgb[data[u]],G=srgb[data[u+1]],B=srgb[data[u+2]]
     const p=Math.cbrt(.4122214708*R+.5363325363*G+.0514459929*B)
     const q=Math.cbrt(.2119034982*R+.6806995451*G+.1073969566*B)
     const s=Math.cbrt(.0883024619*R+.2817188376*G+.6299787005*B)
     const lum=100*(.2104542553*p+.793617785*q-.0040720468*s)
     l+=lum;v+=lum*lum
     a+=100*(1.9779984951*p-2.428592205*q+.4505937099*s)
     b+=100*(.0259040371*p+.7827717662*q-.808675766*s)
     n++
   }
   const sd=Math.sqrt(Math.max(0,v/n-(l/n)**2))
   tiles.push({x,y,l:l/n,a:a/n,b:b/n,sd,rgb:[r/n,g/n,t/n].map(Math.round),n})
 }
 return tiles
}
function compare(reference,actual,step){
 const match=windows(reference,step)
 const output=windows(actual,step).map(({x,y,l,a,b,rgb,n,sd},i)=>{
   const p=match[i],delta=Math.hypot(l-p.l,a-p.a,b-p.b)
   const contrast=Math.abs(sd-p.sd)
   return {x,y,n,delta,contrast,from:p.rgb,to:rgb,loss:Math.hypot(delta,.68*contrast)}
 })
 const size=output.reduce((s,c)=>s+c.n,0)
 const rms=key=>rounded(Math.sqrt(output.reduce((s,c)=>s+c.n*c[key]**2,0)/size))
 return {count:output.length,colour:rms('delta'),contrast:rms('contrast'),tiles:output.sort((a,b)=>b.loss-a.loss)}
}
const [prefix,ids='1234',sides='128,64,32',worst='0']=process.argv.slice(2)
if(!prefix)throw Error('Use node tests/areas.mjs /path/to/capture-prefix [1234] [128,64,32] [worst count]')
const read=path=>sharp(path).removeAlpha().raw().toBuffer({resolveWithObject:true})
for(const i of ids){
 const [target,actual]=await Promise.all([read(reference+i+'.png'),read(prefix+i+'.png')])
 if(target.info.width!==actual.info.width||target.info.height!==actual.info.height)throw Error('Frame sizes differ at '+i)
 for(const step of sides.split(',').map(Number)){
   if(!(step>0))throw Error('Invalid cell size')
   const c=compare(target,actual,step)
   console.log(i,step,c.count,c.colour,c.contrast)
   for(const a of c.tiles.slice(0,Number(worst)))console.log(' ',a.x,a.y,rounded(a.delta),rounded(a.contrast),a.from.join(','),a.to.join(','))
 }
}
