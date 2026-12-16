import {reliefGap} from './grain-ray.js'
import {THREE,vec,abs,max,min,exp,sin,cos,PI,sat,smooth,sqrt} from './core.js'
import {partition} from './foot-grid.js'
import {bedMeshes} from './occlusion.js'
import {subdivide,polish} from './grain-lod.js'
import {springPoint} from './forage.js'

// The centre of every leg joint is shared with the tube in shrimp.js.
// Distance is measured in shell units, with the rostrum facing +X.
export function joints(leg,sign){
  if(leg>2){
    const i=leg-3,x=.322+i*.069,s=sign*(.087+.045*i)
    return [vec(x,-.003,s*.56),vec(x+.067,-.039,s*.751),vec(x+.114,-.105,s*1.19),
      vec(x+.17,-.153,s*1.08),vec(x+.211,-.204,s*.794),vec(x+.218,-.252,s*.68)]
  }
  const x=.239-leg*.115
  const reach=.143-leg*.172,z=sign*(.178+.028*leg)
  return [vec(x,-.013,.057*sign),vec(x+.032,-.042,z*.56),vec(x+reach*.37,-.078,z),
    vec(x+reach*.91,-.178,z*1.07),vec(x+reach,-.248,z),vec(x+reach+.021,-.257,z)]
}
const bends=Array.from({length:10},(_,k)=>joints(k>>1,k%2?1:-1))
const root=vec(),axis=vec(),pole=vec(),tip=vec()
const swing=new THREE.Quaternion(),knee=vec(),heel=vec()
// Precompute a reference plane for each hinged pair. First solve the
// gross bend. Then resolve the segments inside the two chords. A foot
// reaching down into gravel can open the smaller joints before the
// last millimetre of its stride. None of the five links can lengthen.
function hinge(p,i,j,k){
  const span=vec().subVectors(p[k],p[i]).normalize()
  const side=vec().subVectors(p[j],p[i])
  side.addScaledVector(span,-span.dot(side)).normalize()
  return {span,side}
}
const frames=bends.map(p=>{
  const lengths=p.slice(1).map((v,i)=>v.distanceTo(p[i]))
  const u=p[0].distanceTo(p[2]),v=p[2].distanceTo(p[5]),w=p[3].distanceTo(p[5])
  const upper=lengths[0]+lengths[1],end=lengths[3]+lengths[4],lower=lengths[2]+end
  return {u,v,w,upper,lower,end,lengths,limit:upper+lower-.00003,
    main:hinge(p,0,2,5),first:hinge(p,0,1,2),shin:hinge(p,2,3,5),last:hinge(p,3,4,5)}
})
function solve(a,b,ref,u,v,out){
  axis.subVectors(b,a)
  const d=max(.000001,axis.length())
  axis.divideScalar(d)
  swing.setFromUnitVectors(ref.span,axis)
  pole.copy(ref.side).applyQuaternion(swing)
  const along=(u*u-v*v+d*d)/(2*d)
  return out.copy(a).addScaledVector(axis,along).addScaledVector(pole,sqrt(max(0,u*u-along*along)))
}
export function flex(k,move,delta,links=null){
  const [a,h,b,j,r,c]=bends[k]
  const f=frames[k],l=f.lengths
  tip.addVectors(c,move)
  axis.subVectors(tip,a)
  let d=axis.length()
  if(d>f.limit){
    tip.copy(a).addScaledVector(axis,f.limit/d)
    move.subVectors(tip,c)
    d=f.limit
  }
  // Spread the opening across a short transition so that a knee
  // doesn't pop each time it crosses the normal end of a stride.
  const spare=f.upper+f.lower-f.u-f.v
  const range=min(.005,spare*.3)
  const x=d-f.u-f.v
  const extend=(x>=range?x:max(0,x+range)**2/(4*range))/spare
  const u=f.u+(f.upper-f.u)*extend,v=f.v+(f.lower-f.v)*extend
  solve(a,tip,f.main,u,v,knee)
  delta.subVectors(knee,b)
  if(!links)return
  solve(a,knee,f.first,l[0],l[1],links[1]).sub(h)
  const w=f.w+(f.end-f.w)*extend
  solve(knee,tip,f.shin,l[2],w,heel)
  links[3].subVectors(heel,j)
  solve(heel,tip,f.last,l[3],l[4],links[4]).sub(r)
}
function slot(x,y,z){return x+64*y+2048*z}

