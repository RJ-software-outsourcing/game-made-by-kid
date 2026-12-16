// Rest-space tree of rods and curved petioles. Each leaf owns a short
// range of springs. At every substep, propagate the largest actual bend
// to its ancestors. No point of the spine moves farther than its tip.
// This keeps every possible contact including a long leaf currently
// pushed into another bin, without walking all the shoots in the bin.
export function springTree(stems){
  const list=stems.map(s=>{
    const {base,tip,radius}=s
    const low=base.clone().min(tip),high=base.clone().max(tip)
    if(s.spine)for(const v of s.spine){low.min(v);high.max(v)}
    low.addScalar(-radius);high.addScalar(radius)
    if(s.lobes)for(const b of s.lobes){
      low.x=Math.min(low.x,b.x-b.r);high.x=Math.max(high.x,b.x+b.r)
      low.y=Math.min(low.y,b.y-b.r);high.y=Math.max(high.y,b.y+b.r)
      low.z=Math.min(low.z,b.z-b.r);high.z=Math.max(high.z,b.z+b.r)
    }
    return {low,high,center:low.clone().lerp(high,.5),s}
  })
  const nodes=[],order=[],leaf=new Int32Array(stems.reduce((n,s)=>Math.max(n,s.id+1),0))
  function split(start,end,parent){
    const b=nodes.length
    const low=list[start].low.clone(),high=list[start].high.clone()
    const lo=list[start].center.clone(),hi=lo.clone()
    for(let j=start+1;j<end;j++){
      const item=list[j]
      low.min(item.low);high.max(item.high)
      lo.min(item.center);hi.max(item.center)
    }
    const node={low,high,next:0,start:0,end:0,parent}
    nodes.push(node)
    if(end-start<=6){
      node.start=start;node.end=end
      for(let j=start;j<end;j++){
        const s=list[j].s
        order[j]=s;leaf[s.id]=b
      }
    }else{
      hi.sub(lo)
      const d=hi.x>hi.y?(hi.x>hi.z?'x':'z'):(hi.y>hi.z?'y':'z')
      const range=list.slice(start,end).sort((a,b)=>a.center[d]-b.center[d])
      for(let j=start;j<end;j++)list[j]=range[j-start]
      const half=(start+end)>>1
      split(start,half,b)
      split(half,end,b)
    }
    node.next=nodes.length
  }
  if(stems.length)split(0,stems.length,-1)
  const n=nodes.length,bounds=new Float64Array(n*6),reach=new Float64Array(n)
  const parent=new Int32Array(n),skip=new Uint32Array(n)
  const first=new Uint32Array(n),last=new Uint32Array(n)
  nodes.forEach((node,i)=>{
    parent[i]=node.parent;skip[i]=node.next
    node.low.toArray(bounds,6*i);node.high.toArray(bounds,6*i+3)
    first[i]=node.start;last[i]=node.end
  })
  const rods=new Float64Array(stems.length*6)
  for(let j=0;j<list.length;j++){
    list[j].low.toArray(rods,6*j)
    list[j].high.toArray(rods,6*j+3)
  }
  const hits=[]
  function refit(active){
    reach.fill(0)
    for(const stem of active){
      const length=stem.bend.length()
      for(let j=leaf[stem.id];j>=0&&reach[j]<length;j=parent[j])reach[j]=length
    }
  }
  function query({x,y,z},r){
    hits.length=0
    for(let i=0;i<n;){
      const k=6*i,pad=reach[i]+r
      if(x+pad<bounds[k]||x-pad>bounds[k+3]||
         z+pad<bounds[k+2]||z-pad>bounds[k+5]||
         y+pad<bounds[k+1]||y-pad>bounds[k+4]){
        i=skip[i]
        continue
      }
      for(let j=first[i];j<last[i];j++){
        const l=6*j
        if(x+pad<rods[l]||x-pad>rods[l+3]||
           z+pad<rods[l+2]||z-pad>rods[l+5]||
           y+pad<rods[l+1]||y-pad>rods[l+4])continue
        hits.push(order[j])
      }
      i++
    }
    return hits
  }
  return {query,refit}
}

// A leaf can extend much farther from its midrib than the diameter of
// a grazing shrimp. Sample its lateral lobes as well. Only the deepest
// contact contributes a force, independently of the sampling density.
export function sampleLobe(samples,p,w,r){
  samples.push({x:p.x,y:p.y,z:p.z,w,r})
}
// Adjacent lobe samples follow the same vein. A group carries exact
// rest-space bounds, expanded by the two extremes of the current bend.
// Build it only for leaves which have come close enough to be touched.
const block=10
function indexLobes(lobes){
  const data=new Float64Array(Math.ceil(lobes.length/block)*8)
  for(let start=0,i=0;start<lobes.length;start+=block,i+=8){
    let x=Infinity,y=x,z=x,lo=x,X=-x,Y=-x,Z=-x,hi=-x
    const end=Math.min(lobes.length,start+block)
    for(let k=start;k<end;k++){
      const b=lobes[k],r=b.r
      x=Math.min(x,b.x-r);X=Math.max(X,b.x+r)
      y=Math.min(y,b.y-r);Y=Math.max(Y,b.y+r)
      z=Math.min(z,b.z-r);Z=Math.max(Z,b.z+r)
      lo=Math.min(lo,b.w);hi=Math.max(hi,b.w)
    }
    data[i]=x;data[i+1]=X;data[i+2]=y;data[i+3]=Y
    data[i+4]=z;data[i+5]=Z;data[i+6]=lo;data[i+7]=hi
  }
  return data
}
export function lobeContact(s,p,r,delta){
  let depth=Math.max(0,r+s.radius-delta.length())
  let weight=-1
  const {x,y,z}=s.bend,points=s.lobes
  const bounds=s.lobeBounds??=indexLobes(points)
  for(let i=0,start=0;i<bounds.length;i+=8,start+=block){
    const lo=bounds[i+6],hi=bounds[i+7],pad=r-depth
    if(p.y+pad<bounds[i+2]+y*(y<0?hi:lo)||p.y-pad>bounds[i+3]+y*(y<0?lo:hi)||
       p.x+pad<bounds[i]+x*(x<0?hi:lo)||p.x-pad>bounds[i+1]+x*(x<0?lo:hi)||
       p.z+pad<bounds[i+4]+z*(z<0?hi:lo)||p.z-pad>bounds[i+5]+z*(z<0?lo:hi))continue
    const end=Math.min(start+block,points.length)
    for(let j=start;j<end;j++){
      const b=points[j]
      const dx=p.x-b.x-x*b.w
      const limit=r+b.r-depth
      if(limit<=0||dx>=limit||dx<=-limit)continue
      const dy=p.y-b.y-y*b.w,dz=p.z-b.z-z*b.w
      const length=dx*dx+dy*dy+dz*dz
      if(length>limit*limit)continue
      depth=r+b.r-Math.sqrt(length)
      delta.set(dx,dy,dz)
      weight=b.w
      s.contactRadius=b.r
    }
  }
  return weight
}
