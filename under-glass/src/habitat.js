import {RodCache} from './rod-cache.js'
import {THREE,vec,up,TAU,PI,sin,cos,hypot,max,min,abs,sqrt,sat,mix,exp,smooth,rng,spline,terrain,X,Z,TOP,pumps,foamR,filterZ,basket} from './core.js'

import {beads,clayDistance,denDistance,caveGradient,caveZ,caveDepth,archRoof} from './ceramic.js'
import {stoneDistance,stoneExtent} from './pebbles.js'
import {poles,weaveDistance} from './weave.js'
import {taperDistance} from './lattice.js'
export {lattice} from './lattice.js'
export {poles}
export {caveZ,caveDepth,archRoof,outline} from './ceramic.js'

// A forked trunk crosses the back of the tank. Narrow secondary roots are
// buried below the stems, one fork reaches out toward the centre.
export const timber=[
  [[-9.85,4.6,-2.973],[-10.11,8.29,-2.681],[-10.13,10.38,-2.63],[-9.73,11.02,-3.46],[-8.83,11.294,-4.11],[-6.81,10.67,-4.51],[-4.44,10.84,-4.82],[-2.62,10.77,-4.68],[-.48,10.91,-4.54],[1.465,10.918,-4.60]],
  [[-10.41,9.25,-3.06],[-8.41,9.13,-4.8],[-6.3,9.12,-5.1],[-4.1,9.09,-5.12],[-2.14,9.26,-5.14],[-.41,9.22,-5.03],[1.77,9.19,-4.89]],
  [[-9.31,6.31,-3.24],[-9.17,8.24,-1.48],[-8.67,9.003,.09],[-7.31,9.02,1.44],[-6.68,9.5,3.22]],
  [[-8.42,10.69,-2.72],[-9.26,11.815,-2.44],[-10.46,12.315,-2.24],[-11.14,12.333,-2.05],[-11.852,12.408,-1.966],[-12.407,12.581,-1.878],[-12.749,12.841,-1.861],[-12.986,13.22,-1.83]],
  [[-9.27,7.78,-2.63],[-10.94,11.126,-1.76],[-12.17,11.02,-1.63],[-13.79,11.132,-1.15],[-14.302,11.156,-.583],[-14.633,11.426,-.41],[-14.834,11.706,-.239],[-14.919,11.842,-.12]],
  [[-9.52,10.19,-2.14],[-10.38,11.73,-2.45],[-10.83,11.91,-1.96],[-11.74,12.17,-2.56]],
  [[-9.38,8.21,-3.52],[-10.1,7.11,-4.63],[-8.92,6.17,-6.82],[-8.37,4.58,-7.48]],
  [[-9.78,9.82,-3.61],[-9.177,7.71,-4.601],[-8.017,7.619,-5.19],[-6.61,7.979,-5.281],[-4.556,8.52,-5.119],[-2.391,9.065,-5.064]],
  [[-10.46,9.71,-3.51],[-9.4,9.81,-4.14],[-8.69,10.1,-4.51],[-7.55,9.84,-4.865],[-6.93,9.72,-4.92],[-5.72,9.84,-5.06],[-4.81,9.76,-4.88]],
  [[-10.14,9.723,-2.57],[-10.087,10.02,-1.56],[-10.11,10.54,-.731],[-9.851,11.039,-.061],[-9.709,11.763,.162],[-9.612,12.462,.296],[-9.688,12.972,.621]],
  [[-6.36,9.32,-4.06],[-5.49,9.664,-4.33],[-4.25,9.558,-4.433],[-3.312,9.753,-4.499],[-2.647,9.917,-4.618],[-2.392,10.082,-4.663],[-1.954,10.073,-4.753]],
  // A gnarl under the two cuts and two tongues of heartwood are visible
  // between the fronds through the left return pane. Their short fibres
  // follow the fracture up towards the high edge of the stump.
  [[-10.052,8.41,-2.73],[-10.302,9.409,-1.483],[-10.554,10.134,-.672],[-10.317,10.769,-.867],[-10.801,11.415,-1.081],[-10.993,11.842,-1.273],[-11.639,12.273,-1.822]],
  [[-10.573,10.313,-1.387],[-10.243,11.001,-.991],[-10.206,11.525,-.956],[-10.373,11.961,-1.081],[-10.692,12.327,-1.295],[-11.121,12.535,-1.686],[-11.89,12.787,-1.94]],
  [[-10.477,9.461,-1.783],[-10.547,10.173,-.557],[-10.239,10.851,-.212],[-10.373,11.793,.125],[-10.147,12.157,.185],[-9.824,12.604,.461],[-9.637,12.847,.659]],
  [[-10.822,9.272,-1.426],[-10.743,9.031,-2.164],[-10.652,8.227,-1.643],[-10.143,7.947,-.574],[-9.779,8.23,-.134],[-9.628,9.068,-.051]],
  // A split ridge just inland from the high cut. The grain turns
  // sharply at the knot, ending in a shallow broken wedge.
  [[-10.038,9.481,-1.158],[-10.316,10.617,-1.334],[-10.547,11.584,-1.821],[-10.142,12.411,-2.116],[-9.927,12.779,-2.161],[-9.726,13.099,-2.363],[-9.824,13.411,-2.583],[-9.865,13.81,-2.84]],
  [[-10.311,10.93,-1.792],[-10.496,11.692,-1.731],[-10.514,12.433,-1.506],[-10.492,12.673,-1.108],[-10.241,12.657,-.77],[-10.012,12.691,-.482],[-9.913,12.767,-.323],[-9.878,12.712,-.157]],
].map((points,i)=>spline(points,45).map((p,j)=>{
  const v=j/45,env=[1.16,.99,.71,.84,.82,.37,.67,.53,1.148,.746,.481,.869,.561,.449,.527,.946,.743][i]
  const r=env*(.053+.97*(1-v)**.68)*(.95+.054*cos(18*v+i)+.041*sin(33*v+i))
  if(i===0){
    p.y-=.438*smooth(-8.83,-6.11,p.x)*smooth(1.4,-3.86,p.x)
    p.z-=.11*Math.sin(PI*v)
    p.y+=.197*exp(-.891*(p.x+7.639)**2)*smooth(.294,.416,v)-.104*exp(-.829*(p.x+4.781)**2)
    p.y+=.123*exp(-.783*(p.x+2.661)**2)
    p.y+=.092*exp(-1.923*(p.x+.139)**2)+.211*exp(-1.649*(p.x+8.528)**2)*smooth(.276,.41,v)-.124*exp(-1.719*(p.x+5.417)**2)
    p.y-=.14*smooth(.62,.847,v)*smooth(.997,.867,v)
    p.y+=(.155+.176*smooth(-4.47,-8.13,p.x))*smooth(.146,.37,v)*smooth(1,.808,v)
  }
  if(i===1){
    // The lower prong rises sharply where it turns against the stock.
    // Pull the rounded crotch towards the pane, ahead of the dark slit.
    p.y+=.556*exp(-.632*(p.x+8.319)**2)*smooth(.016,.177,v)+.019*exp(-.846*(p.x+1.819)**2)
    p.y+=.158*smooth(.89,.716,v)*smooth(.021,.21,v)+.061*smooth(.81,.899,v)*smooth(.997,.91,v)
    p.z-=.291*exp(-.337*(p.x+7.848)**2)
    const centre=smooth(-8.74,-6.66,p.x)*smooth(.96,-2.624,p.x)
    p.y+=(.054*Math.sin(PI*v)-.17*smooth(-4.79,-8.423,p.x)-.183*centre)*smooth(.042,.221,v)
  }
  if(i===7)p.y+=.556*smooth(-9.817,-8.619,p.x)*smooth(-2.817,-5.651,p.x)
  // The fork splits around a shallow concave scar. A thin tongue
  // of pith at the back catches less of the light from above.
  if(i===8){
    p.z+=1.071*smooth(.19,.75,v)
    p.y+=.264*smooth(.044,.361,v)*smooth(.887,.47,v)
  }
  if(i===10)p.z+=.443*sin(v*PI)
  if(i===7)p.y+=.176*smooth(.002,.179,v)*smooth(.838,.481,v)+.176*smooth(0,.412,v)*smooth(.932,.636,v)
  const narrow=i===0?.144*smooth(.41,.66,v):i===1?.112*smooth(.39,.61,v):0
  // Both prongs bend under their own weight between the ridges of
  // the stock. Shape the centreline shared by the mesh and the rods.
  // Leave each broken tip pinned to its measured position.
  if(i===0){
    const tip=smooth(.568,.86,v)*smooth(1.,.912,v)
    const crotch=smooth(.247,.471,v)*smooth(.78,.534,v)
    p.y-=.181*tip+.109*crotch
    return {p,r:r*(1-narrow)+.063*smooth(.51,.79,v)*smooth(.997,.84,v)-.061*smooth(.64,.72,v)*smooth(.955,.866,v)+.045*tip}
  }
  if(i===1){
    const droop=smooth(.053,.198,v)*smooth(1.,.898,v)
    const swell=smooth(.07,.241,v)*smooth(.753,.437,v)
    const heel=exp(-2.944*(p.x+7.385)**2)
    p.y-=.26*droop+.047*swell+.297*heel
    return {p,r:r*(1-narrow)+.031*smooth(.61,.82,v)*smooth(.996,.797,v)-.079*smooth(.159,.331,v)*smooth(.76,.436,v)+.218*swell+.033*droop+.233*heel}
  }
  if(i===3){
    const slab=.621+.035*sin(6.83*v)+.032*cos(v*13)
    return {p,r:slab*(1.-.886*smooth(.612,1.058,v))}
  }
  if(i===4){
    p.y+=.277*smooth(.129,.321,v)*smooth(.662,.451,v)+.179*smooth(.74,1,v)
    p.z+=.205*smooth(.461,.879,v)
    const slab=.552+.036*sin(7.107*v)+.028*cos(v*15)+.086*smooth(.28,.016,v)
    const r=slab*(1.-.922*smooth(.658,1.014,v))
    return {p,r:min(r,-.042+15+p.x)}
  }
  if(i===16)return {p,r:r+.108*smooth(.19,.482,v)*smooth(.918,.59,v)}
  if(i===15)return {p,r:r+.111*smooth(.29,.516,v)*smooth(.834,.594,v)}
  if(i===11){
    p.y+=.174*sin(v*PI)
    return {p,r:.638+.129*sin(8.72*v)-.433*smooth(.674,.999,v)}
  }
  if(i===12)return {p,r:.579+.057*cos(15*v)-.521*smooth(.397,1.03,v)}
  if(i===13){
    p.z+=.139*smooth(.299,.613,v)
    return {p,r:.397+.053*sin(19.4*v)-.322*smooth(.563,1.,v)}
  }
  if(i===7)return {p,r:(.889+.057*sin(v*21))*smooth(1.103,.311,v)}
  if(i===10)return {p,r:r+.137*smooth(.34,.76,v)*smooth(1.015,.866,v)}
  if(i===9)return {p,r:r*(.914+.547*smooth(.29,.879,v))}
  return {p,r:r*(1-narrow)}
}))


