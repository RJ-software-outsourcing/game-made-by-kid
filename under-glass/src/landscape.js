import {Secondary} from './secondary.js'
import {THREE,vec,TAU,PI,up,sin,cos,abs,max,min,sat,mix,smooth,rng,blend,tint,rgb,mesh,terrain,materials as M,X,Z,TOP,pumps,foamR,filterZ} from './core.js'
import {rootlets} from './roots.js'
import {vesicles} from './vesicles.js'
import {stonePoint} from './pebbles.js'
import {Shape,pebbleSurface} from './shape.js'
import {manifold,intakeY,intakeR,socket,timber,tube,collars,rocks,divider,foamCenter,foamHalf,holder,fastener} from './habitat.js'

import {takeField} from './relief.js'
import {beads,traySurface} from './ceramic.js'
import {exposedGrains} from './substrate.js'
import {flakingBark} from './hardwood.js'
import {mould} from './weave.js'
import {Volume} from './isosurface.js'
// Distance to a weathered vesicle in a porous volcanic stone. The rim
// separates neighbouring cavities in 3D, including across the UV seam.
function vesicle(x,y,z,seed){
  const u=Math.floor(x),v=Math.floor(y),w=Math.floor(z)
  let a=4,b=4
  for(let j=u-1;j<=u+1;j++)for(let k=v-1;k<=v+1;k++)for(let t=w-1;t<=w+1;t++){
    let h=Math.imul(Math.imul(j,7879)^Math.imul(k,28261)^Math.imul(t,52081)^seed,2246822519)
    h=Math.imul(h^(h>>>16),3266489917)
    const dx=x-j-.11-.78*(h&1023)/1023
    const dy=y-k-.11-.78*((h>>>10)&1023)/1023
    const dz=z-t-.11-.78*((h>>>20)&1023)/1023
    const d=dx*dx+dy*dy+dz*dz
    if(d<a){b=a;a=d}
    else if(d<b)b=d
  }
  const centre=1-smooth(.068,.59,a)
  return centre*smooth(.018,.526,b-a)
}
function shelter(g){
  g.kind=M.ceramic
  const black=[31,32,32]
  for(const nodes of beads)g.hose(nodes.map(k=>k.p),nodes.map(k=>k.r),[35,36,36],14,
      (v,j,u)=>[u,v,0,1])
  g.hose(divider,.134,[43,43,45],12)
  takeField(1).emit(g,black)
  takeField(2).emit(g,[36,37,37])
  // Split hardwood. Rib curves use the same moving normal frame as the
  // woody core. A ridge therefore follows the grain around a tight bend.
  g.kind=M.root
  const grainRand=rng(7),heartRand=rng(49365022)
  for(const [id,line] of timber.entries()){
    const rand=id<11?grainRand:heartRand
    const path=line.map(({p})=>p)
    const frame=new THREE.CatmullRomCurve3(path).computeFrenetFrames(line.length-1,false)
    const lengths=[0]
    for(let j=1;j<line.length;j++)lengths.push(lengths[j-1]+path[j].distanceTo(path[j-1]))
    const cut=rand(-1,1)
    const sample=(angle,j,margin=0)=>{
      const {p,r}=line[j]
      const c=cos(angle),s=sin(angle),v=j/(line.length-1)
      const twist=.133*sin(v*11+cut)+.086*sin(v*18+angle*3)+.341*v
      const t=angle+twist
      const k=1+.094*sin(5*t+v*4)+.061*sin(16*t+v*2)+.051*cos(9*t+v*3.7)+.029*sin(t*27+v)
      const scale=r*(k+margin)
      return p.clone().addScaledVector(frame.normals[j],c*scale).addScaledVector(frame.binormals[j],s*scale)
    }
    g.patch(79,line.length-1,(u,v,k,j)=>{
      const a=u*TAU
      const p=sample(a,j)
      g.point(p,tint([115,62,36],.92+.19*sin(11*a+v)),[lengths[j],a,(p.y-path[j].y)/line[j].r,1])
    },true)
    if(id<2||id===3||id===4||id===9||id===11||id===15)flakingBark(g,id,line,sample,lengths)
    // A cut or broken end exposes the cross-grain of each branch.
    for(const j of [0,line.length-1]){
      g.patch(79,3,(u,v)=>{
        const angle=u*TAU
        const end=sample(angle,j).lerp(path[j],v)
        g.point(end,tint([101,57,31],.83+.21*sin(v*11+angle)),[lengths[j],angle,(end.y-path[j].y)/line[j].r,1])
      },true)
    }
    for(let k=0;k<71;k++){
      const a=TAU*(k+rand())/71,amplitude=rand(.013,.065),phase=rand(0,TAU)
      const first=k%3===0?Math.floor(rand(0,18)):0
      const end=k%4===0?Math.floor(rand(18,45)):45
      const ps=[]
      for(let j=first;j<=end;j++){
        const t=a+.065*sin(phase+j*.332)+.037*sin(j*.89+phase)+.008*j
        ps.push(sample(t,j,rand(-.035,.026)))
      }
      const c=tint([149,91,53],rand(.493,1.412))
      g.hose(ps,(v,j)=>amplitude*line[first+j].r*(.37+.7*sin(PI*v)),c,5,(v,j,u)=>[lengths[first+j],a+.048*u,(ps[j].y-path[first+j].y)/line[first+j].r,1])
      if(k%4===0 && ps.length>5){
        const root=ps[Math.floor(rand(3,ps.length-1))],drop=rand(.131,.749)
        const points=Array.from({length:12},(_,i)=>{
          const v=i/11
          return root.clone().add(vec(.078*sin(v*9)*v,-v*drop,.084*sin(v*8)*v))
        })
        g.hose(points,v=>.012*(1.03-v),[113,87,32],4)
      }
    }
  }
  const rand=grainRand
  rootlets(g)
  // A few finer mineral fragments have collected between the ribs.
  const grit=rng(36937)
  g.kind=M.quartz
  for(let j=0;j<369;j++){
    const spread=j<254?.782:1.642
    const z=6.756+spread*(grit()+grit()-1)
    const x=grit(-14.804,-14.231)
    const r=grit(.011,.031),h=r*grit(.616,1.109)
    const p=vec(x,traySurface(x,z)+h*.742,z)
    const c=tint(grit.pick([[174,127,37],[214,184,81],[157,108,28],[216,193,137],[144,96,47]]),grit(.687,1.213))
    g.oval(p,[r,h,r*grit(.781,1.473)],c,5,4)
  }
  for(const boulder of rocks){
    const {p,r,jade,chalk,ochre,scoria}=boulder
    if(scoria){
      g.kind=M.lava
      g.data=[0,0,0,3]
      const seed=Math.round(20007*p.x+2381*p.z),pick=rng(seed)
      const c=pick.pick([[146,64,47],[191,73,41],[147,77,48],[188,97,58],[134,57,38]])
      const scale=pick(1.619,2.683)
      const small=boulder.cap&&r.x+r.y+r.z<.693
      g.oval(p,r.toArray(),c,small?31:47,small?23:31,(q,u,v,c)=>{
        const a=q.x/r.x,b=q.y/r.y,d=q.z/r.z
        const pit=vesicle(a*scale,b*scale,d*scale,seed)
        const fine=vesicle(a*6.17,b*6.17,d*6.17,seed+116)
        const face=.029*sin(a*9.13+b*6.17)*cos(d*4.29-2.14*a)+.043*cos(b*5.76+d*3.71)
        q.multiplyScalar(1.034+face*1.33+.029*cos(11*d-8*a)-.254*pit-.114*fine)
        return tint(c,(.951+.191*b+face)*(1-.756*pit-.173*fine))
      })
      continue
    }
    g.kind=chalk||jade?M.quartz:M.lava
    g.data=[0,0,0,0]
    g.oval(p,r.toArray(),ochre?[208,124,21]:chalk?rand.pick([[240,226,189],[231,219,188],[241,236,214]]):jade?[152,166,97]:[94,62,44],chalk||jade?37:131,chalk||jade?22:76,(q,u,v,c)=>{
      const a=u*TAU
      const wave=sin(v*PI)
      const d=wave*(.036*cos(a*3+v*4)+.022*sin(a*5-v*6))
      if(!jade&&!chalk){
        const size=(p.x===4.345?9.51:4.78)/r.x,seed=Math.round(p.x*13211)
        const pit=vesicle(q.x*size,q.y*size,q.z*size,seed)
        const grain=vesicle(q.x*size*1.97,q.y*size*1.97,q.z*size*1.97,seed+191)
        const terrace=p.x===4.345?.127*smooth(.309,.862,q.y)*smooth(-.611,.259,q.x):0
        q.multiplyScalar(1+d+.014-terrace-.091*pit-.037*grain+.013*sin(a*13+v*21)*wave)
        return tint(c,(.862+.18*q.y/r.y)*(1-.79*pit-.19*grain))
      }
      q.multiplyScalar(1+d*(jade?.098:.561))
      if(jade){
        const along=r.x>r.z?q.x/r.x:q.z/r.z
        g.data=[along,q.y/r.y,(r.x>r.z?q.z/r.z:q.x/r.x),1]
        stonePoint(q,boulder)
        return tint(c,.696+.393*sin(v*1.56)+.034*cos(v*113.+.34*sin(a)))
      }
      g.data=[0,0,0,0]
      stonePoint(q,boulder)
      return tint(c,.85+.21*q.y/r.y)
    })
    if(!jade&&!chalk&&(r.x>1||p.x>12.91))vesicles(g,boulder)
  }
  g.data=[0,0,0,0]
  g.kind=M.pipe
  mould().emit(g,[53,52,53])
}
function filter(g,clear,foam){
  const rubber=[29,30,29]
  for(const x of pumps){
    g.kind=M.pipe
    g.barrel(vec(x,socket,filterZ),vec(x,foamCenter(8),filterZ),1.61,rubber,64,1.61,.029)
    for(let i=0;i<9;i++){
      const y=foamCenter(i)
      // A rounded, cut sponge with fine variations in the skin.
      // Radial subdivisions carry footprints across the upper and lower faces.
      const h=foamHalf(i),contour=[]
      const steps=i===8?16:9
      for(let j=0;j<=steps;j++)contour.push([.001+2.15*j/steps,-h])
      contour.push([2.206,-h+.014],[2.238,-h+.047])
      for(let j=0;j<=7;j++)contour.push([foamR,(2*j/7-1)*(h-.093)])
      contour.push([2.236,h-.044],[2.203,h-.013])
      for(let j=steps;j>=0;j--)contour.push([.001+2.15*j/steps,h])
      const rough=rng(8347+i*841+Math.round(x*12))
      foam.patch(i===8?148:112,contour.length-1,(u,v,k,j)=>{
        const [r,t]=contour[j]
        const theta=TAU*u
        const jitter=.68*rough(-.014,.014)+.004*sin(theta*23+x)*cos(t*11+i)+.01*sin(theta*5+i*1.723+x)
        const bend=r/foamR
        const width=r+jitter*bend
        const p=vec(x+width*cos(theta),y+t+bend*(rough(-.0081,.0081)+.013*cos(theta*3+i)),filterZ+width*sin(theta))
        foam.point(p,tint([28,29,27],.91+t*.64),[x>7?1:0,u,v,i])
      })
    }
    g.kind=M.pipe
    const neck=y=>vec(x,y,filterZ)
    g.barrel(neck(3.994),neck(4.608),.919,[24,25,23],64,.919,.069)
    g.ring(neck(4.027),up,.898,.024,[44,38,31],64,9)
  }
  const base=x=>vec(x,intakeY,filterZ)
  new Volume([3.2,2.08,-8.206],[11.85,4.98,-6.32],.036)
    .fill(manifold).emit(g,[31,32,31])
  g.barrel(base(6.492),base(8.608),.821,[36,34,32],76,.821,.046)
  for(const sign of [-1,1]){
    for(const d of [1.007,1.043,1.944,2.152,2.267]){
      const edge=d<1.1
      g.ring(base(7.55+sign*d),vec(1,0,0),edge?.813:intakeR-.009,edge?.022:.029,edge?[87,69,43]:[21,22,22],74,9)
    }
  }
  g.barrel(vec(7.55,3.038,filterZ),vec(7.55,4.76,filterZ),.822,rubber,62)
  g.kind=M.amber
  g.hose(tube,.669,[102,74,41],54)
  for(const y of collars){
    const rad=y<4.5?.855:.724
    g.barrel(vec(7.55,y,filterZ),vec(7.55,y+.126,filterZ),rad,y<4.5?rubber:[78,58,32],54)
    g.ring(vec(7.55,y+.109,filterZ),up,rad,.022,[157,132,94],56)
  }
  g.kind=M.metal
  const plane=vec(0,0,1),hub=z=>fastener.clone().setZ(z)
  g.barrel(hub(-9.645),hub(-7.78),.329,[100,97,74],32)
  g.barrel(hub(-9.95),hub(-9.31),.455,[112,105,96],45)
  g.ring(hub(-9.949),plane,.379,.046,[185,177,164],52)
  g.barrel(hub(-9.979),hub(-9.946),.239,[74,70,62],38)
  g.ring(hub(-9.976),plane,.154,.023,[215,213,201],44)
  g.oval(hub(-9.97),[.107,.107,.035],[219,215,204],20,12)
  g.kind=M.polished
  for(const sign of [-1,1]){
    const stem=7.55+.862*sign
    clear.box(vec(stem,9.69,-9.864),[.388,.189,.117],.074,[208,218,217],6)
    g.box(vec(7.55+1.125*sign,9.69,-9.83),[.053,.22,.143],.044,[134,144,141],5)
    g.hose([[7.55+sign*.48,9.902,-9.79],[stem,9.94,-9.77],[7.55+sign*1.164,9.921,-9.82]],.034,[212,219,216],8)
  }
  clear.kind=M.glass
  // A flared annulus avoids a second glass disc crossing the fastener.
  clear.patch(88,12,(u,v)=>{
    const r=.374+.815*v
    clear.point(vec(7.55+r*cos(TAU*u),9.69+r*sin(TAU*u),-9.86+.32*(1-v)**1.6),[213,225,224])
  },true)
  clear.ring(vec(7.55,9.69,-9.78),vec(0,0,1),1.19,.041,[206,220,219],44)
  clear.ring(hub(-9.746),plane,.478,.086,[234,240,219],42)
}
function hardware(clear,edge){
  clear.kind=M.glass
  const c=[186,223,215],w=[213,234,234],seam=[100,204,192]
  const start=clear.length
  const {x,y,near,far,taper}=holder
  clear.box(vec(x,(20+y)/2,7.96),[.042,(20-y)/2,1.82],.03,c,3)
  clear.box(vec(-13.59,y,7.96),[1.4,.06,1.82],.04,c)
  for(const z of [near,far]){
    clear.kind=M.glass
    clear.box(vec(-13.59,(20+y)/2,z),[1.4,(20-y)/2,.044],.038,c)
    clear.kind=M.polished
    // Clear chamfers around the polished upright return and the meniscus.
    clear.hose([[x,20,z],[x,y+.12,z],[x-.028,y+.039,z],[x-.111,y,z],[-15,y,z]],.075,w,14)
    clear.hose([[-15,19.923,z],[x-.125,19.923,z],[x-.037,19.867,z],[x,19.77,z],[x,19.438,z]],.076,w,12)
    const off=z===near?-.106:.106
    clear.hose([[x-.068,19.78,z+off],[x-.068,y+.189,z+off],[x-.186,y+.09,z+off],[-14.91,y+.09,z+off]],.028,w,10)
    // The retaining edge is visible most strongly through the side pane.
    clear.hose([[-14.94,19.74,z],[x-.026,18.79,z]],.048,c,12)
  }
  for(const yy of [y,y+.12,y+1.03,19.94])clear.hose([[-15,yy,near],[x,yy,near],[x,yy,far],[-15,yy,far]],.048,w)
  clear.kind=M.polished
  for(const z of [near,far])clear.hose([[-14.89,19.74,z],[-14.89,12.47,z]],.039,w,9)
  for(const xx of [-14.79,x]){
    const yy=xx===x?18.782:19.694
    clear.hose([[xx,19.92,near],[xx,19.92,far]],.044,c,12)
    clear.hose([[xx,yy,near],[xx,yy,far]],.052,w,11)
    clear.hose([[xx,yy+.073,near],[xx,yy+.073,far]],.019,w,10)
    clear.hose([[xx,y+.161,near],[xx,y+.161,far]],.041,c,11)
    clear.hose([[xx,y+.98,near],[xx,y+.98,far]],.017,c,9)
  }
  // Two translucent returns on the back flange of the holder. Seen
  // through a short pane, the submerged lip and the smaller inner frame
  // split into separate polished edges with different optical paths.
  const flangeX=-14.581,z0=6.585,z1=9.045,base=y+.238,cap=19.386
  clear.kind=M.channel
  clear.hose([[flangeX,cap,z0],[flangeX,base+.069,z0],[flangeX,base+.012,z0+.022],
    [flangeX,base,z0+.101],[flangeX,base,z1-.073],[flangeX,base+.022,z1-.023],
    [flangeX,base+.08,z1],[flangeX,cap,z1]],.054,w,14)
  for(const z of [z0,z1]){
    const sign=z===z0?1:-1
    clear.hose([[flangeX-.108,cap,z+.038*sign],[flangeX-.108,base,z+.038*sign]],.017,c,9)
    clear.hose([[flangeX,cap,z],[flangeX,cap+.064,z-.018*sign],
      [flangeX+.006,cap+.086,z-.142*sign]],.051,w,10)
    clear.hose([[flangeX,base,z],[flangeX-.058,y+.05,z-.14*sign]],.036,w,10)
    clear.hose([[flangeX,cap-.339,z],[flangeX+.016,cap-.374,z-.148*sign]],.016,c)
  }
  for(const yy of [cap,cap+.046,base+.055])
    clear.hose([[flangeX,yy,z0],[flangeX,yy,z1]],.029,w,10)
  // Tiny bubbles adhere to the pressure seam.
  const rand=rng(23785)
  clear.kind=M.pearl
  for(let i=0;i<44;i++){
    const p=vec(rand(-14.799,-12.296),rand(y+.08,y+.209),rand.pick([near,far])+rand(-.02,.02))
    const r=rand(.012,.038)
    clear.oval(p,[r,r,r],w,8,6)
  }
  // The rear wall is inset. The front lip and the bottom follow the
  // slight taper, all meeting the actual wall rather than a floating line.
  for(let i=3*start;i<clear.xyz.length;i+=3){
    clear.xyz[i]-=taper*sat((clear.xyz[i+2]-near)/(far-near))*sat((clear.xyz[i]+15)/(x+15))
  }
  edge.kind=M.seam
  for(const side of [-1,1])for(const front of [-1,1]){
    edge.box(vec(side*(X+.177),9.84,front*(Z+.164)),[.205,10.17,.206],.038,seam,7)
    edge.kind=M.polished
    for(const x of [14.998,15.307])edge.hose([[side*x,-.291,front*10.366],[side*x,19.98,front*10.366]],.021,w,7)
    for(const z of [9.998,10.315])edge.hose([[side*15.377,-.295,front*z],[side*15.377,19.975,front*z]],.019,w,7)
    edge.kind=M.seam
  }
}

