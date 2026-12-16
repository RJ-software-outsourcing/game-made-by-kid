import {vec,spline,sin,cos,max,min,abs,sat,smooth,sqrt,mix} from './core.js'
import {trace} from './optics.js'

// These measured points trace the shelf, plinth and re-entrant opening
// separately. There is a passage through the black ceramic, open at the foot.
export const profilePixels=[
 [40,718],[51,709],[89,714],[126,721],[157,721],[182,729],[219,736],[268,729],[306,736],[339,738],[354,731],[387,727],[414,729],[460,726],[490,731],[527,718],[539,705],
 [516,692],[491,673],[466,640],[425,603],[363,570],[331,539],[319,503],[334,473],[380,440],[391,432],
 [399,459],[414,476],[476,495],[513,499],[550,507],[585,498],[598,502],[607,514],[638,516],[665,532],[692,542],[711,562],[754,577],[785,579],[819,592],[842,613],[851,642],[871,682],[915,708],[924,718],[928,751],[948,786],[944,820],
 [919,823],[888,810],[853,803],[821,797],[769,790],[714,779],[683,757],
 [680,722],[693,687],[703,652],[699,620],[692,607],[679,598],[670,586],[657,576],[646,571],[638,573],[628,572],[615,574],[603,573],[597,571],[586,576],[565,594],[549,620],[543,645],[552,673],[575,700],[591,728],[616,764],[659,797],[666,818],
 [594,825],[480,836],[352,837],[255,837],[177,830],[151,822],[137,789],[119,754],[99,735],[83,725],[55,724]
]
// Two hand-rolled beads follow the planting shelves. Build these
// centre lines separately so light picks up the rolled edge and animals
// have actual purchase along the wavy surface.
export const beads=[[[40,718],[539,705],.057],[[380,440],[915,708],.083]].map(([start,end,r])=>{
  const index=([u,v])=>profilePixels.findIndex(p=>p[0]===u&&p[1]===v)
  const points=profilePixels.slice(index(start),index(end)+1).map(([u,v])=>trace(0,u,v+r*39,9.031))
  const line=spline(points,84)
  return line.map((p,j)=>{
    const t=j/84
    p.z+=.058*sin(p.x*2.27+p.y*.69)+.032*sin(p.y*3.32-.69*p.x)
    if(r>.07)p.z+=.306*smooth(-6.477,-7.583,p.x)
    return {p,r:r*(.936+.057*cos(p.x*4.844)+.054*sin(t*42))*smooth(0,.052,t)*smooth(1,.956,t)+.0091}
  })
})
export const caveZ=5.19,caveDepth=4.15
export const outline=spline(profilePixels.map(([u,v])=>trace(0,u,v,8.98)),336,true)
// A 2D signed distance grid is shared by contact queries and the mesher.
// Compute each edge only in a narrow band, then flood the scanline spans.
const scale=40,nx=841,ny=445,startX=-16,startY=1.2
const sdf=new Float32Array(nx*ny).fill(4)
const columns=new Float32Array(nx).fill(-1)
function measure(){
  for(let j=0;j<ny;j++){
    const y=startY+j/scale,roots=[]
    for(let i=1;i<outline.length;i++){
      const a=outline[i-1],b=outline[i]
      const u=b.x-a.x,v=b.y-a.y
      if((a.y>y)!==(b.y>y))roots.push(a.x+(y-a.y)*u/v)
      if(y<min(a.y,b.y)-2||y>max(a.y,b.y)+2)continue
      const k0=max(0,Math.floor((min(a.x,b.x)-2-startX)*scale))
      const k1=min(nx-1,Math.ceil((max(a.x,b.x)+2-startX)*scale))
      for(let k=k0;k<=k1;k++){
        const x=startX+k/scale,dx=x-a.x,dy=y-a.y
        const t=sat((dx*u+dy*v)/(u*u+v*v+.00000001))
        const ex=dx-t*u,ey=dy-t*v
        const index=j*nx+k
        sdf[index]=min(sdf[index],ex*ex+ey*ey)
      }
    }
    roots.sort((a,b)=>a-b)
    let next=0
    for(let i=0;i<nx;i++){
      const index=i+j*nx
      if(startX+i/scale>=roots[next])next++
      const inside=(next%2===1)
      sdf[index]=sqrt(sdf[index])*(inside?-1:1)
      if(inside)columns[i]=y
    }
  }
}
measure()
function section(x,y){
  const u=sat((x-startX)*scale,0,nx-1.0001),v=sat((y-startY)*scale,0,ny-1.0001)
  const a=u|0,b=v|0,i=a+nx*b
  return mix(mix(sdf[i],sdf[i+1],u-a),mix(sdf[i+nx],sdf[i+nx+1],u-a),v-b)
}
// Outer edge of the lower planting shelf, measured from the short
// side. It rises a little where it meets the front pane and ends in a
// rounded flat under the two pale grains.
export function trayTop(z){
  const first=.502*smooth(3.83,2.317,z)
  const middle=.263*smooth(4.003,6.861,z)
  const last=.198*smooth(7.881,9.691,z)
  return 4.923+first+middle+last+.031*sin(z*2.911)+.027*cos(z*4.67)
}
export function traySurface(x,z){
  // The two raised pockets settle into the edge just behind the bead.
  const rolled=smooth(2.375,3.468,z)*smooth(8.669,7.717,z)
  const pitch=(.331*smooth(-14.847,-14.224,x)-.043)*smooth(-13.126,-14.098,x)
  return trayTop(z)+rolled*pitch+.083*smooth(-14.739,-13.617,x)+.164*
    smooth(-14.881,-14.476,x)*smooth(-13.807,-14.396,x)*smooth(8.195,8.827,z)
}
function trayDistance(x,y,z){
  const left=-14.931+.566*smooth(3.29,2.393,z)+.187*smooth(8.911,9.747,z)
  const right=-12.773-1.313*smooth(8.442,9.685,z)
  const front=9.749-.217*(x+14.338)**2
  const rear=2.352+.412*(x+13.999)**2
  const h=traySurface(x,z)
  const f=.072
  const a=max(left-x,x-right)+f,b=max(y-h,h-.199-y)+f,c=max(z-front,rear-z)+f
  return min(0,max(a,b,c))+sqrt(max(0,a)**2+max(0,b)**2+max(0,c)**2)-f
}
function sink(x,z){
  const back=smooth(8.3,1.48,z)
  const left=smooth(-6.3,-11.5,x)
  const lip=.298*smooth(-13.42,-14.812,x)*smooth(3.12,4.07,z)*smooth(8.83,7.721,z)
  const drop=.216*smooth(-13.135,-14.67,x)*smooth(3.65,6.33,z)*smooth(8.92,8.243,z)
  return lip*.461+drop*.192+back*(.12+left*.71+1.73*smooth(-5.61,-8.84,x)*smooth(5.44,.92,z))+.049*sin(z*3.4+x*.71)+.041*sin(z*2.15-x*1.4)
}
// The left flank rises behind the public face of the shelf. Its height
// profile is measured looking through the short pane, across the planting.
function crest(x,z){
  const sweep=1.123+.248*smooth(4.82,6.26,z)-.381*smooth(6.451,7.972,z)
  const clip=.711*smooth(-7.559,-8.662,x)*smooth(5.792,7.413,z)*smooth(8.893,8.171,z)
  return sweep*(1.-clip)*smooth(-9.612,-7.955,x)*smooth(-5.14,-7.64,x)*smooth(1.41,4.27,z)*smooth(8.978,7.774,z)
}
// Tapered flared wall at the back of the raised bed. Its cross
// section rounds off on both short sides where it merges with the roof.
function shoulderHeight(z){
  return 12.848-3.872*Math.exp(-.571*(z-.883))+
    .069*Math.exp(-3.51*(z-1.466)**2)+.023*sin(3.629*z+.58)
    -.103*Math.exp(-.81*(z-5.183)**2)
    -.429*smooth(1.192,2.037,z)*smooth(4.829,3.247,z)
    -.624*smooth(5.861,8.401,z)
}
function shoulderX(z){return -8.174+.151*sin(1.288*z)}
function shoulderRadius(z){return .981-.437*smooth(3.28,5.891,z)+.043*cos(4.11*z)}
// An inverted U in the short side of the planter. The raised bead
// continues down the left flank, protecting the first row of shoots.
function undercut(x,y,z){
  if(x< -9.98||x> -8.517||z<.29||z>2.83||y>10.643||y<7.468)return Infinity
  const depth=x+9.358-.131*(9.741-y)
  const u=(z-1.438)+.122*max(0,9.316-y)
  const arch=Math.hypot(u,max(0,y-9.302))-.445
  const side=max(8.162-y,abs(arch))-.096
  const w=abs(depth)-.117
  return min(0,max(side,w))+sqrt(max(0,side)**2+max(0,w)**2)-.076
}
function shoulderDistance(x,y,z){
  if(x< -9.96||x> -6.24||z<.121||z>9.284||y<7.062)return Infinity
  const h=shoulderHeight(z)
  const a=abs(x-shoulderX(z))-shoulderRadius(z)+.472
  const b=max(y-h,max(8.137,h-2.641)-y)+.472
  const c=max(.762-z,z-8.642)+.472
  return min(0,max(a,b,c))+sqrt(max(0,a)**2+max(0,b)**2+max(0,c)**2)-.472
}
function twist(z,x){ return .95*smooth(8.5,.88,z)*smooth(-9.73,-5.24,x)+.049*sin(2.2*z)}
// The outer return of the arch has a rounded toe. Its axis leans into
// the slope, so a section at the top is set back from its broad heel.
const toeX=.832,toeY=5.962,toeZ=7.971,toeRx=1.364,toeRy=2.291,toeRz=1.042,toeTilt=.559
function toeHeight(x,z){
  const dx=x-toeX,dz=(z-toeZ)/toeRz
  if(abs(dz)>1||abs(dx)>3.1)return -Infinity
  const a=toeTilt**2+toeRx**2/toeRy**2,b=toeTilt*dx,c=dx*dx-toeRx**2*(1-dz*dz)
  const d=b*b-a*c
  return d<0?-Infinity:toeY+(-b+sqrt(d))/a
}
export function archRoof(x,z=caveZ){
  const u=sat((x+twist(z,x)-startX)*scale,0,nx-1.001),i=u|0
  const y=mix(columns[i],columns[i+1],u-i)
  const h=crest(x,z)
  let v=y
  for(let j=0;j<6;j++)v=y+h*smooth(5.23,9.53,v)
  const roof=v-sink(x,z)
  if(x< -12.8&&z>2.263&&z<9.758){
    const h=traySurface(x,z)
    if(trayDistance(x,h-.103,z)<0)return x< -14.127?h:max(h,roof)
  }
  if(z>.762&&z<8.642&&x< -6.728&&x> -9.552){
    const dx=max(0,abs(x-shoulderX(z))-shoulderRadius(z)+.472)
    const dz=max(0,1.234-z,z-8.17)
    const r=.472**2-dx*dx-dz*dz
    if(r>0)return max(roof,shoulderHeight(z)-.472+sqrt(r))
  }
  return max(roof,toeHeight(x,z))
}
// A thin return at the pointed end of the planting channel, glazed
// on both sides. Its rim turns out over the planting surface.
function curl(x,y,z){
  const u=x+7.735
  if(z<6.6||abs(u)>2.01||y<7.998||y>13.652)return Infinity
  const t=smooth(8.277,9.529,z),v=smooth(9.713,11.518,y)
  const h=11.981-.14*smooth(8.193,8.92,z)+.036*sin(z*6.714)
  const a=abs(u-.019*(1-t)+.041*sin(y*3.19)-.358*(1-v)-.024*t-.085*smooth(11.183,12.238,y))-.056
  const b=max(9.922+.012*t-y,y-h+.043)
  const c=max(8.091-z,z-8.837-.254*(1.-v))
  return min(0,max(a,b,c))+sqrt(max(0,a)**2+max(0,b)**2+max(0,c)**2)-.059
}
export function clayDistance(x,y,z){
  // The near edge droops between the two small high points of the cut.
  const sag=z>5.4&&y>7.27&&y<8.94&&x> -3.937&&x< -1.011?
    smooth(5.4,8.042,z)*smooth(7.27,7.843,y)*smooth(8.94,8.657,y)*
    smooth(-3.937,-3.182,x)*smooth(-1.011,-1.777,x)*(.049+.039*smooth(-2.796,-2.088,x)):0
  const v=y+sink(x,z)+sag
  let d=section(x+twist(z,x),v-crest(x,z)*smooth(5.23,9.53,v))
  // The throat is wider at the rear. Carry the cut of the front
  // opening through the bent slab at a continuous, flared section.
  // Fade into the stock below the lip so the thin tray keeps its edge.
  if(x> -6.64&&x<-.88&&y<8.78&&y>2.911){
    const run=max(0,8.952-z),flare=1+.01654*run
    const u=(x+.0646*run)/flare,v=(y+sag+.2018*run)/flare
    const shoulder=4.982-.76*smooth(6.234,5.123,v)-.844*smooth(5.39,4.071,v)
    const groove=min(v-4.228,8.694-v,-1.162-u,u+shoulder)
    if(groove>-.42){
      const offset=-.014+.042*smooth(8.661,5.441,z)
      const hollow=min(groove,section(u,v)*flare-offset)
      d=max(d,hollow)
    }
  }
  if(x<-12.1&&z>2.8){
    // A rolled undercut on the left-hand ledge. The section merges
    // with the front outline before the final centimetre of the tray.
    const taper=smooth(2.93,5.72,z)*smooth(8.89,7.71,z)
    const a=abs(x+13.421)-1.299+.043*sin(3*z)
    const round=smooth(-13.461,-14.793,x)
    const b=abs(v-5.287+(.28-.251*round)*taper)-.166-(.392-.289*round)*taper
    const edge=min(0,max(a,b))+sqrt(max(0,a)**2+max(0,b)**2)-.054
    d=min(d,max(edge,2.94-z,z-8.661))
  }
  // Soft, irregular lips. The wall bows back from the rim at the opening.
  const rear=1.04+smooth(-7,-10.5,x)*1.31+.099*sin(1.52*x+.73*y)
  // Convex heel below the drooping end. It swells towards the front
  // pane below the lip and tapers back into the arch above the opening.
  const heel=smooth(-4.22,-1.697,x)*smooth(3.291,.793,x)
    *smooth(3.492,6.822,y)*smooth(9.614,7.749,y)*smooth(.014,.311,-d)
  const base=8.97-.32*smooth(.05,1.5,-d)+.103*sin(2.3*x+.63*y)+.057*sin(3.4*y-.92*x)
  // The outer shoulder below the moss rolls towards the long pane.
  // Retain the gap between the toe and the inside face of the glass.
  const belly=.532*smooth(1.216,2.265,x)*smooth(8.869,7.731,y)*smooth(4.702,6.545,y)
  const face=mix(base,9.012-.029*(x+.684)**2-.023*(y-6.981)**2,heel)+belly
  const fillet=.064
  const a=max(d,-14.877-x)+fillet,b=max(rear-z,z-face)+fillet
  const corner=min(0,max(a,b))+sqrt(max(0,a)**2+max(0,b)**2)
  let body=corner-fillet
  if(x< -11.91&&z>1.23){
    // The sheet is undercut so the plate has a thin, clean rim.
    // Round off the hidden heel below the rim. Leave shoulder room for
    // an explorer walking either way along the narrow sand channel.
    const bevel=.354*smooth(5.683,3.17,z)*smooth(5.031,4.363,y)
    const clip=bevel-14.127-x
    const roll=max(0,.218-abs(body-clip))
    body=max(body,clip)+roll*roll/.872
    body=min(body,trayDistance(x,y,z))
  }
  if(x> -2.55&&x<4.4&&y<9.562&&z>6.11){
    const dy=y-toeY
    const q=(x-toeX+toeTilt*dy)/toeRx
    const toe=(sqrt(q*q+(dy/toeRy)**2+((z-toeZ)/toeRz)**2)-1)*1.069
    const a=max(0,.176-abs(body-toe))
    body=min(body,toe)-a*a/(4*.176)
  }
  const lift=min(shoulderDistance(x,y,z),undercut(x,y,z))
  if(lift<.612){
    const overlap=max(0,.412-abs(lift-body))
    body=min(body,lift)-overlap*overlap/(4*.412)
  }
  // Beneath the planting tray, the rolled shoulder turns inward into a
  // retaining wall. The lip is thin while the buried foot takes the load.
  if(x< -10.83&&z<5.048&&y<7.793){
    const back=smooth(3.521,.822,z)
    const edge=-12.629-.486*back+.147*sin(1.66*z+.489*y)
    const span=.168+.116*smooth(3.51,2.033,y)
    const top=5.09+.764*back+.104*cos(z*4.97)
    const u=abs(x-edge)-span+.071
    const v=max(1.763-y,y-top)+.071
    const w=max(.862+.187*smooth(2.167,5.55,y)-z,z-3.798)+.071
    const wall=min(0,max(u,v,w))+sqrt(max(0,u)**2+max(0,v)**2+max(0,w)**2)-.071
    const weld=max(0,.111-abs(body-wall))
    body=min(body,wall)-weld*weld/.444
  }
  return min(body,curl(x,y,z))
}

// Hidden among the roots is a second, small, breeding tube with a curved ceramic end stop.
// The base sinks into the bed. It is not the large arch seen from the front.
export const den=vec(-6.15,6.006,-5.59)
export function denDistance(x,y,z){
  const r=sqrt((x-den.x)**2+(y-den.y)**2)
  const a=min(abs(r-1.119)-.109,max(r-1.185,den.z+1.59-z+.061*r*r)),b=abs(z-den.z)-1.79
  const wall=min(0,max(a,b))+sqrt(max(0,a)**2+max(0,b)**2)-.056
  // The rounded lip is part of the shell and the contact surface.
  const ring=sqrt((r-1.173)**2+(z-den.z+1.756)**2)-.122
  const fillet=max(.043-abs(wall-ring),0)
  return min(wall,ring)-fillet*fillet/.172
}
export function caveGradient(field,p,n){
  const {x,y,z}=p,h=.019
  n.set(field(x+h,y,z)-field(x-h,y,z),
        field(x,y+h,z)-field(x,y-h,z),
        field(x,y,z+h)-field(x,y,z-h))
  if(n.lengthSq()<1e-10)n.set(0,0,z<caveZ?-1:1)
  return n.normalize()
}
