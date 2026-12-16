import {guardHelmet,clearChain,clearBoot,stroke,followStroke,rememberStroke} from './articulation.js'
import {THREE,vec,up,group,mesh,cos,sin,PI,TAU,max,min,abs,sat,mix,damp,smooth,tint,materials as M,rng} from './core.js'
import {sole,measureSole} from './footing.js'
import {handhold,reachHold,fingerLoad,foothold,braceFoot} from './handholds.js'
import {Shape} from './shape.js'

const charcoal=[29,37,41],textile=[46,55,61],webbing=[43,45,42],joint=[24,28,30],
  safety=[235,79,24],bone=[233,223,196],cuff=[228,136,29],nickel=[170,178,172],
  copper=[173,107,51],brass=[220,174,81],seal=[13,18,23],aqua=[59,226,249]
const xAxis=vec(1,0,0),zAxis=vec(0,0,1)

function gasket(g,y,r,c=charcoal,x=0,z=0,t=.012){
  g.ring(vec(x,y,z),up,r,t,c,24,6)
}
// Tailored cross sections with asymmetric compression folds at the joints.
// Profiles run from the lower opening up to the upper opening.
function suitPanel(g,profile,colors,wrinkle=.01){
  g.kind=M.nylon
  // Centre a flat-felled lap over each colour change. Cutting the
  // panel here keeps the dyed edges sharp throughout a bend.
  const rows=[]
  let old=colors[0]
  for(const [j,section] of profile.entries()){
    const c=colors[j]||old
    if(c!==old){
      const prior=profile[j-1]
      for(const [t,fibre] of [[.43,old],[.482,old],[.518,c],[.57,c]]){
        const row=Array.from({length:5},(_,i)=>mix(prior[i]||0,section[i]||0,t))
        const cord=t===.43||t===.57
        row[1]+=cord?.0016:-.00036
        row[2]+=cord?.0016:-.00036
        rows.push([row,tint(fibre,cord?1.08:.694),j-1+t])
      }
    }
    rows.push([section,c,j])
    old=c
  }
  g.patch(30,rows.length-1,(u,v,i,j)=>{
    const [[y,rx,rz,d=0,s=0],c,h]=rows[j],a=TAU*u
    const t=1+wrinkle*(sin(a*5+y*46)+.61*sin(a*3-y*31)+.29*cos(a*7+y*52))
    const q=vec(s+rx*cos(a)*t,y+wrinkle*.18*sin(3*a+h),d-rz*sin(a)*t)
    g.point(q,tint(c,.965+.05*t*sin(a*2+y*13)),[cos(a),-sin(a),rx,1])
  },true)
}
// Eye closures are asymmetric in time. The upper and lower skin surfaces
// travel on the underlying sockets and meet along a curved lash line.
const closures=[2.71,6.46,10.93,11.29,15.47,22.84,26.33,30.72]
export function blink(t){
  const k=t%35.67
  for(const start of closures){
    const d=k-start
    if(d>=0&&d<.217)return smooth(0,.067,d)*(1-smooth(.092,.217,d))
  }
  return 0
}
function sculpture(x,y){
  function bump(a,b){return Math.exp(-a*a-b*b)}
  const bridge=.018*bump(x/.126,(y-.06)/.316)+.023*bump(x/.165,(y+.13)/.136)
  const cheeks=.013*bump((abs(x)-.395)/.2,(y+.06)/.22)
  const brow=.009*bump((abs(x)-.329)/.22,(y-.387)/.11)
  const orbit=.008*bump((abs(x)-.324)/.19,(y-.224)/.114)
  const chin=.006*bump(x/.33,(y+.643)/.21)
  const lips=.004*bump(x/.312,(y+.44)/.088)
  const z=-.104-.074*Math.sqrt(max(0,1-.93*x*x-.87*y*y))-bridge-cheeks-brow+orbit-chin-lips
  return vec(x*.158,.749+y*.156,z)
}
function eyelids(g){
  for(const side of [-1,1])for(const upper of [true,false]){
    const points=[],uv=[]
    g.patch(32,6,(u,v,i,j)=>{
      const d=u*2-1
      const cap=Math.pow(max(.0001,1-d*d),.675)
      const x=side*(.319+.17*d)
      const line=.223+.019*d
      const rim=line+cap*(upper?.076:-.033)
      const fold=line+cap*(upper?.108:-.052)
      const meeting=line+cap*(upper?-.016:-.014)
      const y=mix(fold,rim,v)
      const p=sculpture(x,y),q=sculpture(x,mix(fold,meeting,v))
      // A thin arc of skin over the eye. Store the travel of each vertex,
      // not a screen-space effect, so the eyelid works in the side view too.
      p.z-=.00037+.00053*cap*v
      q.z-=.00037+.00113*cap*v
      const a=[.5-.476*x,.5+.484*y,q.y-p.y,q.z-p.z]
      const color=(upper?1-.093*v:1-.04*v)
      g.point(p,tint([255,255,255],color),a)
      if(upper&&j===6){points.push(p);uv.push(a)}
    })
    if(upper)g.hose(points,(v,i)=>.000155+.00055*sin(PI*v),[42,29,17],5,(v,i)=>uv[i])
  }
}