function grainSet(mesh){
  return {mesh,coarse:mesh.geometry,fine:subdivide(mesh.geometry)}
}
export function indexGrains(scene){
  const cells=new Map()
  let pad=0,top=-Infinity
  for(const m of bedMeshes(scene)){
    const pile=grainSet(m)
    let extent=0
    for(const g of [pile.coarse,pile.fine]){
      const a=g.attributes.position.array
      for(let j=0;j<a.length;j+=3)extent=max(extent,a[j]**2+a[j+1]**2+a[j+2]**2)
    }
    extent=Math.sqrt(extent)
    for(let i=0;i<m.count;i++){
      const transform=new THREE.Matrix4()
      m.getMatrixAt(i,transform)
      const p=vec().setFromMatrixPosition(transform)
      const key=slot(Math.floor(p.x),Math.floor(p.y),Math.floor(p.z))
      let bin=cells.get(key)
      if(!bin){bin=[];cells.set(key,bin)}
      const r=transform.getMaxScaleOnAxis(),bound=r*extent
      top=max(top,p.y+bound)
      pad=max(pad,bound)
      bin.push({pile,p,transform,r,bound})
    }
  }
  return {cells,pad,top}
}

// A low macro camera can see an individual protruding fragment even
// though the smooth floor under the animal is below the sight line.
// Project the actual rotated, irregular hull onto the plane towards the
// closest point of the ray. One separating plane is enough to reject a
// stone. Keep a soft margin for fine detail and the width of a tail fan.
export function grainCover(grid,start,end,margin){
  if(min(start.y,end.y)>grid.top+margin)return 0
  const pad=grid.pad+margin
  const dx=end.x-start.x,dy=end.y-start.y,dz=end.z-start.z
  const inv=1/max(.000001,dx*dx+dy*dy+dz*dz)
  const x0=Math.floor(min(start.x,end.x)-pad),x1=max(start.x,end.x)+pad
  const y0=Math.floor(min(start.y,end.y)-pad),y1=max(start.y,end.y)+pad
  const z0=Math.floor(min(start.z,end.z)-pad),z1=max(start.z,end.z)+pad
  let penalty=0
  for(let z=z0;z<=z1;z++)for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
    const set=grid.cells.get(slot(x,y,z))
    if(!set)continue
    for(const stone of set){
      const u=start.x-stone.p.x,v=start.y-stone.p.y,w=start.z-stone.p.z
      const t=sat(-(u*dx+v*dy+w*dz)*inv)
      const a=u+t*dx,b=v+t*dy,c=w+t*dz
      const d2=a*a+b*b+c*c
      if(d2>=(stone.bound+margin)**2)continue
      if(d2<1e-10)return 1
      const p=stone.pile.coarse.attributes.position.array
      const gap=reliefGap(p,stone.transform.elements,0,a,b,c,d2)
      // A fan can touch a pebble. Do not let contact at the very
      // endpoint eclipse a choice with more room along the rest of it.
      const score=smooth(margin,-.011,gap)*(1-.68*smooth(.932,1,t))
      if(score>=1)return 1
      penalty=max(penalty,score)
    }
  }
  return penalty
}