// Independent instanced meshes use one of several eroded mineral shapes.
export const warmPalette=[0xded0b4,0xc7a574,0xe9c692,0x975628,0xf3e4c1,0xb44d28,0x9b4b2c]
const darkPalette=[0x4a3a30,0x514337,0x3f372c,0x463932,0x493c31,0x403428,0x4f4239]
export function grainBeds(scene,world,mat){
  const r=rng(968),d=vec(),q=new THREE.Quaternion(),rot=new THREE.Euler(),s=vec(),matrix=new THREE.Matrix4()
  const pile=Array.from({length:11},()=>[])
  function place(x,y,z,w,h,warm,exposure,depth=w,angle=null,base=false,sand=false,density=1,slump=0,roll,mineral){
    const j=base?(warm?10:9):Math.min(4,r(warm&&!sand?1.288:0,warm?(sand?1.816:4.536):4)|0)+(warm?4:0)
    const palette=j===10?[0xdcbc86,0xa9946f,0xe8cd92,0xb58d66,0xe9ddad]:j===9?[0x423428,0x413329,0x433735,0x45352f]:j>=6?[0xa34b3b,0xae5841,0x9f4938,0x73382f,0xb37451,0x965640]:j>=4?(sand?[0xbc7a51,0xdbbc82,0xd9a377,0xf6e4bf,0xd5ab86,0xb28a58,0xc99259]:warmPalette.slice(0,5)):darkPalette
    const c=tint(rgb(r.pick(palette)),(warm?r(.744,1.139):r(.849,1.101))*exposure)
    rot.set(r(-.34,.34),angle==null?r(0,TAU):angle+r(-.32,.32),r(-1.018,1.047),'YXZ')
    if(base){
      rot.x*=.512;rot.y=angle+(rot.y-angle)*.372;rot.z*=.461
      if(mineral!==undefined){rot.z=roll;c.splice(0,3,...rgb(mineral))}
    }
    matrix.compose(d.set(x,y,z),q.setFromEuler(rot),s.set(w,h,depth*(base?r(.982,1.02):r(.93,1.082))))
    if(density!==1||slump!==0){
      const e=matrix.elements
      for(let i=0;i<12;i+=4)e[i+1]=e[i+1]/density-(e[i]*cos(angle)-e[i+2]*sin(angle))*slump
    }
    pile[j].push([matrix.clone(),c])
  }
  for(const {x,y,z,s,h,warm,mineral} of world.grains){
    if(mineral){
      place(x,y,z,s,h,true,1.04,s,PI/2,true,true,1,0,.386*sin(x*33+z*21),mineral)
      continue
    }
    const pale=warm&&(x< -8.372&&z>-3.55&&z<2.44||x< -4.28&&x> -7.58&&z< -6.197||x>13.62&&z< -4.991)
    const beach=x< -10.296&&x> -13.98&&z> -2.707&&z< -.234
    const surfaceWarm=beach||(warm&&!(x<-13.98&&z<-2.343&&sin(44.97*x+22.351*z)<.561))
    place(x,y,z,s,h,surfaceWarm,pale?1.219:1.14,s,null,false,pale||beach)
  }
  const scoria=rocks.filter(s=>s.scoria&&!s.cap)
  for(let side=0;side<4;side++)for(const {x,y,z,w,h,d,warm,angle,base,sand,density,slump,roll,mineral} of exposedGrains(side)){
    if(side===3&&z>-.24&&z<1.763&&divider.some(v=>(v.z-z)**2+(v.y-y)**2<(.125+h*.726)**2))continue
    let fit=1
    if((side===0||side===1)&&y>1.362)for(const b of scoria){
      const u=(x-b.p.x)/(b.r.x+.513*w),v=(y-b.p.y)/(b.r.y+.48*h),t=(z-b.p.z)/(b.r.z+.519*d)
      const q=u*u+v*v+t*t
      fit=min(fit,q<.629?0:.672+.328*smooth(.629,1.128,q))
    }
    if(fit===0)continue
    place(x,y,z,w*fit,h*fit,warm,base?.977:(warm?.769+.407*y/terrain(x,z):.78+.216*y/terrain(x,z)),d*fit,angle,base,sand,density,slump,roll,mineral)
  }
  // Small iron-stained and red fragments settle into the crevices
  // of the larger pieces. Use the same curved wall coordinate in
  // both directions and leave the face of the parent stone bare.
  const chips=rng(32655)
  for(const rock of scoria){
    const {p,r:q}=rock,side=p.x>14.45&&p.z<6.92
    for(let j=0;j<9;j++){
      const az=j*.698+chips(-.213,.176)
      const span=chips(.85,1.418)
      const u=(side?p.z:p.x)+(side?q.z:q.x)*cos(az)*span
      const y=p.y+q.y*sin(az)*span
      const size=chips(.051,.119),depth=chips(.072,.146)
      const x=side?15-depth:u,z=side?u:10-depth
      if(y+size>terrain(x,z)+.007||x>14.93||z>9.931)continue
      if(scoria.some(b=>{
        const a=(x-b.p.x)/(b.r.x+.49*size),d=(y-b.p.y)/(b.r.y+.42*size),c=(z-b.p.z)/(b.r.z+.49*size)
        return a*a+c*c+d*d<.871
      }))continue
      const sand=chips()<(side?.237:.286)
      place(x,y,z,size*chips(1,1.47),size*chips(.81,1.1),true,side?.993:1.019,min(depth,size*1.04),side?PI/2:0,false,sand)
    }
  }
  return pile.map((stones,i)=>{
    const g=pebbleSurface(r(0,PI),i<4?1.002:i>=9?.938:i>=6?r(.638,.804):i===4?.697:.773,new THREE.Euler())
    const data=g.attributes.pigment.array
    for(let j=3;j<data.length;j+=4)data[j]=i<4?M.clay:i<6||i===10?M.quartz:i<9?M.lava:M.clay
    const obj=new THREE.InstancedMesh(g,mat,stones.length)
    obj.name='Bed '+i
    stones.forEach(([transform,c],k)=>{
      obj.setMatrixAt(k,transform)
      obj.setColorAt(k,new THREE.Color(c[0]/255,c[1]/255,c[2]/255))
    })
    scene.add(obj)
    return obj
  })
}
export function tankGeometry(secondary){
  const landscape=secondary?new Secondary():new Shape(),clear=new Shape(),sides=new Shape(),rim=new Shape()
  landscape.kind=M.clay
  landscape.patch(118,78,(u,v)=>{
    const x=(2*u-1)*(X-.212),z=(1-2*v)*(Z-.212)
    landscape.point(vec(x,terrain(x,z)-.088,z),[44,34,21])
  })
  sides.kind=M.clay
  for(const s of [-1,1]){
    sides.patch(118,1,(u,v)=>{
      const x=(2*u-1)*(X-.212),z=s*(Z-.212)
      sides.point(vec(x,v*(terrain(x,z)-.088),z),[35,26,20])
    })
    sides.patch(78,1,(u,v)=>{
      const x=s*(X-.212),z=(2*u-1)*(Z-.212)
      sides.point(vec(x,v*(terrain(x,z)-.088),z),[33,24,18])
    })
  }
  shelter(landscape)
  const foam=new Shape(M.foam)
  filter(landscape,clear,foam)
  hardware(clear,rim)
  return [landscape.finish(),foam.finish(),sides.finish(),clear.finish(),rim.finish()]
}
export function buildTank(scene,world,fx,shapes=null){
  const [decor,padding,side,window,rim]=shapes||tankGeometry(fx.secondary)
  mesh(scene,decor,fx.solid).name='Hardscape'
  const foam=mesh(scene,padding,fx.solid)
  foam.name='Filter foam'
  foam.layers.enable(1)
  foam.userData.shadowRefresh='foam'
  mesh(scene,side,fx.solid).name='Soil edge'
  const acrylic=mesh(scene,window,fx.clear)
  acrylic.renderOrder=6
  acrylic.name='Acrylic surfaces'
  mesh(scene,rim,fx.solid).name='Glass bevels'
  grainBeds(scene,world,fx.aggregate)
  return [decor,padding]
}