function helmet(g,glass){
  g.kind=M.rubber
  g.oval(vec(0,.58,0),[.136,.139,.133],seal,26,13)
  for(let i=0;i<3;i++)gasket(g,.559+i*.016,.152-i*.004,i===1?nickel:joint)
  g.kind=M.metal
  const center=vec(0,.75,-.009)
  g.oval(center,[.189,.205,.195],bone,48,32,p=>{p.z=max(p.z,-.094)})
  // Recess the hood behind the glazed port. The bridge, eye sockets,
  // brow and cheekbones are sculpted in the helmet's local frame.
  g.kind=M.rubber
  g.oval(vec(0,.742,-.106),[.176,.16,.021],seal,36,18)
  g.kind=M.skin
  g.patch(84,62,(u,v)=>{
    const b=(v-.5)*PI,x=sin((u-.5)*PI)*cos(b),y=sin(b)
    g.point(sculpture(x,y),[255,255,255],[.5-.476*x,.5+.484*y,0,0])
  })
  eyelids(g)
  // A compound curve, surrounded by a double rubber seal and retaining ring.
  const screen=(a,t)=>{
    const width=Math.cos(a)*t,height=sin(a)*t
    return vec(.177*width,.744+.152*height,-.073-.159*Math.sqrt(max(.04,1-.69*width*width-.77*height*height)))
  }
  glass.kind=M.face
  glass.patch(48,18,(u,v)=>glass.point(screen(-u*TAU,.001+v*.999),[12,29,33]),true)
  for(const [scale,r,c] of [[1.05,.022,charcoal],[1.017,.014,brass],[.971,.008,joint]]){
    g.kind=c===brass?M.metal:M.rubber
    g.hose(Array.from({length:49},(_,i)=>screen(i*TAU/48,scale)),r,c,9)
  }
  g.kind=M.metal
  for(let i=0;i<12;i++)g.oval(screen(i*TAU/12,1.043).add(vec(0,0,-.016)),[.006,.006,.006],nickel,7,5)
  g.kind=M.rubber
  g.box(vec(0,.622,-.19),[.077,.041,.041],.024,charcoal)
  g.barrel(vec(0,.63,-.19),vec(0,.63,-.248),.045,joint,24)
  for(let i=-2;i<=2;i++)g.hose([[-.028,.63+.011*i,-.25],[.028,.63+.011*i,-.25]],.0028,nickel,5)
  g.kind=M.metal
  // Crown reinforcement and the inset rear communications plate.
  for(const side of [-1,1]){
    const x=side*.185
    g.barrel(vec(x*.89,.756,0),vec(x*1.17,.756,0),.095,safety,32)
    g.barrel(vec(x*1.17,.756,0),vec(x*1.196,.756,0),.068,joint,28)
    g.barrel(vec(x*1.2,.756,0),vec(x*1.23,.756,0),.044,nickel,23)
    g.ring(vec(x*1.22,.756,0),xAxis,.051,.005,brass)
    for(let j=0;j<6;j++)g.oval(vec(x*1.24,.756+.057*sin(j*PI/3),.057*cos(j*PI/3)),[.004,.006,.006],nickel,7,5)
    g.box(vec(x*.85,.853,-.039),[.036,.042,.067],.018,textile)
    g.barrel(vec(x*.85,.857,.029),vec(x*.85,.857,-.132),.034,nickel)
    g.barrel(vec(x*.85,.857,-.106),vec(x*.85,.857,-.142),.04,joint)
    g.kind=M.headlight
    g.oval(vec(x*.85,.857,-.142),[.028,.028,.007],[228,233,198])
    g.kind=M.metal
    g.cable([[side*.06,.902,-.102],[side*.046,.946,.004],[side*.044,.914,.101],[side*.052,.818,.173]],.009,safety)
  }
  g.box(vec(0,.77,.177),[.093,.04,.018],.012,joint)
  g.kind=M.led
  for(let i=-1;i<=1;i++)g.box(vec(.045*i,.769,.196),[.016,.008,.003],.002,i===0?aqua:[68,164,191],2)
}
function harness(g){
  suitPanel(g,[
    [-.109,.08,.083],[-.087,.148,.103],[-.018,.177,.129],[.047,.173,.136],[.105,.148,.129],
    [.15,.145,.121],[.199,.151,.125],[.26,.173,.135],[.36,.195,.14],[.43,.216,.134],
    [.487,.22,.116],[.514,.201,.101],[.546,.124,.094],[.55,.03,.04]
  ],[joint,charcoal,textile,joint,textile,safety,safety,safety,safety,safety,bone,bone,bone],.024)
  g.kind=M.rubber
  // Load belt and front instrument buckle.
  for(let i=0;i<5;i++)g.oval(vec(0,.075+i*.012,0),[.184,.014,.147],webbing,30,7)
  g.box(vec(0,.1,-.145),[.056,.038,.013],.01,nickel)
  g.box(vec(0,.1,-.16),[.033,.021,.01],.006,seal)
  g.kind=M.nylon
  for(const s of [-1,1]){
    g.box(vec(s*.17,.083,-.04),[.04,.058,.079],.013,charcoal)
    g.box(vec(s*.191,.092,-.04),[.025,.029,.074],.011,webbing)
    for(let i=0;i<7;i++){
      const w=s*(.116+i*.009)
      g.cable([[w*.8,.108,-.12],[w*.74,.272,-.127],[w,.46,-.102],[w,.539,.012],[w,.411,.117],[w*.75,.08,.143]],.008,webbing)
    }
    g.kind=M.metal
    g.box(vec(s*.124,.374,-.128),[.038,.027,.011],.005,nickel)
    g.box(vec(s*.124,.374,-.138),[.025,.015,.006],.004,joint)
    g.ring(vec(s*.138,.312,-.14),zAxis,.022,.004,brass,15)
    g.kind=M.nylon
  }
  g.kind=M.metal
  g.box(vec(0,.315,-.148),[.071,.073,.017],.012,textile)
  g.box(vec(0,.325,-.166),[.054,.038,.01],.006,seal)
  g.kind=M.led
  for(let i=0;i<6;i++)g.box(vec(-.039+i*.015,.323,-.176),[.005,.018,.002],.001,i<4?aqua:cuff)
}
function jets(g){
  g.kind=M.rubber
  g.box(vec(0,.315,.169),[.207,.274,.071],.03,joint)
  g.box(vec(0,.368,.245),[.169,.249,.069],.029,charcoal)
  g.kind=M.metal
  g.box(vec(0,.289,.32),[.08,.198,.05],.026,bone)
  g.box(vec(0,.489,.311),[.073,.046,.058],.018,safety)
  g.box(vec(0,.339,.37),[.054,.073,.008],.006,seal)
  g.kind=M.gauge
  for(let i=0;i<5;i++){
    g.data=[(i+.5)/5,0,0,0]
    g.box(vec(0,.296+i*.023,.38),[.035,.005,.002],.001,aqua)
  }
  g.data=[0,0,0,0]
  g.kind=M.metal
  for(let i=0;i<4;i++)g.box(vec(0,.154+i*.023,.369),[.049,.006,.006],.004,joint)
  for(const s of [-1,1]){
    for(const y of [.137,.262,.431])g.barrel(vec(s*.059,y,.367),vec(s*.059,y,.373),.0059,nickel,7)
    const x=s*.166,z=.265
    // Twin water jets. Ceramic housings, band clamps, exhaust skirts.
    g.data=[x,z,s,1]
    g.barrel(vec(x,.09,z),vec(x,.544,z),.091,bone,32)
    g.data=[0,0,0,0]
    g.oval(vec(x,.529,z),[.091,.091,.091],bone,24,11)
    g.barrel(vec(x,.409,z),vec(x,.514,z),.0925,safety,32)
    for(const y of [.092,.186,.402,.51]){
      g.barrel(vec(x,y,z),vec(x,y+.027,z),.0965,joint,26)
      gasket(g,y+.005,.097,nickel,x,z,.0037)
      g.box(vec(x+.017*s,y+.01,z+.093),[.021,.018,.007],.004,nickel,2)
      g.barrel(vec(x+.017*s,y+.01,z+.1),vec(x+.017*s,y+.01,z+.106),.008,webbing,6)
    }
    g.barrel(vec(x,.071,z),vec(x,.09,z),.083,copper,26)
    g.barrel(vec(x,.09,z),vec(x,.019,z),.076,nickel,30,.064)
    g.barrel(vec(x,.021,z),vec(x,-.051,z),.066,charcoal,30,.089)
    g.barrel(vec(x,-.052,z),vec(x,-.055,z),.071,seal,24)
    g.kind=M.led
    gasket(g,-.05,.076,aqua,x,z,.0065)
    g.kind=M.metal
    g.barrel(vec(x,.598,z),vec(x,.64,z),.042,copper)
    g.barrel(vec(x,.63,z),vec(x,.66,z),.031,nickel)
    g.barrel(vec(x,.645,z),vec(x+s*.07,.645,z),.019,copper)
    g.barrel(vec(x+s*.058,.644,z),vec(x+s*.077,.644,z),.033,safety,16)
    g.kind=M.rubber
    // The return lines seat in a flanged manifold fixed to the vest.
    // A flexible black boot takes up the bend between crimp and hose.
    const hose=[[x,.657,z],[s*.164,.708,.213],[s*.145,.657,.129],[s*.175,.57,.043],[s*.218,.536,-.062],[s*.16,.47,-.173],[s*.115,.466,-.167],[s*.088,.462,-.156]]
    g.cable(hose,(t,i)=>.019+.0022*(i%2),joint,10,68)
    g.cable([[s*.15,.23,.342],[s*.262,.132,.259],[s*.213,.15,.077],[s*.184,.126,-.038]],.014,webbing,8,16)
    g.box(vec(s*.075,.462,-.108),[.045,.041,.025],.016,joint,6)
    const post=vec(.075*s,.462,-.119)
    g.kind=M.metal
    g.barrel(post,vec(.075*s,.462,-.147),.035,[119,128,130],18)
    g.ring(vec(s*.075,.462,-.143),zAxis,.028,.004,nickel,20,5)
    g.barrel(vec(s*.075,.462,-.14),vec(s*.075,.462,-.165),.024,brass,12)
    g.oval(vec(.078*s,.462,-.16),[.024,.022,.023],copper,14,8)
    const coupling=vec(s*.126,.467,-.169)
    g.barrel(vec(s*.084,.462,-.162),coupling,.025,brass,10)
    g.barrel(vec(s*.116,.467,-.168),coupling,.026,nickel,14)
    g.kind=M.rubber
    g.barrel(vec(s*.125,.467,-.169),vec(s*.148,.469,-.172),.023,webbing,14)
  }
}
function arm(g,side){
  suitPanel(g,[[-.346,.024,.037],[-.32,.068,.065],[-.272,.079,.071],[-.229,.083,.08],[-.211,.078,.076],[-.16,.087,.089],[-.128,.091,.091],[-.11,.089,.088],[-.056,.096,.095],[.011,.095,.096],[.068,.062,.067],[.077,.016,.012]],
    [joint,joint,safety,safety,textile,textile,safety,safety,bone,bone,bone,bone],.036)
  g.kind=M.rubber
  g.oval(vec(0,-.312,.02),[.077,.078,.066],joint)
  g.kind=M.nylon
  g.barrel(vec(.076*side,-.078,0),vec(.101*side,-.078,0),.056,charcoal)
  g.ring(vec(.103*side,-.078,0),xAxis,.044,.005,cuff)
  for(let i=0;i<3;i++)g.hose([[.106*side,-.082+i*.012,-.021],[.106*side,-.082+i*.012,.021]],.0036,bone,4)
}
// Recessed pressure display. The outer ring shields the glass from
// gravel. A separate pair of pads lets the glove operate the controls.
function consoleWatch(g){
  g.kind=M.rubber
  g.box(vec(-.055,-.207,0),[.027,.053,.054],.018,seal,6)
  g.kind=M.metal
  g.box(vec(-.077,-.206,0),[.008,.047,.05],.006,nickel,5)
  g.box(vec(-.083,-.206,0),[.004,.042,.046],.003,charcoal,5)
  for(const s of [-1,1]){
    for(const t of [-1,1]){
      const y=-.206+s*.037,z=t*.041
      g.barrel(vec(-.084,y,z),vec(-.09,y,z),.0036,nickel,8)
    }
    g.barrel(vec(-.069,-.206+s*.018,.049),vec(-.069,-.206+s*.018,.057),.0081,s===1?safety:joint,10)
  }
  g.kind=M.rubber
  g.box(vec(-.085,-.206,0),[.003,.031,.04],.002,[11,25,27],4)
  // Each digit runs from its top bar clockwise. The seventh is the
  // middle bar. The three divisors address tenths of a centimetre.
  function cell(y,z,h,w,c,bit=0,place=0){
    g.kind=bit?M.gauge:M.led
    g.patch(1,1,(u,v)=>g.point(vec(-.0884,y+(v-.5)*h,z+(u-.5)*w),c,[bit,place,1,0]))
  }
  for(const [z,place] of [[-.022,100],[-.002,10],[.024,1]]){
    const y=-.205,h=.014,w=.007,t=.0026
    cell(y+h,z,t,.013,aqua,1,place)
    cell(y+h*.5,z+w,.011,t,aqua,2,place)
    cell(y-h*.5,z+w,.011,t,aqua,4,place)
    cell(y-h,z,t,.013,aqua,8,place)
    cell(y-h*.5,z-w,.011,t,aqua,16,place)
    cell(y+h*.5,z-w,.011,t,aqua,32,place)
    cell(y,z,t,.013,aqua,64,place)
  }
  cell(-.218,.011,.0033,.0033,aqua)
  for(let i=0;i<10;i++)cell(-.229,-.029+i*.0065,.002,.0042,i===0||i===9?cuff:[63,139,154])
  cell(-.182,-.023,.0024,.013,cuff)
  cell(-.182,.009,.0013,.041,[42,104,112])
}
// The glove follows the forearm. Each finger has a proximal joint,
// knuckle folds, a short middle phalanx and a rounded grippy tip.
// Motion weights are local to the finger, with the thumb opposed.
function glove(g,s){
  g.kind=M.rubber
  const chalk=[79,87,85],graphite=[40,48,50]
  const palm=[
    [-.365,.009,.032,-.012],[-.352,.027,.055,-.009],
    [-.335,.032,.057,-.008],[-.311,.037,.055,-.006],
    [-.283,.038,.051,-.004],[-.25,.041,.046,0],[-.229,.045,.047,0]
  ]
  g.patch(18,palm.length-1,(u,v,i,j)=>{
    const [y,rx,rz,z]=palm[j],a=u*TAU
    const x=rx*cos(a)+s*(.006*v-.004)
    g.point(vec(x,y,z-rz*sin(a)),tint(graphite,.92+.046*sin(5*a-7*v)))
  },true)
  gasket(g,-.268,.049,seal,0,0,.007)
  g.oval(vec(s*.029,-.299,-.009),[.011,.035,.045],webbing,16,9)
  // A band over the metacarpals and raised mouldings on the knuckles.
  for(let i=0;i<3;i++){
    const y=-.295-.008*i
    g.cable([[.029*s,y,.028],[.041*s,y-.001,.013],[.041*s,y+.002,-.021],[.032*s,y+.004,-.044]],.0025,i===0?chalk:charcoal,5,7)
  }
  for(let k=0;k<4;k++){
    const z=.034-.028*k,x=s*.009
    const length=[.768,.94,1,.918][k],tip=-.35-.092*length
    const r=[.0127,.014,.01465,.0139][k],joint=-.353-.047*length
    const points=[
      [s*.003,-.323,z*.79],[x,-.338,z],[x,-.349,z],[s*.009,-.358,z],
      [s*.007,joint+.006,z-.001],[s*.007,joint+.003,z-.001],
      [s*.005,joint,z-.001],[s*.003,joint-.004,z-.002],
      [-s*.007,tip+.012,z-.005],[-s*.01,tip+.009,z-.005],
      [-s*.018,tip+.004,z-.006],[-s*.026,tip+.004,z-.006],
      [-s*.03,tip+.006,z-.006],[-s*.033,tip+.008,z-.006]
    ]
    const radii=[1,1.19,1.147,1.06,.97,1.04,.971,1.01,.951,.86,.955,.837,.532,.086]
    const base=points[6][1]
    g.hose(points,(v,j)=>r*radii[j],(v,j,u)=>{
      const c=j===5||j===7?chalk:j===6||j===9?seal:j>9?webbing:graphite
      return tint(c,.96+.07*sin(TAU*u))
    },10,(v,j)=>[s,v,base,-1])
    g.oval(vec(s*.023,-.339,z),[.007,.014,r*.745],textile,10,6)
  }
  g.oval(vec(-s*.008,-.308,-.044),[.034,.043,.027],charcoal,15,9)
  g.hose([
    [-.005*s,-.293,-.044],[-.012*s,-.312,-.057],[-.019*s,-.329,-.069],
    [-.024*s,-.337,-.074],[-.026*s,-.342,-.076],[-.029*s,-.346,-.078],
    [-.036*s,-.36,-.077],[-.04*s,-.368,-.074],[-.042*s,-.37,-.073],[-.043*s,-.373,-.071]
  ],[.022,.023,.021,.022,.019,.019,.0187,.016,.01,.002],(v,i)=>i===4?seal:i>6?graphite:charcoal,11,(v,i)=>[s,v,0,-2])
}
function forearm(g,side){
  suitPanel(g,[[-.281,.047,.05],[-.255,.063,.063],[-.215,.064,.067],[-.172,.071,.069],[-.114,.079,.074],[-.057,.079,.08],[-.024,.064,.062],[0,.052,.048]],
    [joint,joint,bone,safety,safety,safety,safety,textile],.027)
  g.kind=M.rubber
  g.barrel(vec(0,-.26,0),vec(0,-.204,0),.072,webbing)
  gasket(g,-.242,.071,nickel,0,0,.005)
  glove(g,side)
  if(side<0)consoleWatch(g)
}
function thigh(g,s){
  suitPanel(g,[[-.433,.07,.064],[-.382,.087,.088],[-.35,.097,.097],[-.302,.094,.102],[-.252,.1,.111],[-.18,.109,.122],[-.13,.109,.133],[-.059,.108,.134],[.024,.089,.109],[.065,.043,.062]],
    [joint,charcoal,textile,textile,safety,safety,safety,textile,textile,textile],.034)
  g.kind=M.nylon
  g.box(vec(s*.095,-.195,.014),[.027,.081,.077],.016,webbing)
  g.box(vec(s*.112,-.152,.014),[.021,.034,.081],.011,charcoal)
  g.kind=M.metal
  g.box(vec(s*.132,-.176,.017),[.004,.017,.012],.003,nickel)
}
// A curved load-spreading insert sewn into the front of a leg.
// Each row is height, half width, centre line, wrap and textile.
function facing(g,rows,steps=16){
  g.patch(steps,rows.length-1,(u,v,i,j)=>{
    const [y,width,z,wrap,c]=rows[j]
    const t=1-2*u,t2=t*t,selvedge=(i===1||i===steps-1)
    const x=width*t
    const curve=t2*(.72+.28*t2)
    const depth=z+wrap*curve
    const scuff=.017*sin(17*t+24*y)+.027*cos(10*t-39*y)
    const gain=1+scuff-.33*t2*t2+(selvedge?.176:0)
    g.point(vec(x,y+.004*cos(t*2.36),depth-(selvedge?.0014:0)),tint(c,gain))
  })
}

