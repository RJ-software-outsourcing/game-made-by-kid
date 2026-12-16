import {vec,up,smooth,max,exp} from './core.js'

// Hand targets are kept in world space for the loaded part of a
// stroke. Only the hand that has come off the surface changes holds.
// This stays continuous even when one hand crosses a gap between two
// sponges or reaches the underside of an overhanging ledge.
export function handhold(){
  return {palm:vec(),goal:vec(),arm:vec(),anchor:vec(),crest:0,pinned:false,ready:false}
}
function reachable(hit,shoulder,arm,unit){
  arm.subVectors(hit,shoulder)
  if(arm.lengthSq()>(.673*unit)**2)hit.copy(shoulder).addScaledVector(arm,.673*unit/arm.length())
}
export function reachHold(state,out,shoulder,side,d,sign,f,k,dt){
  const {palm,goal,anchor,arm}=state
  const {world:w,axis,underLip}=d
  const u=d.scale??1
  const progress=d.vel.y<-.18?-f:f
  const clear=.067*u
  const loaded=k>-.065&&d.climbing
  // As the shoulders clear the ledge, feel for its upper face,
  // then push down before letting the hand swing back to the side.
  const over=underLip?0:smooth(.63,-.32,d.ledge??-1)
  state.crest+=(over-state.crest)*(state.ready?1-exp(-21*dt):1)
  if(!loaded)state.pinned=false
  if(state.pinned){
    // Travel with a compressing pad instead of sinking into it.
    const offset=w.distance(anchor,false)-clear
    if(anchor.distanceToSquared(shoulder)>(.675*u)**2||Math.abs(offset)>.095*u)state.pinned=false
    else if(Math.abs(offset)>.00065*u)anchor.addScaledVector(w.normal,-offset)
  }
  if(state.pinned)goal.copy(anchor)
  else{
    const lift=underLip?.518:.224-.234*progress-state.crest*(.853-.196*progress)
    const ahead=underLip?.11+.182*progress:.37-.074*state.crest
    goal.copy(shoulder).addScaledVector(side,sign*.092*u)
      .addScaledVector(up,lift*u).addScaledVector(axis,ahead*u)
    // Probe the nearest face at this height. The normal also locates
    // a return on a curved edge even if a horizontal ray would miss.
    const gap=w.distance(goal,false)
    if(gap<.42*u&&w.surface!=='glass'&&w.surface!=='surface'&&w.surface!=='box'){
      goal.addScaledVector(w.normal,clear-gap+.134*max(-k,0)*u)
    }
    reachable(goal,shoulder,arm,u)
  }
  if(state.ready)palm.lerp(goal,1-exp(-(state.pinned?49:32)*dt))
  else palm.copy(goal)
  state.ready=true
  // Keep the glove outside the surface during the transfer. Pin it
  // only after it has actually made contact and is taking weight.
  for(let i=0;i<3;i++){
    reachable(palm,shoulder,arm,u)
    const gap=w.distance(palm,false)-clear
    if(gap>=-.0007*u){
      if(loaded&&gap<.014*u&&!state.pinned&&w.surface!=='glass'&&w.surface!=='box'&&w.surface!=='surface'){
        state.pinned=true
        anchor.copy(palm).addScaledVector(w.normal,-gap)
        palm.copy(anchor)
      }
      break
    }
    palm.addScaledVector(w.normal,-gap)
  }
  out.copy(palm)
}

// Close only when the palm, not just the character, is at the hold.
export function fingerLoad(w,p,u,k){
  const gap=w.distance(p,false)/u
  if(w.surface==='glass'||w.surface==='box'||w.surface==='surface')return 0
  return smooth(.173,.078,gap)*smooth(-.387,.237,k)
}

// The toe bumper and the thick tread share a contact. Keep a
// foothold in world space on the weight-bearing stroke. A toe can
// brace a vertical side as well as standing on a horizontal lip.
export function foothold(){
  return {anchor:vec(),ankle:vec(),step:vec(),held:false,ready:false}
}

export function braceFoot(state,out,hip,side,d,sign,f,k,dt){
  const {world:w,axis}=d,u=d.scale??1
  const {anchor,ankle,step}=state
  const forward=d.vel.y<-.18?-f:f
  const load=k<.027&&d.climbing
  if(!load)state.held=false
  if(state.held){
    step.copy(anchor).addScaledVector(axis,.207*u).addScaledVector(up,-.014*u)
    const e=w.distance(step,false)-.024*u
    if(Math.abs(e)>.092*u||anchor.distanceToSquared(hip)>(.781*u)**2)state.held=false
    else anchor.addScaledVector(w.normal,-e)
  }
  if(!state.held){
    const swing=max(k,0)
    step.copy(hip).addScaledVector(side,sign*.104*u)
      .addScaledVector(up,(-.518+.189*forward)*u)
      .addScaledVector(axis,(.455-.179*swing)*u)
    const gap=w.distance(step,false)
    if(gap<.317*u&&w.surface!=='glass'&&w.surface!=='surface'&&w.surface!=='box'){
      step.addScaledVector(w.normal,(.026+.173*swing)*u-gap)
    }
    step.addScaledVector(axis,-.207*u).addScaledVector(up,.014*u)
  }else step.copy(anchor)
  if(state.ready)ankle.lerp(step,1-exp(-(state.held?51:32)*dt))
  else ankle.copy(step)
  state.ready=true
  if(load&&!state.held&&ankle.distanceToSquared(hip)<(.775*u)**2){
    step.copy(ankle).addScaledVector(axis,.207*u).addScaledVector(up,-.014*u)
    const gap=w.distance(step,false)-.024*u
    if(gap<.056*u&&gap>-.07*u&&w.surface!=='glass'&&w.surface!=='box'&&w.surface!=='surface'){
      anchor.copy(ankle).addScaledVector(w.normal,-gap)
      state.held=true
    }
  }
  out.copy(ankle)
}