// Rolled edge of the thin retaining strip between pale sand and aquasoil.
export const divider=spline([[-14.748,3.179,-.093],[-14.839,2.944,.137],[-14.861,2.744,.531],[-14.859,2.557,.809],[-14.861,2.263,1.054],[-14.861,1.827,1.211],[-14.846,1.371,1.279]],18)
export const rocks=(()=>{
  const stones=[]
  // The white shore turns the corner. The beds slope in both axes,
  // exposing a different proportion of each stone on each pane.
  for(const [x,y,z,w,h,d,sx=0,sz=0] of [
    [4.73,4.982,4.22,.72,.54,.63],[5.19,5.039,5.23,.561,.421,.739],
    [6.122,4.996,5.042,.559,.412,.584,-.269],
    [7.218,4.557,5.816,.606,.508,.672,-.048],[8.287,4.331,5.676,.614,.498,.544,.131],
    [9.191,4.374,5.748,.598,.591,.594,.037],
    [8.792,4.234,4.395,.791,.517,.643],[7.84,4.567,4.81,.774,.462,.66],
    [5.75,4.889,3.96,.681,.466,.61],[5.482,5.343,5.657,.603,.47,.471,-.194,.124],
    [6.037,5.142,6.336,.498,.501,.603,-.259,.063],[6.716,4.829,6.741,.519,.493,.548,-.218,.151],
    [7.771,4.469,6.948,.764,.367,.636,.095,.159],[9.429,4.125,6.831,.724,.558,.698,-.189,-.108],
    [9.145,4.437,3.291,.768,.541,.644,.161,.166],[6.52,4.689,3.31,.91,.47,.82],[5.02,4.977,2.92,.81,.51,.68],
    [12.114,4.002,4.238,.746,.773,.806,.147,.152],
    [12.931,3.239,4.187,.61,.411,.642],
    [13.184,3.837,2.836,.734,.778,.647,-.059,.121],
    [13.084,4.269,1.369,.707,.912,.827,-.031,-.094],
    [14.077,3.334,-.065,.653,.685,1.06,.113,.259],
    [12.923,3.637,-.147,.683,.621,.685,.028,.261],
    [13.681,3.589,-1.252,.693,.748,.627,.023,.375],
    [13.418,3.471,-2.593,.619,.513,.603,-.093,.462],
    [11.572,4.929,.748,.693,.811,.754,.01,.036]
  ])stones.push({p:vec(x,y,z),r:vec(w,h,d),chalk:true,sx,sz})
  stones.push({p:vec(7.969,5.088,3.56),r:vec(1.392,.341,.618),jade:true,sx:-.106,sz:-.088})
  stones.push({p:vec(12.11,4.666,-1.18),r:vec(.622,.422,1.617),jade:true,sx:-.117,sz:.397})
  for(const [x,z,s] of [[4.345,5.871,.94],[3.89,3.01,.84],[10.05,1.21,.71],[11.46,2.413,1.097],[13.183,-3.607,.867],[2.3,1,.91],[-8.14,-3.9,.8],[9.77,-1.13,.67]]){
    stones.push({p:vec(x,terrain(x,z)+s*(x>11&&z>0?.988:x>12.51&&z< -3.236?1.12:x===4.345?.846:.52),z),r:vec(x===4.345?1.134:s,.9*s,.87*s)})
  }
  for(const [x,z,w,h,d] of [[-14.641,8.381,.211,.108,.273],[-14.43,8.881,.311,.166,.298],
      [-13.594,8.761,.412,.184,.291],[-12.15,7.15,.21,.121,.167]]){
    // Follow the curved top of the actual glazed plate, including the
    // offset of the rounded shoulder at the front.
    let y=6.21
    while(y>4.319&&clayDistance(x,y,z)>0)y-=.008
    stones.push({p:vec(x,y+h*.824,z),r:vec(w,h,d),chalk:true})
  }
  stones.push({p:vec(-5.804,5.207,8.867),r:vec(.213,.152,.167),chalk:true,ochre:true})
  // Smaller pebbles support the two long jade slabs on the rising bank.
  for(const [x,y,z,w,h,d,sx,sz] of [
    [8.222,4.433,3.652,.613,.376,.616,-.165,-.114],
    [7.298,4.566,3.59,.586,.258,.673,-.058,.006],
    [12.104,4.097,-.473,.648,.496,.779,-.195,.232],
    [12.065,3.817,-1.697,.569,.413,.591,-.186,.221],
    [12.902,3.579,-.992,.351,.464,.413,.039,.084]
  ])stones.push({p:vec(x,y,z),r:vec(w,h,d),chalk:true,sx,sz})
  // A small ochre inclusion in the band visible through the arch.
  stones.push({p:vec(-4.314,6.437,-.976),r:vec(.244,.103,.179),chalk:true,ochre:true,sx:.086})
  // Exposed pieces of porous red scoria, several grains larger than
  // the mobile gravel. Their round hulls take load beneath the crust.
  for(const [x,y,z,w,h,d] of [
    [5.173,4.59,9.75,.205,.189,.178],[5.737,4.518,9.712,.321,.244,.246],
    [5.987,4.237,9.792,.294,.222,.192],[6.459,4.294,9.519,.209,.18,.204],
    [7.311,4.314,9.657,.285,.212,.226],[8.317,3.884,9.673,.243,.186,.231],
    [8.827,4.04,9.42,.246,.202,.232],[9.328,3.897,9.737,.258,.228,.202],
    [9.924,3.673,9.693,.293,.219,.24],[10.693,3.572,9.729,.293,.284,.221],
    [11.217,3.565,9.687,.268,.206,.242],[12.774,3.382,9.668,.343,.238,.255],
    [13.097,3.29,9.778,.27,.211,.182],[13.999,3.263,9.824,.257,.188,.141],
    [14.722,2.183,5.37,.243,.218,.277],[14.733,2.363,4.489,.217,.197,.243],
    [14.717,2.477,3.696,.218,.262,.318],[14.806,2.547,3.159,.163,.167,.232],
    [14.754,2.682,1.851,.216,.236,.216],[14.788,2.621,1.41,.171,.168,.233],
    [14.719,2.791,1.013,.243,.253,.313],[14.793,2.812,.373,.166,.181,.207],
    [14.767,2.957,-.426,.196,.213,.277],[14.749,2.852,-.949,.215,.274,.271],
    [14.763,2.911,-1.454,.216,.214,.267],[14.603,3.248,-2.343,.352,.348,.372],
    [14.791,3.062,-2.648,.167,.192,.189],[14.641,3.026,-3.592,.321,.268,.312],
    [14.681,3.116,-6.754,.268,.214,.321],[14.693,3.348,-7.341,.281,.291,.322],
    [5.146,4.265,9.796,.262,.166,.184],[5.608,4.122,9.789,.231,.149,.208],
    [6.894,4.198,9.779,.246,.227,.191],[7.268,3.784,9.787,.282,.193,.209],
    [8.863,3.631,9.77,.254,.217,.195],[9.541,3.734,9.722,.237,.194,.231],
    [10.267,3.414,9.741,.287,.221,.212],[11.598,3.452,9.707,.321,.206,.204],
    [12.268,3.27,9.764,.29,.223,.226],[13.019,2.748,9.776,.213,.217,.197],
    [14.734,2.214,5.838,.241,.216,.238],[14.751,1.798,5.171,.212,.195,.243],
    [14.781,1.839,4.466,.196,.167,.231],[14.773,1.946,3.019,.186,.16,.229],
    [14.736,2.316,2.507,.231,.188,.287],[14.699,1.927,1.292,.274,.269,.312],
    [14.758,2.272,.807,.212,.162,.279],[14.747,2.436,.199,.216,.192,.243],
    [14.757,2.381,-.672,.231,.209,.303],[14.725,2.157,-1.258,.244,.224,.262],
    [14.671,2.613,-1.743,.308,.204,.273],[14.808,1.932,-2.763,.175,.149,.203],
    [14.728,2.286,-4.695,.239,.196,.27]
  ])stones.push({p:vec(x,y,z),r:vec(w,h,d),scoria:true})
  // Loose scoria lodged on top of the packed section. This coarser
  // course sits in the grain pockets without excavating a second hole.
  // Keep these exposed stones in the same contact grid as the basalts.
  for(const [x,y,z,w,h,d] of [
    [5.043,5.209,9.777,.19,.182,.178],
    [5.376,5.013,9.741,.203,.215,.211],
    [5.708,4.917,9.714,.188,.177,.191],
    [6.083,4.762,9.748,.327,.26,.193],
    [6.568,4.612,9.639,.204,.194,.223],
    [7.612,4.48,9.583,.176,.14,.214],
    [7.951,4.173,9.717,.195,.214,.216],
    [8.661,4.215,9.662,.244,.202,.217],
    [9.68,4.017,9.795,.163,.199,.151],
    [10.189,3.876,9.716,.233,.207,.202],
    [12.278,3.574,9.626,.245,.237,.25],
    [14.738,2.843,3.556,.221,.248,.217],
    [14.734,2.778,2.608,.226,.284,.253],
    [14.748,3.149,1.624,.214,.293,.236],
    [14.793,3.213,1.084,.168,.272,.181],
    [14.779,3.134,.643,.164,.214,.197],
    [14.818,3.194,-.151,.147,.213,.202],
    [14.772,3.267,-.736,.188,.252,.236],
    [14.758,3.233,-1.284,.204,.251,.218],
    [14.691,3.342,-1.887,.223,.221,.214],
    [14.704,3.672,-2.372,.225,.342,.306],
    [14.731,3.417,-2.993,.186,.253,.223]
  ])stones.push({p:vec(x,y,z),r:vec(w,h,d),scoria:true,cap:true})
  return stones
})()
// Inner faces of the specimen holder and the suction fastener.
export const holder={x:-12.18,y:12.4,near:9.78,far:6.14,taper:.96}
export const fastener=vec(7.55,9.69,-9.95)
const foamBase=4.69,foamPitch=1.183
export const foamCenter=i=>foamBase+foamPitch*i+(i===8?.161:0)
export const foamHalf=i=>i===8?.556:.394
export const foamTop=foamCenter(8)+foamHalf(8)
// Swept centreline of the common intake, from one sponge to the other.
// Keep only the axial sweep and shoulders for rigid-body contacts. The
// rolled seams are shallow and only matter to the shrimp's feet.
export const socket=foamCenter(0)-foamHalf(0)-.081
export const intakeY=3.038, intakeR=.789
export const elbowX=3.337,elbowTurn=.279
export const intakes=[7.55-elbowX,7.55+elbowX]
export const intake=(()=>{
  const points=[]
  for(const x of intakes){
    const sign=x<7.55?1:-1,bend=[vec(x,4.026,filterZ)]
    for(let i=0;i<=7;i++){
      const theta=PI*.5*i/7
      bend.push(vec(x+sign*elbowTurn*(1-cos(theta)),intakeY+elbowTurn*(1-sin(theta)),filterZ))
    }
    points.push(...(sign>0?bend:bend.reverse()))
  }
  return points
})()
// Revolving the short-radius elbow as a hose would fold triangles at its
// inside corner. Measure to the line, quarter circle and upright instead.
export function manifold(x,y,z){
  const u=abs(x-7.55)-elbowX+elbowTurn,v=intakeY+elbowTurn-y
  let d
  if(u>0&&v>0)d=hypot(u,v)-elbowTurn
  else if(v>u)d=v-elbowTurn
  else d=hypot(u-elbowTurn,max(0,y-4.026))
  return hypot(d,z-filterZ)-intakeR
}
export const collars=[4.03,4.8,5.62,9.56,11.04,13.53,14.16,15.66,16.49,17.19,18.58]
export const tube = spline([[7.55,3,filterZ],[7.55,11,filterZ],[7.55,16,filterZ],[7.55,19.4,filterZ]],29)

