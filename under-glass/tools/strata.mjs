import {writeFileSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
import {THREE} from '../src/core.js'
import {Habitat} from '../src/habitat.js'
import {grainBeds} from '../src/landscape.js'
import {bedMeshes} from '../src/occlusion.js'
import {subdivide} from '../src/grain-lod.js'
import {area,cols,rows,radii,rate,grainHash,quantize} from '../src/strata.js'

// Rasterise both ends of the grain LOD transition. The height field
// used to grow the plants and construct the tank is independent of this.
const scale=rate*2,w=2*cols-1,h=2*rows-1
const {min,max,floor,ceil,sqrt}=Math
function rasterize(data,vertices,ia,ib,ic){
  const x=vertices[ia],y=vertices[ia+1],z=vertices[ia+2]
  const a=vertices[ib]-x,b=vertices[ib+2]-z,c=vertices[ic]-x,d=vertices[ic+2]-z
  const det=a*d-c*b
  if(Math.abs(det)<1e-10)return
  const x0=max(0,ceil(x+min(0,a,c))),x1=min(w-1,floor(x+max(0,a,c)))
  const z0=max(0,ceil(z+min(0,b,d))),z1=min(h-1,floor(z+max(0,b,d)))
  const dy=vertices[ib+1]-y,dv=vertices[ic+1]-y
  for(let j=z0;j<=z1;j++)for(let i=x0;i<=x1;i++){
    const u=((i-x)*d-(j-z)*c)/det,v=((j-z)*a-(i-x)*b)/det
    if(u<0||v<0||u+v>1)continue
    const k=j*w+i
    data[k]=max(data[k],y+u*dy+v*dv)
  }
}

function layer(data,m,g){
  const ix=g.index.array,pos=g.attributes.position.array,M=m.instanceMatrix.array
  const v=new Float64Array(pos.length)
  for(let t=0;t<m.count*16;t+=16){
    for(let k=0;k<pos.length;k+=3){
      const x=pos[k],y=pos[k+1],z=pos[k+2]
      v[k]=scale*(15+M[t+12]+x*M[t]+y*M[t+4]+z*M[t+8])
      v[k+1]=M[t+13]+x*M[t+1]+y*M[t+5]+z*M[t+9]
      v[k+2]=scale*(10+M[t+14]+x*M[t+2]+y*M[t+6]+z*M[t+10])
    }
    for(let k=0;k<ix.length;k+=3)rasterize(data,v,3*ix[k],3*ix[k+1],3*ix[k+2])
  }
}

function dilate(data,r,world,output){
  // Subtract the radius after lifting the sphere centre. This keeps
  // the ordinary gap test valid for all the sampled carapace sizes.
  const offsets=[],loss=[]
  // Give the kernel an extra half-texel on pitched and vertical faces.
  r+=.008
  const width=floor(scale*r)
  for(let j=-width;j<=width;j++)for(let i=-width;i<=width;i++){
    const depth=r*r-(i*i+j*j)/(scale*scale)
    if(depth>=0){offsets.push(j*w+i);loss.push(r-sqrt(depth))}
  }
  let peak=0,mean=0,big=0,saturated=0
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    const x=i/rate-15,z=j/rate-10,k=2*(j*w+i)
    let y=0
    if(2*i>=width&&2*i+width<w&&2*j>=width&&2*j+width<h){
      for(let t=0;t<offsets.length;t++)y=max(y,data[k+offsets[t]]-loss[t])
    }else for(let dv=-width;dv<=width;dv++)for(let du=-width;du<=width;du++){
      if(2*i+du<0||2*i+du>=w||2*j+dv<0||2*j+dv>=h)continue
      const depth=r*r-(du*du+dv*dv)/(scale*scale)
      if(depth>=0)y=max(y,data[k+dv*w+du]+sqrt(depth)-r)
    }
    const correction=max(0,y+.006-world.height(x,z))
    const code=quantize(correction)
    peak=max(peak,correction);mean+=correction
    if(correction>.24)big++
    if(code===255)saturated++
    output[i+j*cols]=code
  }
  console.log({r,peak,mean:mean/area,big,saturated})
  if(saturated)throw Error('Grain contact outside the encoding range')
}

const world=new Habitat(),scene=new THREE.Scene()
grainBeds(scene,world,new THREE.MeshBasicMaterial())
const bins=bedMeshes(scene),data=new Float32Array(w*h)
for(const m of bins){
  layer(data,m,m.geometry)
  layer(data,m,subdivide(m.geometry))
}
const result=Buffer.alloc(16+radii.length*area)
result.write('BANK')
result.writeUInt32LE(grainHash(bins),4)
result.writeUInt16LE(cols,8)
result.writeUInt16LE(rows,10)
result.writeUInt16LE(radii.length,12)
result.writeUInt16LE(1,14)
for(let i=0;i<radii.length;i++)dilate(data,radii[i],world,result.subarray(16+i*area))
const encoded=gzipSync(result,{level:9})
writeFileSync(process.argv[2]||'assets/strata.bin',encoded)
console.log({bytes:encoded.length,elapsed:process.uptime()})
