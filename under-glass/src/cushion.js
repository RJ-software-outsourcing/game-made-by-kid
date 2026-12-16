import {smooth,min,max,mix,exp,sin,cos,abs} from './core.js'

// The moss is a tiny forest. The crown is a 3D volume shared by all
// four sight lines. Its tall left shoulder has two lobes. The far side
// of the same shoulder slopes away into the soil by the arch.
function limits(x,z){
  const left=exp(-.339*(x+6.91)**2)
  const slope=max(0,x+1.71)
  const long=14.331+.89*left-.764*slope-.103*slope**1.63
    +.146*sin(1.427*x+.36*z)+.139*cos(2.348*x+.45*z)
  const short=14.878+.119*left
    -1.021*smooth(2.86,1.24,z)-1.712*smooth(1.44,-.281,z)
    -.879*smooth(3.28,4.791,z)-.771*smooth(4.37,6.25,z)
    -1.447*smooth(6.22,7.14,z)-1.413*smooth(7.191,8.91,z)
    +.138*cos(z*5.663+.361*x)+.117*cos(z*9.219)
  return min(long,short)
}
export function mossGrowth(foot,tip,phase){
  const{x,y,z}=foot
  const h=tip.y-y
  // On the up-current side, the tips are inclined as a group. A few
  // long runners escape the crown, most stay down in its shadow.
  const upper=smooth(5.337,7.772,y)*smooth(.69,1.553,z)
  const breezy=.298*sin(x*2.67+z*1.42)+.131*sin(phase*4.21)
  const crown=smooth(.521,2.354,h)*upper
  const left=smooth(-4.391,-6.823,x)
  const apron=smooth(5.31,8.48,z)
  const high=1-.81*apron
  const reach=mix(tip.x,x+min(2.26,h*(.506+.273*cos(phase)+.131*breezy))+.08,crown*.647)
  tip.x=reach+breezy*crown
  tip.z+=.13*sin(phase*2.89)+.123*cos(z*.661+phase)
  tip.z-=apron*(.446+.38*cos(phase))*(1.043-.282*left)
  tip.z-=.407*h*smooth(-4.617,.09,x)*smooth(1.28,4.88,z)*(.69+.274*sin(phase*2.7))
  let ceiling=limits(tip.x,tip.z)+.149*sin(phase*1.336)
  const level=smooth(2.33,3.75,z)*smooth(7.7,6.11,z)
  const leader=.669+.327*sin(phase*2.93+.41*x+.39*z)
  const lift=.036+.03*sin(phase+2.311*x)
  const height=h*(1.+lift*level*high+.117*left)
  const limit=max(.273,ceiling-y)
  const separation=1.-.922*(1.-leader)
  tip.y=y+max(.164,min(height,limit*separation))
  // The stems on the lip grow away from the front-facing edge.
  if(apron>0){
    const rim=smooth(6.38,8.499,z)
    tip.z-=.216*rim*smooth(.389,1.331,h)
    const low=smooth(1.119,.117,h)*rim
    tip.x=mix(tip.x,x+.223+.36*cos(phase),low*.83)
    tip.y+=low*(.194+.204*sin(phase))
  }
}
export function indent(foot,tip,height,short,phase){
  if(foot.z<7.09)return
  // The azimuthally scalloped margin is bare ceramic. Keep the
  // rhizoids rooted just inside it, with a few occasional loose ends.
  const rim=smooth(7.41,8.961,foot.z)
  const rise=.099*rim
  foot.z-=.391*rim
  foot.y+=rise
  tip.z-=rim*(short?.465:.263)
  tip.z=min(tip.z,8.637+.107*cos(phase))
  if(short){
    tip.y=max(tip.y+.042*rim,foot.y+.109)
    tip.x=mix(tip.x,foot.x+.177*sin(phase),.48*rim)
  }
}

// The fast stream at the right shoulder combs the tops toward the
// centre of the tank. Below it the oldest twigs branch in several
// directions before turning upright. Keep each root fixed on the ledge.
export function combEdge(root,tip,phase){
  const h=tip.y-root.y
  const wind=smooth(1.182,2.447,tip.x)*smooth(1.56,4.61,root.z)
  if(wind<=0||root.x>3.611||h<.28)return
  const skirt=smooth(5.11,7.93,root.z)
  const peak=smooth(9.39,11.072,tip.y)
  const inner=.5+.5*sin(phase*3.16+root.z*6.04)
  const reach=smooth(-.91,1.773,tip.x-root.x)
  const length=smooth(.36,1.83,h)
  const top=11.56-.563*(tip.x-1.42)-.326*(1.-inner)
  tip.y-=max(0,tip.y-max(root.y+.321,top))*.897*wind
  tip.y-=(.113+.53*inner)*peak*wind*length*skirt
  tip.x-=wind*(.126+.32*inner)*(.331+.669*reach)*length
  tip.x-=smooth(3.021,4.22,tip.x)*(.144+.28*inner)*(1.-smooth(7.341,8.806,tip.y))
  tip.x+=wind*(.247*cos(phase*4.74)+.091*sin(phase*3.429))*length
  tip.z-=wind*.268*inner*skirt
  const outer=smooth(.622,2.136,tip.x)*smooth(8.067,10.927,tip.y)*smooth(2.615,4.522,root.z)
  const long=smooth(-.723,.915,cos(phase*2.007+tip.x*.536))
  tip.y-=outer*length*(.13+1.458*(1.-long)**2)
  tip.x+=outer*length*(.532*long-.416)
  tip.z+=outer*length*.476*sin(phase*6.13)
}

// On the short face the upright crown separates into alternating combs.
// Long shoots bow in the outlet current, young tips take a steeper angle.
// Keep the basal points intact, particularly around the feeding sprigs.
export function featherCrown(root,tip,phase){
  const h=tip.y-root.y
  const current=smooth(-.881,2.347,tip.x)*smooth(1.01,3.674,root.z)
  const flex=smooth(.32,2.672,h)
  const reach=smooth(7.21,9.589,tip.y)
  const open=current*flex*reach
  if(!open)return
  const tipFlow=.539+.461*cos(phase*2.464+root.z*4.38)
  const stagger=sin(7.76*root.z+2.13*root.x+phase)
  const edge=smooth(6.13,8.32,root.z)
  const bend=smooth(6.118,2.65,root.z)
  const target=root.z-h*(.63+.281*tipFlow+.202*bend)+.161*stagger
  const lean=smooth(.27,-.093,root.z-tip.z-.149*h)
  tip.z=mix(tip.z,target,open*(.788+.192*lean)*(.95-.453*edge))
  tip.z+=open*(.135*stagger+.113*cos(phase*4.91))
  tip.y+=open*(.645*tipFlow+.375*stagger-.143)
  tip.x+=open*(.157*stagger-.083)
}

// The longest sprigs break through the tangle and curve back toward
// the open water. The tip, leaf pairs and contact lobes share that arc.
export function terminalSweep(root,tip,phase){
  const h=tip.y-root.y
  const end=smooth(1.38,2.713,tip.x)*smooth(1.883,4.05,root.z)
  const tipEase=smooth(9.06,10.141,tip.y)*smooth(.44,2.1,h)
  const lip=smooth(7.17,8.56,root.z)
  const flow=end*tipEase*(1-.841*lip)
  if(flow<=0)return 0
  const wave=cos(5.311*phase+.463*root.x+2.61*root.z)
  const amt=.618+.214*wave
  const span=min(tip.z,root.z-h*amt)
  tip.z=mix(tip.z,span,flow*.785)
  return flow*(.671+.262*wave)
}
