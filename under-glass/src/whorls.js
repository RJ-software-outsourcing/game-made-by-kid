import {THREE,vec,rng,PI,TAU,sin,cos,mix,smooth,min,max,sat,terrain,tint,blend,materials as M} from './core.js'
import {tassel} from './tassel.js'
import {sampleLobe} from './springs.js'

// Curves through the nodes of the foreground stem plants, in model units.
// The crown of a long, light-seeking stem is often several centimetres
// from the patch of substrate in which it is rooted.
const routes=[
  [[-13.613,-6.222],[-12.129,9.121,-6.143],[-11.697,11.82,-5.684],[-12.071,13.891,-5.412],[-12.491,15.459,-4.962],[-12.797,16.921,-4.259]],
  [[-14.763,-9.581],[-13.879,8.274,-8.741],[-12.872,10.124,-7.805],[-11.753,12.48,-6.36],[-11.146,13.537,-5.981],[-10.494,15.591,-5.099],[-10.156,16.934,-4.753]],
  [[-7.967,-1.566],[-7.814,8.586,-2.183],[-7.81,9.872,-2.106],[-7.862,11.419,-2.352],[-7.82,12.728,-4.187],[-7.636,14.561,-5.414],[-7.428,16.113,-6.061]],
  [[-8.217,-3.192],[-8.193,7.452,-3.113],[-7.97,9.311,-3.026],[-7.117,10.732,-3.016],[-6.339,12.404,-2.717],[-5.261,14.23,-2.238],[-4.679,16.143,-1.341],[-4.162,17.361,-1.467]],
  [[-12.337,-8.971],[-11.834,8.079,-9.228],[-11.512,10.384,-8.913],[-11.442,13.24,-8.42],[-11.351,15.484,-8.231]],
  [[-14.283,-8.577],[-14.579,8.449,-8.629],[-14.534,10.185,-8.821],[-14.519,12.391,-7.532],[-14.615,13.527,-6.27]],
  [[-13.861,-6.817],[-13.713,8.336,-5.807],[-13.627,10.842,-4.854],[-13.522,12.447,-3.963],[-13.518,13.186,-3.497]],
  [[-11.086,-8.761],[-10.937,9.72,-8.411],[-10.285,12.556,-7.023],[-10.171,14.321,-6.173],[-10.243,15.876,-5.969],[-10.133,17.236,-5.764]],
  [[-12.218,-8.161],[-12.088,8.745,-7.452],[-11.428,10.488,-6.454],[-10.797,12.138,-6.287],[-10.103,13.136,-6.127],[-9.531,14.264,-5.911],[-9.096,15.411,-5.763]],
  [[-6.641,-2.27],[-6.482,7.232,-2.476],[-6.57,9.68,-2.996],[-6.462,12.28,-3.878],[-6.931,13.935,-3.633],[-7.168,15.661,-3.469]],
  [[-14.412,-7.163],[-14.216,7.631,-5.796],[-14.237,9.369,-4.752],[-14.182,10.693,-4.086],
    [-13.506,12.088,-3.376],[-12.817,13.465,-2.722],[-12.283,14.776,-1.6],[-12.278,15.853,-0.78],[-12.337,16.672,-0.911]],
  [[-14.573,-6.423],[-14.724,7.003,-5.539],[-14.652,7.932,-4.728]],
  [[-14.447,-9.664],[-14.781,7.531,-9.148],[-14.801,8.723,-8.503],[-14.794,9.917,-7.471],[-14.704,11.362,-6.747]],
  [[-11.772,-9.293],[-11.382,9.781,-9.167],[-11.176,12.262,-8.02],[-9.924,14.114,-7.647],[-9.471,15.435,-6.624]],
  [[-9.934,.108],[-9.722,7.619,.378],[-9.867,10.698,.827],[-8.637,12.643,.956],[-8.147,13.784,.936],[-7.957,14.37,1.086]],
  [[-8.311,-1.558],[-7.327,8.72,-1.837],[-7.459,10.909,-1.577],[-7.59,12.437,-1.242],[-7.323,13.136,-1.892],[-7.115,14.34,-1.958],[-6.952,15.237,-1.803]],
  [[-12.246,-9.62],[-12.041,7.134,-9.646],[-11.945,8.142,-9.658],[-11.921,9.051,-9.712]],
  [[-12.282,-9.654],[-12.678,6.907,-9.727],[-13.187,7.646,-9.734],[-13.506,8.337,-9.696]],
  [[-13.826,-9.016],[-13.836,7.97,-9.234],[-13.86,9.789,-9.32],[-13.96,11.064,-9.272]],
  [[-10.024,-9.523],[-10.131,6.29,-9.463],[-10.004,7.76,-9.289]],
  [[-14.229,-9.521],[-14.199,7.081,-9.348],[-14.213,7.428,-9.306]],
  [[-6.25,-.142],[-6.36,7.032,-1.243],[-6.229,10.126,-2.064],[-6.573,12.773,-2.797],[-6.822,14.361,-2.403],[-6.616,15.849,-1.578],[-6.43,16.497,-1.208]]
]

