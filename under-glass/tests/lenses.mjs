import {THREE,vec} from '../src/core.js'
import {support} from '../src/tarsi.js'
import {tankGeometry,grainBeds} from '../src/landscape.js'
import {hardscapeRay} from '../src/foot-grid.js'
import {View} from '../src/camera.js'
import {diveRig} from './dive-rig.mjs'

const {world,player:d,gravel,colony,interact,plants}=diveRig()
const ratio=process.argv.includes('--portrait')?820/1180:1.62
const detail=process.argv.includes('--mesh')?hardscapeRay(tankGeometry(false)[0]):null
// Reuse the browser's grain sight lines, including the profile of each
// loose chip. One index serves every view.
let bedCover=null
if(detail){
  const scene=new THREE.Scene(),aggregate=new THREE.MeshBasicMaterial()
  grainBeds(scene,world,aggregate)
  gravel.mount(scene,{aggregate})
  bedCover=support(scene,null,world,gravel).cover
}
const views=colony.animals.map(a=>{
  const v=new View({camera:new THREE.PerspectiveCamera(55,ratio,.03,160)},world,d,colony,{},gravel,plants?.clearSight)
  v.bedCover=bedCover
  v.detail=detail
  v.lens(a.id)
  v.previous=vec()
  return v
})
const marks={}
let count=0
const delta=vec()
function flag(kind,n,v,t){
  if(!marks[kind])marks[kind]={count:0,worst:0}
  const report=marks[kind]
  report.count++
  if(n>report.worst){
    report.worst=n
    report.id=v.lensId
    report.time=t
    report.mode=v.subject.mode
    report.pos=v.subject.p.toArray()
    report.eye=v.camera.position.toArray()
  }
}
const dt=1/60
for(let i=0;i<Number(process.argv[2]||30)*60;i++){
  const t=dt*i
  for(const pad of world.pads)pad.advance(dt)
  d.integrate(dt,t,{})
  interact(dt,t)
  for(const v of views){
    if(t>8&&t<14)v.rotate(.018,.004*Math.cos(t))
    const frame=v.frame(dt,false)
    const eye=v.camera.position,a=v.subject
    const distance=world.distance(eye)
    const radius=a.size
    if(distance<.032)flag('solid',.032-distance,v,t)
    const zoom=frame.focus/a.size
    if(zoom<1.25)flag('tight',1.25-zoom,v,t)
    if(i&&v.previous.distanceTo(eye)>.43)flag('jump',v.previous.distanceTo(eye),v,t)
    v.previous.copy(eye)
    delta.subVectors(eye,v.hinge).normalize()
    const hit=world.ray(v.hinge,delta,frame.focus,.029)
    if(detail){
      const measured=detail(v.hinge,delta,frame.focus)
      if(measured<frame.focus-.001)flag('mesh',frame.focus-measured,v,t)
    }
    if(hit<frame.focus-.04)flag('blocked',frame.focus-hit,v,t)
    for(const b of d.body)if(b.pos.distanceTo(eye)<b.radius+.05)flag('suit',b.radius+.05-b.pos.distanceTo(eye),v,t)
    for(const b of a.shell)if(b.pos.distanceTo(eye)<b.radius+.06)flag('body',b.radius+.06-b.pos.distanceTo(eye),v,t)
    count++
  }
}
console.log(JSON.stringify({count,marks},null,2))