// Each filter ring can carry its own load. In a narrow channel the boots
// may compress a different disc from the shoulders at the same time.
function ring(cx,i,stack){
  return {cx,hit:vec(cx,foamCenter(i),filterZ+foamR),axis:vec(0,0,1),depth:0,rate:0,load:0,
    get cool(){return stack.cool},
    set cool(n){stack.cool=n},
    press(p,force,n){
      const demand=min(.34,.11+force*.051)
      const moved=demand>this.load&&this.depth>0
      if(demand>this.load){
        const k=this.depth<.009?1:.62
        const offset=this.dent(p)
        this.hit.lerp(p,k).addScaledVector(this.axis,k*offset)
        if(n)this.axis.lerp(n,k).normalize()
      }
      this.load=max(this.load,demand)
      return moved
    },
    advance(dt){
      this.rate+=((this.load-this.depth)*222-18*this.rate)*dt
      this.depth=sat(this.depth+this.rate*dt,0,.38)
      this.load=0
    },
    dent(p){return this.depth*exp(-1.54*p.distanceToSquared(this.hit))}
  }
}
function pad(cx){
  const stack={
    cx,cool:0,
    get pressed(){return this.rings.reduce((best,s)=>best.depth>=s.depth?best:s)},
    get depth(){return this.pressed.depth},
    get hit(){return this.pressed.hit},
    dent(p){return this.pressed.dent(p)},
    advance(dt){
      for(const disc of this.rings)disc.advance(dt)
      this.cool=max(0,this.cool-dt)
    }
  }
  stack.rings=Array.from({length:9},(_,i)=>ring(cx,i,stack))
  return stack
}

