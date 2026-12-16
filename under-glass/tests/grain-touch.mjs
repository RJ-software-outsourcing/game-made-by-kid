import {diveRig} from './dive-rig.mjs'
const {world,player,colony,gravel,interact}=diveRig()
const n=+(process.argv[2]||20),h=1/60
const record={},f=n=>+n.toFixed(4)
function add(label,d,id,s){
 const r=record[label]??={count:0,max:-100,mean:0}
 if(d>r.max){r.max=f(d);r.t=f(t);r.a=id;r.s=s}
 r.count++;r.mean+=d
}
let t=0
const bins=new Map()
for(let k=0;k<=n*60;k++){
 t=k*h
 if(k)interact(h,t)
 let seen=new Set()
 for(const a of colony.animals){
    if(k){
      add('travel',a.p.distanceTo(a.old),a.id)
      add('angle',a.q.angleTo(a.prior),a.id)
      add('scenery',-colony.clearance(a,.004),a.id)
    }
    if(a.p.y>gravel.ceiling+a.size+.2)continue
    const near=gravel.near(a.p,1.19*a.size+.3)
    let depth=0
    for(const s of near){
       if(s.p.distanceToSquared(a.p)>(a.size*1.112+s.r)**2)continue
       let hit=0,where
       for(const b of a.shell){
         const d=s.r+b.radius-b.pos.distanceTo(s.p)
         if(d>hit){hit=d;where=b.side?'eye':b.x>.77?'nose':b.x>0?'head':'tail'}
       }
       if(hit>.001){
         add(where,hit,a.id,s.id)
         if(k===0)add('initial',hit,a.id,s.id)
         seen.add(a.id)
         if(!bins.has(a.id))bins.set(a.id,0)
       }
       depth=Math.max(depth,hit)
    }
    if(depth>.001){
      add(a.mode,depth,a.id)
      if(depth>.006)add('deep',depth,a.id)
    }
 }
 for(const id of seen)bins.set(id,bins.get(id)+1)
 if(gravel.live.size)add("live",gravel.live.size)
}
for(const r of Object.values(record))r.mean=f(r.mean/r.count)
console.log(JSON.stringify({n,contacts:[...bins].length,record},null,1))
