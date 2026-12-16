import {X,Z,terrain,mix,min,max,abs,sat,sin,cos,sqrt,smooth,exp,rng} from './core.js'

import {foundation} from './clasts.js'

// Settle a bidisperse cross-section under gravity. Aggregate at the foot
// is much coarser, with a discontinuous upper cap of lava and river sand.
// Every exposed grain is an individual three-dimensional stone.
export function exposedGrains(side){
  const r=rng(4408+314*side)
  const long=(side%2)===0,half=long?X:Z
  const sign=side>=2?-1:1,wall=long?Z:X
  // The aquasoil bank and the coarse river cap have different packing
  // fractions. Settle in layer coordinates, then compress along the load.
  const compaction=u=>side===0?1+.227*smooth(3.031,12.11,u):side===1?1-.143*smooth(-1.78,8.34,u):1
  const yAt=u=>compaction(u)*(long?terrain(u,Z*sign):terrain(X*sign,u))
  const grains=[]
  let u=-half
  while(u<half-.122){
    const radius=r()<.31?r(.174,.228):r(.257,.437)
    const x=u+radius
    const a=radius*r(1.06,1.63),h=radius*r(.72,.99)
    grains.push({x,y:h*.9,r:radius,a,h,foundation:true,choice:r()})
    u+=2*a*r(.96,1.03)
  }
  for(let k=0;k<27;k++){
    let x=-half+r(.075,.27)
    while(x<half){
      const y=.571+k*.277+r(-.186,.175)
      const warm=long?sign===1&&x>3.71+.46*sin(.331*k+3.631*x):sign===1&&x<5.832&&x>-6.372+.238*sin(x+3.711*k)
      const depth=side===0?1.279-.438*smooth(6.913,14.95,x):1.235-.662*smooth(-.986,6.97,x)
      const cap=warm&&yAt(x)-y<r(.971,1.79)*compaction(x)*depth
      const s=cap?r(.082,.201):r(.133,.198)
      if(y<yAt(x)-.02)grains.push({x,y,r:s,a:s*r(.913,cap?1.269:1.091),h:s*r(cap?.762:.923,1.091),cap,choice:r()})
      x+=cap?r(.183,.36):r(.183,.412)
    }
  }
  const stride=Math.ceil((2*half+3)*1.6)+2
  const bin=new Int32Array(stride*22),next=new Int32Array(grains.length)
  // Successive over-relaxation with a short vertical load. Side contacts
  // are anisotropic, using the radius in the direction of compression.
  for(let step=0;step<77;step++){
    bin.fill(-1)
    for(let i=0;i<grains.length;i++){
      const s=grains[i]
      s.x=sat(s.x+(step<18?r(-.061,.061)*(1-step/18):0),-half+s.a*.74,half-s.a*.74)
      s.y=sat(s.y-(s.foundation?.004:.007),s.h*.86,yAt(s.x)-s.h*.37)
      const b=Math.floor((s.x+half+1.5)*1.6)+stride*Math.floor(s.y*1.6+1)
      for(let v=-stride;v<=stride;v+=stride)for(let h=-1;h<=1;h++){
        for(let j=bin[b+h+v];j>=0;j=next[j]){
          const t=grains[j],dx=s.x-t.x,dy=s.y-t.y
          const sx=s.a+t.a,sy=s.h+t.h
          if(abs(dx)>sx||abs(dy)>sy)continue
          const d=sqrt((dx/sx)**2+(dy/sy)**2)
          if(d<.0001||d>.977)continue
          const push=(.977-d)*.79/d
          const share=t.foundation?.876:.516
          t.x-=dx*push*(1-share)
          s.x+=dx*push*share
          t.y-=dy*push*(1-share)
          s.y+=dy*push*share
        }
      }
      next[i]=bin[b];bin[b]=i
    }
  }
  const section=grains.map(s=>{
    const gap=1.029+.07*sin(s.y*6.3+11.481*s.choice)
    const x=long?s.x:sign*(wall-s.r*gap),z=long?sign*(wall-s.r*gap):s.x
    const density=compaction(s.x)
    const y=s.y/density
    const sandFace=side===3&&z>-2.428-.516*(s.choice-.5)&&z<5.13&&s.y>yAt(z)-
      (.323+.591*exp(-.37*(z+.807)**2)+.281*exp(-.622*(z-3.343)**2))
    const pocket=side===0&&x<-10.659&&x>-14.091&&s.choice<.733&&s.y>yAt(x)-.931
    // The boundary between the black pellets and the river deposit is
    // measured on the settled section. Larger chips extend into the layer
    // below. Lateral changes in the grade leave clusters of pale quartz.
    let sand=sandFace||pocket
    let warm=sand?s.choice<.964:s.choice<.001
    const noise=.115*sin(2.83*s.x+.76)+.082*sin(7.32*s.x)+.283*(s.choice-.5)
    if(side===0&&x>3.715+.242*sin(5.163*y)){
      const seam=2.189+.798*smooth(6.638,4.498,x)+.942*smooth(5.028,3.918,x)
        +.214*exp(-.419*(x-7.74)**2)-.221*exp(-.23*(x-11.583)**2)
        -.167*exp(-2.97*(x-9.121)**2)+.184*exp(-1.342*(x-12.681)**2)
        -.157*exp(-1.27*(x-8.478)**2)-.315*exp(-2.11*(x-11.722)**2)+noise
      warm=y>=seam+.102&&s.choice>.045
      const band=terrain(x,z)-y,bar=sin(2.2*x+1.41*y)
      const ferric=smooth(10.443,11.387,x)*smooth(14.163,12.923,x)*smooth(3.186,2.314,y)
      sand=warm&&s.choice<.247+.162*bar+.137*smooth(.24,.852,band)+.157*cos(2.36*x-2.186*y)
        +.34*smooth(12.349,14.971,x)-.55*ferric
    }else if(side===1&&z<6.603){
      const seam=1.37+.267*smooth(4.873,7.563,z)-.295*exp(-.717*(z-1.012)**2)
        +.089*exp(-2.169*(z-2.317)**2)-.194*exp(-.767*(z+2.343)**2)
        +.415*smooth(-1.93,-4.921,z)+1.218*smooth(-5.712,-9.783,z)+noise
      warm=y>seam&&s.choice>.123
      const silica=.283*exp(-.968*(z+4.628)**2)+.242*exp(-.296*(z+6.23)**2)+.033*exp(-2.18*(z-2.033)**2)
      sand=warm&&s.choice<.193+silica+.144*sin(z*2.181+y*3.41)
    }
    if(side===1&&z>=6.44&&z<8.686&&s.choice<.312&&y>yAt(z)-.592){warm=true;sand=true}
    if(side===3&&(z<-2.117||z>2.317)&&s.choice<.32)warm=false
    if(s.foundation)warm=false
    // Under load the height of the strata compresses in the same
    // direction regardless of a chip's original orientation.
    const slump=side===0?.107*smooth(3.11,5.61,x)*smooth(.09,1.64,s.y/density):
      side===1?-.124*smooth(-2.11,5.56,z):0
    const fill=s.cap?1.041:s.foundation?1.015:1.033
    return {x,z,y:s.y/density,w:s.a*fill,h:s.h*fill,d:s.r*fill,warm,sand,base:s.foundation,angle:long?0:Math.PI/2,density,slump}
  })
  // Interstitial chips just below the surface course. The grains in
  // the first row of the top layer and those pressed up against the
  // glass follow different slopes. Fine grit closes the resulting seam.
  let i=-half+.103
  while(i<half-.061){
    const s=r(.069,.149)
    const x=long?i:sign*(wall-s*1.08),z=long?sign*(wall-s*1.08):i
    const y=terrain(x,z)-r(.076,.169)
    const warm=side===0?x>3.65||x<-11.1&&r()<.333:
      side===1?z<6.12||r()<.081:side===3&&z>-2.223&&z<6.31
    const sand=side===3||side===1&&z< -3.342&&r()<.611||r()<.163
    section.push({x,y,z,w:s*r(.957,1.176),d:s,h:s*r(.749,1.068),warm:warm&&r()<.88,
      angle:long?0:Math.PI/2,base:false,sand,density:1,slump:0})
    i+=s*r(1.396,1.861)
  }
  // The pale stones pressed against the pane displace the small
  // surrounding pellets. Clip away buried pellets and compress those
  // alongside, using the ellipse in the measured frame of each clast.
  const visible=section.filter(g=>{
    if(g.y>(side===1?4.15:1.98))return true
    const u=long?g.x:g.z
    for(const [x,y,w,h,,roll] of foundation[side]){
      if(abs(u-x)>w+g.w+.2)continue
      const du=(u-x)*(long?1:-1),dv=g.y-y
      const a=du*cos(roll)+dv*sin(roll),b=dv*cos(roll)-du*sin(roll)
      const dist=(a/(w+g.w))**2+(b/(h+g.h/g.density))**2
      if(dist<.653)return false
      if(dist<.973){
        const size=mix(.672,1,Math.sqrt((dist-.653)/.32))
        g.w*=size;g.h*=size
      }
    }
    return true
  })
  for(const [u,y,w,h,d,roll,mineral] of foundation[side]){
    const cross=sign*(wall-d*1.021)
    visible.push({x:long?u:cross,y,z:long?cross:u,w,h,d,angle:long?0:Math.PI/2,
      base:true,warm:true,sand:false,density:1,slump:0,roll,mineral})
  }
  return visible
}
