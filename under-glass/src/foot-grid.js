// Walking legs need the real triangles beneath an animal. Build a small
// index of runs of adjacent faces during construction. Dense surfaces are
// already ordered along the grain of the wood, rock and filter patches.
const {floor,min,max}=Math
const header=7
export function footGrid(g,resolution=3){
  if(!g.boundingBox)g.computeBoundingBox()
  const bounds=g.boundingBox,idx=g.index.array,xyz=g.attributes.position.array
  const x0=floor(bounds.min.x*resolution),x1=floor(bounds.max.x*resolution)
  const y0=floor(bounds.min.y*resolution),y1=floor(bounds.max.y*resolution)
  const z0=floor(bounds.min.z*resolution),z1=floor(bounds.max.z*resolution)
  const w=x1-x0+1,h=y1-y0+1,d=z1-z0+1,n=w*h*d
  const stride=w*h,offset=-(x0+y0*w+z0*stride)
  if(!Number.isInteger(resolution)||resolution<1||n<=0||n>4194304||idx.length/3>0x1000000)
    throw Error('Invalid foothold grid')
  // Temporary linked lists. Zero is the empty chain. Preserve original
  // face order when flattening to make equal contacts deterministic.
  const tail=new Uint32Array(n)
  let links=new Uint32Array(max(1024,idx.length>>4)),next=2
  for(let i=0,tri=0;i<idx.length;i+=3,tri++){
    const a=idx[i]*3,b=idx[i+1]*3,c=idx[i+2]*3
    const x=floor(min(xyz[a],xyz[b],xyz[c])*resolution),X=floor(max(xyz[a],xyz[b],xyz[c])*resolution)
    const y=floor(min(xyz[a+1],xyz[b+1],xyz[c+1])*resolution),Y=floor(max(xyz[a+1],xyz[b+1],xyz[c+1])*resolution)
    const z=floor(min(xyz[a+2],xyz[b+2],xyz[c+2])*resolution),Z=floor(max(xyz[a+2],xyz[b+2],xyz[c+2])*resolution)
    for(let k=z;k<=Z;k++)for(let j=y;j<=Y;j++){
      const row=offset+k*stride+j*w
      for(let t=x;t<=X;t++){
        const key=row+t,last=tail[key]
        const item=links[last],extra=item&255
        if(last&&extra<255&&(item>>>8)+extra+1===tri){
          links[last]++
          continue
        }
        if(next+1>=links.length){
          const more=new Uint32Array(links.length*2)
          more.set(links)
          links=more
        }
        links[next]=tri<<8
        links[next+1]=last
        tail[key]=next
        next+=2
      }
    }
  }
  const data=new Uint32Array(header+n+(next>>1))
  const fields=new Int32Array(data.buffer,0,header)
  fields.set([x0,y0,z0,w,h,d,resolution])
  let bottom=data.length
  data[header+n]=bottom
  for(let i=n-1;i>=0;i--){
    for(let j=tail[i];j;j=links[j+1])data[--bottom]=links[j]
    data[header+i]=bottom
  }
  return data
}

export function partition(g){
  const raw=g.userData.foothold??=footGrid(g),idx=g.index.array
  const [x0,y0,z0,w,h,d,k]=new Int32Array(raw.buffer,raw.byteOffset,header)
  const mark=new Uint8Array(idx.length/3)
  let turn=0
  return (p,r,visit)=>{
    if(++turn>255){mark.fill(0);turn=1}
    const x=max(0,floor(k*(p.x-r))-x0),X=min(w-1,floor(k*(p.x+r))-x0)
    const y=max(0,floor(k*(p.y-r))-y0),Y=min(h-1,floor(k*(p.y+r))-y0)
    const z=max(0,floor(k*(p.z-r))-z0),Z=min(d-1,floor(k*(p.z+r))-z0)
    if(X<x)return
    for(let row=z;row<=Z;row++)for(let s=y;s<=Y;s++){
      const start=header+w*(s+h*row)
      for(let j=raw[start+x],end=raw[start+X+1];j<end;j++){
        const code=raw[j],first=code>>>8,last=first+(code&255)
        for(let t=first;t<=last;t++){
          if(mark[t]===turn)continue
          mark[t]=turn
          const key=t*3
          visit(idx[key],idx[key+1],idx[key+2])
        }
      }
    }
  }
}

// Intersect a camera arm with the rendered hardscape. The round contact
// shapes do not include every splinter on the wood. Traverse their real
// triangles in order along the ray, sharing the foot-placement grid.
// The distance is in world units along a normalized viewing direction.
export function hardscapeRay(g){
  const data=g.userData.foothold??=footGrid(g)
  const [x0,y0,z0,w,h,d,k]=new Int32Array(data.buffer,data.byteOffset,header)
  const points=g.attributes.position.array,indices=g.index.array
  function intersect(t,x,y,z,u,v,f){
    const a=indices[t]*3,b=indices[t+1]*3,c=indices[t+2]*3
    const ax=points[a],ay=points[a+1],az=points[a+2]
    const bx=points[b]-ax,by=points[b+1]-ay,bz=points[b+2]-az
    const cx=points[c]-ax,cy=points[c+1]-ay,cz=points[c+2]-az
    const px=v*cz-f*cy,py=f*cx-u*cz,pz=u*cy-v*cx
    const det=bx*px+by*py+bz*pz
    if(Math.abs(det)<1e-12)return Infinity
    const dx=x-ax,dy=y-ay,dz=z-az
    const s=(dx*px+dy*py+dz*pz)/det
    if(s<0||s>1)return Infinity
    const qx=dy*bz-dz*by,qy=dz*bx-dx*bz,qz=dx*by-dy*bx
    const r=(u*qx+v*qy+f*qz)/det
    if(r<0||r+s>1)return Infinity
    const t0=(cx*qx+cy*qy+cz*qz)/det
    return t0>0?t0:Infinity
  }
  return function trace(origin,dir,range){
    if(!(range>0))return 0
    const x=origin.x,y=origin.y,z=origin.z,u=dir.x,v=dir.y,f=dir.z
    let i=floor(k*x),j=floor(k*y),l=floor(k*z)
    const su=Math.sign(u),sv=Math.sign(v),sf=Math.sign(f)
    const du=su?1/(k*Math.abs(u)):Infinity
    const dv=sv?1/(k*Math.abs(v)):Infinity
    const df=sf?1/(k*Math.abs(f)):Infinity
    let a=su?((u>0?i+1:i)/k-x)/u:Infinity
    let b=sv?((v>0?j+1:j)/k-y)/v:Infinity
    let c=sf?((f>0?l+1:l)/k-z)/f:Infinity
    i-=x0;j-=y0;l-=z0
    let nearest=range
    for(;;){
      if(i>=0&&i<w&&j>=0&&j<h&&l>=0&&l<d){
        const key=header+i+w*(j+h*l)
        for(let n=data[key],stop=data[key+1];n<stop;n++){
          const code=data[n],first=(code>>>8)*3,end=first+3*(code&255)
          for(let t=first;t<=end;t+=3){
            const hit=intersect(t,x,y,z,u,v,f)
            if(hit<nearest)nearest=hit
          }
        }
      }
      if(nearest<=min(a,b,c))return nearest
      if(a<=b&&a<=c){a+=du;i+=su}
      else if(b<=c){b+=dv;j+=sv}
      else{c+=df;l+=sf}
    }
  }
}
