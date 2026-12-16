import {THREE,vec,sat,min,max,abs,exp,sqrt,cos,sin,TAU,rng} from './core.js'

// A regular 3D irradiance cache. Surface coverage and RGB reflectance are
// voxelized from the planted meshes at load. Direct transport traces four
// slopes to the overhead panel, then Jacobi sweeps transfer diffuse light
// between cells. No machine-specific baked light maps are needed.
export function irradiance(scenery,bed){
  const nx=96,ny=64,nz=64,plane=nx*ny,count=plane*nz
  const occ=new Float32Array(count), color=new Float32Array(count*3)
  const key=new Float32Array(count)
  const size=nx/30
  function scatter(x,y,z,w,r,g,b){
    const ix=Math.floor((x+15)*size),iy=Math.floor(y*size),iz=Math.floor((z+10)*size)
    if(ix<0||iy<0||iz<0||ix>=nx||iy>=ny||iz>=nz)return
    const k=ix+nx*iy+plane*iz
    occ[k]+=w
    color[3*k]+=r*r*w/65025
    color[3*k+1]+=g*g*w/65025
    color[3*k+2]+=b*b*w/65025
  }
  for(const g of scenery){
    const {position,pigment}=g.attributes, pts=position.array, paint=pigment.array, ids=g.index.array
    const a=vec(),u=vec(),v=vec(),cross=vec()
    const packed=g.userData.samples
    const get=(v,index)=>{
      v.fromArray(pts,3*index)
      if(packed){v.multiplyScalar(1/2048);v.y+=10}
      return v
    }
    for(let i=0;i<ids.length;i+=3){
      const h=ids[i]*4,m=paint[h+3]
      if(m===7||m===11||m===23)continue
      get(a,ids[i])
      get(u,ids[i+1]).sub(a)
      get(v,ids[i+2]).sub(a)
      const weight=.5*cross.crossVectors(u,v).length()*size*size
      const steps=min(25,max(1,Math.ceil(sqrt(weight*2))))
      const w=weight*(m===8||m===9||m===10||m===24?.43:2.6)*2/(steps*(steps+1))
      for(let s=0;s<steps;s++)for(let t=0;t<steps-s;t++){
        const f=(s+.333)/steps,h2=(t+.333)/steps
        scatter(a.x+f*u.x+h2*v.x,a.y+f*u.y+h2*v.y,a.z+f*u.z+h2*v.z,w,paint[h],paint[h+1],paint[h+2])
      }
    }
  }
  for(const {x,y,z,s,warm} of bed){
    scatter(x,y,z,2,warm?164:77,warm?105:64,warm?66:47)
    scatter(x,y-s,z,4,47,36,25)
  }
  for(let k=0;k<count;k++){
    if(!occ[k])continue
    for(let c=0;c<3;c++)color[3*k+c]/=occ[k]
    occ[k]=1-exp(-occ[k]*.93)
  }
  const field=new Float32Array(count)
  for(const [mx,mz,power] of [[.31,.14,.36],[-.24,-.21,.26],[.05,-.25,.22],[0,.38,.16]]){
    for(let y=ny-1;y>=0;y--){
      const dx=Math.round(y*mx)-Math.round((y-1)*mx)
      const dz=Math.round(y*mz)-Math.round((y-1)*mz)
      for(let z=0;z<nz;z++)for(let x=0;x<nx;x++){
        const k=x+nx*y+plane*z
        const outside=y===ny-1||x+dx<0||x+dx>=nx||z+dz<0||z+dz>=nz
        const incoming=outside?1:field[k+nx+dx+plane*dz]*.995
        key[k]+=power*incoming
        field[k]=incoming*(1-.94*occ[k])
      }
    }
  }
  let previous=new Float32Array(count*3),next=new Float32Array(count*3)
  const emission=new Float32Array(count*3)
  for(let k=0;k<count;k++){
    for(let c=0;c<3;c++){
      const idx=3*k+c
      previous[idx]=emission[idx]=key[k]*occ[k]*color[idx]*1.48
    }
  }
  for(let pass=0;pass<11;pass++){
    for(let z=1;z<nz-1;z++)for(let y=1;y<ny-1;y++)for(let x=1;x<nx-1;x++){
      const k=x+nx*y+plane*z
      for(let i=3*k;i<3*k+3;i++){
        const received=(previous[i-3]+previous[i+3]+previous[i-3*nx]+previous[i+3*nx]+previous[i-3*plane]+previous[i+3*plane])/6
        next[i]=emission[i]+received*(.967-occ[k]*(.94-.68*color[i]))
      }
    }
    ;[next,previous]=[previous,next]
  }
  const bytes=new Uint8Array(4*count)
  for(let k=0;k<count;k++){
    for(let c=0;c<3;c++)bytes[4*k+c]=Math.round(255*sat(sqrt(previous[3*k+c])))
    bytes[4*k+3]=Math.round(255*sat(key[k]))
  }
  const cache=new THREE.Data3DTexture(bytes,nx,ny,nz)
  cache.magFilter=cache.minFilter=THREE.LinearFilter
  cache.format=THREE.RGBAFormat
  cache.needsUpdate=true
  return cache
}

// Periodic flow noise and the energy deposited by refracted wave normals.
// The two periods scroll independently so crossing caustics split and merge.
export function waterTexture(){
  const r=rng(553),n=512,total=n*n,bytes=new Uint8Array(4*total)
  const lookup=(x,y)=>(x&511)+512*(y&511)
  for(let i=0;i<total;i++){
    bytes[4*i]=r(0,256)
    bytes[4*i+1]=r(0,256)
  }
  // Each direction has an integer frequency. All points on a phase
  // line see the same sine. Evaluate just that interval, including its
  // negative half, to keep the wave heights bit-identical at every cell.
  const wave=new Float64Array(36*n)
  for(let channel=2;channel<=3;channel++){
    const h=new Float32Array(total),density=new Float32Array(total)
    for(let i=0;i<19;i++){
      const a=r(0,TAU),f=r(2,9),kx=Math.round(cos(a)*f),ky=Math.round(sin(a)*f),shift=r(0,TAU)
      const low=(Math.min(0,kx)+Math.min(0,ky))*(n-1)
      const high=(Math.max(0,kx)+Math.max(0,ky))*(n-1)
      for(let k=low;k<=high;k++)wave[k-low]=sin(k*TAU/n+shift)*1580/(f*f)
      for(let y=0,j=0;y<n;y++){
        let phase=y*ky-low
        for(let x=0;x<n;x++,j++,phase+=kx)h[j]+=wave[phase]
      }
    }
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      const a=x+h[lookup(x+1,y)]-h[lookup(x-1,y)]
      const b=y+h[lookup(x,y+1)]-h[lookup(x,y-1)]
      const p=Math.floor(a),q=Math.floor(b),u=a-p,v=b-q
      density[lookup(p,q)]+=(1-u)*(1-v)
      density[lookup(p+1,q)]+=u*(1-v)
      density[lookup(p,q+1)]+=(1-u)*v
      density[lookup(p+1,q+1)]+=u*v
    }
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      let d=0
      for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++)d+=density[lookup(x+i,y+j)]*(i?1:2)*(j?1:2)
      bytes[(x+y*n)*4+channel]=255*sat((d/16-.48)*.33)
    }
  }
  const tex=new THREE.DataTexture(bytes,n,n)
  tex.generateMipmaps=true
  tex.magFilter=THREE.LinearFilter
  tex.minFilter=THREE.LinearMipmapLinearFilter
  tex.wrapS=tex.wrapT=THREE.RepeatWrapping
  tex.needsUpdate=true
  return tex
}
