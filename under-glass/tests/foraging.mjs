// At intervals, move a macro lens to each walking shrimp and ask the
// same triangle solver the renderer uses which feet have a foothold.
import {THREE,vec,max,min} from '../src/core.js'
import {diveRig} from './dive-rig.mjs'
import {support,gait,poseLegs,endPoint,joints} from '../src/tarsi.js'
import {toePosition} from '../src/forage.js'
import {buildTank} from '../src/landscape.js'
const {world,player,colony,interact,gravel}=diveRig()
const scene=new THREE.Scene(),solid=new THREE.MeshBasicMaterial()
const fx={solid,aggregate:solid,clear:solid}
const objects=buildTank(scene,world,fx)
gravel.mount(scene,fx)
const query=support(scene,objects,world,gravel)
const rest=Array.from({length:6},(_,i)=>joints(i>>1,i%2?1:-1))
const state=gait(),eye=vec(),axis=vec(),q=vec(),prior=vec(),toe=vec()
const stats={},animals=[],issues=[]
const len=Number(process.argv[2]||15)
const dt=1/60,interval=Number(process.argv[3]||24)
let peak=0,pane=0
const hist=()=>({count:0,steps:Array(7).fill(0),bad:0,ground:0,miss:0,deep:0,high:0})
for(let frame=0;frame<=len*60;frame++){
  const t=frame*dt
  if(frame){
    for(const pad of world.pads)pad.advance(dt)
    player.integrate(dt,t,{})
    interact(dt,t)
  }
  if(frame%interval)continue
  for(const a of colony.animals){
    if(frame&&a.mode!=='graze'&&a.mode!=='filter'&&a.mode!=='moss')continue
    const kind=a.mode==='moss'?(a.perch?'twig':a.ledge?'ledge':a.foam?'top':'other'):a.mode
    eye.copy(a.p).addScaledVector(a.up,.8*a.size).addScaledVector(axis.crossVectors(a.dir,a.up),2.91*a.size)
    state.last=-1
    poseLegs(a,state,query,eye,t)
    let count=0,below=0,ground=0,bad=0,possible=0,total=0
    for(let i=0;i<6;i++){
      const leg=state.legs[i]
      if(leg.contact)count++
      toePosition(a,i,toe,false,false)
      const gap=(toe.y-gravel.at(toe.x,toe.z))/a.size
      total+=gap
      if(gap<.108&&gap>-.186)possible++
      endPoint(a,leg,toe)
      pane=max(pane,Math.abs(toe.x)-15,Math.abs(toe.z)-10)
      const depth=leg.high+.257-leg.move.y
      below=max(below,depth)
      if(leg.lift<.001){
        ground++
        if(!leg.contact||depth>.009)bad++
      }
      prior.copy(rest[i][0])
      for(let j=1;j<6;j++){
        q.addVectors(rest[i][j],leg.links[j])
        peak=max(peak,Math.abs(q.distanceTo(prior)-rest[i][j].distanceTo(rest[i][j-1])))
        prior.copy(q)
      }
    }
    for(const h of [stats[kind]??=hist(),animals[a.id]??=hist()]){
      h.count++
      h.steps[count]++
      h.ground+=ground
      h.bad+=bad
      h.miss+=+(count<3)
      h.deep+=+(below>.01)
      h.high=max(h.high,below)
    }
    if(count<3||below>.035)issues.push({t,id:a.id,count,below,kind,p:a.p.toArray(),total,possible,velocity:a.vel.length()})
  }
}
console.log(JSON.stringify({peak,pane,stats,animals,issues}))
if(peak>1e-6||pane>.0005)process.exitCode=1
