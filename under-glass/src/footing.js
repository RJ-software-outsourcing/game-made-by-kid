import {PI,TAU,abs,cos,sin,sat,min,max,mix,damp,vec,THREE} from './core.js'
import {BOOTS,STRIDE_RATE} from './diver.js'

const down=vec(0,-1,0),point=vec(),footRotation=new THREE.Euler(0,0,0,'YXZ')
// During support the boot moves backwards in body space by precisely the
// distance the pelvis advances. The return stroke is a cubic with the same
// endpoint velocities; the raised heel leads and the toe follows.
const reach=PI/(2*STRIDE_RATE)
export function footCycle(phase){
  const u=((phase+PI*.5)%TAU+TAU)%TAU/PI
  if(u>=1)return [reach*(3-2*u),0,0]
  const swing=sin(PI*u)
  return [reach*(2*u*u*(3-2*u)-2*u*(1-u)*(1-2*u)-1),.155*swing*swing,
    -.28*sin(TAU*u)*swing]
}

export function sole(){
  return {
    centre:vec(),rotation:new THREE.Quaternion(),ready:false,landing:false,
    tilt:0,roll:0,soleHeight:0,step:0,rise:0,ankle:vec(),samples:new Float32Array(7)
  }
}

// Heel, ball, two flanks and central tread. Cast at the actual footprint,
// including the rotation outwards of the boot. The floor map includes
// irregular gravel. Ceramic, branches and filter shelves use the same
// signed distances as the body, so the pose follows an elevated foothold.
const samples=[[-.06,-.061],[.06,-.061],[-.058,.194],[.058,.194],[-.074,.066],[.074,.066],[0,.043]]
export function measureSole(leg,side,player,right,dt){
  const {p,axis,stride,gait,grounded,climbing,world}=player
  const unit=player.scale??1
  const ground=grounded&&!climbing,baseline=p.y-BOOTS*unit
  const [travel,swing,angle]=footCycle(stride+(side<0?PI:0))
  const walking=sat(gait*3.74)
  const step=leg.step=mix(.046*side,travel,walking)
  const span=side*mix(.143,.119,gait)
  const s=sin(.113*side),c=cos(.113*side)
  const centre=leg.centre.copy(p).addScaledVector(axis,step*unit).addScaledVector(right,span*unit)
  const h=leg.samples
  let tilt=0,roll=0,base=0
  if(ground){
    for(let i=0;i<samples.length;i++){
      const [across,ahead]=samples[i]
      point.copy(centre).addScaledVector(axis,(ahead*c-across*s)*unit).addScaledVector(right,(across*c+ahead*s)*unit)
      point.y=baseline+.348*unit
      h[i]=sat(.336-world.ray(point,down,.736*unit,.012*unit)/unit,-.217,.263)
    }
    const incline=sat((max(h[2],h[3])-max(h[0],h[1]))/.263,-.512,.496)
    const cross=sat((h[1]+h[3]+h[5]-h[0]-h[2]-h[4])/.482,-.241,.241)
    base=-Infinity
    for(let i=0;i<samples.length;i++)base=max(base,h[i]-samples[i][0]*cross-samples[i][1]*incline)
    tilt=Math.atan(incline)
    roll=Math.atan(cross)
    base+=.107*(Math.hypot(1,incline,cross)-1)
  }
  const fresh=!leg.ready||(!leg.landing&&ground)
  const blend=(a,b,rate)=>fresh?b:damp(a,b,rate,dt)
  leg.tilt=blend(leg.tilt,tilt,20)
  leg.roll=blend(leg.roll,roll,18)
  leg.rise=swing*walking
  leg.rotation.setFromEuler(footRotation.set(leg.tilt+angle*walking,-.113*side,leg.roll,'YXZ'))
  if(ground){
    // Rotation also displaces the tread horizontally. Refine against
    // its actual positions, including every heel and toe rib, so a
    // coarse first estimate cannot bury a corner in a rounded stone.
    let lift=-.12
    for(let row=0;row<7;row++)for(let col=-1;col<=1;col++){
      point.set(.076*col,-.107,.077-row*.046).applyQuaternion(leg.rotation).multiplyScalar(unit)
      const x=point.x,z=-point.z
      point.x=centre.x+right.x*x+axis.x*z
      point.y+=baseline+(.107+base)*unit
      point.z=centre.z+right.z*x+axis.z*z
      const d=world.distance(point)/unit
      if(world.normal.y>.36)lift=max(lift,(-d-.004)/(world.surface==='bed'?1:max(.68,world.normal.y)))
    }
    base+=sat(lift,-.103,.184)
  }
  leg.soleHeight=blend(leg.soleHeight,sat(base,-.171,.283),base>leg.soleHeight?74:22)
  leg.ankle.copy(centre).setY(baseline+(.107+leg.soleHeight+leg.rise)*unit)
  leg.ready=true
  leg.landing=ground
  // Reserve a few millimetres of extension at full stride so the knee
  // never snaps through its singularity on a descending step.
  return Math.sqrt(max(.1,.776**2-step*step-(abs(span)-.111)**2))-(BOOTS-.106-.037)+leg.soleHeight+leg.rise
}
