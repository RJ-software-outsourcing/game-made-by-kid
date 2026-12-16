import {release as afterUpload} from './storage.js'
import {faceFamily} from './finishes.js'
import {THREE,min,max} from './core.js'

// Opaque hardscape. The immutable source order remains available to the
// toe solver and the station masks. In the free camera and reflections,
// nearby faces are gathered into spatially coherent index ranges. Every
// range shares positions, normals, material parameters and irradiance.
const buckets=12,packet=16*3,span=1.044
function area(x,y,z){return x*y+y*z+z*x}

export function partitionSurface(source,limit=2340,sorted=false){
  const input=source.index.array,p=source.attributes.position.array
  const pigment=sorted?source.attributes.pigment?.array:null
  const regions=[],data=new input.constructor(input.length)
  const index=new THREE.BufferAttribute(data,1)
  if(!input.length)return {index,regions}
  // Adjacent source faces usually belong together. End the packet as
  // soon as a seam would join distant leaves, tube ends or fragments.
  let n=0,last=0
  let ids=new Uint32Array(Math.ceil(input.length/packet*1.43)+8)
  let spans=new Float32Array(ids.length*6)
  let starts=new Uint32Array(ids.length+1)
  const larger=a=>{const b=new a.constructor(a.length*2);b.set(a);return b}
  for(let i=0;i<input.length;){
    if(n===ids.length){
      ids=larger(ids)
      starts=larger(starts)
      spans=larger(spans)
    }
    let x=Infinity,y=x,z=x,X=-x,Y=X,Z=X
    const end=min(input.length,i+packet)
    starts[n]=i
    const surface=pigment?faceFamily(pigment,input,i):0
    for(;i<end;i+=3){
      if(pigment&&i>starts[n]&&surface!==faceFamily(pigment,input,i))break
      const a=input[i]*3,b=input[i+1]*3,c=input[i+2]*3
      const u=min(x,p[a],p[b],p[c]),v=min(y,p[a+1],p[b+1],p[c+1]),w=min(z,p[a+2],p[b+2],p[c+2])
      const U=max(X,p[a],p[b],p[c]),V=max(Y,p[a+1],p[b+1],p[c+1]),W=max(Z,p[a+2],p[b+2],p[c+2])
      if(i>starts[n]&&(U-u>span||V-v>span||W-w>span))break
      x=u;y=v;z=w;X=U;Y=V;Z=W
    }
    const j=n*6
    spans[j]=x;spans[j+1]=y;spans[j+2]=z
    spans[j+3]=X;spans[j+4]=Y;spans[j+5]=Z
    ids[n]=n
    n++
  }
  starts[n]=input.length
  const temp=new Uint32Array(n),codes=new Uint8Array(n)
  const hist=new Float64Array(7*buckets),cost=new Float64Array(buckets)
  // Estimate the chance of a frustum crossing a group by its surface
  // area. Split on a plane whose two sides keep this weighted cost low.
  function divide(start,end){
    let x=Infinity,y=x,z=x,X=-x,Y=X,Z=X,count=0
    for(let j=start;j<end;j++){
      const id=ids[j],k=id*6
      x=min(x,spans[k]);y=min(y,spans[k+1]);z=min(z,spans[k+2])
      X=max(X,spans[k+3]);Y=max(Y,spans[k+4]);Z=max(Z,spans[k+5])
      count+=starts[id+1]-starts[id]
    }
    if(count<=limit*3||end-start<2){
      const box=new THREE.Box3()
      box.min.set(x,y,z);box.max.set(X,Y,Z)
      regions.push({box:box.expandByScalar(.035),start:last,count})
      for(let j=start;j<end;j++){
        const id=ids[j],stop=starts[id+1]
        for(let k=starts[id];k<stop;k++)data[last++]=input[k]
      }
      return
    }
    const dx=X-x,dy=Y-y,dz=Z-z
    const axis=dx>dy?(dx>dz?0:2):(dy>dz?1:2)
    const scale=.499999*buckets/max(.0001,axis===0?dx:axis===1?dy:dz)
    const offset=2*(axis===0?x:axis===1?y:z)
    for(let i=0;i<hist.length;i+=7){
      hist[i]=0
      hist[i+1]=hist[i+2]=hist[i+3]=Infinity
      hist[i+4]=hist[i+5]=hist[i+6]=-Infinity
    }
    for(let j=start;j<end;j++){
      const id=ids[j],k=id*6
      const code=(spans[k+axis]+spans[k+axis+3]-offset)*scale|0
      codes[j]=code
      const b=code*7
      hist[b]+=starts[id+1]-starts[id]
      hist[b+1]=min(hist[b+1],spans[k]);hist[b+4]=max(hist[b+4],spans[k+3])
      hist[b+2]=min(hist[b+2],spans[k+1]);hist[b+5]=max(hist[b+5],spans[k+4])
      hist[b+3]=min(hist[b+3],spans[k+2]);hist[b+6]=max(hist[b+6],spans[k+5])
    }
    let left=-1,best=Infinity
    for(const step of [1,-1]){
      x=Infinity;y=x;z=x;X=-x;Y=X;Z=X
      let w=0
      for(let j=step>0?0:buckets-1;step>0?j<buckets-1:j>0;j+=step){
        const k=j*7
        w+=hist[k]
        x=min(x,hist[k+1]);X=max(X,hist[k+4])
        y=min(y,hist[k+2]);Y=max(Y,hist[k+5])
        z=min(z,hist[k+3]);Z=max(Z,hist[k+6])
        const a=w*area(X-x,Y-y,Z-z)
        if(step>0)cost[j]=a
        else if(min(w,count-w)>.052*count&&cost[j-1]+a<best){
          left=j
          best=cost[j-1]+a
        }
      }
    }
    let mid=(start+end)>>1
    if(left>0){
      let a=start,b=start
      for(let j=start;j<end;j++){
        const id=ids[j]
        if(codes[j]<left)ids[a++]=id
        else temp[b++]=id
      }
      mid=a
      for(let j=start;j<b;j++)ids[a++]=temp[j]
    }
    divide(start,mid)
    divide(mid,end)
  }
  if(!pigment)divide(0,n)
  else{
    // Sort packet IDs, never the vertices. Each material gets its own
    // spatial split so consecutive visible packets still share one draw.
    const offsets=new Uint32Array(256),labels=new Uint8Array(n)
    for(let i=0;i<n;i++){
      labels[i]=faceFamily(pigment,input,starts[i])
      offsets[labels[i]]++
    }
    let end=0
    for(let k=0;k<offsets.length;k++){
      const length=offsets[k]
      offsets[k]=end
      end+=length
    }
    for(let i=0;i<n;i++)ids[offsets[labels[i]]++]=i
    index.finishes=[]
    let from=0
    for(let k=0;k<offsets.length;k++)if(offsets[k]>from){
      const start=last
      divide(from,offsets[k])
      index.finishes.push({start,count:last-start,materialIndex:k})
      from=offsets[k]
    }
  }
  return {index,regions}
}

