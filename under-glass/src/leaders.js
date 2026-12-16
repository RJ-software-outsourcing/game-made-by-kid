import {vec,rng,blend,sin,cos,mix,min,max,smooth,tint,PI,TAU,materials as M} from './core.js'
import {terminalSweep} from './cushion.js'
import {combEdge} from './cushion.js'
import {archRoof} from './habitat.js'
import {sampleLobe} from './springs.js'

// The new growth follows the current. The paired leaflets close over
// each terminal bud and open out toward the older parts of the shoot.
export function leaders(shape,flush,stem){
  const random=rng(879421)
  function shoot(base,tip,side){
    const g=shape(),phase=random(0,TAU)
    const lobes=[]
    const len=base.distanceTo(tip)
    if(side)combEdge(base,tip,phase)
    const n=Math.ceil(len*4.15)
    // Shoots bend into the current above the sloping shoulder. Near
    // the front glass the same crown rolls away down the ceramic lip.
    if(!side&&tip.y>12.5){
      const age=smooth(12.5,14.118,tip.y)
      const fringe=smooth(3.18,5.129,tip.z)
      const reach=.364*fringe+.243+.339*smooth(-5.172,-6.732,tip.x)
      tip.y-=age*(reach+.142*cos(phase*6.13))
      tip.z+=(base.z-tip.z)*.163*age
    }else if(side&&base.x<-6){
      tip.y-=min(tip.y-base.y-.246,.796*smooth(11.2,12.991,tip.y)+.24)
    }
    // At the exposed lip, scales are narrow and the paired tips turn
    // toward the surface on either side of the mother stem.
    const arc=side?terminalSweep(base,tip,phase):0
    const lip=smooth(6.674,8.128,base.z)*smooth(-1.521,-.245,base.x)
    const wobble=random(.127,.242)*(side?1.086:1.268)
    const axis=tip.clone().sub(base).normalize()
    const e=vec().crossVectors(axis,vec(.46,0,-.71)).normalize()
    const h=vec().crossVectors(axis,e).normalize()
    const path=Array.from({length:n+1},(_,j)=>{
      const t=j/n
      const p=base.clone().lerp(tip,t)
      const bend=sin(PI*t)*wobble*(side?1.:1.-.744*smooth(.413,.973,t))
      p.x+=bend*(sin(phase+5.18*t)+.283*cos(33.7*t+phase))+(side?.36*sin(PI*t):0)
      if(!side)p.x+=.039*sin(t*PI)*sin(phase*3.942+t*57.233)
      p.x+=lip*bend*(.641*sin(phase+3.211*t)+.72*sin(17.936*t+phase)+.287*cos(26.43*t+phase))
      p.z+=sin(PI*t)*arc+bend*(cos(phase*3.729+6.77*t)+(.347+(side?.412:0))*sin(47.6*t+phase))-.05*sin(t*PI)
      return p
    })
    const id=stem(base,tip,.098,.626,path,lobes)
    const color=blend([88,143,6],[151,193,24],random())
    const old=side?[63,95,9]:[151,112,13]
    const pigment=u=>tint(blend(old,color,smooth(.03,.54,u)),.778+.439*u)
    const gauge=mix(side?1.081:1.322,.591,lip)
    const rad=random(.022,.033)*gauge
    g.kind=M.moss
    const weight=t=>[0,t,id,t]
    g.hose(path,t=>rad*(.94+.177*sin(t*73+phase))*(1-.537*smooth(.929,1,t)),pigment,4,weight)
    function sprig(p,q,a,t,w){
      const c=pigment(t)
      const f=e.clone().multiplyScalar(cos(a)).addScaledVector(h,sin(a))
      const u=e.clone().multiplyScalar(-sin(a)).addScaledVector(h,cos(a))
      const delta=f.multiplyScalar(w)
      const mid=p.clone().lerp(q,.581).addScaledVector(delta,.81)
      const end=q.clone().addScaledVector(delta,.614)
      end.y+=lip*.038
      const span=gauge*.042*(1-.293*t)
      const k=g.length
      g.point(p,c,[0,t,id,t])
      g.point(mid.clone().addScaledVector(u,-span),c,[-1,t,id,t])
      g.point(mid.clone().addScaledVector(u,span),tint(c,1.08),[1,t,id,t])
      g.point(mid.clone().addScaledVector(delta,.4),tint(c,.91),[0,t,id,t])
      g.point(end,tint(c,1.197),[0,t,id,t])
      g.index.push(k,k+1,k+3,k,k+3,k+2,k+1,k+4,k+3,k+2,k+3,k+4)
    }
    for(let j=1;j<=n;j++){
      const t=j/n,p=path[j-1],q=path[j]
      const a=phase+2.46*j
      for(let k=0;k<3;k++){
        const f=p.clone().lerp(q,.329*k)
        const s=q.clone().lerp(p,.132-.091*k)
        sprig(f,s,a+2.05*k,t,rad*(2.732-1.583*t)*mix(1,1.549,lip))
      }
      if(j>n-2||j%5!==2)continue
      const hand=vec(cos(a),0,sin(a))
      const branch=path[j+2].clone().addScaledVector(hand,random(.213,.564))
      const start=p.clone().lerp(branch,.384).addScaledVector(hand,.129)
      const middle=start.clone().lerp(branch,.534).addScaledVector(hand,.058)
      g.hose([p,start,middle,branch],r=>gauge*.016*(1.-.427*r),pigment(t),4,r=>weight(t+(2*r-1)/n))
      sampleLobe(lobes,branch,t+1/n,.057)
      sprig(start,middle,a+.71,t,.061)
      sprig(middle,branch,a+2.41,t,.049)
      sprig(middle,branch,a-1.247,t,.052)
    }
    g.data=weight(1)
    const bud=side?.046:.051
    g.oval(tip,[bud,.061,bud],tint(color,1.163),6,4)
    for(let j=n;j>n*.3;j--){
      if(random()>((side?.179:.097)+.064*j/n))continue
      const r=random(.011,.035)
      g.kind=M.pearl
      g.data=weight(j/n)
      g.oval(path[j].clone().addScaledVector(side?e:h,rad*.81),[r,r,r],[202,233,217],5,4)
    }
    if(g.length>61860)flush()
  }
  for(let i=0;i<101;i++){
    const a=random(-6.83,3.21)
    const x=max(-7.84,a-random(.576,2.46)),z=random(5.175,8.213)
    const y=archRoof(x,z)-.103
    const b=z-random(1.123,2.476)
    const high=14.374+.159*cos(a*1.722)-.613*max(0,a+1.924)-.178*max(0,a-.471)**1.563+.331*max(0,-4.73-a)
    const t=high+random(-.884,.266)
    if(t<=y+.37)continue
    shoot(vec(x,y,z),vec(a,t,b),false)
  }
  for(let i=0;i<181;i++){
    const x=random(2.04,2.854),z=random(5.087,7.962)
    const y=archRoof(x,z)-.07
    const t=random(7.18,11.011)+.18*sin(i*1.23)
    const a=random(3.467,4.163)-.46*max(t-9.273,0)
    const b=z-min(z-.849,random(.27,.936)*(t-y))
    shoot(vec(x,y,z),vec(a,t,b),true)
  }
  // Shoots near the glass curl towards the light. Unlike the older
  // amber growth under them they are green to the base of each leaf.
  for(let i=0;i<122;i++){
    const x=random(.259,2.311),z=random(8.011,8.759)
    const y=archRoof(x,z)-.041
    if(y<5.377)continue
    const drift=random(.19,.786)
    const top=10.271+.328*cos(4.87*x)+.176*sin(11.424*z)+random(-.708,.554)
    const distal=8.301+.18*sin(3.13*x)+random(-.214,.203)
    shoot(vec(x,y,z),vec(x+drift,max(y+.41,top),distal),true)
  }
  for(let i=0;i<29;i++){
    const x=random(-7.698,-7.401),z=random(8.412,8.823)
    const y=archRoof(x,z)-.09
    const a=x+random(-.038,.334)
    const top=random(11.78,13.21)
    shoot(vec(x,y,z),vec(a,max(y+.37,top),random(8.666,8.967)-.89*smooth(12.014,13.092,top)),true)
  }
  if(shape().length)flush()
}
