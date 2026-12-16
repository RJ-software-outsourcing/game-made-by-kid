import {Shape,finishNormals} from './shape.js'
import {THREE,max,min} from './core.js'

function grow(data,n){
  const a=new data.constructor(n)
  a.set(data)
  return a
}
class Faces {
  constructor(n){
    this.indices=new Uint32Array(n)
    this.length=0
  }
  push(){
    const old=this.length,next=old+arguments.length
    if(next>this.indices.length)this.indices=grow(this.indices,max(next,this.indices.length*2))
    for(let i=old;i<next;i++)this.indices[i]=arguments[i-old]
    this.length=next
  }
  finish(Type){
    return new Type(this.indices.subarray(0,this.length))
  }
}

// Second index list for low-frequency secondary rays. The attachment,
// vertex data, bend weights, UVs, normals and irradiance are identical.
// Only triangle density changes in the smaller shadow/reflection targets.
// No alternate topology is used for the primary eye or the photo camera.
export class Secondary extends Shape {
  constructor(){
    super()
    // A small reusable work area holds unrounded positions until the
    // clearance pass. Each completed batch owns its exact-size buffers.
    const n=32768
    this.xyz=new Float64Array(3*n)
    this.paint=new Uint8ClampedArray(4*n)
    this.aux=new Float32Array(4*n)
    this.index=new Faces(5*n)
    this.auxFaces=new Faces(2*n)
    this.reset()
  }
  reset(){
    this.used=this.copied=this.index.length=this.auxFaces.length=0
    this.kind=1
    this.data=[0,0,0,0]
    return this
  }
  get length(){return this.used}
  point(p,c,uv=this.data){
    const id=this.used++,j=4*id,k=3*id
    if(k>=this.xyz.length){
      this.xyz=grow(this.xyz,2*k)
      this.paint=grow(this.paint,2*j)
      this.aux=grow(this.aux,2*j)
    }
    this.xyz[k]=p.x;this.xyz[k+1]=p.y;this.xyz[k+2]=p.z
    this.paint[j]=c[0];this.paint[j+1]=c[1];this.paint[j+2]=c[2];this.paint[j+3]=this.kind
    this.aux[j]=uv[0];this.aux[j+1]=uv[1];this.aux[j+2]=uv[2]||0;this.aux[j+3]=uv[3]||0
    return id
  }
  preserve(){
    const from=this.copied,to=this.index.length
    for(let i=from;i<to;i++)this.auxFaces.push(this.index.indices[i])
    this.copied=to
  }
  patch(cols,rows,fn,wrap=false){
    const base=this.length
    this.preserve()
    super.patch(cols,rows,fn,wrap)
    const nx=wrap?max(3,Math.ceil(cols*.47)):max(1,Math.round(cols*.5))
    const ny=min(rows,max(rows===2?1:2,Math.round(rows*.365)))
    const stride=wrap?cols:cols+1
    for(let j=1;j<=ny;j++){
      const a=base+stride*Math.round(rows*(j-1)/ny)
      const b=base+stride*Math.round(rows*j/ny)
      let x=0
      for(let i=1;i<=nx;i++){
        const y=(wrap&&i===nx)?0:Math.round(cols*i/nx)
        this.auxFaces.push(a+x,a+y,b+x,b+x,a+y,b+y)
        x=y
      }
    }
    this.copied=this.index.length
  }
  leaf(start,points,index){
    const sparse=outline(points,index)
    this.preserve()
    for(const i of index)this.index.push(start+i)
    for(const i of sparse)this.auxFaces.push(start+i)
    this.copied=this.index.length
  }
  blade(start,count){
    // Keep the axis and the widest shoulders of each leaflet.
    const end=this.index.length
    for(let i=this.copied;i<end-count*3;i++)this.auxFaces.push(this.index.indices[i])
    const k=start
    if(count===4)this.auxFaces.push(k,k+1,k+2,k+2,k+1,k+5)
    if(count===3)this.auxFaces.push(k,k+1,k+4)
    if(count===2)this.auxFaces.push(k,k+1,k+2,k+2,k+1,k+3)
    this.copied=end
  }
  finish(){
    this.preserve()
    const g=new THREE.BufferGeometry(),n=this.used
    const position=new Float32Array(this.xyz.subarray(0,3*n))
    const pigment=new Uint8Array(this.paint.subarray(0,4*n))
    g.setAttribute('position',new THREE.BufferAttribute(position,3))
    g.setAttribute('pigment',new THREE.BufferAttribute(pigment,4))
    g.setAttribute('params',new THREE.BufferAttribute(this.aux.slice(0,4*n),4))
    const Type=n>=65536?Uint32Array:Uint16Array
    g.setIndex(new THREE.BufferAttribute(this.index.finish(Type),1))
    g.userData.secondary=this.auxFaces.finish(Type)
    finishNormals(g)
    g.computeBoundingSphere()
    return g
  }
}

// Recover the boundary of each botanical mesh once. Collapse the least
// significant vertices on that boundary, then retriangulate directly
// onto the corresponding original leaf vertices.
const templates=new WeakMap()
function outline(points,index){
  if(templates.has(points))return templates.get(points)
  const count=points.length
  const edges=new Uint8Array(count*count)
  for(let j=0;j<index.length;j+=3)for(let k=0;k<3;k++){
    const i=index[j+k],l=index[j+(k+1)%3]
    edges[i*count+l]++;edges[l*count+i]++
  }
  const contour=[0]
  let prev=-1,c=0
  for(;;){
    let next=-1
    for(let j=0;j<count;j++)if(edges[c*count+j]===1&&j!==prev){next=j;break}
    if(next<=0||contour.length>=count)break
    contour.push(next)
    prev=c
    c=next
  }
  if(contour.length<12)return index
  while(contour.length>53){
    let error=Infinity,t=0
    for(let j=0;j<contour.length;j++){
      const [x,y]=points[contour[j]]
      const [a,b]=points[contour[(j+contour.length-1)%contour.length]]
      const [u,v]=points[contour[(j+1)%contour.length]]
      const area=Math.abs((u-x)*(b-y)-(a-x)*(v-y))
      if(area<error){error=area;t=j}
    }
    contour.splice(t,1)
  }
  const p=contour.map(i=>new THREE.Vector2(...points[i]))
  const faces=THREE.ShapeUtils.triangulateShape(p,[])
  const sparse=faces.length===contour.length-2?faces.flat().map(i=>contour[i]):index
  templates.set(points,sparse)
  return sparse
}
