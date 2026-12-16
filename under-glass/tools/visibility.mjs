// Geometry-only visibility survey. Rasterise the actual triangle indices at
// rest without a GPU. Depth-test the stems, wood, ceramic, etc. together.
// Useful for separating silhouette errors from shading and focus errors.
import {THREE,materials} from '../src/core.js'
import {lenses,paneCamera} from '../src/optics.js'
import {unwarp} from '../src/calibration.js'
import {Habitat} from '../src/habitat.js'
import {buildTank} from '../src/landscape.js'
import {grow} from '../src/flora.js'

const names=Object.fromEntries(Object.entries(materials).map(([k,v])=>[v,k]))
names[0]='water'
export function sceneAtRest(secondary=false){
  const scene=new THREE.Scene(),world=new Habitat()
  const fx={secondary,clear:new THREE.MeshBasicMaterial(),solid:new THREE.MeshBasicMaterial(),aggregate:new THREE.MeshBasicMaterial(),plant:new THREE.MeshBasicMaterial(),uniforms:{bends:{}}}
  buildTank(scene,world,fx)
  const growth=grow(scene,world,fx)
  const {plants}=growth
  scene.updateMatrixWorld(true)
  return {scene,world,plants,fx,growth}
}
export function projectMesh({scene,plants,fx},i){
  const [width,height]=lenses[i]
  const camera=new THREE.PerspectiveCamera()
  paneCamera(camera,i,width/height)
  const vp=new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
  const matrix=new THREE.Matrix4(),mv=new THREE.Matrix4()
  const length=width*height,tag=new Uint8Array(length),shoot=new Int32Array(length).fill(-1),z=new Float32Array(length).fill(2)
  let xy=new Float32Array(1)
  function project(mesh,instance){
    const g=mesh.geometry,xyz=g.attributes.position.array,colour=g.attributes.pigment.array,aux=g.attributes.params.array,index=g.index.array
    const plant=mesh.material===fx.plant
    if(mesh.isInstancedMesh)mesh.getMatrixAt(instance,matrix)
    else matrix.copy(mesh.matrixWorld)
    const e=mv.multiplyMatrices(vp,matrix).elements
    if(xy.length<xyz.length)xy=new Float32Array(xyz.length)
    for(let j=0;j<xyz.length;j+=3){
      const a=xyz[j],b=xyz[j+1],c=xyz[j+2]
      const scale=1/(e[3]*a+e[7]*b+e[11]*c+e[15])
      xy[j]=width*.5*(1+scale*(e[0]*a+e[4]*b+e[8]*c+e[12]))
      xy[j+1]=height*.5*(1-scale*(e[1]*a+e[5]*b+e[9]*c+e[13]))
      xy[j+2]=scale*(e[2]*a+e[6]*b+e[10]*c+e[14])
    }
    for(let j=0;j<index.length;j+=3){
      const a=index[j]*3,b=index[j+1]*3,c=index[j+2]*3
      const ax=xy[a],ay=xy[a+1],bx=xy[b],by=xy[b+1],cx=xy[c],cy=xy[c+1]
      const x0=Math.max(0,Math.ceil(Math.min(ax,bx,cx))),x1=Math.min(width-1,Math.floor(Math.max(ax,bx,cx)))
      if(x0>x1)continue
      const y0=Math.max(0,Math.ceil(Math.min(ay,by,cy))),y1=Math.min(height-1,Math.floor(Math.max(ay,by,cy)))
      if(y0>y1)continue
      const ex=bx-ax,ey=by-ay,fx=cx-ax,fy=cy-ay
      const det=ex*fy-ey*fx
      if(Math.abs(det)<.000001)continue
      const ix=fy/det,iy=-fx/det,jx=-ey/det,jy=ex/det
      const az=xy[a+2],bz=xy[b+2]-az,cz=xy[c+2]-az
      for(let y=y0;y<=y1;y++){
        let u=(x0-ax)*ix+(y-ay)*iy,v=(x0-ax)*jx+(y-ay)*jy
        for(let x=x0;x<=x1;x++,u+=ix,v+=jx){
          if(u<0||v<0||u+v>1)continue
          const k=x+y*width,depth=az+u*bz+v*cz
          if(depth>=z[k])continue
          z[k]=depth
          tag[k]=colour[index[j]*4+3]
          shoot[k]=plant?aux[index[j]*4+2]:-1
        }
      }
    }
  }
  scene.traverse(m=>{
    if(m.isMesh&&m.material!==fx.clear)for(let j=0;j<(m.isInstancedMesh?m.count:1);j++)project(m,j)
  })
  function sample(x,y){
    const [u,v]=unwarp(i,x,y)
    const index=Math.round(u)+width*Math.round(v)
    return {kind:names[tag[index]],stem:shoot[index],z:z[index]}
  }
  function region(left,top,w,h,stride=1){
    let count=0
    const parts={},stems={}
    for(let y=top;y<top+h;y+=stride)for(let x=left;x<left+w;x+=stride){
      const {kind,stem}=sample(x,y)
      parts[kind]=(parts[kind]||0)+1
      if(stem>=0)stems[stem]=(stems[stem]||0)+1
      count++
    }
    const topEntries=o=>Object.entries(o).filter(([,n])=>n>count*.002).sort((a,b)=>b[1]-a[1]).map(([k,n])=>[k,+(n/count*100).toFixed(1)])
    return {parts:Object.fromEntries(topEntries(parts)),stems:topEntries(stems).slice(0,12).map(([id,p])=>{
      const s=plants[id]
      return [Number(id),p,...[s.base,s.tip].map(v=>v.toArray().map(x=>+x.toFixed(2)))]
    })}
  }
  return {sample,region}
}
