// Build potentially visible sets for the four stationary cameras. Rasterise
// the live mesh in a sequence of wind poses and subpixel sampling phases.
// Include every winning packet, then expand the set against the furthest
// depth in the swept envelope, with a guard band for thin, moving shoots.
import {writeFileSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
import {THREE,materials} from '../src/core.js'
import {lenses,paneCamera} from '../src/optics.js'
import {groupShoots} from '../src/shoals.js'
import {catalogue,packetSize as coarse} from '../src/coverage.js'
import {reflectedCamera} from './reflected.mjs'
import {sceneAtRest} from './visibility.mjs'
import {Diver} from '../src/diver.js'
import {Colony} from '../src/colony.js'
import {Currents} from '../src/currents.js'
import {Gravel} from '../src/gravel.js'

const [,,file,samples='16',scale='2',guard='.12',test='0123',mode='standard']=process.argv
const reflected=mode==='reflected'
const fine=mode==='fine'||reflected,packetSize=fine?1:coarse,packet=3*packetSize
if(!file)throw Error('Usage: node tools/sets.mjs output.bin [poses resolution-scale clearance views]')
const {scene,world,growth,fx}=sceneAtRest(reflected)
const foliage=groupShoots(scene,fx.plant,growth)
if(reflected)foliage.secondary(true)
scene.updateMatrixWorld()
const selected=reflected?{children:foliage.batches.map(b=>b.object)}:scene
const {entries,count,hash}=catalogue(selected,fx,packetSize)
const visible=reflected?new Uint16Array(count):new Uint8Array(count)
const camera=new THREE.PerspectiveCamera(),matrix=new THREE.Matrix4(),mv=new THREE.Matrix4()
const size=Math.max(...entries.map(e=>e.g.attributes.position.count))
const x=new Float32Array(size),y=new Float32Array(size),d=new Float32Array(size)
const {min,max,ceil,floor,round,cos,sin,abs,exp}=Math

// The filter flow and animals cause larger deflections than the ambient
// wave alone. Include them in the sample set. Keep the first pose pristine.
function movement(){
  world.currents=new Currents(world)
  const p=new Diver(world),colony=new Colony(world,p,growth),gravel=new Gravel(world)
  const poses=[]
  let t=0
  for(let i=0;i<+samples;i++){
    const end=i*2.39996
    while(t<end){
      const dt=min(1/60,end-t)
      t+=dt
      for(const pad of world.pads)pad.advance(dt)
      world.currents.tick(dt,t,p,colony.animals)
      gravel.tick(dt,p,colony.animals)
      colony.tick(dt,t,p,gravel)
      growth.update(dt,t,p,colony.animals)
    }
    poses.push({t,bends:fx.uniforms.bends.value.image.data.slice()})
    if(i%4===3)console.log('sampled',i+1,'poses')
  }
  return poses
}
const poses=movement()
function station(i){
  const bit=1<<i
  const [sx,sy]=lenses[i%4],width=round(sx*scale),height=round(sy*scale)
  const eye=reflected?reflectedCamera(i):camera
  if(!reflected)paneCamera(camera,i,sx/sy)
  const vp=new THREE.Matrix4().multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse)
  const sun=eye.isOrthographicCamera
  const n=width*height
  const front=new Float32Array(n),faces=new Int32Array(n),deepest=new Float32Array(n)
  const rest=new Float32Array(n).fill(512),baseIds=new Int32Array(n).fill(-1)
  function project(entry,instance,j,dx,dy){
    const {t,bends}=poses[j]
    const {mesh,plant,pile,g}=entry
    if(pile)mesh.getMatrixAt(instance,matrix)
    else matrix.copy(mesh.matrixWorld)
    const e=pile?vp.elements:mv.multiplyMatrices(vp,matrix).elements
    const m=matrix.elements
    const pos=g.attributes.position.array,aux=g.attributes.params.array
    for(let k=0;k<pos.length/3;k++){
      let a=pos[k*3],b=pos[k*3+1],c=pos[k*3+2]
      if(pile){
        // Exposed stones flatten on the pane. Match the deformation
        // in the vertex shader before using them as occluders.
        const px=a*m[0]+b*m[4]+c*m[8]+m[12]
        const py=a*m[1]+b*m[5]+c*m[9]+m[13]
        const pz=a*m[2]+b*m[6]+c*m[10]+m[14]
        a=max(-14.999,min(14.999,px));b=max(.015,py);c=max(-9.999,min(9.999,pz))
      }
      if(plant){
        const weight=aux[4*k+3]
        const flow=sin(1.28*t+.73*a+.3*c+.34*b)
        const plume=exp(-.24*(a-7.55)**2-.37*(b-18)**2)
        const id=4*round(aux[4*k+2])
        const rx=a+weight*(bends[id]+.053*flow),ry=b+weight*(bends[id+1]+.017*cos(a+t))
        const rz=c+weight*(bends[id+2]+.025*cos(.73*t+c)+plume*(.32+.15*flow))
        a=min(14.992,max(-14.992,rx));b=min(19.398,max(.014,ry));c=min(9.992,max(-9.992,rz))
      }
      const z=e[3]*a+e[7]*b+e[11]*c+e[15]
      d[k]=sun?-(a*eye.matrixWorldInverse.elements[2]+b*eye.matrixWorldInverse.elements[6]+c*eye.matrixWorldInverse.elements[10]+eye.matrixWorldInverse.elements[14]):z
      x[k]=width*.5*(1+(e[0]*a+e[4]*b+e[8]*c+e[12])/z)+dx
      y[k]=height*.5*(1-(e[1]*a+e[5]*b+e[9]*c+e[13])/z)+dy
    }
  }
  function draw(entry,instance,zbuf,tags){
    const {index,start,pile}=entry
    // The airlift reads the primary background through two curved walls.
    // Its opaque proxy remains valid in the reflected and shadow cameras.
    const tag=!reflected&&!pile&&!entry.plant?entry.g.attributes.pigment.array:null
    for(let k=0;k<index.length;k+=3){
      if(tag&&tag[4*index[k]+3]===materials.amber)continue
      const a=index[k],b=index[k+1],c=index[k+2]
      const ax=x[a],ay=y[a],bx=x[b],by=y[b],cx=x[c],cy=y[c]
      const x0=max(0,ceil(min(ax,bx,cx))),x1=min(width-1,floor(max(ax,bx,cx)))
      if(x0>x1)continue
      const y0=max(0,ceil(min(ay,by,cy))),y1=min(height-1,floor(max(ay,by,cy)))
      if(y0>y1)continue
      const ex=bx-ax,ey=by-ay,fx=cx-ax,fy=cy-ay
      const det=ex*fy-ey*fx
      if(abs(det)<1e-9)continue
      const ix=fy/det,iy=-fx/det,jx=-ey/det,jy=ex/det
      const az=sun?d[a]:1/d[a],bz=(sun?d[b]:1/d[b])-az,cz=(sun?d[c]:1/d[c])-az
      const id=start+(pile?instance:floor(k/packet))
      for(let v=y0;v<=y1;v++){
        let r=(x0-ax)*ix+(v-ay)*iy,s=(x0-ax)*jx+(v-ay)*jy
        for(let u=x0;u<=x1;u++,r+=ix,s+=jx){
          if(r<0||s<0||r+s>1)continue
          const l=u+v*width,w=az+r*bz+s*cz,depth=sun?w:1/w
          if(depth>=zbuf[l])continue
          zbuf[l]=depth;tags[l]=id
        }
      }
    }
  }
  const fixed=entries.filter(e=>!e.plant),leaves=entries.filter(e=>e.plant)
  const now=performance.now()
  for(const e of fixed){
    for(let j=0;j<(e.pile?e.count:1);j++){
      project(e,j,0,0,0);draw(e,j,rest,baseIds)
    }
  }
  // Fixed materials which show through any opening in the leaves must
  // remain available even when every sampled pose has them covered.
  for(let l=0;l<n;l++)if(baseIds[l]>=0)visible[baseIds[l]]|=bit
  for(let j=0;j<+samples;j++){
    const dx=(j*.618034%1)-.5,dy=(j*.754877%1)-.5
    front.set(rest);faces.set(baseIds)
    for(const e of leaves){
      project(e,0,j,dx,dy);draw(e,0,front,faces)
    }
    for(let l=0;l<n;l++){
      if(faces[l]>=0)visible[faces[l]]|=bit
      if(front[l]>deepest[l])deepest[l]=front[l]
    }
    if(j%4===3)console.log('station',i+1,'pose',j+1,'elapsed',Math.round((performance.now()-now)/1000))
  }

  // Max-pool the swept depth instead of dilating just the winning IDs:
  // a fragment seen through a hairline gap exposes its surroundings too.
  // The depth comparison remains per vertex in world space.
  function expand(input,output,step,span,radius){
    const buf=new Int32Array(span)
    const lines=n/span
    for(let j=0;j<lines;j++){
      const head=step===1?j*span:j
      let low=0,high=0
      for(let u=0;u<span+radius;u++){
        if(u<span){
          const z=input[head+u*step]
          while(high>low&&input[head+buf[high-1]*step]<=z)high--
          buf[high++]=u
        }
        if(u<radius)continue
        if(buf[low]<u-2*radius)low++
        output[head+(u-radius)*step]=input[head+buf[low]*step]
      }
    }
  }
  const radius=max(1,round(1.95*scale))
  expand(deepest,front,1,width,radius)
  expand(front,deepest,width,height,radius)
  // A back-facing edge or a thin stalk can fall between raster samples.
  // Query the neighbouring footprint too. Only reject entire packets.
  const border=+guard
  function couldShow(k){
    const a=round(x[k]),b=round(y[k])
    if(a<1||b<1||a>=width-1||b>=height-1)return true
    const z=d[k]-border,p=a+b*width
    return z<deepest[p]||z<deepest[p+1]||z<deepest[p-1]||z<deepest[p+width]||z<deepest[p-width]
  }
  const summary={fixed:[0,0],stones:[0,0],plants:[0,0]}
  for(const e of entries){
    const {start,index,pile,count,plant}=e
    const row=summary[pile?'stones':plant?'plants':'fixed']
    if(!pile)project(e,0,0,0,0)
    for(let j=0;j<count;j++){
      const id=start+j
      const begin=pile?0:j*packet,end=pile?index.length:min(index.length,begin+packet)
      if(!(visible[id]&bit)&&(!fine||!plant||reflected&&border>0)){
        if(pile)project(e,j,0,0,0)
        for(let k=begin;k<end;k++){
          if(couldShow(index[k])){visible[id]|=bit;break}
        }
        // A long exposed contour might cross a gap between its vertices.
        if(!(visible[id]&bit)&&!plant&&!pile){
          for(let k=begin;k<end;k+=3){
            const a=index[k],b=index[k+1],c=index[k+2]
            const left=max(0,floor(min(x[a],x[b],x[c]))),right=min(width-1,ceil(max(x[a],x[b],x[c])))
            const lo=max(0,floor(min(y[a],y[b],y[c]))),hi=min(height-1,ceil(max(y[a],y[b],y[c])))
            const z=min(d[a],d[b],d[c])-border
            let expose=false
            for(let v=lo;v<=hi&&!expose;v++)for(let u=left;u<=right;u++){
              if(z<deepest[u+v*width]){expose=true;break}
            }
            if(expose){visible[id]|=bit;break}
          }
        }
      }
      row[0]+=end-begin
      if(visible[id]&bit)row[1]+=end-begin
    }
  }
  console.log('station',i+1,Object.fromEntries(Object.entries(summary).map(([k,[a,b]])=>[k,[a/3,b/3,+(100*b/a).toFixed(1)]])))
}
for(const id of test)station(parseInt(id,16))
const header=Buffer.alloc(20)
header.write(reflected?'RETN':'CULL')
header.writeUInt32LE(count,4)
header.writeUInt32LE(hash,8)
header.writeUInt16LE(packetSize,12)
header.writeUInt16LE(+samples,14)
header.writeUInt16LE(1,16)
header.writeUInt16LE([...test].reduce((a,b)=>a|1<<parseInt(b,16),0),18)
const out=gzipSync(Buffer.concat([header,Buffer.from(visible.buffer)]),{level:9})
writeFileSync(file,out)
console.log({hash,count,bytes:out.length})
