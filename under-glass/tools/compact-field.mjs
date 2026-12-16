// The six lobes are independent radiance volumes. Fit their trilinear samples
// in *linear* light, then reapply the square root encoding. The high
// frequency light on stationary surfaces and the bed chart are unchanged.
import {readFileSync,writeFileSync} from 'node:fs'
import {gunzipSync,gzipSync} from 'node:zlib'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {decodeLighting} from '../src/transport.js'

// Project the hardware's clamped piecewise-linear basis onto a smaller
// grid. For fixed Y and Z this minimises integrated squared error along
// X. The three separable projections are the 3-D trilinear solution.
// Units are destination texels. Integrate pairs of linear segments
// exactly with two-point Gaussian quadrature at their combined knots.
export function projection(n,m){
  if(m>n||m<2)throw Error('Invalid projection grid')
  const matrix=Array.from({length:m},()=>new Float64Array(n))
  const mass=new Float64Array(m),edge=new Float64Array(m)
  const knots=[0,m]
  for(const size of [n,m])for(let j=0;j<size;j++)knots.push((j+.5)*m/size)
  knots.sort((a,b)=>a-b)
  const basis=(x,N)=>{
    const p=Math.max(0,Math.min(N-1,x*N/m-.5)),j=Math.min(N-2,Math.floor(p))
    return [j,p-j]
  }
  for(let k=1;k<knots.length;k++){
    const d=(knots[k]-knots[k-1])*.5
    if(d<1e-10)continue
    for(let sign of [1,-1]){
      const x=knots[k-1]+d*(1+sign/Math.sqrt(3))
      const [i,u]=basis(x,m),[j,v]=basis(x,n)
      matrix[i][j]+=d*(1-u)*(1-v)
      matrix[i+1][j]+=d*u*(1-v)
      matrix[i][j+1]+=d*(1-u)*v
      matrix[i+1][j+1]+=d*u*v
      mass[i]+=d*(1-u)*(1-u)
      mass[i+1]+=d*u*u
      edge[i]+=d*u*(1-u)
    }
  }
  // The destination Gram matrix is tridiagonal. Solve all of the
  // right-hand sides once, then reuse the kernel on every scanline.
  for(let i=1;i<m;i++){
    const r=edge[i-1]/mass[i-1]
    mass[i]-=r*edge[i-1]
    for(let j=0;j<n;j++)matrix[i][j]-=r*matrix[i-1][j]
  }
  for(let i=m-1;i>=0;i--)for(let j=0;j<n;j++){
    const next=i<m-1?edge[i]*matrix[i+1][j]:0
    matrix[i][j]=(matrix[i][j]-next)/mass[i]
  }
  return matrix.map(row=>{
    const result=[]
    let sum=0
    for(let j=0;j<n;j++)if(Math.abs(row[j])>0.00074){sum+=row[j];result.push({j,w:row[j]})}
    for(const tap of result)tap.w/=sum
    return result
  })
}
export function filterLobes(source,n,m){
  if(!Number.isInteger(m)||m%2||m<2||m>n||source.length!==36*n**3)throw Error('Invalid radiance volume')
  const w=1.5*n,s=1.5*m
  const xr=projection(w,s),yr=projection(n,m)
  const final=new Uint8Array(36*m**3)
  const plane=new Float32Array(4*s*n),slab=new Float32Array(4*s*m*n)
  let dest=0
  for(let face=0;face<6;face++){
    for(let z=0;z<n;z++){
      // Resolve X and Y within this slab.
      let next=0
      for(let y=0;y<n;y++){
        const start=4*w*(y+n*(z+n*face))
        for(let x=0;x<s;x++)for(let c=0;c<4;c++){
          let v=0
          const list=xr[x]
          for(let k=0;k<list.length;k++){
            const {j,w}=list[k],a=source[start+4*j+c]
            v+=a*a*w
          }
          plane[next++]=v
        }
      }
      for(let y=0;y<m;y++){
        const start=4*s*(y+m*z)
        const list=yr[y]
        for(let l=0;l<4*s;l++){
          let v=0
          for(let k=0;k<list.length;k++)v+=plane[4*s*list[k].j+l]*list[k].w
          slab[start+l]=v
        }
      }
    }
    for(let z=0;z<m;z++){
      const list=yr[z],count=4*s*m
      for(let l=0;l<count;l++){
        let v=0
        for(let k=0;k<list.length;k++)v+=slab[count*list[k].j+l]*list[k].w
        final[dest++]=Math.min(255,Math.round(Math.sqrt(Math.max(0,v))))
      }
    }
  }
  return final
}
export function reduce(file,m){
  const bytes=gunzipSync(file)
  const h=bytes.subarray(0,16)
  const {volume,bed,size}=decodeLighting(bytes)
  const data=filterLobes(volume.image.data,size,m)
  h.writeUInt16LE(m,4)
  const raw=Buffer.concat([h,data,bed.image.data])
  for(let i=raw.length-1;i>=20;i--)raw[i]-=raw[i-4]
  return gzipSync(raw,{level:8})
}

if(process.argv[1]&&fileURLToPath(import.meta.url)===resolve(process.argv[1])){
  const [source,dest,size]=process.argv.slice(2)
  if(!size||resolve(source)===resolve(dest))throw Error('Usage: node tools/compact-field.mjs source.bin dest.bin grid-height')
  const output=reduce(readFileSync(source),Number(size))
  writeFileSync(dest,output)
  console.log('Mobile volume',(output.length/1048576).toFixed(2),'MiB, grid height',size)
}
