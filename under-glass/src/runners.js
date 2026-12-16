import {THREE,vec,PI,TAU,sin,cos,max,min,smooth,tint,blend,rng,terrain,materials as M} from './core.js'
import {terminalSweep} from './cushion.js'
import {archRoof} from './ceramic.js'
import {sampleLobe} from './springs.js'

// Fine runners, young rosettes and exposed rhizoids on the ceramic rim.
// The strand, its forks and its terminal beads share one spring.
export function runners(shape,flush,stem){
  const r=rng(9273546)
  const ray=(a,h)=>vec(cos(a),h,sin(a))
  function shoot(root,tip,bow,style,rosette=0){
    const g=shape()
    const angle=r(0,TAU),e=ray(angle,0),f=ray(angle+.5*PI,0)
    const reach=root.distanceTo(tip),bud=rosette>0
    if(reach<.1)return
    const section=style==='edge',older=style==='root',old=style==='trail'
    const n=Math.ceil(max(10,reach*(older?19:8.34)))
    if(section)bow.z+=terminalSweep(root,tip,angle)*1.046
    const k=r(3.481,6.381)
    const branch=blend([88,61,6],[164,119,39],r(.014,.936))
    const hue=tint(blend([86,139,4],[168,197,14],r(.121,.922)),bud?.901:section?.896:.997)
    const width=bud?r(.018,.036):r(.01,.019)*(older?1.076:section?1.349:1)
    const arc=new THREE.QuadraticBezierCurve3(root,bow,tip)
    const path=Array.from({length:n+1},(_,i)=>{
      const u=i/n,p=arc.getPoint(u)
      const amp=(older?.067:bud?.054:.098)*sin(PI*u)**.69*min(1.,reach*1.307)
      p.addScaledVector(e,amp*(.84*cos(k*3.751*u+angle)+.55*sin(57.91*u+4*angle)))
      p.addScaledVector(f,amp*(.786*sin(24.18*u+angle)+.345*cos(67.3*u+4.011*angle)))
      p.y+=amp*.624*sin(u*23.913+angle)
      return p
    })
    const nodes=[]
    const id=stem(root,tip,bud?.172:.058,bud?1.097:.831,path,nodes)
    const tintAt=t=>tint(blend(branch,hue,smooth(.027,section?.31:old?.44:.481,t)*(older?.341:1)),.911+.177*t+.108*cos(t*29.+angle))
    const tag=t=>[0,t,id,t]
    g.kind=M.moss
    g.hose(path,t=>width*(1.11-.639*t),tintAt,bud?7:4,tag)
    const top=vec()
    function body(start,line,weight,c){
      const span=line.clone().sub(start)
      const s=span.clone().cross(vec(0,1,0)).normalize()
      const halfway=start.clone().lerp(line,.634).addScaledVector(s,.048*cos(weight*21.34+angle))
      g.hose([start,halfway,line],[width*.889,width*.689,width*.48],c,4,()=>tag(weight))
      g.data=tag(weight)
      if(older)return
      for(let m=0;m<3;m++){
        const p=m<2?halfway:line
        const scale=width*r(.983,1.821)
        const b=p.clone().addScaledVector(s,(m===0?-1:1)*scale*1.939)
        b.y+=scale*2.344
        b.addScaledVector(span,.17)
        const j=g.length
        g.point(p,c)
        top.copy(p).lerp(b,.597)
        g.point(top.clone().addScaledVector(e,scale),tint(c,1.143))
        g.point(top.clone().addScaledVector(e,-scale),tint(c,1.063))
        g.point(b,tint(c,1.23))
        g.index.push(j,j+1,j+2,j+2,j+1,j+3)
      }
      const rr=r(.011,.023)
      if(r()<.226){
        const b=r()<.62
        if(b)g.kind=M.pearl
        g.oval(line,[rr,rr*1.163,rr],b?[216,249,188]:tint(c,1.179),5,4)
        g.kind=M.moss
      }
    }
    for(let i=2;i<=n;i++){
      if(older?i%3!==2:r()<.34)continue
      const a=angle+i*2.63,p=path[i],t=i/n,c=tintAt(t)
      const length=(older?.134:section?.277:old?.216:.31)*r(.49,1.231)
      const end=p.clone().addScaledVector(ray(a,r(-.317,.936)),length)
      body(p,end,t,c)
      if(!older&&r()<.317){
        const apex=end.clone().addScaledVector(ray(a-.61,.587),length*.788)
        body(end,apex,t,tint(c,1.091))
        sampleLobe(nodes,end,t,.086)
      }
    }
    if(bud){
      // A runner terminates in a pale new pair of leaves followed by
      // a tiny fork. A shallow channel follows each leaf midrib.
      for(let j=0;j<9;j++){
        const t=1-j*.014
        const p=arc.getPoint(t),rot=angle+2.38*j
        const length=r(.128,.523)*rosette,span=length*r(.166,.341)
        const d=ray(rot,r(-.712,.378)),w=ray(rot+PI/2,0)
        const petiole=path[Math.round(t*n)]
        const a=p.clone().addScaledVector(d,r(.051,.21)*rosette)
        g.kind=M.frond
        g.hose([petiole,a],[.013,.011],hue,4,()=>tag(t))
        const color=tint(hue,r(.914,1.21))
        g.kind=M.leaf
        g.patch(6,9,(u,v)=>{
          const b=2.*u-1.
          const q=a.clone().addScaledVector(d,v*length)
          q.addScaledVector(w,b*span*Math.pow(sin(PI*v),.611))
          q.y+=span*(sin(PI*v)*(.64+.292*b*b)+.119*b*cos(9.214*v+angle))
          g.point(q,tint(color,.934+.216*v+.094*b),[b,v,id,t])
          if(u===.5&&v===1)sampleLobe(nodes,q,t,span*.86)
        })
      }
      for(let j=0;j<4;j++){
        g.kind=M.moss
        const q=tip.clone().addScaledVector(ray(angle+j*2.236,r(.411,1.712)),r(.141,.356)*rosette)
        body(tip,q,1,tint(hue,1.16))
        g.data=tag(1)
        g.oval(q,[.026,.046,.026],tint(hue,1.43),7,5)
      }
    }
    if(g.length>62750)flush()
  }
  function base(x,z){
    return vec(x,archRoof(x,z)-.068,z)
  }
  shoot(base(-7.741,2.426),vec(-9.516,14.771,1.241),vec(-8.888,13.926,1.176),'bud',1.419)
  shoot(base(-7.886,2.18),vec(-8.996,14.817,.633),vec(-8.283,14.31,.794),'bud',1.257)
  shoot(base(-.164,7.126),vec(1.695,12.043,6.991),vec(1.48,10.837,6.713),'bud',1.441)
  shoot(base(.174,6.833),vec(2.493,11.223,6.741),vec(1.223,11.141,6.583),'bud',.878)
  for(let j=0;j<62;j++){
    const x=r(1.392,2.673),z=r(6.233,8.139)
    const root=base(x,z)
    const t=r()
    const peak=6.619+t*4.297
    const tip=vec(3.31+.828*sin(t*PI)+r(-.398,.113)-.387*t,
      max(root.y+.436,peak),z+r(-.771,.493))
    const bow=root.clone().lerp(tip,.497)
    bow.x+=r(-.503,.384)
    bow.z+=r(.188,.633)
    bow.y+=r(.087,.496)
    shoot(root,tip,bow,'edge')
  }
  for(let j=0;j<11;j++){
    const x=r(-8.011,-7.647),z=r(6.31,7.712)
    const root=base(x,z)
    const tip=vec(r(-8.361,-7.416),r(10.745,11.358),r(8.159,8.986))
    const bow=root.clone().lerp(tip,.689).add(vec(.227,r(.164,.663),.146))
    shoot(root,tip,bow,'trail')
  }
  for(let j=0;j<34;j++){
    const x=r(-8.895,-8.041),z=r(1.421,2.551)
    const root=base(x,z)
    const tip=vec(r(-8.904,-8.193),r(11.674,14.611),r(.421,2.763))
    const bow=root.clone().lerp(tip,.531).add(vec(-.408,r(-.28,.176),-.343))
    shoot(root,tip,bow,'edge')
  }
  for(let j=0;j<127;j++){
    const x=r(-7.417,2.729)
    const z=r(8.35,8.661)-.273*smooth(-2.48,2.943,x)
    const root=base(x,z)
    const tip=root.clone().add(vec(r(-.439,.557),r(.361,1.042),r(.083,.401)))
    const bow=root.clone().lerp(tip,.47).addScaledVector(ray(r(0,TAU),.523),r(.137,.36))
    shoot(root,tip,bow,'root')
  }
  // Amber rhizoids hug the broken edge of the wood, while a handful
  // of waterborne branchlets sit above the exposed fibres.
  for(let j=0;j<54;j++){
    const side=r(),x=-10.56-r(.099,.391),z=-2.283+.921*side
    const root=vec(x,11.985+r(-.344,.168),z)
    const tip=root.clone().add(vec(r(-.469,.222),r(-1.629,-.17),r(-.239,.519)))
    const bow=root.clone().lerp(tip,.581).add(vec(-.198,r(-.218,.173),.059))
    shoot(root,tip,bow,'root')
  }
  for(let j=0;j<17;j++){
    const root=vec(r(-10.849,-10.053),r(11.947,12.563),r(-1.358,-.697))
    const tip=vec(r(-10.872,-10.291),r(12.344,13.021),r(-1.57,-.203))
    const bow=root.clone().lerp(tip,.528).add(vec(-.229,.359,.139))
    shoot(root,tip,bow,'edge')
  }
  shoot(vec(-10.11,12.132,-.681),vec(-10.382,15.117,.089),vec(-10.992,13.556,-.138),'bud',1.437)
  shoot(vec(-9.97,12.403,-1.458),vec(-10.619,14.847,-.583),vec(-11.341,13.182,-.816),'bud',1.271)
  // New strands creep over the rounded corner towards the long face,
  // rooted in the sheltered notch above the old rhizoids.
  for(let j=0;j<29;j++){
    const x=r(-8.413,-7.77),z=r(7.758,8.218)
    const root=base(x,z)
    const tip=vec(r(-8.667,-7.627),r(10.758,12.758),r(8.524,8.962))
    const bow=root.clone().lerp(tip,.564).add(vec(-.114,r(.057,.378),.375))
    shoot(root,tip,bow,j%4===0?'edge':'trail')
  }
  // Older brown runners mix with sparse growing tips in the lee of the
  // ceramic arch. They sprout from the actual bed by its right-hand foot.
  for(let i=0;i<46;i++){
    const x=r(-1.923,-.565),z=r(9.111,9.479)
    const root=vec(x,terrain(x,z)-.016,z)
    const tip=root.clone().add(vec(r(-1.549,.552),r(.548,1.729),r(-.365,.216)))
    const bow=root.clone().lerp(tip,.482).add(vec(r(-.446,.357),r(-.134,.469),.033))
    shoot(root,tip,bow,i%4?'root':'trail')
  }
  if(shape().length)flush()
}
