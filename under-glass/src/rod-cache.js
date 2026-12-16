import {vec,sat} from './core.js'
import {taperDistance} from './lattice.js'

// A unit cell in the nursery can contain hundreds of tapered segments.
// Distance to a union of spheres is 1-Lipschitz. At the centre of a
// subcell a distance gap larger than its diagonal cannot close anywhere
// in the cell. Keep original order for ties.
const grid=4
const diagonal=Math.sqrt(3)/grid+1e-6
const fine=grid*3,detail=Math.sqrt(3)/fine+1e-6
// A rock's implicit radius W is a norm of its unsheared, scaled
// coordinates. L bounds its gradient, including the long jade stone
// (the outer fourth norm is no steeper than the Euclidean norm).
// Its field is (W-1)/|grad W|. If this lower bound across the cell
// exceeds the nearest rod's upper bound, it cannot win a query.
function outside(p,rock,margin){
  const {r,sx=0,sz=0,jade}=rock
  const l=(1+Math.abs(sx)+Math.abs(sz))/Math.min(r.x,r.y,r.z)
  const x=p.x-rock.p.x,z=p.z-rock.p.z
  const u=x/r.x,v=(p.y-rock.p.y-x*sx-z*sz)/r.y,w=z/r.z
  const b=(1+l*margin)**2
  if(!jade)return u*u+v*v+w*w>b
  const along=r.z>r.x,a=along?w*w:u*u,c=v*v+(along?u*u:w*w)
  return a*a+c*c>b*b
}
export class RodCache{
  constructor(capacity=8192){
    this.gaps=new Float64Array(1024)
    this.centre=vec()
    this.work=vec()
    this.ring=new Array(capacity)
    this.cursor=0
    this.table=new Array(4096)
  }
  query(bin,x,y,z){
    // Adjacent sight lines pass through the same few holes. A fixed
    // direct-mapped second level avoids retesting their entire rims.
    const i=Math.floor(x*fine),j=Math.floor(y*fine),k=Math.floor(z*fine)
    const key=i+512*j+262144*k
    const slot=(i*73856093^j*19349663^k*83492791)&4095
    let hit=this.table[slot]
    if(hit&&hit.key===key&&hit.bin===bin)return hit.items
    const list=this.coarse(bin,x,y,z)
    if(list.length<14||bin.neighbours===false)return list
    if(!hit)this.table[slot]=hit={key,bin,items:[]}
    hit.key=key;hit.bin=bin;hit.items.length=0
    this.prune(list,i,j,k,fine,detail,hit.items)
    return hit.items
  }
  coarse(bin,x,y,z){
    const i=Math.floor(x*grid),j=Math.floor(y*grid),k=Math.floor(z*grid)
    const key=i+256*j+65536*k
    let cells=bin.neighbours
    if(!cells){
      if(cells===false)return bin
      if(!bin.some(s=>s.axis)){bin.neighbours=false;return bin}
      cells=bin.neighbours=new Map()
    }
    const known=cells.get(key)
    if(known)return known.items
    // Recycle keys and storage even if the diver explores the entire
    // surface. No unbounded per-position cache on tablets.
    const slot=this.cursor
    this.cursor=(slot+1)%this.ring.length
    let entry=this.ring[slot]
    if(!entry)this.ring[slot]=entry={cells,key,items:[]}
    else{
      entry.cells.delete(entry.key)
      entry.key=key;entry.cells=cells;entry.items.length=0
    }
    this.prune(bin,i,j,k,grid,diagonal,entry.items)
    cells.set(key,entry)
    return entry.items
  }
  prune(bin,i,j,k,rate,width,items){
    const centre=this.centre.set((i+.5)/rate,(j+.5)/rate,(k+.5)/rate)
    if(this.gaps.length<bin.length)this.gaps=new Float64Array(bin.length*2)
    const gaps=this.gaps
    let nearest=Infinity
    for(let n=0;n<bin.length;n++){
      const s=bin[n]
      if(!s.axis)continue
      const q=this.work.subVectors(centre,s.a)
      const d=s.r0===s.r1
        ?q.addScaledVector(s.axis,-sat(q.dot(s.axis)/s.lengthSq)).length()-s.r
        :taperDistance(q,s.axis,s.lengthSq,s.r0,s.r1)
      gaps[n]=d
      if(d<nearest)nearest=d
    }
    const limit=nearest+width
    const margin=Math.max(width*.5,limit)
    for(let n=0;n<bin.length;n++){
      const s=bin[n]
      if(s.axis?gaps[n]>limit:s.rock&&outside(centre,s.rock,margin))continue
      items.push(s)
    }
  }
}