// Each pinna is a separate tapered, three-dimensional stalk. A tiny
// bright node interrupts the stem under each whorl. A clear section of
// rachis separates the older pinnae from the young terminal rosette.
export function whorls(index,crown,g,stem){
  const [x,z,h,dx,dz,pale]=crown
  const rand=rng(231109+index*6629),air=rng(3381+index*11),bubbles=[]
  const [[a,b],...ps]=routes[index]
  const apex=vec(x+dx,h,z+dz),root=vec(a,terrain(a,b)-.123,b)
  const length=h-root.y
  const near=index>=16&&index<=20
  const base=pale?[113,129,11]:[91,128,9]
  const old=[156,166,16],heart=pale?(index===6?[203,183,65]:[241,156,51]):[171,191,9]
  const fresh=pale?(index===6?[231,203,104]:[255,221,152]):[214,233,24]
  const main=index===10?[157,174,21]:index===14?[66,136,11]:pale?[153,143,17]:[128,139,8]
  const bulk=[1.153,1.224,1.071,1.327,1.213,1.014,.791,1.066,.864,.963,.831,.914,1.042, .934,.963,.773,.981,.902,.928,.949,.672,.978][index]
  const depth=index===21?2.156:index===10?1.809:index===14?1.193:near?1.238:index===13?1.877:pale?1.122:index===3?1.919:index===2?2.044:index===11?1.58:index===7?2.764:2.039
  const all=[root,...ps.map(v=>vec(...v)),apex.clone().add(vec(0,-.218,0))]
  const curve=new THREE.CatmullRomCurve3(all)
  const knots=curve.getPoints(32)
  const lobes=[]
  const id=stem(root,knots.at(-1),.159,1.029,knots,lobes)
  g.kind=M.frond
  const atHeight=height=>{
    let lo=0,hi=1
    for(let i=0;i<11;i++){
      const t=.5*(lo+hi)
      if(curve.getPoint(t).y<height)lo=t
      else hi=t
    }
    return .5*(lo+hi)
  }
  const acclimated=index===4||index===5||index===6||index===12||near
  const girth=(index===10?.0958:index===17?.097:near?.086:index===3?.092:index===4?.096:index===1?.103:index>=14?.068:index>=10?.104:index===7?.051:.094)*bulk
  const shaft=t=>girth*(1-.311*t+.054*sin(t*51.31))*(index===2?.957:index===10?1.169:index===21?1.191:1)
  const trunk=near?[178,204,21]:acclimated?[153,183,13]:main
  g.hose(curve.getPoints(76),shaft,t=>blend(trunk,heart,acclimated?.039+.484*smooth(.915,1,t):.23+.661*smooth(.612,1,t)),10,t=>[7,t,id,t])
  // A cylindrical strand along a quadratic curve. Give the tips a
  // rounded, almost parallel end before tapering the last few microns.
  function twig(a,b,c,r,color,weight,tag,steps=4,edges=4){
    const p=vec(),q=vec(),normal=vec(),side=vec(),axis=vec(),ray=vec()
    const s=(a.y+c.y)*7.52
    const delta=vec().subVectors(c,a).normalize()
    normal.set(Math.cos(s),.374,Math.sin(s))
    side.crossVectors(delta,normal)
    if(side.lengthSq()<.003)side.crossVectors(delta,vec(0,1,0))
    side.normalize()
    normal.crossVectors(side,delta).normalize()
    const end=tint(color,tag===10?1.165:1.094)
    g.patch(edges,steps,(u,t,i,j)=>{
      if(!i){
        p.copy(a).multiplyScalar((1-t)*(1-t)).addScaledVector(b,2*t*(1-t)).addScaledVector(c,t*t)
        axis.subVectors(b,a).multiplyScalar(1.-t).addScaledVector(ray.subVectors(c,b),t).normalize()
        normal.crossVectors(side,axis).normalize()
        side.crossVectors(axis,normal).normalize()
      }
      const width=r*(1.032-.251*t-.543*t**8)*(index===10?.94:index===12?.918:1)
      q.copy(p).addScaledVector(side,width*cos(TAU*u)).addScaledVector(normal,width*sin(TAU*u))
      q.x=max(q.x,-14.931)
      q.z=max(q.z,-9.948)
      q.y=min(q.y,h+.017)
      const col=tint(blend(color,end,t),.892+.156*cos(TAU*u+s))
      g.point(q,col,[tag,t,id,weight])
    },true)
  }
  // The youngest fronds on the rear bank unfold in opposed pairs.
  // Each petiole rises from the node, curls in the current, and opens
  // into fine, curved pinnae. The two sides alternate along the rachis.
  // Separate curves keep even the smallest branches rooted when bent.
  function shoot(origin,angle,reach,rise,radius,phase,pigment,fresh,blush){
    const airSide=cos(angle),toward=sin(angle)
    const outward=vec(airSide,0,toward)
    const across=vec(-toward,0,airSide)
    const ceiling=h-(fresh?.027:.143)
    const drift=rand(-.211,.245)
    const tip=origin.clone().addScaledVector(outward,reach).addScaledVector(across,drift*reach)
    tip.y=min(ceiling,origin.y+rise)
    const focus=rand(-.267,.312)
    const turn=origin.clone().lerp(tip,.44).addScaledVector(across,focus*reach)
    const arch=rand(.193,.696)
    turn.y+=reach*(fresh?(blush?rand(.224,.761):rand(.021,.527)):arch)
    const at=t=>vec().copy(origin).multiplyScalar((1-t)*(1-t)).addScaledVector(turn,2*t*(1-t)).addScaledVector(tip,t*t)
    const tag=blush?10:fresh?9:8
    const light=blend(pigment,blush?[254,219,131]:[196,223,35],fresh?.246:.104)
    twig(origin,turn,tip,radius*1.089,light,phase,tag,7,5)
    sampleLobe(lobes,at(.512),phase,.119)
    sampleLobe(lobes,tip,phase,.092)
    const opposite=rand()>.5?1:-1
    for(let k=0;k<(fresh?2:3);k++){
      const u=.217+k*(fresh?.369:.287)+rand(-.029,.061)
      const side=1.-u
      const l=(reach+.271*rise)*side
      for(let j of [-1,1]){
        const factor=j*opposite
        const root=at(u+.029*factor)
        const extent=l*rand(.339,.538)*factor
        const end=at(u+side*rand(.458,.94))
          .addScaledVector(across,extent)
          .addScaledVector(outward,rand(-.091,.085)*l)
        end.y=min(ceiling+rand(-.072,.028),end.y+rand(-.213,.309)*l)
        const knuckle=root.clone().lerp(end,.45).addScaledVector(across,rand(.129,.294)*extent)
        knuckle.y+=rand(-.554,.571)*l
        const width=radius*rand(.674,.906)
        const tinting=tint(light,rand(.932,1.071))
        twig(root,knuckle,end,width,tinting,phase,tag,6,4)
        if(k===0&&!fresh){
          sampleLobe(lobes,end,phase,.078)
          const node=vec().copy(root).multiplyScalar(.314).addScaledVector(knuckle,.493).addScaledVector(end,.193)
          const finger=end.clone().addScaledVector(across,.352*extent).addScaledVector(outward,-.172*l)
          finger.y=min(h-.019,finger.y+rand(-.097,.219)*l)
          const joint=node.clone().lerp(finger,.47).addScaledVector(across,.132*extent)
          joint.y+=rand(-.09,.145)*l
          twig(node,joint,finger,width*.793,tinting,phase,tag,4,4)
        }
      }
    }
    if(fresh&&air()<.117)bubbles.push({p:at(air(.264,.838)),r:air(.014,.033),t:phase})
  }
  function leaf(origin,axis,angle,reaching,lift,width,t,colour,crown,flush){
    const across=vec(-sin(angle),rand(-.143,.13),cos(angle)).normalize()
    const radial=vec(cos(angle),0,sin(angle))
    const side=rand(-.281,.261)
    const ease=rand(-.126,.251)*reaching+(crown?rand(.046,.207):.007)
    const outer=vec().copy(origin).addScaledVector(radial,reaching).addScaledVector(across,side*reaching)
    outer.y+=lift
    outer.addScaledVector(axis,(crown?.129:.142)*lift)
    if(crown&&index===3){outer.x-=.063;outer.z+=.264*(outer.z-origin.z);outer.y+=.092*reaching}
    if(index===14&&crown){
      outer.x=mix(origin.x,outer.x,.681)
      outer.z=mix(origin.z,outer.z,1.158)
    }
    if(index===21)outer.z=origin.z+(outer.z-origin.z)*.88
    if(index===6||index>=14)outer.z-=.258*reaching*smooth(15.343,17.942,origin.y)
    if(crown&&index===1)outer.x+=.167
    if(index>=14||index===6||index===3)outer.z=mix(origin.z,outer.z,index===6?.941:index===3?.839:.942)
    // Keep the growing tip away from the panes. Leaves grow along
    // the wall where there is not enough depth to extend normally.
    outer.x=max(-14.813,outer.x)
    outer.z=near?outer.z+max(0,-9.698-outer.z)*.79:max(-9.817,outer.z)
    outer.y=min(h-.242*reaching**1.64+.083*sin(35.447*angle),outer.y+rand(-.148,.169))
    const bend=origin.clone().lerp(outer,.536).addScaledVector(across,side*(crown?1.352:.527))
    bend.y+=ease
    const point=q=>origin.clone().multiplyScalar((1-q)**2).addScaledVector(bend,2*q*(1-q)).addScaledVector(outer,q*q)
    const tag=flush?10:crown?9:8
    const n=crown?(index===7||index===3||index===21?3:2):index===3?2:3
    const startColor=tint(colour,.946)
    twig(origin,bend,outer,width*1.16,startColor,t,tag,6,5)
    for(const j of [1,2,3,4])sampleLobe(lobes,point(j*.247),t,.112*bulk)
    const density=crown?(flush?.557:.537):.521
    for(let j=0;j<n;j++){
      const fraction=(crown?.071:.139)+.755*(j+rand(-.081,.129))/n
      const start=point(fraction)
      for(const dir of [-1,1]){
        const span=dir*reaching*density*rand(.639,1.141)*(1-.686*fraction)*(index===3?.664:1.)
        const forward=rand(.187,.818)*(1-fraction)+fraction
        const end=point(forward).addScaledVector(across,span)
        end.y=min(h-.134*reaching**1.529+.111*cos(7.32*angle+dir),end.y+rand(-.216,.301)+.191*lift)
        end.x=max(end.x,-14.911)
        end.z=max(end.z,-9.927)
        const mid=start.clone().lerp(end,.498).addScaledVector(across,.117*span)
        mid.y+=rand(-.113,.124)
        const shade=tint(colour,rand(.82,1.096))
        if(!pale&&t>.783&&air()<.226)bubbles.push({p:start.clone().lerp(end,air(.169,.92)),r:air(.022,.052),t})
        const r=width*rand(.728,1.063)
        twig(start,mid,end,r,shade,t,tag,4,3)
        if(j===0||j===2)sampleLobe(lobes,end,t,.078)
        if(j<2&&rand()>(crown?.861:.481)){
          const node=start.clone().lerp(end,.41)
          const tip=end.clone().addScaledVector(across,span*.438).addScaledVector(radial,-.138*reaching)
          tip.y=min(h-.026,tip.y+rand(-.084,.122))
          twig(node,node.clone().lerp(tip,.5).addScaledVector(across,.069*dir),tip,r*.817,shade,t,tag,3,3)
        }
      }
    }
  }
  const internode=near?.465:index===10?1.364:index===4?.664:index===3||index===1?.813:index===7||index>=12?.713:.84
  const n=Math.round((length-depth)/internode)
  const ring=(y,radius,rise,count,w,young=false)=>{
    const t=atHeight(y)
    const p=curve.getPoint(t)
    const axis=curve.getTangent(t).setY(0).clampLength(0,1)
    const a=rand(0,TAU)
    if(index===12&&y<8.291)return
    const flush=(pale||index===10)&&young&&index!==14
    let bright=young?blend(heart,fresh,rand(.194,.751)):blend(base,old,smooth(.194,.789,t))
    if(near)bright=blend(bright,young?[171,204,16]:[173,203,26],.543)
    if(index===10&&young)bright=blend(bright,[228,206,149],.981)
    if(index===6)bright=tint(bright,young?.856:.918)
    if(index===14&&young)bright=blend(bright,[255,186,108],.8)
    // The tall shoots fold finely at the crown. Leave broader, flatter
    // pinnae against the glass on the older whorls of the copper plant.
    if(index===4&&!young){
      bright=blend(bright,[193,211,11],.811)
      w*=1.167;radius*=1.49;rise*=.858
    }else if(index===6){
      w*=.913;radius*=young?.742:.914;rise*=young?.979:.896
    }else if(index===10){
      w*=young?.845:.918;rise*=1.226
      if(young)radius*=1.172
    }else if(index===12){
      radius*=y<10.87?.783:.893;rise*=1.38
      if(y<10.87)w*=.772
    }else if((index===5||index===11)&&!young)w*=.823
    const node=shaft(t)
    g.data=[7,t,id,t]
    g.oval(p,[node*1.439,node*.679,node*1.421],tint(bright,1.093),9,4)
    for(let k=0;k<count;k++){
      const theta=a+TAU*(k+rand(-.211,.186))/count
      const reach=radius*bulk*rand(.647,1.156)*(index===4&&!young?.707:near?.941:1.)*(index===6?.866:index===4&&young?1.111:1)
      const lift=(index===21&&young?1.28:index===4&&!young?1.31:1.)*(rise*rand(.41,1.341)+rand(-.158,.177))*(index===6?.491:index===4?.774:index===10?.55:near?.826:1.)
      const r=w*rand(.861,1.072)*(index===4&&!young?1.52:near?1.063:1)
      const col=tint(bright,rand(.861,1.126)*(near&&young?.922:1.)*(index===14?1.095:index===10?1.041:index===7?.906:index===21?1.196:index===3?1.086:1.))
      if(acclimated){
        const span=reach*(young?(index===4?.794:index===5?.993:1.085):index===4?.869:index===5?1.216:1.133)
        const liftY=young?min(h-p.y-rand(-.046,.214),rand(.126,.464)+lift*(flush?.324:.654)):lift*.72
        shoot(p,theta,span,liftY,r*(young?.814:.791),t,col,young,flush)
      }else leaf(p,axis,theta,reach,lift,r,t,index===14&&young?blend(col,[154,186,21],smooth(.981,-.29,cos(theta))*.889):col,young,flush)
    }
  }
  for(let i=0;i<n;i++){
    const u=(i+.51+rand(-.09,.161))/n
    const y=root.y+u*(length-depth)-.137
    const sparse=index===3||index===7||index===9||index>=14
    const size=(index===3?1.031:sparse?1.015:index===1?1.112:index===4?1.242:1.121)*(.972+.113*sin(u*PI))*smooth(.077,.285,u)
    const count=index===3?5:index===7?6:index===4?5:index===5?7:near?4:sparse||index===1?4:6
    if(index===17&&y<8.14)continue
    if(size>.231){
      if(index===21&&u<.71)ring(y,size*.831,.38,4,.0193)
      else if(index===10&&u>.42)ring(y,size*.95,.513,4,.0179)
      else ring(y,size,rand(.173,.679),count,rand(.0218,.0284))
    }
  }
  // The diagonal shoot carries a pair of pale, nearly horizontal
  // pinnae below the terminal rosette, with a bare green internode.
  if(index===4){
    ring(13.976,1.283,.874,6,.0262)
    ring(14.923,1.163,.553,6,.0218)
    ring(15.089,1.43,.344,6,.0219)
    ring(15.491,1.148,.532,4,.0237)
  }
  if(index===5){
    ring(14.351,.934,.568,5,.0213)
  }
  if(index===10){
    ring(13.038,1.591,.672,6,.0178,true)
    ring(13.316,1.623,1.047,6,.019,true)
    ring(14.481,1.496,1.038,5,.0193)
  }
  // Whorls at the top are tightly packed and progressively more
  // upright. The two copper-tipped plants have a broad, flat crown.
  if(index<4||[7,8,9,10,13,15,21].includes(index)){
    tassel(index,apex,curve,atHeight,shaft,twig,lobes,bubbles,g,id)
  }else if(near){
    // A flat skirt catches the current below a more tightly furled tip.
    for(const [down,w,rise,count] of [[1.052,1.213,.43,6],[.781,1.062,.52,5],[.663,.761,.437,5],[.514,.416,.533,4]]){
      ring(h-down,w,rise,count,.0228,true)
    }
  }else if(pale){
    for(const [d,w,h,n] of [[1.109,1.131,.519,5],[.927,1.285,.573,5],[.767,1.149,.517,6],[.603,.779,.444,4]]){
      ring(apex.y-d,w,h,n,index===6?.0167:.0195,true)
    }
  }else{
    for(const [d,w,h,n] of [[2.587,1.116,.689,4],[1.978,.981,.661,5],[1.526,1.087,.882,7],[1.126,1.007,.871,8],[.799,.753,.816,9],[.509,.53,.614,7],[.301,.298,.42,6]]){
      const reach=index===3&&d>1.94?1.057:w
      ring(apex.y-d*depth/2.59,reach,h,n,.0296,true)
    }
  }
  g.kind=M.pearl
  for(const {p,r,t} of bubbles){
    g.data=[0,t,id,t]
    g.oval(p,[r,r,r],[227,235,176],7,5)
  }
  g.data=[0,0,0,0]
}