// Broad rigid-body contact needs a smooth bed. Individual feet can
// settle between adjacent grains where that height field has no detail.
// Do this in the moving animal frame so the same tests work upside down.
export function support(scene,scenery,world,gravel){
  const origin=vec(),inv=new THREE.Matrix4(),centre=vec()
  const tr=new THREE.Triangle(),q=vec(),normal=vec(),mix=vec(),inside=vec(),segment=vec()
  let grid,clock,aims,scale
  // Initialisation belongs to construction, not the first close-up.
  const stone=scenery?.[0]?partition(scenery[0]):null
  const foam=scenery?.[1]?partition(scenery[1]):null
  const moving=grainSet(gravel.mesh)
  const transform=new THREE.Matrix4()
  const riders=new WeakMap()
  const sample={anchor:vec(),weight:0,stem:null}
  let step=0
  const scratch=new WeakMap()
  function cache(g){
    if(!scratch.has(g))scratch.set(g,{seen:new Uint32Array(g.attributes.position.count),pool:[],index:new Uint32Array(g.attributes.position.count)})
    return scratch.get(g)
  }
  function surface(a,b,c){
    const x1=min(a.x,b.x,c.x),x2=max(a.x,b.x,c.x),y1=min(a.y,b.y,c.y),y2=max(a.y,b.y,c.y)
    if(y1>-.063||y2<-.439||x2<-.369||x1>.857)return
    const z1=min(a.z,b.z,c.z),z2=max(a.z,b.z,c.z)
    if(z2<-.421||z1>.421)return
    // First take the top face on the approach line. Also retain a
    // sideways foothold for the tiny gaps above a twig or a gravel seam.
    const ax=b.x-a.x,az=b.z-a.z,bx=c.x-a.x,bz=c.z-a.z,det=ax*bz-bx*az
    let initialized=false
    for(let k=0;k<aims.length;k++){
      const leg=aims[k],p=leg.toe,r=leg.range
      if(p.x<x1-r||p.x>x2+r||p.z<z1-r||p.z>z2+r)continue
      const dx=p.x-a.x,dz=p.z-a.z
      if(abs(det)>1e-12){
        const u=(dx*bz-dz*bx)/det,v=(dz*ax-dx*az)/det
        if(u>=0&&v>=0&&u+v<=1){
          const y=a.y+(b.y-a.y)*u+(c.y-a.y)*v
          if(y<-.063&&y>leg.high)leg.high=y
        }
      }
      if(p.x<x1-leg.rad||p.x>x2+leg.rad||p.z<z1-leg.rad||p.z>z2+leg.rad||y1>p.y+leg.rad||y2<p.y-leg.rad)continue
      if(!initialized){
        tr.a=a;tr.b=b;tr.c=c
        tr.getNormal(normal)
        initialized=true
      }
      tr.closestPointToPoint(p,q)
      if(k<6){
        const base=bends[k][0],r=frames[k].limit-.0004
        // A straight step into a crack may be unreachable. Find a
        // point on this same face inside the arc of the leg. A line
        // between two points in a triangle stays in that triangle.
        if(q.distanceToSquared(base)>r*r){
          tr.closestPointToPoint(base,inside)
          const cap=r*r-inside.distanceToSquared(base)
          if(cap<=0)continue
          segment.subVectors(q,inside)
          const b=segment.dot(mix.subVectors(inside,base))
          q.copy(inside).addScaledVector(segment,cap/(sqrt(b*b+segment.lengthSq()*cap)+b))
        }
      }
      if(q.y>-.077||q.y<-.42)continue
      const gap=q.distanceToSquared(p),dy=q.y-p.y
      const cost=gap+.58*(gap-dy*dy)+.0006*(1-abs(normal.y))
      if(cost<leg.error){
        leg.next.copy(q)
        leg.error=cost
        leg.rad=sqrt(cost)
      }
    }
  }
  function grain(pile,m,r,eye,p){
    centre.copy(p).applyMatrix4(inv)
    const radius=1.37*r/scale
    // Discard grains lying wholly below the maximum reach, or to
    // either side of the two arcs swept out by the walking legs.
    if(centre.y<-.43-radius||centre.y>-.063+radius||abs(centre.z)>.42+radius||centre.x<-.41-radius||centre.x>.855+radius)return
    let near=false
    for(let j=0;j<aims.length;j++){
      const l=aims[j]
      if(l.toe.distanceToSquared(centre)<(radius+l.range+.015)**2){near=true;break}
    }
    if(!near)return
    const t=polish(p.distanceTo(eye),r)
    const g=t>0?pile.fine:pile.coarse,{position, simpleP}=g.attributes
    const idx=g.index.array
    transform.multiplyMatrices(inv,m)
    const {pool}=cache(g)
    for(let i=0;i<position.count;i++){
      const v=pool[i]??=vec()
      v.fromBufferAttribute(position,i)
      if(t>0&&t<1)v.lerp(mix.fromBufferAttribute(simpleP,i),1-t)
      v.applyMatrix4(transform)
    }
    for(let i=0;i<idx.length;i+=3)surface(pool[idx[i]],pool[idx[i+1]],pool[idx[i+2]])
  }
  function visit(g,part){
    step++
    const {seen,pool,index}=cache(g)
    const {position,params,weight}=g.attributes
    let count=0
    function vertex(i){
      if(seen[i]===step)return pool[index[i]]
      const v=pool[count]??=vec()
      seen[i]=step;index[i]=count++
      v.fromBufferAttribute(position,i)
      if(part==='foam'){
        const pad=world.pads[params.getX(i)].rings[params.getW(i)]
        v.addScaledVector(pad.axis,-pad.dent(v))
      }else if(part){
        sample.anchor.copy(v);sample.weight=weight?weight.getX(i):params.getW(i);sample.stem=part
        springPoint(sample,clock,v)
      }
      return v.applyMatrix4(inv)
    }
    return (a,b,c)=>surface(vertex(a),vertex(b),vertex(c))
  }
  function query(a,legs,eye,t){
    clock=t;aims=legs;scale=a.size
    inv.compose(a.p,a.q,root.setScalar(a.size)).invert()
    origin.copy(a.p).addScaledVector(a.dir,.207*a.size).addScaledVector(a.up,-.25*a.size)
    const reach=.672*a.size
    if(a.perch&&a.mode==='moss'){
      const {geometry,stem}=a.perch
      const g=stem.footing||geometry,idx=g.index.array
      if(!stem.footing&&!riders.has(stem)){
        const indices=[]
        for(let i=0;i<idx.length;i+=3)if(g.attributes.params.getZ(idx[i])===stem.id)indices.push(i)
        riders.set(stem,indices)
      }
      const face=visit(g,stem)
      if(stem.footing){
        for(let i=0;i<idx.length;i+=3)face(idx[i],idx[i+1],idx[i+2])
      }else for(const i of riders.get(stem))face(idx[i],idx[i+1],idx[i+2])
    }
    if(world.distance(origin,false,reach+.05)<reach+.02){
      if(origin.z<-3.89&&origin.x>1.12){
        foam(origin,reach+.342,visit(scenery[1],'foam'))
      }
      if(origin.y<7||world.surface!=='foam'&&world.surface!=='glass'&&world.surface!=='box'){
        stone(origin,reach,visit(scenery[0],null))
      }
    }
    if(origin.y<=world.bedMax+reach+.4){
      grid??=indexGrains(scene)
      const rr=reach+.475
      for(let z=Math.floor(origin.z-rr);z<=origin.z+rr;z++)for(let y=Math.floor(origin.y-rr);y<=origin.y+rr;y++)for(let x=Math.floor(origin.x-rr);x<=origin.x+rr;x++){
        const bin=grid.cells.get(slot(x,y,z))
        if(!bin)continue
        for(const s of bin)if(s.p.distanceToSquared(origin)<(reach+1.33*s.r)**2)grain(s.pile,s.transform,s.r,eye,s.p)
      }
      for(const s of gravel.near(origin,reach+.22))if(s.p.distanceToSquared(origin)<(reach+1.34*s.r)**2){
        moving.mesh.getMatrixAt(s.id,transform)
        grain(moving,transform,s.r,eye,s.p)
      }
    }
  }
  query.cover=(eye,point,margin)=>{
    if(min(eye.y,point.y)>world.bedMax+.68+margin)return 0
    grid??=indexGrains(scene)
    return grainCover(grid,eye,point,margin)
  }
  return query
}

