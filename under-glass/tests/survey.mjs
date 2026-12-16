import {frames as ideal,stats} from './registration.mjs'
import {meter} from './raster.mjs'
const frames=meter().map(({reading},i)=>({...ideal[i],points:ideal[i].points.map(reading)}))
console.log('Projection through the sampled RG16F lens, in sensor pixels')
const show=rows=>{
 const s=stats(rows)
 console.log('n='+s.count,'mean',s.mean.toFixed(4),'median',s.median.toFixed(2),'p90',s.p90.toFixed(2),'max',s.worst.toFixed(4),'px')
}
for(const {name,points} of frames){
 console.log(name)
 for(const {label,target,output,error} of points){
   if(error>Number(process.argv[2]||0))console.log(label,target.join(','),'→',output.map(Math.round).join(','),error.toFixed(1))
 }
 show(points)
}
for(const category of ['fixed','profile','plant','bed','all']){
 process.stdout.write(category+' ')
 show(frames.flatMap(f=>f.points.filter(p=>category==='all'||p.category===category)))
}