function shin(g,side){
  suitPanel(g,[[-.396,.061,.063],[-.35,.072,.079],[-.332,.074,.076,.004],[-.299,.083,.087,.012],[-.273,.079,.085,.018],[-.251,.086,.091,.022],[-.214,.089,.092,.021],[-.164,.087,.094,.016],[-.111,.086,.089],[-.068,.078,.082],[.002,.081,.076]],
    [joint,joint,charcoal,charcoal,textile,textile,textile,textile,textile,charcoal,charcoal],.033)
  g.kind=M.rubber
  g.oval(vec(0,0,0),[.089,.092,.086],joint,20,13)
  // The upper and lower lips overhang the soft bellows. In compression
  // only the outer face crosses the knee hinge.
  const guard=[50,57,57],flank=[78,82,74]
  facing(g,[
    [-.131,.031,-.061,.018,seal],[-.114,.069,-.084,.034,joint],
    [-.083,.081,-.099,.042,guard],[-.042,.085,-.103,.055,charcoal],
    [.021,.086,-.098,.057,guard],[.054,.069,-.087,.041,charcoal],
    [.069,.042,-.037,.014,seal]
  ])
  facing(g,[
    [-.111,.031,-.088,.014,seal],[-.098,.054,-.1,.022,flank],
    [-.09,.059,-.107,.028,charcoal],[-.078,.065,-.109,.032,guard],
    [-.072,.067,-.105,.029,seal],[-.065,.068,-.113,.032,guard],
    [-.041,.071,-.119,.041,textile],[-.035,.071,-.115,.04,joint],
    [-.028,.071,-.121,.041,guard],[-.003,.07,-.118,.041,textile],
    [.003,.07,-.112,.038,joint],[.011,.068,-.115,.042,guard],
    [.034,.066,-.108,.037,textile],[.045,.058,-.102,.031,flank],
    [.054,.045,-.086,.022,seal]
  ])
  for(const s of [-1,1]){
    g.cable([[.043*s,.047,-.08],[.076*s,.027,-.068],[.081*s,-.037,-.069],[.074*s,-.077,-.071],[.048*s,-.108,-.071]],.0048,joint,6,10)
    g.kind=M.metal
    for(const [x,y,z] of [[.074,.016,-.068],[.072,-.069,-.07]]){
      const o=vec(s*x,y,z)
      g.barrel(o,o.clone().add(vec(s*.004,0,-.0058)),.0064,[118,125,119],9)
    }
    g.kind=M.rubber
  }
  gasket(g,-.118,.085,seal,0,.004,.009)
  g.kind=M.nylon
  const ember=[190,62,21],rust=[118,52,29]
  facing(g,[
    [-.336,.032,-.06,.014,seal],[-.317,.049,-.085,.024,rust],
    [-.311,.053,-.089,.027,safety],[-.303,.057,-.088,.029,ember],
    [-.286,.061,-.085,.032,safety],[-.271,.062,-.079,.031,ember],
    [-.259,.066,-.082,.035,safety],[-.237,.069,-.083,.036,safety],
    [-.198,.07,-.09,.04,safety],[-.183,.066,-.093,.035,ember],
    [-.179,.064,-.095,.035,rust],[-.174,.063,-.095,.034,safety],
    [-.147,.057,-.094,.027,ember],[-.14,.052,-.091,.026,rust],
    [-.13,.035,-.072,.018,seal]
  ])
  for(const s of [-1,1]){
    const seam=[[s*.043,-.314,-.072],[s*.056,-.27,-.061],[s*.062,-.213,-.068],[s*.055,-.168,-.078],[s*.043,-.141,-.078]]
    g.cable(seam,.0027,[99,54,38],5,11)
  }
  // A stitched cinch and a small recessed keeper are mirrored outward.
  g.kind=M.rubber
  g.oval(vec(0,-.311,.006),[.085,.019,.084],webbing,22,7)
  g.kind=M.nylon
  gasket(g,-.309,.082,cuff,0,.006,.0063)
  g.kind=M.metal
  g.box(vec(side*.08,-.312,-.016),[.009,.018,.024],.004,nickel,3)
  g.box(vec(side*.088,-.311,-.016),[.003,.011,.014],.002,webbing,3)
  g.kind=M.nylon
  g.cable([[-.035,-.158,-.088],[0,-.162,-.095],[.035,-.158,-.088]],.0032,bone,6,12)
}
// Rounded dry boots, with a raised toe bumper and flex over the instep.
// Width changes along the sole. The rubber ribs end at the same seven
// stations used to estimate the sole orientation in footing.js.
function boot(g,side){
  const rand=[37,42,43],edge=[73,76,69],laces=[76,81,74]
  const curve=(x,n)=>Math.sign(x)*abs(x)**n
  function upper(rows){
    g.patch(36,rows.length-1,(u,v,i,j)=>{
      const [y,width,front,heel,e,c,k=0]=rows[j]
      const a=TAU*u,t=curve(sin(a),e),z=mix(heel,front,.5+.5*t)
      const x=curve(cos(a),e)*width*(1-.112*smooth(-.114,.071,z)+.069*sin(30*z))
      const bulge=.004*side*(.55-.87*t)
      g.point(vec(x+bulge,y+k*t,z),tint(c,.94+.044*cos(a*2.7)))
    },true)
  }
  g.kind=M.rubber
  upper([
    [-.098,.002,-.067,-.064,.65,seal],
    [-.098,.077,-.22,.087,.47,joint],
    [-.095,.091,-.226,.093,.48,seal],
    [-.084,.095,-.23,.099,.46,rand,.001],
    [-.079,.091,-.231,.099,.46,textile,.0015],
    [-.077,.09,-.23,.098,.46,seal,.002],
    [-.074,.093,-.231,.098,.48,charcoal,.002],
    [-.064,.095,-.23,.098,.49,joint,.002],
    [-.061,.094,-.229,.097,.48,edge,.003],
    [-.057,.093,-.229,.097,.48,rand,.003],
    [-.052,.09,-.226,.095,.49,joint,.004],
    [-.033,.093,-.224,.096,.56,rand,.004],
    [-.014,.092,-.218,.093,.59,rand,.003],
    [-.009,.09,-.214,.093,.6,edge,.003],
    [-.006,.089,-.211,.094,.6,charcoal,.003],
    [-.004,.087,-.207,.093,.61,joint,.002],
    [.004,.084,-.196,.092,.68,textile],
    [.016,.082,-.17,.09,.72,textile],
    [.026,.081,-.146,.092,.73,webbing],
    [.046,.081,-.109,.094,.78,charcoal],
    [.063,.08,-.092,.091,.84,charcoal],
    [.069,.075,-.088,.086,.86,joint],
    [.078,.079,-.089,.089,.89,textile],
    [.086,.076,-.086,.084,.94,webbing],
    [.094,.07,-.081,.079,.95,seal],
    [.109,.066,-.072,.074,1.,joint],
    [.118,.047,-.058,.05,1.,seal],
    [.122,.009,-.01,.01,1.,seal]
  ])
  for(let j=0;j<7;j++){
    const start=g.length,z=.077-j*.046
    // Chevron sipes drain the tread while keeping a central contact.
    for(const s of [-1,1]){
      const base=g.length
      g.box(vec(s*.0435,-.1,z),[.0425,.007,.014],.0038,webbing,3)
      for(let k=base*3;k<g.xyz.length;k+=3){
        const x=abs(g.xyz[k]),v=x/.086
        g.xyz[k+2]+=(v-.49)*.010
        if(x>.077)g.xyz[k+1]+=(x-.077)*.43
      }
    }
    for(let k=start;k<g.length;k++)if(g.xyz[3*k+1]<-.105)g.paint[k*4+1]+=6
  }
  // Webbing conforms to the vamp and disappears under the two side
  // rails. Raised bar tacks catch a fine strip of top light.
  g.kind=M.nylon
  for(let i=0;i<3;i++){
    const z=-.093-.031*i,h=.066-.018*i
    const centers=[[-.076,h-.063,z],[-.071,h-.034,z],[-.043,h-.007,z],[0,h+.003,z-.004],[.043,h-.007,z],[.071,h-.034,z],[.076,h-.063,z]]
    g.cable(centers,.0065,seal,7,12)
    g.cable(centers.map(([x,y,z])=>[x,y+.003,z+.002]),.004,laces,6,12)
  }
  for(const s of [-1,1]){
    g.kind=M.rubber
    g.cable([[s*.045,.072,-.076],[s*.058,.045,-.092],[s*.066,.019,-.126],[s*.062,.007,-.161],[s*.048,.001,-.182]],.0074,joint)
    g.kind=M.metal
    for(let i=0;i<3;i++){
      const x=s*(.054+.005*i),y=.053-.018*i,z=-.093-.031*i
      g.ring(vec(x,y,z),vec(s*.52,.84,-.31),.0071,.0024,edge,10,4)
    }
    g.kind=M.rubber
    g.cable([[.06*s,-.051,.084],[.073*s,-.012,.069],[.077*s,.016,.046],[.073*s,.054,.041]],.009,webbing,6,9)
  }
  // Rear pull loop and a thin, high visibility edge below the gaiter.
  g.kind=M.nylon
  g.cable([[-.017,.039,.076],[-.014,.084,.103],[0,.112,.102],[.015,.085,.103],[.017,.041,.076]],.0075,cuff,6,12)
  g.kind=M.rubber
  gasket(g,.077,.081,seal,0,0,.0071)
  gasket(g,.08,.086,[126,105,75],0,0,.0026)
}