function foot(k){
  const i=k>>1,sign=k%2?1:-1
  const start=bends[k][5]
  const bend=vec(),move=vec()
  const links=[vec(),vec(),bend,vec(),vec(),move]
  return {start,sign,phase:i*.91+(sign===1?PI+.001:0),toe:vec(),next:vec(),prior:vec(),bend,move,links}
}
export function gait(){
  return {legs:Array.from({length:10},(_,k)=>foot(k)),last:-1}
}
const target=vec(),point=vec()
export function poseLegs(a,state,query,eye,t,visible=true){
  const distance=a.p.distanceTo(eye)
  const factor=visible?1-smooth(3.96,6.9,distance):0
  const {legs}=state
  const dt=t-state.last
  const ease=dt<=0||dt>.22||state.last<0?1:1-exp(-dt*49)
  state.last=factor>0?t:-1
  for(let k=0;k<legs.length;k++){
    const leg=legs[k]
    leg.toe.copy(leg.start)
    if(k<6){
      const phase=leg.phase+a.gait*1.63
      leg.toe.x+=.073*cos(phase)*a.beat
      leg.lift=.084*max(0,sin(phase))*a.beat
    }else{
      const phase=a.gait*1.56+1.571*(k-6)
      leg.toe.x+=.061*sin(phase)
      leg.lift=.011*max(0,sin(phase))
    }
    leg.high=-Infinity
    leg.rad=leg.range=k<6?.205:.139
    leg.error=leg.rad*leg.rad
    leg.next.copy(leg.toe)
    leg.contact=false
  }
  if(factor>0)query(a,legs,eye,t)
  for(let k=0;k<legs.length;k++){
    const leg=legs[k],p=leg.toe
    const conventional=k<6?a.foot[k]:.019*sin(a.gait*1.56+1.571*(k-6))-leg.lift
    const reach=k<6?.151:.098
    if(leg.high>p.y-reach&&leg.high<-.061&&
        (k>=6||point.copy(p).setY(leg.high).distanceToSquared(bends[k][0])<=frames[k].limit**2)){
      target.copy(p).setY(leg.high)
      leg.contact=true
    }else if(leg.rad<leg.range){
      target.copy(leg.next)
      leg.contact=true
    }else target.copy(p).setY(p.y+conventional)
    if(a.mode==='swim'||a.mode==='return'||a.mode==='escape'||a.mode==='settle'){
      // Release a grip on take-off. Fold the feet back in the water.
      const flight=max(a.curl,smooth(.14,.79,a.vel.length()))
      target.lerp(point.copy(p).addScaledVector(root.set(-.065,.067,-.03*leg.sign),flight),
        leg.contact?smooth(-.024,.145,p.y-target.y)*flight:1)
    }
    // Animals grazing against glass brace their outer feet on the pane
    // itself, even when there is no triangle under a foot. Reach for a
    // film of algae only on the side of the shrimp that faces the glass.
    point.copy(target).multiplyScalar(a.size).applyQuaternion(a.q).add(a.p)
    const brace=k<6&&!leg.contact&&(a.mode==='moss'||a.mode==='graze'||a.mode==='filter')
    const dx=14.996-abs(point.x),dz=9.996-abs(point.z)
    const near=brace?.081*a.size:0
    if(dx<0||dz<0||dx<near&&abs(point.x)>abs(a.p.x)||dz<near&&abs(point.z)>abs(a.p.z)){
      if(dx<0||dx<near&&dx<=dz)point.x=14.996*Math.sign(point.x)
      if(dz<0||dz<near&&dz<dx)point.z=9.996*Math.sign(point.z)
      if(brace)leg.contact=true
      root.subVectors(point,a.p).divideScalar(a.size)
      target.set(root.dot(a.dir),root.dot(a.up),root.dot(tip.crossVectors(a.dir,a.up)))
    }
    target.sub(p)
    target.y=sat(target.y,-reach,k<6&&leg.contact?.196:.163)
    if(factor>0)leg.prior.lerp(target,ease)
    leg.move.subVectors(p,leg.start)
    leg.move.y+=leg.lift+conventional*(1-factor)
    if(factor>0)leg.move.addScaledVector(leg.prior,factor)
    if(k<6){
      if(factor>0&&(abs(a.p.z)>10-.87*a.size||abs(a.p.x)>15-.87*a.size)){
        endPoint(a,leg,point)
        if(abs(point.x)>14.996||abs(point.z)>9.996){
          point.x=sat(point.x,-14.996,14.996)
          point.z=sat(point.z,-9.996,9.996)
          point.sub(a.p).divideScalar(a.size)
          leg.move.set(point.dot(a.dir),point.dot(a.up),point.dot(tip.crossVectors(a.dir,a.up))).sub(leg.start)
        }
      }
      flex(k,leg.move,leg.bend,leg.links)
    }else{
      // Stagger the two pairs. Release the substrate, draw a brush to
      // the mouth and then extend again. A free swimmer tucks the arms.
      const side=k>=8?1:0
      const phase=a.gait*1.56+1.571*(k-6)
      const returnToMouth=smooth(-.469,.88,cos(phase))
      const carry=returnToMouth*(1.-smooth(.18,.836,max(a.curl,a.vel.length())))
      const x=.511+.041*side+.011*sin(phase+.28)
      const mouth=point.set(x,-.032-.011*side+.014*sin(phase),leg.sign*(.053+.013*side))
      mouth.sub(leg.start)
      leg.move.y*=1.-.6*carry
      leg.move.lerp(mouth,carry)
      leg.contact=leg.contact&&carry<.032
      flex(k,leg.move,leg.bend,leg.links)
    }
  }
}
export function endPoint(a,leg,out){
  return out.addVectors(leg.start,leg.move).multiplyScalar(a.size).applyQuaternion(a.q).add(a.p)
}

// In a macro shot even a single tarsus can span several pixels. Record
// the ten distal links in world space, including during a transfer.
// Their near-field shadows follow a wall, a moving leaf or a sponge.
export function footprint(animal,legs,centre,tips){
  centre.w=0
  if(!animal||!legs)return
  const {p,size}=animal
  centre.set(p.x,p.y,p.z,1/size)
  for(let i=0;i<10;i++)endPoint(animal,legs[i],tips[i])
}
