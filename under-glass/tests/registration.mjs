// Independent measurements in reference-pixel coordinates. A point
// measures projection, not whether a nearer plant covers that point.
// Keep plant envelopes separate from fixed hardware and use both in the
// visual inspection. No part of this module is imported by the game.
import {vec,terrain,pumps,filterZ,foamR} from '../src/core.js'
import {peak} from '../src/lattice.js'
import {weaveDistance} from '../src/weave.js'
import {rocks,poles,holder,fastener,timber,foamCenter,foamTop} from '../src/habitat.js'
import {profilePixels,den} from '../src/ceramic.js'
import {crowns} from '../src/flora.js'
import {lenses,project,trace} from '../src/optics.js'
import {forward} from '../src/calibration.js'
const jig={names:['正面','左側','右側','背面'],frames:[]}

function frame(i){
  const [width,height]=lenses[i],points=[]
  jig.frames.push({i,name:jig.names[i],width,height,points})
  return (label,target,p,category='fixed')=>{
    const raw=project(i,...p),output=forward(i,...raw)
    const distance=([x,y])=>Math.hypot(x-target[0],y-target[1])
    points.push({label,target,p:p.toArray(),raw,output,category,pinhole:distance(raw),error:distance(output)})
  }
}
const crown=i=>{
  const [x,z,h,dx,dz]=crowns[i]
  return vec(x+dx,h,z+dz)
}
const peg=i=>timber[i].at(-1).p
const near=vec(holder.x,holder.y-.06,holder.near)
const far=vec(holder.x-holder.taper,holder.y-.06,holder.far)
// Locate the visible crown of the rounded joint, above its centreline.
const apex=peak.clone()
for(let i=0;i<8;i++)apex.y-=weaveDistance(apex)
const mossStone=rocks.find(s=>s.jade)
const lid=j=>vec(pumps[j],foamTop,filterZ)
const arch=([x,y])=>trace(0,x,y,8.98)
const f=frame(0)
f('透明盒右下角',[166,382],near)
f('前緣白石',[111,710],rocks.find(s=>s.p.x===-13.594).p)
f('上木尖',[261,343],peg(3))
f('下木尖',[155,403],peg(4))
f('左海綿頂緣中點',[976,211],lid(0))
f('右海綿頂緣中點',[1226,209],lid(1))
f('網架頂點',[1366,505],apex)
f('青石中心',[1144,665],mossStone.p)
for(const [label,u,v] of [['平臺左端',40,718],['上緣轉折',391,432],['拱洞最高點',597,571],
   ['拱洞左壁',543,645],['拱洞右壁',703,652],['右座下角',944,820]]){
  f(label,[u,v],arch(profilePixels.find(([x,y])=>x===u&&y===v)),'profile')
}
for(const [j,target] of [[0,[292,131]],[1,[407,107]],[2,[521,168]],[3,[636,141]]])f('羽葉頂端 '+(j+1),target,crown(j),'plant')
const l=frame(1)
l('透明盒左下角',[1008,515],far)
l('透明盒右下角',[1226,515],vec(-14.95,holder.y-.06,holder.near))
l('左側木端',[532,414],peg(3))
l('平臺末端',[1167,955],arch([40,718]))
l('平臺白石',[1163,932],rocks.find(s=>s.p.x===-14.43).p)
for(const [j,target] of [[1,[389,101]],[3,[559,140]],[4,[143,212]]])l('羽葉頂端 '+(j+1),target,crown(j),'plant')
for(const [z,u,v] of [[-8.7,100,808],[-4.62,347,895],[-2.32,488,995],[-1.26,550,1055],
  [-.04,624,1084],[1.55,721,1102],[5.75,974,1117],[7.84,1100,1121]]){
  l('底床 '+u,[u,v],vec(-14.91,terrain(-14.91,z)+.153,z),'bed')
}
const r=frame(2)
r('透明盒下緣左端',[33,395],near)
r('透明盒下緣右端',[209,395],far)
r('網架頂點',[202,770],apex)
const feet=poles.map(([a])=>a).filter(p=>p.x>14.55)
r('網架左腳',[39,1128],feet.reduce((a,b)=>b.z>a.z?b:a))
r('網架右腳',[413,1110],feet.reduce((a,b)=>b.z<a.z?b:a))
r('海綿外側',[1228,255],vec(pumps[1],foamCenter(8),filterZ-foamR))
r('海綿內側',[989,255],vec(pumps[1],foamCenter(8),filterZ+foamR))
r('升水管上接頭左緣',[1024,154],vec(7.55,16.548,filterZ+.724))
r('升水管上接頭右緣',[1119,154],vec(7.55,16.548,filterZ-.724))
r('升水管下接頭',[1072,210],vec(7.55,15.731,filterZ))
// Trace the crown on the rounded near edge in front of the air lift.
// The rim and the circular centre have visibly different heights here.
for(const [dz,x,y] of [[2.1,1008,235],[1.4,1091,227],[0,1183,224]]){
 r('濾棉頂緣 '+x,[x,y],vec(pumps[1]+Math.sqrt(2.15**2-dz**2),foamTop,filterZ+dz))
}
r('青石中心',[746,967],rocks.filter(s=>s.jade)[1].p)
r('火山石中心',[515,945],rocks.find(s=>s.p.x===11.46).p)
r('後方草冠',[642,151],crown(3),'plant')
for(const [z,u,v] of [[7.35,194,1132],[4.52,380,1113],[1.86,554,1070],[-.76,720,1052],[-3.98,921,1019],[-5.42,1011,997],[-9.18,1200,978]]){
  r('底床 '+u,[u,v],vec(14.91,terrain(14.91,z)+.153,z),'bed')
}
// The back camera sits below the sponge top. Its visible upper rim
// is on the near side of the rounded disc, not on its hidden axis.
function nearLid(j){
  const centre=lid(j)
  const ray=trace(3,...project(3,...centre),10).sub(centre).setY(0)
  return centre.add(ray.setLength(2.15))
}
const b=frame(3)
b('吸盤中心',[398,510],fastener)
b('左海綿頂緣中點',[239,258],nearLid(1))
b('右海綿頂緣中點',[558,257],nearLid(0))
b('左海綿外側',[126,286],vec(pumps[1]+foamR,foamCenter(8),filterZ))
b('右海綿外側',[669,286],vec(pumps[0]-foamR,foamCenter(8),filterZ))
b('上木尖',[699,452],peg(0))
b('下木尖',[684,536],peg(1))
b('繁殖穴上緣',[1064,626],den.clone().add(vec(0,1.285,-1.79)))
for(const [j,target] of [[1,[1189,118]],[2,[1082,196]],[3,[937,85]],[4,[1323,128]]])b('羽葉頂端 '+(j+1),target,crown(j),'plant')
export const frames=jig.frames
export function stats(points){
 const errors=points.map(p=>p.error).sort((a,b)=>a-b)
 const q=f=>errors[Math.round((errors.length-1)*f)]
 return {count:points.length,median:q(.5),p90:q(.9),worst:q(1),mean:errors.reduce((a,b)=>a+b,0)/points.length}
}