// Adjacent visible cells share a draw. When a grazing view would issue
// many tiny draws, close the shortest gaps first. Bridging a gap can
// only add faces. It cannot remove a partially visible cell.
export function runsFor(regions,capacity=48){
  const starts=new Uint32Array(regions.length),ends=new Uint32Array(regions.length)
  const visible=new Uint8Array(regions.length)
  function trim(frustum){
    for(let i=0;i<regions.length;i++)visible[i]=+frustum.intersectsBox(regions[i].box)
    for(let gap=0;;gap=gap?gap*2:1400){
      let n=0
      for(let i=0;i<regions.length;i++)if(visible[i]){
        const {start,count}=regions[i]
        if(!n||start-ends[n-1]>gap)starts[n++]=start
        ends[n-1]=start+count
      }
      if(n<=capacity)return n
    }
  }
  return {trim,starts,ends}
}

export function interior(scene,original,discard=false,prepare){
  const g=original.geometry
  if(!g.boundingSphere)g.computeBoundingSphere()
  function make(source,capacity){
    const {index,regions}=partitionSurface(source,1190,source===g)
    index.regions=regions
    const spans=runsFor(regions,capacity)
    if(discard)index.onUpload(afterUpload)
    prepare?.(index)
    const pieces=Array.from({length:min(capacity,regions.length)},()=>{
      const shape=new THREE.BufferGeometry()
      shape.attributes=g.attributes
      shape.setIndex(index)
      shape.boundingSphere=g.boundingSphere
      const part=new THREE.Mesh(shape,original.material)
      part.frustumCulled=false
      part.name='Sector of the hardscape'
      part.visible=false
      scene.add(part)
      return part
    })
    return {index,spans,pieces}
  }
  const primary=make(g,40),slim=g.userData.secondary
  const indirect=slim?make({attributes:g.attributes,index:{array:slim}},32):null
  if(slim)delete g.userData.secondary
  let active=primary
  function secondary(use){
    if(!indirect)return
    for(const part of active.pieces)part.visible=false
    active=use?indirect:primary
  }
  const frustum=new THREE.Frustum(),vp=new THREE.Matrix4()
  function cull(camera,station=false){
    original.visible=station
    if(!station)frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    const {spans,pieces}=active
    const n=station?0:spans.trim(frustum)
    for(let i=0;i<pieces.length;i++){
      const o=pieces[i]
      o.visible=i<n
      if(o.visible)o.geometry.setDrawRange(spans.starts[i],spans.ends[i]-spans.starts[i])
    }
  }
  // Reuse the complete primary buffer for untrimmed views and the sun.
  // A station can have its own compact index, in which case leave it
  // intact. Always return the original CPU ordering for the foot grid.
  const base=g.index
  function borrow(){
    if(g.index===base)g.index=primary.index
  }
  function restore(){
    if(g.index===primary.index)g.index=base
  }
  return {pieces:primary.pieces,cull,secondary,borrow,restore}
}
