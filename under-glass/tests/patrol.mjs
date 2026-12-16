// Deterministic free-play run, with no renderer or synthetic contacts.
import {THREE,vec,rng} from '../src/core.js'
import {View} from '../src/camera.js'
import {buildDiver} from '../src/suit.js'
import {diveRig} from './dive-rig.mjs'
const {world,player:p,gravel,colony,interact}=diveRig()
const camera=new THREE.PerspectiveCamera(53,16/9,.03,160)
const diver=buildDiver(new THREE.Scene(),new THREE.MeshBasicMaterial())
const view=new View({camera},world,p,colony,diver.model)
const r=rng(Number(process.argv[3]||917))
const seconds=Number(process.argv[2]||90)
const stats={duration:seconds,steps:0,suit:0,scenery:0,peers:0,diver:0,eye:0,gravel:0,shrimpStep:0,peakSpeed:0,twitch:0,flips:0,climbed:0,boosted:0,walked:0,landed:0,sponges:0}
const locations={}
const rate=process.argv.includes('--long-step')
stats.chips=0
const pos=vec(),oldEye=vec()
let action,ttl=0
function record(stat,n,t,extra){
  if(n<=stats[stat])return
  stats[stat]=n
  locations[stat]={t,p:p.p.toArray(),extra:extra?.id??extra}
}
for(let t=0;t<seconds;){
  const h=rate?r(1/54,1/42):r(1/120,1/60)
  if(ttl<=0){
    action={z:r.pick([1,1,1,0,0,-1]),x:r.pick([0,-1,0,1]),pan:r.pick([0,0,.62,-.72]),boost:r()<.23,down:r()<.23,climb:r()<.38}
    ttl=r(.34,2.86)
    p.pitch=r(-.42,.32)
  }
  ttl-=h
  t+=h
  pos.copy(p.p)
  oldEye.copy(camera.position)
  for(const pad of world.pads)pad.advance(h)
  p.integrate(h,t,action,kind=>{if(kind==='foam')stats.sponges++;if(kind==='land')stats.landed++})
  diver.animate(h,t,p,colony.animals)
  interact(h,t)
  view.frame(h,true)
  record('suit',-Math.min(...p.body.map(b=>world.distance(b.pos)-b.radius)),t)
  record('eye',-world.distance(camera.position),t)
  if(stats.steps)record('twitch',oldEye.distanceTo(camera.position),t,view.boom)
  record('peakSpeed',pos.distanceTo(p.p)/h,t)
  if(p.climbing)stats.climbed+=h
  if(p.flying)stats.boosted+=h
  if(p.grounded)stats.walked+=h
  for(const a of colony.animals){
    if(!Number.isFinite(a.p.lengthSq()+p.p.lengthSq()+camera.position.lengthSq()))throw new Error('Non-finite transform')
    record('shrimpStep',a.old.distanceTo(a.p),t,a)
    // Recheck from final poses rather than using solver contacts.
    if(a.p.y<gravel.ceiling+1.16*a.size)for(const s of gravel.near(a.p,1.11*a.size+.15)){
      if(s.p.distanceToSquared(a.p)>(1.11*a.size+s.r)**2)continue
      for(const b of a.shell)record('chips',s.r+b.radius-s.p.distanceTo(b.pos),t,[s.id,a.id])
    }
    record('scenery',-colony.clearance(a),t,a)
    if(a.p.distanceToSquared(p.p)<9)for(const s of a.shell)for(const b of p.touch)
      record('diver',s.radius+b.radius-s.pos.distanceTo(b.pos),t,a)
    for(let i=0;i<a.id;i++){
      const b=colony.animals[i]
      if(b.p.distanceToSquared(a.p)>(a.size+b.size)**2)continue
      for(const s of a.shell)for(const o of b.shell)record('peers',s.radius+o.radius-s.pos.distanceTo(o.pos),t,[i,a.id])
    }
  }
  for(const s of gravel.near(p.p,.9))for(const b of p.touch)record('gravel',s.r+b.radius-s.p.distanceTo(b.pos),t,s)
  stats.steps++
}
stats.flips=colony.startles
stats.stirred=gravel.stirred
console.log(JSON.stringify({stats,locations},null,2))
if(stats.suit>.03||stats.scenery>.04||stats.diver>.05||stats.peers>.04||stats.chips>.01||stats.eye>.01||stats.twitch>.28||stats.gravel>.025)process.exitCode=1
