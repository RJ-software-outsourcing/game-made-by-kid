// Sample the foreground cone, not only the ray to the centre of the
// subject. This checks scenery. Live screenshots test vegetation and
// other animals, which can bend or move out of the way.
import {THREE,vec,rng} from '../src/core.js'
import {Habitat} from '../src/habitat.js'
import {Colony} from '../src/colony.js'
import {Diver} from '../src/diver.js'
import {View} from '../src/camera.js'
import {suitScale} from '../src/space.js'

const world=new Habitat(),diver=new Diver(world,suitScale)
const colony=new Colony(world,diver)
const camera=new THREE.PerspectiveCamera(55,1.5,.03,160)
const view=new View({camera},world,diver,colony,{})
const ray=vec()
const n=Number(process.argv[2]||1152)
const offset=Number(process.argv[3]||0)
function summarise(list){
  list.sort((x,y)=>x-y)
  return [.1,.5,.95,1].map(q=>Number(list[Math.round(q*(list.length-1))].toFixed(3)))
}
function inspect(kind,aspect,seed,iterations){
  const random=rng(seed+offset)
  const gaps=[],arms=[],centre=[],outer=[],cases=[]
  let blocked=0,firstPerson=0,cropped=0,edge=0
  const probe=vec()
  camera.aspect=aspect
  for(let i=0;i<iterations;i++){
    if(kind==='macro'){
      view.lens(i)
      view.frame(0,false)
    }else{
      let valid=false
      for(let j=0;j<50;j++){
        const x=random(-14.45,14.45),z=random(-9.5,9.5),y=world.height(x,z)+.748+random(0,7)
        diver.place(x,z,random(-3.14,3.14),y)
        if(diver.body.every(b=>world.distance(b.pos)>b.radius+.041)){
          valid=true;break
        }
      }
      if(!valid)continue
      diver.pitch=random(-.56,.37)
      diver.pose()
      view.reset()
      view.start=0
      view.frame(.316,true)
      if(!view.model.visible){firstPerson++;continue}
      // Probe the crown and the aft tip of a swimming boot as well
      // as the rectangle of wall in front of the camera.
      const scale=diver.scale
      const project=(y,reach=0)=>{
        probe.copy(diver.p).addScaledVector(diver.axis,reach*scale)
        probe.y+=y*scale
        return Math.abs(probe.project(camera).y)
      }
      const limit=Math.max(project(.974),project(.677,-.205),project(-.972),project(-.932,-.316))
      edge=Math.max(edge,limit)
      if(limit>1)cropped++
    }
    const eye=camera.position,length=eye.distanceTo(view.hinge)
    gaps.push(world.distance(eye))
    arms.push(length)
    ray.subVectors(view.hinge,eye).normalize()
    if(world.ray(eye,ray,length*.97,0)<length*.97)blocked++
    const test=Math.max(.1,length*.51)
    let middle=0,all=0
    for(let y=-3;y<=3;y++)for(let x=-5;x<=5;x++){
      ray.set(.185*x,.3*y,.033).unproject(camera).sub(eye).normalize()
      if(world.ray(eye,ray,test,0)<test){
        all++
        if(Math.abs(x)<3&&Math.abs(y)<3)middle++
      }
    }
    centre.push(middle/25)
    outer.push(all/77)
    if(all>12||middle>3)cases.push(kind==='macro'?[i+1,all,middle]:[i,all,middle,...diver.p.toArray(),diver.yaw,diver.pitch])
  }
  const result={kind,aspect,firstPerson,subjects:arms.length,cropped,edge:+edge.toFixed(3),blocked,obstructed:cases.length,
    arms:summarise(arms),gaps:summarise(gaps),centre:summarise(centre),outer:summarise(outer),worst:cases.sort((a,b)=>b[1]+b[2]-a[1]-a[2])[0]}
  console.log(JSON.stringify(result))
  if(cropped||blocked||gaps[0]<.024||result.centre[3]>.2)process.exitCode=1
}

for(const [aspect,seed] of [[1.5,1850],[16/9,9342],[4/3,2084],[.75,2001],[.46,6332],[2.19,8222]]){
  inspect('macro',aspect,seed,51)
  inspect('follow',aspect,seed,n)
}