// Spatial bins for the rocks, branches and open lattice. All queries return
// a signed separation and the outward normal of the closest boundary.
export class Habitat{
  constructor(){
    this.pads=pumps.map(pad)
    this.bins=new Map()
    this.closeBins=new Map()
    this.probe=vec()
    this.contactAxis=vec()
    this.cavePoint=vec()
    this.pending=null
    this.diff=vec()
    this.relaxed=vec()
    this.surface='water'
    this.grains=[]
    for(const rock of rocks){
      const extent=stoneExtent(rock)
      this.put(rock.p,extent.length(),{rock,extent,kind:'stone'})
    }
    for(const path of timber) for(let i=1;i<path.length;i++) this.rod(path[i-1].p,path[i].p,(path[i].r+path[i-1].r)*.48,'wood')
    for(const line of beads)for(let j=1;j<line.length;j++){
      const a=line[j-1],b=line[j]
      this.rod(a.p,b.p,(a.r+b.r)*.5,'ceramic')
    }
    for(const [a,b,r0,r1] of poles)this.rod(a,b,r0,'lattice',r1)
    for(let i=1;i<divider.length;i++)this.rod(divider[i-1],divider[i],.134,'ceramic')
    this.column(7.55,3,19.4,.669)
    this.column(7.55,3.038,4.76,.822)
    for(const y of collars)this.column(7.55,y,y+.139,y<4.5?.869:.741)
    this.rod(vec(7.55,9.69,-9.94),vec(7.55,9.69,-7.78),.38,'riser')
    for(let i=1;i<intake.length;i++)this.rod(intake[i-1],intake[i],intakeR,'riser')
    this.put(vec(7.55,intakeY,filterZ),hypot(.821,1.058),{cross:true,column:true,x:7.55,y:intakeY,h:1.058,r:.821,kind:'riser'})
    for(const x of pumps){
      this.column(x,socket,foamCenter(8),1.61)
      this.column(x,3.994,4.608,.919)
    }
    this.seedBed()
  }
  key(x,y,z){return Math.floor(x/2)+32*Math.floor(y/2)+1024*Math.floor(z/2)}
  put(p,r,shape){
    // The six antennae spend most of a frame far from the nearest rod.
    // Use tight bounds on unit cells for short contact queries. The
    // ellipsoid implicit function is scaled by its shortest radius,
    // hence the extra factor on the longer radii.
    let u,v,w
    if(shape.cross){v=w=shape.r;u=shape.h}
    else if(shape.column){u=w=shape.r;v=shape.h}
    else if(shape.rock){
      const d=shape.extent,r=shape.rock.r
      const tilt=1+abs(shape.rock.sx||0)+abs(shape.rock.sz||0)
      const k=1+.414*tilt/min(r.x,r.y,r.z)
      u=k*d.x;v=k*d.y;w=k*d.z
    }else{
      u=.5*abs(shape.axis.x)+r
      v=.5*abs(shape.axis.y)+r
      w=.5*abs(shape.axis.z)+r
    }
    u+=.414;v+=.414;w+=.414
    for(let x=Math.floor(p.x-u);x<=p.x+u;x++)
    for(let y=Math.floor(p.y-v);y<=p.y+v;y++)
    for(let z=Math.floor(p.z-w);z<=p.z+w;z++){
      const key=x+32*y+1024*z
      if(!this.closeBins.has(key))this.closeBins.set(key,[])
      this.closeBins.get(key).push(shape)
    }
    r+=1.1
    for(let x=Math.floor((p.x-r)/2);x<=(p.x+r)/2;x++)
    for(let y=Math.floor((p.y-r)/2);y<=(p.y+r)/2;y++)
    for(let z=Math.floor((p.z-r)/2);z<=(p.z+r)/2;z++){
      const i=x+32*y+1024*z
      if(!this.bins.has(i))this.bins.set(i,[])
      this.bins.get(i).push(shape)
    }
  }
  // A flat ended barrel buried inside the foam stops at the midplane of
  // the last disc. A capsule would extend its cap well above the sponge.
  column(x,bottom,top,r){
    const y=(top+bottom)*.5,h=(top-bottom)*.5
    this.put(vec(x,y,filterZ),hypot(h,r),{column:true,x,y,h,r,kind:'riser'})
  }
  rod(a,b,r0,kind,r1=r0){
    const axis=b.clone().sub(a),width=axis.length(),r=max(r0,r1)
    this.put(a.clone().lerp(b,.5),r+width*.5,{a,axis,lengthSq:axis.lengthSq(),r,r0,r1,kind})
  }
  seedBed(){
    const r=rng(8043),stride=480
    this.floor=new Float32Array(stride*320)
    for(let j=0;j<320;j++)for(let i=0;i<stride;i++)this.floor[j*stride+i]=terrain(i/16-X,j/16-Z)-.054
    // Densify the veneer on steep banks in proportion to the local
    // surface element. It participates in the support height just like
    // the main grid, so boots, free grains and swimmerets sit above it.
    const scoria=rocks.filter(s=>s.scoria&&!s.cap)
    const deposit=(x,z,s,y,h,warm,mineral)=>{
      if((x>4.373&&z>9.02||x>13.991&&z>-7.8)&&scoria.some(b=>{
        const u=(x-b.p.x)/(s*.79+b.r.x),v=(z-b.p.z)/(s*.79+b.r.z)
        return u*u+v*v<.93
      }))return
      if(x< -14.591&&z>-.246&&z<1.711&&divider.some(v=>(v.x-x)**2+(v.z-z)**2+(v.y-y)**2<(.104+.67*s)**2))return
      this.grains.push({x,y,z,s,h,warm,mineral,id:this.grains.length})
      for(let u=max(0,Math.ceil(16*(x-s+X)));u<min(stride,16*(x+s+X));u++)
      for(let v=max(0,Math.ceil(16*(z-s+Z)));v<min(320,16*(z+s+Z));v++){
        const f=1-((u/16-X-x)**2+(v/16-Z-z)**2)/(s*s)
        if(f>0)this.floor[u+stride*v]=max(this.floor[u+stride*v],y+h*sqrt(f))
      }
    }
    const sand=rng(87123),cascade=rng(13861)
    for(let j=0;j<68;j++) for(let i=0;i<100;i++){
      const x=(i+r(.06,.94))*.3-X,z=(j+r(.05,.95))*20/68-Z
      let warm=r()<.037+.97*smooth(2.91,6.9,x)*smooth(-2.1,5.38,z)+1.058*smooth(-4.86,-9.87,x)*exp(-.153*(z+1.182)**2)+.99*exp(-.491*(x+6.12)**2-.442*(z+8.262)**2)+.68*smooth(11,15,x)*smooth(-9,0,z)
      if(x>9.778&&x<11.548&&z>2.339&&z<5.356)warm=false
      // The red river deposit runs out at the right-hand foot of the cone.
      // Beyond it the aquasoil is exposed almost to the front pane.
      if(x>13.122&&z>5.362&&z<9.393&&warm){
        warm=sin(x*47.317+32.271*z)>.614+.63*smooth(5.362,6.58,z)-.84*smooth(9.144,9.393,z)
      }
      const s=r(.13,.214),y=terrain(x,z)+r(-.05,.028),h=s*r(.68,1.1)
      if(x< -9.431&&x> -13.652&&z> -3.127&&z<-.831){
        const ridge=smooth(-14.633,-12.511,x)
        const grain=s*(1.-.453*ridge)*cascade(.82,1.1)
        deposit(x,z,grain,y,h*(grain/s)*cascade(.734,1.072),warm)
        const count=1+Math.floor(5.78*ridge)
        // On the steep run the actual surface area is several times its
        // footprint. Pack the gaps with a finer, water-sorted fraction.
        for(let k=0;k<count;k++){
          const u=x+cascade(-.154,.162),v=z+cascade(-.145,.172)
          const a=cascade(.063,.137)*(1.-.265*ridge)
          deposit(u,v,a,terrain(u,v)+cascade(-.041,.064),a*cascade(.549,.926),warm||cascade()<.457)
        }
      }else if(x>3.61&&z>8.091||x>13.886&&z> -6.9){
        const thin=sand(.659,.946)
        deposit(x,z,s*thin,y,h*thin,warm)
        // Loose chips occupy the voids between larger pieces of lava.
        // This layer is included in foot, animal and moving-gravel support.
        const a=sand(0,TAU),d=sand(.128,.222)
        const u=x+d*cos(a),v=z+d*sin(a)
        if(u<14.91&&v<9.912){
          const radius=sand(.059,.139)
          deposit(u,v,radius,terrain(u,v)+sand(.027,.101),radius*sand(.683,.969),warm||sand()<.615)
        }
      }else if(x<-4.911&&x>-7.266&&z<-6.23&&z>-9.8){
        // Pale gravel continues into the breeding tube. The current
        // drops its finer grains among the creeping moss at the opening.
        const k=sand(.54,.79)
        deposit(x,z,s*k,y,h*k,warm&&sand()<.83)
        for(let j=0;j<2;j++){
          const px=x+sand(-.14,.14),pz=z+sand(-.15,.149)
          const a=sand(.054,.095)
          deposit(px,pz,a,terrain(px,pz)+sand(.014,.081),a*sand(.83,1.04),sand()<.816&&pz> -9.12)
        }
      }else deposit(x,z,s,y,h,warm)
    }
    const margin=rng(666738)
    for(let j=0;j<52;j++)for(let i=0;i<48;i++){
      const x=-14.835+(i+margin(.04,.952))*.108,z=-4.98+(j+margin(.08,.968))*.11
      // Choose how much gravel collects here from the slope of
      // the underlying bank, then seat it on the exposed surface.
      const a=(terrain(x+.09,z,false)-terrain(x-.09,z,false))/.18
      const b=(terrain(x,z+.09,false)-terrain(x,z-.09,false))/.18
      const slope=hypot(a,b)
      if(margin()>.026+.396*smooth(.514,2.099,slope))continue
      const s=margin(.084,.166),y=terrain(x,z)+margin(-.022,.084)
      const warm=margin()<.011+1.114*exp(-.169*(z+1.364)**2)
      deposit(x,z,s,y,s*margin(.63,1.072),warm)
    }
    // The thin gravel skin also covers the steep exposed face of
    // the ridge. Scatter in a regular staggered grid along its slope.
    const cap=rng(9733)
    for(let i=0;i<12;i++)for(let j=0;j<9;j++){
      const x=10.386+.112*i+cap(-.041,.041)
      const z=3.517+.219*j+.091*(i%2)+cap(-.081,.084)
      const r=cap(.131,.222)
      deposit(x,z,r,terrain(x,z)+cap(-.018,.072),r*cap(.873,1.12),false)
    }
    // Larger, rounded gravel breaks the surface on the low side
    // of the sand run. It carries the same physical load as the soil.
    for(const [x,z,s,h,offset,mineral] of [
      [-14.558,-1.788,.154,.11,.115,0xeebb81],[-14.603,-1.497,.199,.127,.16,0xe9c185],
      [-14.402,-1.307,.214,.196,.193,0xbf6b43],[-14.702,-1.146,.182,.113,.152,0xffe693],
      [-14.613,-.822,.176,.104,.163,0xf7d48a],[-14.433,-.513,.217,.127,.153,0xffd885],
      [-14.716,-.486,.2,.138,.188,0xe9b569],[-14.611,-.137,.172,.149,.117,0xffcc83],
      [-14.281,.366,.224,.175,.179,0xe36c50],[-14.655,1.612,.182,.138,.164,0xf6d193],
      [-14.472,1.919,.247,.196,.105,0xffe0ac],[-14.806,2.226,.179,.138,.097,0xffdf97],
      [-14.663,2.916,.219,.177,.107,0xd6b280],[-14.719,3.326,.16,.15,.095,0x807464],
      [-14.774,3.953,.191,.173,.16,0x928975],[-14.642,4.214,.166,.137,.116,0xb79d85],
      [-14.733,4.653,.189,.156,.101,0x786450],[-14.722,5.342,.246,.193,.136,0x675849]
    ])deposit(x,z,s,terrain(x,z)+offset,h,true,mineral)
    // The soles straddle several grains. A global slope envelope leaks a
    // tall mound across an entire channel, which lets the diver stand on
    // water. Probe only the footprint, allowing for the rounded boot edge.
    this.bedMax=this.floor.reduce((h,v)=>max(h,v),0)
    const top=this.support=new Float32Array(this.floor)
    const rows=top.length/stride
    for(let dz=-3;dz<=3;dz++)for(let dx=-3;dx<=3;dx++){
      const d=hypot(dx,dz)/16
      if(d===0||d>.217)continue
      const loss=d*.73+max(0,d-.138)*.465
      const dxz=dx+stride*dz
      for(let z=max(0,-dz);z<min(rows,rows-dz);z++){
        const end=z*stride+min(stride,stride-dx)
        for(let i=z*stride+max(0,-dx);i<end;i++)
          top[i]=max(top[i],this.floor[i+dxz]-loss)
      }
    }
    // Beyond this height the shin meets a bank, not a walkable step.
    for(let i=0;i<top.length;i++)top[i]=min(top[i],this.floor[i]+.211)
  }
  height(x,z,f=this.floor){
    const u=sat((x+X)*16,0,478.999),v=sat((z+Z)*16,0,318.999)
    const a=u|0,b=v|0,i=a+b*480
    return mix(mix(f[i],f[i+1],u-a),mix(f[i+480],f[i+481],u-a),v-b)
  }
  // Exact derivative of the local, bilinearly sampled grain heights.
  // A tall grain can rise more than one radius within a single texel.
  // The normal of the underlying bank is too coarse for a shrimp's tail.
  bedNormal({x,z},out,f=this.floor){
    const u=sat((x+X)*16,0,478.999),v=sat((z+Z)*16,0,318.999)
    const a=u|0,b=v|0,i=a+b*480
    const dx=mix(f[i]-f[i+1],f[i+480]-f[i+481],v-b)
    const dz=mix(f[i]-f[i+480],f[i+1]-f[i+481],u-a)
    return out.set(dx,1/16,dz).normalize()
  }
  // A ray often needs only clearance. A contact with the ceramic
  // also needs its normal, which takes six more distance evaluations.
  // Remember the query point, even when the caller reuses a scratch
  // vector before asking for the direction.
  get normal(){
    if(this.pending&&this.surface==='cave'){
      caveGradient(this.pending,this.cavePoint,this.contactAxis)
      this.pending=null
    }
    return this.contactAxis
  }
  cave(p,field=clayDistance){
    const d=field(p.x,p.y,p.z)
    if(d<this.dist){
      this.dist=d
      this.surface='cave'
      this.pending=field
      this.cavePoint.copy(p)
    }
  }
  test(d,kind){
    if(d<this.dist){
      this.dist=d; this.surface=kind
      this.contactAxis.copy(this.diff)
    }
  }
  // The packing chart is specific to the instanced grains. It affects
  // clearance after construction, never the surveyed bed or planting plan.
  contactHeight(x,z,radius=.016){
    const base=this.height(x,z)
    return this.strata?base+this.strata.sample(x,z,radius):base
  }
  distance(p,includeBed=true,range=Infinity,radius=0){
    const {x,y,z}=p,n=this.diff,local=range<=.41
    this.pending=null
    this.dist=min(TOP-y,range);this.contactAxis.set(0,-1,0);this.surface='surface'
    this.pad=null
    if(X-abs(x)<this.dist){n.set(-Math.sign(x),0,0);this.test(X-abs(x),'glass')}
    if(Z-abs(z)<this.dist){n.set(0,0,-Math.sign(z));this.test(Z-abs(z),'glass')}
    const fine=radius>0&&this.strata
    if(includeBed&&y<this.bedMax+this.dist+(fine?1.42:0)){
      const f=fine?this.contactHeight(x,z,radius):this.height(x,z,includeBed==='boot'?this.support:this.floor)
      if(y-f<this.dist) {
        if(includeBed==='vertical')n.set(0,1,0)
        else if(includeBed==='contact'){
          this.bedNormal(p,n)
          if(fine)fine.sample(x,z,radius,n)
        }
        else n.set(terrain(x-.15,z)-terrain(x+.15,z),.3,terrain(x,z-.15)-terrain(x,z+.15)).normalize()
        this.test(y-f,'bed')
      }
    }
    if(x < -10.9 && y>11.2 && z>4.3){
      const span=holder.near-holder.far,mid=(holder.near+holder.far)*.5
      const a=x-holder.x+sat((holder.near-z)/span)*holder.taper,b=holder.y-.06-y,c=abs(z-mid)-span*.5
      n.set(max(0,a),-max(0,b),Math.sign(z-mid)*max(0,c))
      const l=n.length()
      if(l>0)n.divideScalar(l)
      else if(a>=max(b,c))n.set(1,0,-.264).normalize()
      else if(b>=c)n.set(0,-1,0)
      else n.set(0,0,Math.sign(z-mid))
      this.test(l+min(0,max(a,b,c)),'box')
    }
    if(x<5.23&&abs(z-caveZ)<caveDepth+1.52&&y<13.98)this.cave(p)
    if(x>-8.86&&x<-3.92&&z<-2.48&&z>-8.79&&y<8.49)this.cave(p,denDistance)
    if(z< -8.41&&abs(x-fastener.x)<2.31&&abs(y-fastener.y)<2.31){
      const dx=x-fastener.x,dy=y-fastener.y
      const rad=hypot(dx,dy)||.0001
      const edge=rad-1.208
      const ramp=sat((1.19-rad)/.816)
      const dz=z+9.815-.321*ramp**1.6
      const slope=.63*ramp**.6
      n.set(dx/rad,dy/rad,0)
      if(edge>0&&dz>0)n.multiplyScalar(edge).setZ(dz).normalize()
      else if(dz>edge)n.multiplyScalar(slope).setZ(1).normalize()
      this.test(min(0,max(edge,dz))+hypot(max(0,edge),max(0,dz)),'riser')
    }
    if(z<-3.78 && x>1 && y>3.15 && y<16.3){
      for(const s of this.pads){
        if(abs(x-s.cx)>3.55)continue
        const row=sat(Math.round((y-foamBase)/foamPitch),0,8)
        // Test both neighbours of a compressed gap. Invert the GPU
        // displacement to evaluate the same rounded cylinder in rest space.
        for(let j=max(0,row-1);j<=min(8,row+1);j++){
          const disc=s.rings[j],axis=disc.axis
          let press=0
          const q=this.relaxed.copy(p)
          if(disc.depth>.0001&&q.distanceToSquared(disc.hit)<3.86){
            for(let k=0;k<3;k++){
              press=disc.dent(q)
              q.copy(p).addScaledVector(axis,press)
            }
          }
          const v=q.y-foamCenter(j),b=abs(v)-foamHalf(j)+.091
          if(b-.091>this.dist)continue
          const dx=q.x-s.cx,dz=q.z-filterZ,rad=hypot(dx,dz)||.0001
          const a=rad-foamR+.091
          const d=min(0,max(a,b))+hypot(max(a,0),max(b,0))-.091
          if(d>=this.dist)continue
          n.set(dx/rad,0,dz/rad)
          if(a>0&&b>0)n.multiplyScalar(a).setY(Math.sign(v)*b).normalize()
          else if(b>a)n.set(0,Math.sign(v),0)
          if(press>0){
            q.sub(disc.hit)
            n.addScaledVector(q,-3.08*press*n.dot(axis)/(1+3.08*press*q.dot(axis))).normalize()
          }
          this.test(d,'foam')
          this.pad=disc
        }
      }
    }
    let bin=local?this.closeBins.get(Math.floor(x)+32*Math.floor(y)+1024*Math.floor(z)):this.bins.get(this.key(x,y,z))
    if(bin&&bin.length>28)bin=(this.rodCache??=new RodCache()).query(bin,x,y,z)
    if(bin)for(const s of bin){
      if(s.column){
        const dx=s.cross?y-s.y:x-s.x,dz=z-filterZ,rad=hypot(dx,dz)
        const a=rad-s.r+.028,v=s.cross?x-s.x:y-s.y,b=abs(v)-s.h+.028
        const d=min(0,max(a,b))+hypot(max(a,0),max(b,0))-.028
        if(d>=this.dist)continue
        if(rad===0)n.set(1,0,0)
        else n.set(dx/rad,0,dz/rad)
        if(a>0&&b>0)n.multiplyScalar(a).setY(Math.sign(v)*b).normalize()
        else if(b>a)n.set(0,v<0?-1:1,0)
        if(s.cross)n.set(n.y,n.x,n.z)
        this.test(d,s.kind)
      }else if(s.rock){
        const d=stoneDistance(p,s.rock,n)
        if(d<this.dist)this.test(d,s.kind)
      }else if(s.r0!==s.r1){
        const d=taperDistance(n.subVectors(p,s.a),s.axis,s.lengthSq,s.r0,s.r1)
        if(d<this.dist){n.normalize();this.test(d,s.kind)}
      }else{
        n.subVectors(p,s.a)
        n.addScaledVector(s.axis,-sat(n.dot(s.axis)/s.lengthSq))
        const l=n.length()
        if(l-s.r<this.dist){n.divideScalar(l||1);this.test(l-s.r,s.kind)}
      }
    }
    if(x>9.32&&z>3.63&&y<8.58&&y>2.26){
      const d=weaveDistance(p,n)
      // A broad abdominal plate can touch a blended fillet before
      // the smaller analytical rods. Keep the full sampled band.
      if(d<.18)this.test(d,'lattice')
    }
    if(this.surface!=='foam')this.pad=null
    return this.dist
  }
  // March with bounded strides so even the thinnest trellis bar is tested.
  ray(origin,axis,reach,radius=.08,includeBed=true){
    // A ray only consumes the scalar field and the surface tag. Avoid
    // four terrain samples for a contact normal at every marching step.
    const bed=includeBed===true?'vertical':includeBed
    let d=0
    while(true){
      const h=this.distance(this.probe.copy(origin).addScaledVector(axis,d),bed)-radius
      if(h<.003)return max(0,d+min(0,h))
      if(d>=reach)return reach
      // The packed bed has steep grain edges. Its vertical clearance is
      // not a conservative distance bound for a tangential ray.
      d=min(reach,d+min(.48,h*(this.surface==='bed'?.42:.83)))
    }
  }
}
