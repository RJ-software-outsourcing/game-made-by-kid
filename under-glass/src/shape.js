import { THREE, vec, TAU, PI, sin,cos,abs,max,min,up,tint,toVectors,spline } from './core.js'

// A surface has display pigment + finish, and four independent local
// coordinates (e.g. distance along a frond and its distance from the midrib).
const neutral=[0,0,0,0]
export class Shape {
  constructor(kind=1){
    this.kind=kind
    this.xyz=[]
    this.paint=[]
    this.aux=[]
    this.index=[]
    this.data=neutral
  }
  get length(){return this.xyz.length/3}
  point(p,c,uv=this.data){
    const v=this.length
    this.xyz.push(p.x,p.y,p.z)
    this.paint.push(c[0],c[1],c[2],this.kind)
    this.aux.push(uv[0],uv[1],uv[2]||0,uv[3]||0)
    return v
  }
  patch(cols,rows,fn,wrap=false){
    const stride=wrap?cols:cols+1
    for(let j=0;j<=rows;j++){
      const base=this.length
      for(let i=0;i<stride;i++) {
        fn(i/cols,j/rows,i,j)
        if(i<cols && j){
          const a=base+i,b=base+((i+1)%stride)
          this.index.push(a-stride,b-stride,a,a,b-stride,b)
        }
      }
    }
  }
  oval(center,radii,c,cols=14,rows=10,adjust){
    const [rx,ry,rz]=radii
    const p=vec()
    this.patch(cols,rows,(u,v)=>{
      const a=u*TAU,b=(v-.5)*PI,w=max(.0001,cos(b))
      p.set(rx*w*cos(a),ry*sin(b),-rz*w*sin(a))
      const color=adjust?.(p,u,v,c) || c
      this.point(p.add(center),color)
    },true)
  }
  // Parallel transport around tight hose bends. Avoid twisting at the poles.
  hose(points,radii,color,segments=8,tag){
    const ps=toVectors(points)
    const tangent=vec(),x=vec(),z=vec(),p=vec()
    this.patch(segments,ps.length-1,(u,v,i,j)=>{
      if(!i) {
        tangent.subVectors(ps[min(j+1,ps.length-1)],ps[max(0,j-1)]).normalize()
        if(!j) x.copy(abs(tangent.y)>.8?vec(1,0,0):up)
        z.crossVectors(tangent,x).normalize()
        x.crossVectors(z,tangent)
      }
      const radius=typeof radii==='number'?radii:typeof radii==='function'?radii(v,j,u):radii[j]
      p.copy(ps[j]).addScaledVector(x,cos(TAU*u)*radius).addScaledVector(z,sin(TAU*u)*radius)
      this.point(p,typeof color==='function'?color(v,j,u,p):color,tag?.(v,j,u))
    },true)
  }
  cable(ps,r,c,sides=7,steps=18){this.hose(spline(ps,steps),r,c,sides)}
  ring(o,normal,r,thick,c,n=24,sides=7){
    const axis=normal.clone().normalize()
    const x=vec().crossVectors(axis,abs(axis.y)>.9?vec(1,0,0):up).normalize()
    const z=vec().crossVectors(x,axis)
    this.hose(Array.from({length:n+1},(_,i)=>o.clone().addScaledVector(x,r*cos(i*TAU/n)).addScaledVector(z,r*sin(i*TAU/n))),thick,c,sides)
  }
  // Chamfered collars, ports and suit hardware along arbitrary axes.
  barrel(a,b,r,c,n=18,end=r,bevel=.12){
    const d=vec().subVectors(b,a),e=min(.28,r*bevel/d.length())
    this.hose([0,.05*e,e,1-e,1-.05*e,1].map(t=>a.clone().addScaledVector(d,t)),
      [.001,r*(1-bevel),r,end,end*(1-bevel),.001],c,n)
  }
  // Rounded cuboid via projected, subdivided faces.
  box(center,half,r,c,n=4){
    const p=vec(),q=vec(),size=vec(...half),inside=size.clone().subScalar(r)
    const negative=inside.clone().negate()
    for(let k=0;k<3;k++)for(const s of [-1,1]){
      this.patch(n,n,(u,v)=>{
        p.setComponent(k,s)
        p.setComponent((k+1)%3,2*u-1)
        p.setComponent((k+2)%3,s*(2*v-1))
        p.multiply(size)
        q.copy(p).clamp(negative,inside)
        this.point(p.sub(q).normalize().multiplyScalar(r).add(q).add(center),c)
      })
    }
  }
  finish(){
    const geom=new THREE.BufferGeometry()
    geom.setAttribute('position',new THREE.Float32BufferAttribute(this.xyz,3))
    geom.setAttribute('pigment',new THREE.Uint8BufferAttribute(new Uint8ClampedArray(this.paint),4))
    geom.setAttribute('params',new THREE.Float32BufferAttribute(this.aux,4))
    geom.setIndex(this.index)
    finishNormals(geom)
    geom.computeBoundingSphere()
    return geom
  }
}
export function pebbleSurface(seed,angularity,rotation,detail=1){
  const shape=new Shape()
  shape.oval(vec(),[1,1,1],[255,255,255],10*detail,7*detail,(p,u,v,c)=>{
    const a=u*TAU
    const erosion=angularity>=1?.29:1
    const k=1+erosion*sin(v*PI)*(.136*sin(a*3+seed+v*5)+.069*cos(5*a-2*v+seed))
    for(const key of ['x','y','z']) p[key]=Math.sign(p[key])*Math.pow(abs(p[key]),angularity)
    p.x+=.17*p.y*erosion
    p.multiplyScalar(k).applyEuler(rotation)
    return tint(c,.851+.104*p.y+.039*sin(a*4+v*6)*sin(v*PI))
  })
  const geometry=shape.finish()
  geometry.userData.pebble=[seed,angularity,rotation.clone()]
  return geometry
}

// Match the area-weighted, indexed normal and rounding order used by
// BufferGeometry, and write directly to the packed normal buffer. Going
// through a generic mapped iterable here costs a second full copy.
export function finishNormals(g){
  const p=g.attributes.position.array,ix=g.index.array
  const n=new Float32Array(p.length)
  for(let i=0;i<ix.length;i+=3){
    const a=3*ix[i],b=3*ix[i+1],c=3*ix[i+2]
    const x=p[c]-p[b],y=p[c+1]-p[b+1],z=p[c+2]-p[b+2]
    const u=p[a]-p[b],v=p[a+1]-p[b+1],w=p[a+2]-p[b+2]
    const nx=y*w-z*v,ny=z*u-x*w,nz=x*v-y*u
    n[a]+=nx;n[a+1]+=ny;n[a+2]+=nz
    n[b]+=nx;n[b+1]+=ny;n[b+2]+=nz
    n[c]+=nx;n[c+1]+=ny;n[c+2]+=nz
  }
  const packed=new Int16Array(p.length)
  for(let i=0;i<p.length;i+=3){
    const x=n[i],y=n[i+1],z=n[i+2]
    const k=1/(Math.sqrt(x*x+y*y+z*z)||1)
    packed[i]=Math.round(Math.fround(x*k)*32767)
    packed[i+1]=Math.round(Math.fround(y*k)*32767)
    packed[i+2]=Math.round(Math.fround(z*k)*32767)
  }
  g.setAttribute('normal',new THREE.BufferAttribute(packed,3,true))
}
