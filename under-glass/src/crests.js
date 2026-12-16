import {vec,rng,sin,cos,min,max,smooth,mix,tint,blend,PI,TAU,materials as M} from './core.js'
import {terminalSweep} from './cushion.js'
import {archRoof} from './ceramic.js'
import {sampleLobe} from './springs.js'

// A sparse upper tier. The older stems lean out of the slope and carry
// dark, overlapping leaf pairs. Tiny air beads form on the new growth.
export function crests(shape,flush,stem){
  const r=rng(7386445)
  function spray(base,end,first,side,spur=0){
    const g=shape(),lobes=[]
    const h=end.y-base.y,phase=r(0,TAU)
    const length=base.distanceTo(end)
    const n=max(14,Math.ceil(length*6.43))
    // At the exposed lip, scales are narrow and the paired tips turn
    // toward the surface on either side of the mother stem.
    const lip=side?smooth(6.319,7.527,base.z)*smooth(-1.644,-.755,base.x):0
    // Some long older branchlets turn toward the glass, away from
    // the crown. The rim guides both the branchlets and their spines.
    const outward=lip*smooth(.137,.817,cos(phase*3.752))
    const arc=side?terminalSweep(base,end,phase):0
    const linear=end.clone().sub(base).normalize()
    const right=vec().crossVectors(linear,vec(.74,.0,-.41)).normalize()
    const away=vec().crossVectors(linear,right).normalize()
    const curve=Array.from({length:n+1},(_,i)=>{
      const t=i/n,a=t*PI
      const p=base.clone().lerp(end,t)
      const energy=sin(a)*min(1,h*.37)
      p.x+=energy*((side?-.087:-.31)+.088*sin(6.4*t+phase)+.052*sin(21.36*t+phase*.814))
      if(spur>0)p.x-=.327*energy*spur*(.632+t*.437)
      p.x+=energy*lip*(0.77*sin(phase+1.827*t)-0.47+.097*cos(phase*2.117+5.611*t))
      p.z+=energy*(arc*(.71+.62*t)+.177*cos(phase*.881+3.1*t)+.066*cos(9.94*t+phase)+.029*cos(28.34*t+phase))
      if(lip){
        const kink=energy*lip*.098
        p.z+=outward*energy*(1.894+.774*cos(phase+t*6.151))
        p.x+=outward*energy*(.158*cos(11.46*t+phase)+.241*sin(4.722*t+phase))
        p.x+=kink*(sin(27.274*t+phase)+.467*cos(46.1*t+phase))
        p.z+=kink*(cos(22.55*t+phase)+.237*sin(52.36*t+phase))
      }
      return p
    })
    const id=stem(base,end,.091,.784,curve,lobes)
    const newLeaf=blend([108,161,4],[170,203,19],r(.07,.85))
    const old=blend([88,53,5],[113,124,5],r(.13,.84))
    const rad=spur>0?r(.033,.039):side&&first?r(.029,.041):first?r(.028,.033):r(.019,.027)
    const hue=t=>tint(blend(old,newLeaf,smooth(.069,.65,t)),(.748+.199*t+.085*cos(23.6*t+phase)+outward*(.01+.266*cos(21.77*t+phase)))*(spur>0?.769:side?1.063:.965))
    g.kind=M.moss
    g.hose(curve,t=>rad*mix(1,0.496,lip)*(1.29-.417*t+.13*sin(63.*t+phase)),hue,6,t=>[0,t,id,t])
    // A pair of tips joins the stem slightly below the next node, so
    // sunlight passes through the raised, thinner margins of each blade.
    function scale(p,q,t,alpha,width,depth,v){
      const e=right.clone().multiplyScalar(cos(alpha)).addScaledVector(away,sin(alpha))
      const side=right.clone().multiplyScalar(-sin(alpha)).addScaledVector(away,cos(alpha))
      const c=hue(t),k=g.length
      width*=mix(1,.549,lip)
      depth*=mix(1,0.887,lip)
      const top=q.clone().addScaledVector(e,depth*(.791+lip*.316))
      top.y+=lip*depth*.718
      top.x+=outward*depth*cos(37.81*t+phase)*1.114
      const center=p.clone().lerp(top,.601).addScaledVector(e,depth*.489)
      const u=mix(v,t,.601)
      g.point(p,tint(c,.76),[0,t,id,v])
      g.point(center.clone().addScaledVector(side,width),c,[1,t,id,u])
      g.point(center.clone().addScaledVector(e,-width*.33),tint(c,.83),[0,t,id,u])
      g.point(center.clone().addScaledVector(side,-width),tint(c,1.17),[-1,t,id,u])
      g.point(top,tint(c,1.18),[0,t,id,t])
      g.index.push(k,k+1,k+2,k,k+2,k+3,k+1,k+4,k+2,k+2,k+4,k+3)
    }
    for(let i=1;i<=n;i++){
      const p=curve[i-1],q=curve[i],t=i/n,v=(i-1)/n,a=phase+2.439*i
      const width=rad*r(.86,1.39)*(1.3-(side?.376:.69)*t)
      const reach=rad*r(1.63,2.74)*(1.37-(side?.474:.858)*t)
      for(let k=0;k<2;k++){
        const tilt=a+k*PI+.268*sin(a+1.234*k)
        scale(p,q,t,tilt,width,reach,v)
        if(t>.676)scale(p.clone().lerp(q,.62),q,t,tilt+1.711,width*.772,reach*.683,t-.38/n)
      }
      if(i%6===2&&t<.78&&spur===0){
        const shoot=right.clone().multiplyScalar(cos(a)).addScaledVector(away,sin(a))
        const tip=curve[min(i+2,n)].clone().addScaledVector(shoot,r(.118,.38)*(1+.393*lip+.476*outward))
        const bend=p.clone().lerp(tip,.55).addScaledVector(shoot,.057)
        g.hose([p,bend,tip],[rad*.629*mix(1,0.496,lip),rad*.54*mix(1,0.496,lip),.005],hue(t),4,f=>[0,t,id,v+f*3/n])
        sampleLobe(lobes,bend,v+.5/n,.064)
        for(let j=0;j<4;j++){
          const pt=j<2?p:bend,to=j<2?bend:tip
          scale(pt,to,v+1.5*(1+(j>>1))/n,a+PI*j+.317,width,reach*.813,v+1.5*(j>>1)/n)
        }
      }
      if(t>.33&&r()<.117){
        g.kind=M.pearl
        const radius=r(.011,.028)*(1-.392*lip)
        g.data=[0,t,id,t]
        g.oval(q.clone().addScaledVector(away,rad+radius*.69),[radius,radius,radius],[202,234,196],6,4)
        g.kind=M.moss
      }
    }
    g.data=[0,1,id,1]
    const bud=rad*r(1.42,2.02)
    g.oval(end,[bud,bud*1.36,bud],tint(newLeaf,1.099),6,5)
    if(g.length>61000)flush()
  }
  function rise(x,y,z,dx,dz,first=false,side=false){
    const a=min(2.734,max(-8.26,x-dx))
    const b=min(8.659,max(1.598,z-dz))
    const root=vec(a,archRoof(a,b)-.091,b)
    if(root.y<4.541||root.y>y-.36)return
    spray(root,vec(x,y,z),first,side)
  }
  const edge=[
    [-8.73,14.295,1.155],[-8.302,14.088,1.739],[-7.781,14.483,1.788],
    [-6.528,14.584,1.846],[-5.646,14.432,1.846],[-4.634,14.319,2.216],
    [-3.693,14.53,2.843],[-2.589,14.298,3.459],[-1.59,14.194,3.978],
    [-.83,13.923,4.644],[.143,13.389,5.42],[.813,12.611,4.556],
    [1.213,11.958,3.772],[1.603,11.298,4.17],[2.557,11.386,4.092],
    [3.41,10.713,6.3]
  ]
  for(let j=0;j<edge.length-1;j++){
    const a=edge[j],b=edge[j+1]
    for(let k=0;k<6;k++){
      const t=k/6,drop=k?r(.087,.936):0
      let x=mix(a[0],b[0],t)+r(-.039,.063)
      let z=mix(a[2],b[2],t)+(k?r(-.337,.326):0)
      const height=mix(a[1],b[1],t)-drop
      const lean=Math.min(2.366,r(1.19,2.566))*(j===0?.761:1)
      rise(x,height,z,lean,r(-1.08,-.423),k===0)
    }
  }
  // Near upright tips on the shoulder facing the short pane.
  for(const [x,y,z] of [
    [-7.431,14.516,2.524],[-6.514,14.546,3.366],[-7.05,14.862,4.413],
    [-7.489,14.746,4.684],[-6.78,14.811,5.677],[-5.747,14.784,6.544],
    [-7.64,14.356,4.927],[-5.245,14.249,5.328],[-6.472,14.279,6.02],
    [-5.453,14.706,3.81],[-6.512,14.779,3.171]
  ])rise(x,y,z,.84,r(-.58,.58),true,true)
  // Three longer shoots spring from the exposed top of the split log.
  spray(vec(-9.887,12.746,-2.041),vec(-10.887,16.387,-2.082),true,false,1.316)
  spray(vec(-9.913,12.656,-.482),vec(-8.934,15.629,-1.169),true,true,.533)
  spray(vec(-10.323,12.433,-1.506),vec(-9.672,14.741,-1.268),true,true,.169)
  // Tiers of young branchlets are especially distinct from the short
  // side. Their tips are free of the older tangled carpet beneath.
  for(let j=0;j<283;j++){
    const t=r(),z=r(2.714,8.603)
    const outer=smooth(6.117,8.446,z)
    const x=.658+3.11*t-.71*outer
    const h=12.082+.312*sin(2.472*z)-2.932*t-1.314*outer+r(-.566,.441)
    const shift=r(.244,1.241)
    const top=max(7.814+outer,h)
    const tip=z+r(-.49,.413)+.21*outer
    rise(x,top,tip,r(1.183,2.231),-shift*.866,true,true)
  }
  if(shape().length)flush()
}
