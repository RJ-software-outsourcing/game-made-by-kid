import {THREE,vec,up,rng,rgb,min,max,smooth,TAU} from './core.js'
import {pebbleSurface} from './shape.js'

// The smaller, settled fraction of the mineral seam. Even the highest
// vertex stays inside the existing contact surface. Follow the tangent
// of the actual bed triangles, rather than stacking upright stones on
// one another at the steep end of the channel.
export function packedSeam(points,world){
  const r=rng(832906),mesh=pebbleSurface(.76,.898,new THREE.Euler())
  const palette=[0xd3ad76,0xb76d49,0xde9d65,0xba9472,0xbba78a,0x997966,0xbd9a63,0xdda981]
  const {position,pigment}=mesh.attributes
  let summit=0,extent=0
  const q=vec()
  for(let k=0;k<position.count;k++){
    q.fromBufferAttribute(position,k)
    summit=max(summit,q.y)
    extent=max(extent,q.length())
    pigment.setW(k,2)
  }
  const n=vec(),axis=new THREE.Quaternion(),twist=axis.clone(),p=vec(),s=vec(),groups=[]
  const dx=29.576/118,dz=19.576/78
  const h=vertex=>points.getY(vertex)
  for(let j=0;j<78;j++){
    const z0=9.788-dz*j
    if(z0< -3.39||z0>2.9)continue
    for(let i=0;i<118;i++){
      const x0=dx*i-14.788
      if(x0> -9.314)break
      const a=i+j*119
      const y00=h(a),y10=h(a+1),y01=h(a+119),y11=h(a+120)
      for(let face=0;face<2;face++){
        const sx=face?(y11-y01)/dx:(y10-y00)/dx
        const sz=face?(y10-y11)/dz:(y00-y01)/dz
        n.set(-sx,1,-sz).normalize()
        const count=Math.floor((1.83+1.68*smooth(1.22,2.14,1/n.y))/n.y+r())
        for(let k=0;k<count;k++){
          let u=r(),v=r()
          if((u+v<1)===!!face){u=1-u;v=1-v}
          const x=x0+u*dx,z=z0-v*dz
          const y=face?y11+(u-1)*sx*dx-(v-1)*sz*dz:y00+u*sx*dx-v*sz*dz
          const w=r(.032,.097),height=w*r(.354,.792)
          const reach=w*extent+.0002
          const x1=Math.floor((15+x-reach)*16),x2=Math.ceil((15+x+reach)*16)
          const z1=Math.floor((10+z-reach)*16),z2=Math.ceil((10+z+reach)*16)
          // On each grid cell the difference of bilinear support and
          // the tangent plane takes its minimum at one of the corners.
          let cap=height*.938
          for(let l=z1;l<=z2;l++){
            for(let a=x1;a<=x2;a++){
              const plane=y+(a/16-15-x)*sx+(l/16-10-z)*sz
              cap=min(cap,(world.floor[a+l*480]-plane)*n.y-.0012)
            }
          }
          if(cap<.0041)continue
          p.set(x,y+(cap-height*summit)/n.y,z)
          s.set(w,height,w*r(.667,.992))
          twist.setFromAxisAngle(up,r(0,TAU))
          axis.setFromUnitVectors(up,n).multiply(twist)
          const matrix=new THREE.Matrix4().compose(p,axis,s)
          const color=rgb(r.pick(palette)).map(a=>a/255*r(.548,.792))
          groups.push({x,y:p.y,z,matrix,color,w})
        }
      }
    }
  }
  return {mesh,groups}
}

// Entire patches can be skipped together from the other end of the
// aquarium. Collapse a distant chip into its buried centre before
// removing it from the visible list. Never scale an instance to zero.
export function grainTiles(groups){
  const tiles=new Map()
  for(let i=0;i<groups.length;i++){
    const g=groups[i]
    g.id=i
    const key=Math.floor(g.x)+128*Math.floor(g.z)
    if(!tiles.has(key))tiles.set(key,{box:new THREE.Box3(),stones:[]})
    const tile=tiles.get(key)
    tile.stones.push(g)
    tile.box.expandByPoint(g)
  }
  const list=[...tiles.values()]
  for(const tile of list)tile.box.expandByScalar(.152)
  return list
}
export function grainScale(distance){
  return 1-smooth(6.381,10.336,distance)
}
