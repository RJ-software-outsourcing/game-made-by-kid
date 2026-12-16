import * as THREE from '../vendor/three.module.js'
export { THREE }
export const vec = (x=0,y=0,z=0) => new THREE.Vector3(x,y,z)
export const {sin,cos,PI,sqrt,abs,min,max,exp,hypot} = Math
export const cmPerUnit=1.5
export const TAU = 2*PI
export const up = vec(0,1,0)
export const sat = (n,low=0,high=1) => min(high,max(low,n))
export const mix = (a,b,t) => a+(b-a)*t
export function smooth(a,b,n){
  const t=sat((n-a)/(b-a))
  return t*t*(3-2*t)
}
export const damp = (a,b,rate,dt) => mix(a,b,1-exp(-rate*dt))
export const turn = (a,b,rate,dt) => a + Math.atan2(sin(b-a),cos(b-a))*(1-exp(-rate*dt))
export function rng(seed) {
  function r(a=0,b=1) {
    let x=seed+=0x6d2b79f5
    x=Math.imul(x^(x>>>15),x|1)
    x^=x+Math.imul(x^(x>>>7),x|61)
    return mix(a,b,((x^(x>>>14))>>>0)/4294967296)
  }
  r.pick = arr => arr[Math.floor(r(0,arr.length))]
  r.sign = () => r()<.5?-1:1
  return r
}
export const tint = (a,w) => [a[0]*w,a[1]*w,a[2]*w]
export const blend = (a,b,t) => a.map((v,i)=>mix(v,b[i],t))
export const rgb = hex => [(hex>>16)&255,(hex>>8)&255,hex&255]
export const X=15, Z=10, TOP=19.42
export const pumps=[4.35,10.75], filterZ=-7.27, foamR=2.25
export const outlet=vec(7.55,TOP-.24,filterZ)
export const basket=vec(12.42,4.055,7.24)
export const stations=[
  {name:'Front',theta:0,width:30},
  {name:'Left',theta:-PI/2,width:20},
  {name:'Right',theta:PI/2,width:20},
  {name:'Back',theta:PI,width:30},
]
export const materials={
  clay:1, quartz:2, root:3, ceramic:4, foam:5, pipe:6, glass:7, leaf:8, frond:9,
  moss:10, pearl:11, nylon:12, rubber:13, metal:14, face:15, led:16,
  shell:17, eye:18, filament:19, fan:20, flesh:21, amano:22, blade:24, lava:25, skin:26, headlight:27, gauge:28, thallus:29, seam:30, polished:31, amber:32, muscle:33, channel:34
}
// A height survey of the four exposed sections. Row 0 is the back glass.
// The corner slopes, the hidden rise behind the arch and the pebble beach
// must remain continuous when approaching from inside the tank.
const heights = [
  [6.16,6.06,5.45,3.82,3.22,2.78,2.34,2.15,2.03,1.98,2.01,1.81,1.64],
  [6.31,5.82,5.34,4.43,3.62,3.29,3.01,2.31,2.05,2.12,2.18,2.11,2.28],
  [5.80,5.76,5.02,4.51,4.97,5.44,4.23,2.97,2.47,2.28,2.44,2.71,2.84],
  [5.06,4.99,5.25,5.87,6.49,6.62,5.44,4.02,3.5,3.3,3.2,3.67,3.69],
  [3.05,3.18,4.22,4.91,5.64,5.78,4.68,4.42,4.18,4.13,4.16,4.24,4.18],
  [2.03,2.12,3.25,3.67,3.97,4.05,3.85,4.15,4.71,4.73,4.67,4.66,4.39],
  [1.38,1.61,2.94,3.55,3.71,3.77,3.73,4.24,4.98,4.99,4.91,4.92,4.53],
  [1.22,1.21,2.45,3.31,3.28,3.68,3.91,4.62,5.13,5.11,4.91,4.96,4.79],
  [1.23,1.41,2.62,2.96,2.91,3.43,3.81,4.03,4.82,4.67,4.54,4.52,4.41]
]
function interpolate(a,b,c,d,x){
  return b+.5*x*(c-a+x*((2*a-5*b+4*c-d)+x*(3*(b-c)-a+d)))
}
function row(z,i,x){
  const r=heights[z]
  return interpolate(r[max(0,i-1)],r[i],r[min(12,i+1)],r[min(12,i+2)],x)
}
export function terrain(x,z,surface=true){
  const u=sat((x+15)*.4,0,12),v=sat((z+10)*.4,0,8)
  const a=u|0,b=v|0,w=u-a
  const h=interpolate(row(max(0,b-1),a,w),row(b,a,w),row(min(8,b+1),a,w),
    row(min(8,b+2),a,w),v-b)
  // The gravel falls away at the near end of the right pane. A retaining
  // mound behind it rises around the back of the sponge filter.
  const fall=(.88+1.22*smooth(9.8,13.96,x)*smooth(9.76,7.48,z))*smooth(3.13,9.93,x)*smooth(1.42,4.05,z)
  // A shallow apron lies between the high river stones and the glass.
  // Continue it to the front corner below the last rib of the lattice.
  const shore=1.84+.098*(10-z)+.084*sin(1.62*z)-.14*smooth(-9,-10,z)
  const shelf=smooth(10.73,13.43,x)*smooth(4.65,-1,z)*smooth(-6.65,-3.21,z)
  const rimRight=smooth(13.78,14.95,x)
  const bank=mix(h-fall, 3.02-.117*z,shelf*.895)
  const scarp=mix(bank,shore,rimRight)+.72*exp(-4.3*(x-14.54)**2-2.4*(z-9.59)**2)
  const footing=z>8.673&&x>8.98
    ?.261*exp(-2.3*(x-10.778)**2-5.11*(z-9.641)**2)+.154*exp(-4.616*(x-14.56)**2-7.621*(z-9.68)**2):0
  const ridge=x>8.37&&x<12.46&&z>1.142&&z<6.403
    ?1.694*exp(-1.726*(x-10.53)**2-.446*(z-3.848)**2)*smooth(1.142,2.338,z)*smooth(6.403,5.629,z):0
  const den=.915*exp(-.59*(x+6.23)**2-.37*(z+7.04)**2)
    -.179*exp(-1.57*(x+6.21)**2-.849*(z+7.36)**2)
    +.281*exp(-.78*(x+6.69)**2-1.41*(z+8.92)**2)
    +.183*exp(-1.137*(x+5.903)**2-2.021*(z+7.484)**2)
    +.749*exp(-2.644*(x+5.053)**2-1.767*(z+7.537)**2)
    +.287*exp(-2.183*(x+7.226)**2-1.912*(z+7.494)**2)
  // A bend in the exposed sand channel runs under the left fork.
  // It slopes away from the foot of the spawn tube towards the short wall.
  const bend=x<-5.93&&x>-14.71&&z>-5.184&&z<1.482?
    smooth(-5.93,-9.48,x)*smooth(-14.71,-12.12,x)*smooth(-5.184,-3.467,z)*smooth(1.482,-.853,z)*
     (3.846*exp(-.178*(x+11.473)**2-.346*(z+1.517)**2)+.139*exp(-.991*(z+1.484)**2)):0
  const hollow=x< -3.61&&z< -4.15?
    -.638*exp(-1.31*(x+6.33)**2-1.384*(z+5.763)**2)
    +.483*exp(-1.13*(x+6.17)**2-2.87*(z+7.689)**2)
    +.245*exp(-1.016*(x+6.121)**2-4.276*(z+7.472)**2):0
  const rim=.118*smooth(3.69,6.1,x)*smooth(8.7,9.7,z)-.81*exp(-1.18*(x-2.41)**2-.83*(z-9.07)**2)
  // The exposed left bank slopes earlier at the glass than it does
  // under the stands of feathered plants. Keep that depth behind the slope.
  const left=smooth(-12.12,-14.94,x)*(.26*smooth(-6.,-9.,z)
    -1.51*exp(-.184*(z+2.64)**2)-.38*exp(-.9*(z+1.29)**2)
    +.33*smooth(.7,4.12,z)-.412*exp(-.253*(z-.33)**2)+.113*exp(-1.41*(z-7.84)**2)-.12*exp(-1.27*(z+4.5)**2))
  const right=smooth(13.83,14.98,x)*(.16*smooth(4.36,.74,z)
     +.247*exp(-.961*(z-7.39)**2)-.143*exp(-1.138*(z-4.52)**2)+.18*exp(-.89*(z+.744)**2)
     -.127*exp(-.175*(z+4.36)**2)-.089*exp(-.83*(z+9.21)**2))
  const apron=(.64*exp(-.38*(x-3.65)**2)-.52*exp(-.29*(x-12.45)**2))*smooth(8.83,9.92,z)
  // The ceramic pier supports the taller bed behind it. Along the
  // front glass a shallow trough leaves the curved foot exposed.
  let trough=0
  if(z>8.47&&x>-4.06&&x<6.74){
    const near=smooth(8.47,9.28,z)
    const hollow=.411*exp(-.89*(x+1.26)**2)+.246*exp(-.53*(x-.41)**2)
    const cliff=smooth(2.04,3.58,x)*(1-smooth(3.5,4.06,x))
    const shoulder=.194*exp(-1.52*(x-4.66)**2)
    trough=near*(shoulder-hollow-.215*smooth(.04,1.81,x)*(1-smooth(3.11,3.97,x))
      -(1.036+.33*smooth(9.37,9.82,z))*cliff)
  }
  // The front bank rises beneath both feet of the bridge. Its lower
  // left corner has a patch of open sand where an animal can browse.
  const lip=z>7.92
    ? smooth(7.92,8.913,z)*(
       .427*exp(-.934*(x+11.231)**2)*smooth(10.156,8.968,z)*smooth(-10.413,-11.121,x)
       -.438*smooth(-10.979,-12.771,x)*smooth(8.911,9.788,z)
       -.244*exp(-.466*(x+7.214)**2)*smooth(-9.498,-8.327,x)+.154*exp(-1.837*(x+2.861)**2)
       +.526*exp(-.751*(x-.163)**2)+.246*exp(-1.38*(x-1.697)**2))
    :0
  // The exposed outer course drops away before the rooted stand.
  // Rounding it toward the rear keeps the high corner intact.
  let sill=0
  if(surface&&x < -13.21){
    const face=smooth(-13.21,-14.761,x)
    if(z< -2.31){
      const fall=smooth(-9.63,-6.895,z)*smooth(-4.075,-5.878,z)
      sill-=face*(.594*fall+(.194*exp(-.622*(z+6.417)**2)+.032)*smooth(-2.31,-4.31,z)+.034*smooth(-7.971,-9.421,z))
    }else if(z>.803){
      const low=.116*smooth(1.792,4.021,z)+.066*smooth(7.814,9.233,z)
      sill-=smooth(-14.049,-14.957,x)*low
      sill+=.261*exp(-1.291*(z-2.197)**2-3.24*(x+14.124)**2)*smooth(.803,1.246,z)
    }
  }
  // The fine sand is retained behind the divider. The ridge just
  // inside the glass hides the very lowest stems on its far slope.
  if(surface&&x< -13.266&&z> -4.721&&z<3.94){
    const shoulder=.084*exp(-2.46*(z+3.421)**2)*smooth(-13.31,-14.367,x)
    const pocket=.819*exp(-1.364*(z+.864)**2)+.278*exp(-3.166*(z+.133)**2)
    const crest=.161*exp(-1.918*(z-1.754)**2)
    sill+=smooth(-13.266,-13.694,x)*smooth(-4.721,-4.192,z)*smooth(3.94,2.895,z)*(shoulder+
      smooth(-14.178,-14.583,x)*(pocket*exp(-4.396*(x+14.571)**2)+crest*exp(-5.184*(x+14.543)**2)))
  }
  // A shoulder between the chalk bed and the lava boulder, with a
  // receding slope facing the small end of the tank.
  if(surface&&x>9.573&&x<11.984&&z>3.017&&z<5.958){
    const outer=smooth(9.573,10.123,x)*smooth(11.984,11.347,x)
    const width=smooth(3.017,3.697,z)*smooth(5.958,5.253,z)
    sill+=outer*width*(.923*exp(-3.177*(x-10.573)**2-2.111*(z-5.133)**2)
      +.536*exp(-4.11*(x-10.988)**2-1.077*(z-4.67)**2))
  }
  // A taller, narrow shoulder follows the rear pane. At the filter
  // its upper grains meet the foot of the horizontal return pipe.
  if(surface&&x< -10.49&&z< -3.911){
    const edge=smooth(-14.91,-13.833,x)*smooth(-10.49,-12.312,x)
    const dip=.302+.086*exp(-.42*(z+5.82)**2)
    sill-=dip*edge*smooth(-9.84,-9.181,z)*smooth(-3.911,-5.173,z)
  }
  if(surface&&z< -7.886){
    const high=smooth(-7.886,-9.834,z)
    const foot=smooth(-2.176,1.184,x)
    const ramp=.327*smooth(-4.463,-6.126,x)*smooth(-11.364,-8.714,x)
    const rim=smooth(-9.17,-11.886,x)*smooth(-15.02,-13.671,x)
    const crown=.279*exp(-.723*(x+13.247)**2)+.188*exp(-1.681*(x+11.486)**2)
    const notch=.429*exp(-1.219*(x+8.108)**2)+.237*exp(-5.219*(x+7.673)**2)
    sill+=high*(.054+.266*foot+ramp+.229*rim+crown+.166*exp(-.981*(x-12.47)**2)-notch*smooth(-8.645,-9.479,z))
  }
  return scarp + footing + ridge + den + bend + hollow + rim + left + right + apron + trough + lip + sill +.093*sin(.92*x+.57*z)*sin(1.28*z)+.058*sin(1.74*x)*sin(1.89*z)
    +.035*sin(3.32*x+.92*z)*cos(3.45*z-.75*x)
}
export function flow(p,t,out,current) {
  const dz=p.z-outlet.z
  const wake=exp(-.46*(p.x-outlet.x)**2-.56*(p.y-outlet.y+.21)**2-.235*abs(dz))*smooth(-.83,.054,dz)
  const swirl=sin(1.2*t+.6*p.z-.3*p.y)
  out.set(.075*swirl+.28*sin(p.z*2+t)*wake,.055*cos(p.x+t)-wake*.29,.055*cos(p.x*.54+t*.9)+wake*1.93)
  for(const cx of pumps) {
    const dx=cx-p.x,dz=filterZ-p.z
    const suction=.12*exp(-.4*(hypot(dx,dz)-foamR)**2-.045*(p.y-9)**2)
    out.x+=dx*suction
    out.z+=dz*suction
  }
  return current?current.sample(p,out):out
}
export const toVectors = points => points.map(p=>p.isVector3?p:vec(...p))
export const spline = (points,n,closed=false) => new THREE.CatmullRomCurve3(toVectors(points),closed).getPoints(n)
export const group = (parent,x=0,y=0,z=0) => {
  const object=new THREE.Group()
  object.position.set(x,y,z)
  parent?.add(object)
  return object
}
export const mesh = (parent,geometry,material) => {
  const object = new THREE.Mesh(geometry,material)
  parent?.add(object)
  return object
}