export function buildDiver(scene,material,visor=material){
  const model=group(scene)
  const clearance={pitch:0,duck:0}
  const fingers=model.userData.fingers=new THREE.Vector2()
  function mount(parent,make,s=0,x=0,y=0,z=0){
    const g=new Shape()
    make(g,s)
    const joint=group(parent,x,y,z)
    const obj=mesh(joint,g.finish(),material)
    // Each limb is a rigid mesh. Its sphere travels with the joint.
    // Allow for eyelid movement under the visor and closing fingers.
    obj.geometry.boundingSphere.radius+=make===forearm?.082:.008
    obj.layers.enable(1)
    return joint
  }
  const root=group(model)
  const chest=mount(root,g=>{harness(g);jets(g)})
  const glass=new Shape()
  const mask=mount(chest,g=>helmet(g,glass))
  mesh(mask,glass.finish(),visor).renderOrder=5
  const limbs=[-1,1].map(s=>{
    const bicep=mount(chest,arm,s,s*.242,.451)
    const elbow=mount(bicep,forearm,s,0,-.313)
    const hip=mount(root,thigh,s,s*.111,-.037)
    const knee=mount(hip,shin,s,0,-.407)
    const ankle=mount(knee,boot,s,0,-.389)
    return {s,bicep,elbow,hip,knee,ankle,sole:sole(),hold:handhold(),foot:foothold(),armTrack:stroke(),legTrack:stroke()}
  })
  let jetsOn=0,grasp=0,hips=-.034,lean=0,slope=0
  let neckYaw=0,neckPitch=0,interest=-1,attention=0
  const eye=vec(),direction=vec()
  const last=vec(100,0,0)
  const pole=vec(),out=vec(),target=vec(),origin=vec(),axis=vec(),joint=vec(),down=vec(0,-1,0)
  const upper=new THREE.Quaternion(),lower=new THREE.Quaternion(),temp=new THREE.Quaternion()
  const contacts=limbs.flatMap(l=>{
    l.hand={pos:vec(),radius:.066}
    l.boot={pos:vec(),radius:.081}
    l.heel={pos:vec(),radius:.072}
    return [l.hand,l.boot,l.heel]
  })
  // Solve a fixed-length chain in the parent's local frame. The pole
  // selects the side onto which the elbow or knee can fold.
  function solveJoint(a,b,goal,bias,l1,l2,weight){
    const length=sat(goal.length(),abs(l1-l2)+.018,l1+l2-.004)
    axis.copy(goal).normalize()
    const along=(length*length+l1*l1-l2*l2)/(2*length)
    pole.copy(bias).addScaledVector(axis,-bias.dot(axis)).normalize()
    joint.copy(axis).multiplyScalar(along).addScaledVector(pole,Math.sqrt(max(0,l1*l1-along*along)))
    upper.setFromUnitVectors(down,out.copy(joint).normalize())
    lower.setFromUnitVectors(down,out.copy(axis).multiplyScalar(length).sub(joint).normalize())
    lower.premultiply(temp.copy(upper).invert())
    a.quaternion.slerp(upper,weight)
    b.quaternion.slerp(lower,weight)
  }
  const side=vec(),bias=vec(),ankleQ=new THREE.Quaternion(),upright=new THREE.Quaternion()
  function animate(dt,t,player,animals=[]){
    const {p,gait,heading,stride,grounded,climbing,world}=player
    const unit=player.scale??1
    model.scale.setScalar(unit)
    model.position.copy(p)
    model.rotation.y=-heading
    const breath=.006*sin(2.43*t),turn=player.yaw-heading
    grasp=damp(grasp,climbing?1:0,12,dt)
    jetsOn=damp(jetsOn,!grounded&&!climbing?1:0,7,dt)
    const cut=last.distanceToSquared(p)>1.21
    last.copy(p)
    side.set(cos(heading),0,sin(heading))
    let sink=-.038-.016*gait*abs(sin(stride))
    for(const limb of limbs){
      if(cut)limb.sole.ready=false
      sink=min(sink,measureSole(limb.sole,limb.s,player,side,dt))
    }
    const [left,right]=limbs
    const adjustment=sat(sink,-.171,-.028)
    hips=cut?adjustment:damp(hips,adjustment,hips>adjustment?32:15,dt)
    const incline=(left.sole.tilt+right.sole.tilt)*.5
    const bank=left.sole.soleHeight-right.sole.soleHeight
    slope=damp(slope,sat(incline*.215,-.084,.118),8,dt)
    lean=damp(lean,sat(bank*.28,-.078,.078),8,dt)
    root.position.x=.015*cos(stride)*gait+.009*sin(1.19*t)
    root.position.y=breath+mix(hips,-.028,max(jetsOn,grasp))-.098*player.kick
    chest.rotation.set(-.037-.106*gait+.216*grasp-.185*jetsOn-.147*player.kick-slope,
      .083*sin(stride)*gait+.023*cos(t*.63),.036*gait*cos(stride)+lean+.014*sin(t*1.12))
    player.blink=blink(t)
    eye.copy(p).addScaledVector(up,(.749+root.position.y)*unit)
    // Glance at a close, visible shrimp while resting. Hysteresis avoids
    // switching heads whenever two animals cross. Turning the lamp or
    // taking a step gives the diver's aim priority again.
    let glance=null,score=3.54
    if(grounded&&!climbing&&!player.light&&gait<.35){
      for(const a of animals){
        direction.subVectors(a.p,eye)
        const length=direction.length()
        let cost=length*(interest===a.id?.78:1)
        if(length<.33||cost>=score)continue
        direction.divideScalar(length)
        const facing=player.axis.dot(direction)
        if(facing<.099||abs(direction.y)>.89)continue
        cost+=.29*(1-facing)
        if(cost>=score||world.ray(eye,direction,length,.024)<length-.177)continue
        score=cost;glance=a
      }
    }
    interest=glance?.id??-1
    const idle=smooth(-.72,.44,cos(t*.941-1.3))
    attention=damp(attention,glance?idle*(1-gait):0,6.3,dt)
    let yaw=-.256*sin(turn)+.036*sin(t*.89),pitch=sat(player.pitch*.43,-.243,.236)+.014*cos(1.74*t)
    pitch=mix(pitch,.192+.052*cos(stride),grasp)
    if(player.light){
      yaw=-sat(Math.atan2(sin(turn),cos(turn)),-.69,.69)
      pitch=sat(player.pitch,-.49,.52)
    }
    if(glance){
      direction.subVectors(glance.p,eye).normalize()
      yaw=mix(yaw,sat(-Math.atan2(side.dot(direction),player.axis.dot(direction)),-.642,.642),attention)
      pitch=mix(pitch,sat(Math.asin(direction.y),-.476,.41),attention)
    }
    neckYaw=damp(neckYaw,yaw,7.6,dt)
    neckPitch=damp(neckPitch,pitch,8.3,dt)
    chest.rotation.y+=.159*attention*neckYaw
    mask.rotation.set(neckPitch-.44*chest.rotation.x,neckYaw,-.058*attention-.32*lean,'YXZ')
    mask.position.copy(up).multiplyScalar(.71).addScaledVector(out.copy(up).applyQuaternion(mask.quaternion),-.71)
    guardHelmet(clearance,player,side,chest,mask,dt,cut)
    chest.updateWorldMatrix(true,false)
    for(const limb of limbs){
      const {s,bicep,elbow,hip,knee,ankle}=limb
      const beat=stride+(s<0?PI:0),f=sin(beat),k=cos(beat),swing=gait*f
      bicep.rotation.set(-.198-.48*swing-.227*jetsOn+.044*cos(1.31*t+s),.029*s,
        s*(.134+.263*jetsOn+.031*cos(t*2.17+s)-lean*s+.12*player.kick))
      elbow.rotation.set(.588+.34*max(0,-swing)+jetsOn*.175+.045*sin(t*1.82+s)+.053*s,-.104*s,.031*s)
      // Close over a hold as the arm takes weight and release on the
      // return. Don't close a glove when passing empty space.
      const index=s<0?'x':'y'
      const relax=.074+.047*cos(t*1.83+s)+.092*jetsOn
      if(cut||grasp<=.002){
        limb.hold.ready=limb.hold.pinned=false
        limb.foot.ready=limb.foot.held=false
      }
      if(grasp>.002){
        origin.copy(bicep.position).applyMatrix4(chest.matrixWorld)
        reachHold(limb.hold,target,origin,side,player,s,f,k,dt)
        chest.worldToLocal(target).sub(bicep.position)
        solveJoint(bicep,elbow,target,bias.set(s*.81,-.53,.68),.313,.373,grasp)
      }
      followStroke(limb.armTrack,bicep,elbow,dt,10.647,15.237,!cut&&grasp>.002)
      elbow.localToWorld(limb.hand.pos.set(0,-.373,0))
      if(grasp>.002||player.near){
        clearChain(world,bicep,elbow,limb.hand.pos,unit,.313,.373,.082,.066)
      }
      rememberStroke(limb.armTrack,bicep,elbow)
      const force=grasp>.002?fingerLoad(world,limb.hand.pos,unit,k):0
      const contact=mix(relax,.066+.847*force,grasp)
      fingers[index]=damp(fingers[index],contact,force>.58?19:31,dt)
      hip.rotation.set(.18+.17*s+.082*sin(t*3.7+s),0,s*.154)
      knee.rotation.set(-.72+.22*s+.19*sin(t*3.7+s),0,0)
      ankle.rotation.set(-.37,0,0)
      if(jetsOn<.999){
        target.copy(limb.sole.ankle)
        root.worldToLocal(target).sub(hip.position)
        solveJoint(hip,knee,target,bias.set(s*.087,0,-1),.407,.389,1-jetsOn)
        ankleQ.copy(hip.quaternion).multiply(knee.quaternion).invert().multiply(limb.sole.rotation)
        ankle.quaternion.slerp(ankleQ,1-jetsOn)
      }
      if(grasp>.002){
        origin.copy(hip.position).applyMatrix4(root.matrixWorld)
        braceFoot(limb.foot,target,origin,side,player,s,f,k,dt)
        root.worldToLocal(target).sub(hip.position)
        solveJoint(hip,knee,target,bias.set(s,.18,-.33),.407,.389,grasp)
        ankleQ.copy(hip.quaternion).multiply(knee.quaternion).invert()
        ankleQ.multiply(upright.setFromAxisAngle(xAxis,.136))
        ankle.quaternion.slerp(ankleQ,grasp)
        ankleQ.multiplyQuaternions(hip.quaternion,knee.quaternion).multiply(ankle.quaternion)
        followStroke(limb.legTrack,hip,knee,dt,9.438,11.758,!cut)
        ankle.quaternion.multiplyQuaternions(hip.quaternion,knee.quaternion).invert().multiply(ankleQ)
        clearBoot(world,hip,knee,ankle,unit)
      }
      rememberStroke(limb.legTrack,hip,knee)
      ankle.localToWorld(limb.boot.pos.set(0,-.019,-.136))
      ankle.localToWorld(limb.heel.pos.set(0,-.029,.019))
    }
    if(player.contacts!==contacts){
      for(const {hand,boot,heel} of limbs){
        hand.radius=.066*unit
        boot.radius=.081*unit
        heel.radius=.072*unit
      }
      player.contacts=contacts
      player.touch=player.body.concat(contacts)
    }
  }
  return {model,animate,contacts,limbs,mask}
}
