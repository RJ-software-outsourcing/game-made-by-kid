// Read back the actual depth buffer after a macro frame. Use on an
// isolated, clock-controlled renderer in a browser test. A centre ray
// to the animal is insufficient near an eye stalk or thin blade.
import {vec} from '../src/core.js'
import {nearEye} from '../src/cornea.js'

export function inspectSight({view,fx}){
  if(view.mode!=='lens')throw Error('Acquire an animal before checking the frame')
  const {subject:a,camera}=view
  const pupil=nearEye(vec(),a,camera.position)
  const screen=pupil.clone().project(camera)
  function test(pos,radius){
    return fx.selectVisible([{id:1,part:{pos,radius}}],camera)>0
  }
  const head=a.shell[8],tail=a.shell[0]
  return {
    id:a.id,mode:a.mode,
    eye:test(pupil,.031*a.size),head:test(head.pos,head.radius*1.21),
    tail:test(tail.pos,tail.radius*1.17),
    x:screen.x,y:screen.y,error:fx.renderer.getContext().getError()
  }
}

// All animals stay at the same time and place while the cameras change.
// Do not advance shell, spring, camera or particle clocks between shots.
export function acquireSight(scene,id,t){
  const {view,fx,plants,shrimp}=scene
  view.lens(id)
  const frame=view.frame(0,false)
  plants.clearSight(view,.44)
  shrimp.update(fx.camera,t)
  fx.draw({...fx.lastFrame,...frame,t,full:true,daylight:1,reuse:false,lamp:0})
  return inspectSight(scene)
}
