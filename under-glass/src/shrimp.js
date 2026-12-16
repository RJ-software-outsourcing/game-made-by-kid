import {THREE,vec,TAU,PI,sin,cos,min,max,abs,sat,smooth,mix,rng,tint,blend,group,mesh,spline,materials as M} from './core.js'
import {joints as walking,gait,support,poseLegs} from './tarsi.js'
import {Shape} from './shape.js'
import {leg as makeLeg,paddle,resting} from './swimmers.js'
import {cornea} from './cornea.js'
import {shellShadows} from './shell-shadow.js'
import {filaments} from './feelers.js'

// The body points along +X. Each row gives the longitudinal coordinate,
// centre, depth and half-width. The first five abdominal joints overlap.
export const profile=[
  [-.858,-.072,.016,.035],[-.771,-.055,.028,.042],[-.679,-.023,.041,.051],
  [-.576,.024,.063,.067],[-.501,.052,.082,.084],[-.423,.078,.103,.092],
  [-.317,.082,.119,.099],[-.202,.079,.128,.104],[-.081,.072,.129,.106],
  [.018,.071,.131,.109],[.091,.082,.14,.117],[.218,.088,.137,.115],
  [.364,.091,.122,.106],[.475,.081,.101,.089],[.523,.089,.062,.077],
  [.563,.11,.033,.052],[.601,.127,.018,.025],[.681,.142,.009,.008],[.826,.167,.001,.001],
]
export function section(x,mature=false){
  let j=1
  while(j<profile.length-1&&profile[j][0]<x)j++
  const a=profile[j-1],b=profile[j],t=sat((x-a[0])/(b[0]-a[0]))
  const c=profile[max(0,j-2)],d=profile[min(profile.length-1,j+1)]
  function hermite(k){
    const m=(b[k]-c[k])*(b[0]-a[0])/(b[0]-c[0])
    const n=(d[k]-a[k])*(b[0]-a[0])/(d[0]-a[0])
    return mix(a[k],b[k],t*t*(3-2*t))+t*(1-t)*(m*(1-t)-n*t)
  }
  const h=hermite(2)
  // A deeper skirt extends ventrally on large adults, tapering out
  // before the eyes and the sixth abdominal segment. The shell solver
  // and all optical layers share this cross section.
  const depth=mature?smooth(-.78,-.374,x)*smooth(.573,.29,x):0
  return [x,hermite(1)-.188*h*depth,h*(1+.293*depth),hermite(3)*(1+.141*depth)]
}

// Pose weights isolate the feet, sensory flagella and paddles. The same
// abdominal flexion is applied to all three optical layers in the shader.
class Exoskeleton extends Shape{
  constructor(){
    super()
    this.bones=[]
    this.part=[0,0,0,0]
  }
  point(p,c,uv){
    this.bones.push(...this.part)
    return super.point(p,c,uv)
  }
  finish(){
    const g=super.finish()
    g.setAttribute('pose',new THREE.Float32BufferAttribute(this.bones,4))
    return g
  }
}
function buildSpecies(amano,detail,mature=false){
  function shellPoint(x,angle,scale=1){
    const [,y,h,w]=section(x,mature)
    return vec(x,y+h*cos(angle)*scale,w*sin(angle)*scale)
  }
  const core=new Exoskeleton(),film=new Exoskeleton(),fins=new Exoskeleton()
  const r=rng(608)
  const pigment=amano?[174,166,141]:[249,165,16]
  const gold=amano?[225,222,189]:[255,226,99]
  const clear=amano?[215,207,161]:[242,203,98]
  const leg=amano?[184,180,153]:[238,214,146]
  const sides=detail?42:14
  // A thin digestive tract and separate muscle bundles under the dorsal
  // band. The belly and plate skirts transmit light past the soft tissue.
  core.kind=M.flesh
  if(!amano){
    core.patch(sides,detail?43:19,(u,v)=>{
      const x=mix(-.809,.517,v),angle=TAU*u
      const q=shellPoint(x,angle,(.322+.194*max(0,cos(angle)))*(.93+.095*r()))
      // Keep the gut inside even the narrow tail peduncle.
      q.y+=section(x,mature)[2]*(.202+.105*cos(x*6.72))
      core.point(q,blend([175,98,17],[252,181,8],r(.28,.97)))
    },true)
  }
  core.oval(vec(.237,.138,0),[.183,.041,.058],amano?[104,86,45]:[219,156,26],detail?29:14,12)
  core.oval(vec(.393,.102,0),[.093,.042,.044],amano?[95,83,39]:[137,116,14],detail?20:11,9)
  core.hose(profile.slice(1,15).map(([x,y,h])=>vec(x,y+h*.66,0)),amano?.0079:.006,amano?[117,94,57]:[166,112,14])
  const seams=[-.824,-.675,-.526,-.401,-.266,-.127,.02,.697]
  if(detail){
    // Abdominal muscle bundles are separately visible through the cuticle.
    // Alternate their interlocking insertion points under each plate.
    fins.kind=M.muscle
    const tissue=rng(amano?179:52)
    const flesh=amano?[200,192,151]:[245,189,49]
    for(let j=1;j<seams.length-1;j++){
      for(const s of [-1,1]){
        const incline=s*(j%2?.021:.029)
        fins.patch(15,11,(u,v)=>{
          const a=TAU*u,mid=sin(PI*v)**.518
          const x=mix(seams[j-1]-.022,seams[j]+.032,v)+incline*sin(a)*mid-.047*mid*cos(a)
          const [,cy,h,w]=section(x,mature)
          const q=vec(x,cy+.036*h+.622*h*mid*cos(a),s*w*(.316+.296*mid*sin(a)))
          const hue=tint(flesh,.826+.115*mid+tissue(.005,.111))
          fins.point(q,hue,[u,v,amano?1:0,j])
        },true)
      }
    }
    for(const s of [-1,1]){
      // A faint strand crosses the paired blocks under the gut.
      const line=[]
      for(let j=0;j<=40;j++){
        const x=mix(-.807,.34,j/40)
        const [,cy,h,w]=section(x,mature)
        line.push(vec(x,cy+h*(.11+.18*sin(x*13.)),s*w*(.46+.078*sin(x*52.))))
      }
      fins.hose(line,v=>.0014+.0027*v,amano?[138,111,84]:[225,148,11],5,v=>[0,v,amano?1:0,1])
    }
    // Thin gill lamellae curl beneath each side shield of the carapace.
    const lamella=rng(801)
    fins.kind=M.filament
    for(const sign of [-1,1])for(let i=0;i<31;i++){
      const x=.048+.0096*i+lamella(-.002,.002)
      const hue=blend(leg,amano?[129,112,74]:[241,145,32],r(.03,.69))
      const width=.0029+.0012*sin(1.72*i)
      const ps=Array.from({length:6},(_,k)=>{
        const t=k/5
        return vec(x+.064*t-.014*sin(PI*t),.108-(.086+.012*cos(i*2.6))*t+.003*sin(i),sign*(.034+.017*sin(t*PI)-.013*t))
      })
      fins.hose(ps,t=>width*(1-.74*t),hue,5)
    }
  }
  film.kind=amano?M.amano:M.shell
  for(let j=1;j<seams.length;j++){
    const last=j===seams.length-1
    const rows=last?(detail?28:11):(detail?6:3)
    film.patch(sides,rows,(u,v)=>{
      const angle=TAU*u
      const curl=.026*(1-cos(angle))*(.84-.48*v)+.017*sin(PI*v)*cos(angle)
      const x=mix(seams[j-1]-.015,seams[j],v)-curl*(last?1-v:1)
      const p=shellPoint(x,angle,1+.043*sin(v*PI)+.026*(1-v)+.024*cos(angle*3.))
      if(!last)p.y-=.016*max(0,-cos(angle))*(1-v)*sin(v*PI)
      const seam=tint(pigment,.935+.051*cos(v*TAU)+.065*r())
      const [,,height,width]=section(x,mature)
      film.point(p,blend(seam,gold,max(0,cos(angle))**9),[v*2-1,u,height,width])
    })
  }
  // A broken, cream-yellow stripe follows the crown over every plate.
  {
    core.kind=M.flesh
    core.patch(6,detail?62:21,(u,v)=>{
      const x=mix(-.791,.551,v)
      const p=shellPoint(x,(u-.5)*(amano?.126:.378+.112*sin(v*43)+.051*sin(v*84)),1.027)
      core.point(p,tint(gold,.892+.091*r()+.079*cos(v*35)))
    })
  }
  // Rostrum, stalks, corneas, and tiny chromatophores.
  core.kind=M.flesh
  core.hose([[.441,.144,0],[.526,.152,0],[.588,.148,0],[.715,.153,0],[.826,.165,0]],[.026,.019,.014,.009,.0007],clear,8)
  for(let i=0;i<12&&detail;i++){
    const x=.518+i*.022
    core.hose([[x,.153+.0008*i,0],[x+.016,.179+.0004*i,0]],[.0047,.00018],clear,4)
    if(i>6)core.hose([[x,.142+.0006*i,0],[x+.009,.131+.0006*i,0]],[.003,.00016],clear,4)
  }
  for(const sign of [-1,1]){
    core.kind=M.flesh
    core.part=[-1,0,sign,0]
    core.hose([[.454,.11,.062*sign],[.501,.125,.081*sign],[.542,.134,.097*sign]],[.012,.019,.016],clear)
    core.oval(vec(.534,.122,.093*sign),[.025,.023,.02],leg,14,8)
    core.kind=M.eye
    // The corneal highlight is reflected in the shell shader, so it
    // follows the light as the eye rotates through shadow.
    core.part=[-1,1,sign,0]
    core.oval(cornea(vec(),sign),[.032,.031,.031],[21,16,9],detail?24:14,detail?15:9)
    core.part=[0,0,0,0]
    if(amano){
      core.kind=M.flesh
      for(let i=0;i<15;i++){
        const x=-.739+i*.086
        for(let row=0;row<2;row++){
          const a=sign*((row?1.53:1.092)+r(-.088,.076))
          const p=shellPoint(x+r(-.014,.014),a,1.055)
          const w=r(.0051,.0098)
          core.oval(p,[w*(row?2.03:1),w*.69,.002],[105,65,31],7,5)
        }
      }
    }
    if(detail){
      core.kind=M.flesh
      for(let i=0;i<178;i++){
        const x=r(-.804,.507),a=r(.23,2.24)*sign
        const p=shellPoint(x,a,1.052)
        const w=r(.00056,.00281)
        core.oval(p,[w*1.23,w*.92,w],r()<.47?gold:amano?[97,57,28]:[180,81,7],4,3)
      }
    }
    // Walking legs: three pairs with femur, flexed joint, shin and foot.
    fins.kind=M.filament
    function appendage(pts,radii,part,phase,c,idx=0){
      fins.hose(pts,radii,c,detail?7:4,(v,j)=>{
        fins.part=[part,part===2&&pts.length===2?1:v,idx,phase]
        return [0,v,part,0]
      })
    }
    for(let i=0;i<3;i++){
      const joints=walking(i,sign)
      const phase=(sign<0?0:PI+.001)+i*.91
      if(detail)makeLeg(fins,i,sign,leg,clear,amano?[144,121,83]:[227,142,27])
      else appendage(joints,[.011,.011,.0098,.0081,.0064,.0031],4,phase,leg,i)
    }
    // First and second chelipeds comb the substrate and bring food to the mouth.
    for(let i=0;i<2;i++){
      if(detail)makeLeg(fins,3+i,sign,leg,clear,amano?[139,132,84]:[236,149,32])
      else{
        const limb=walking(3+i,sign)
        appendage(limb,[.012,.008,.008,.007,.005,.0036],2,i*1.36+sign,clear,1+i*2+(sign>0?1:0))
      }
    }
    // Mouth brushes and rounded scaphocerites spring from the bases of
    // the paired antennae. All these parts share the walking pose.
    for(let i=0;i<(detail?9:3);i++){
      const x=.442+i*.008,z=sign*(.033+.005*i)
      appendage([[x,.056,z*.58],[x+.049,.022,z],[x+.091,-.027+.007*i,z+.021*sign],[x+.153,-.043+.007*i,z]],
        [.0061,.0052,.0038,.0011],2,sign+i*.44,clear)
    }
    fins.kind=M.fan
    fins.part=[0,0,0,0]
    fins.patch(6,10,(u,v)=>{
      const breadth=(2*u-1)*sin(PI*v)**.67
      const p=vec(.484+.213*v,.084+.024*v+.027*breadth,sign*(.067+.062*v+.014*breadth))
      fins.point(p,clear,[2*u-1,v,0,0])
    })
    fins.kind=M.filament
    // Long sensilla, paired shorter antennules, and basal scales.
    for(let j=0;j<3;j++){
      const index=j+(sign>0?3:0)
      const path=spline(filaments[index].path,detail?24:8)
      appendage(path,t=>(detail?.0032:.0058)*(.93-(detail?.69:.574)*t)+(t<.096?.0041:0),3,0,clear,index)
    }
    for(let k=0;k<5;k++)paddle(fins,k,sign,section(-.092-k*.114,mature),detail,clear,gold)
  }
  // Paired uropods and the central telson, each with independent fan rays.
  fins.kind=M.fan
  for(let k=-2;k<=2;k++){
    const length=.312-.031*abs(k)
    const end=(u,v)=>{
      const a=k*.32,w=(u-.5)*(.12-.01*abs(k))*sin(PI*v)**.49
      const fold=(-.011+.041*abs(k))*(.23*cos(PI*v)-.22*sin(PI*v))
      return vec(-.754-v*length*cos(a)+w*sin(a),-.051-.016*v+.053*v*v+fold-.007*cos(u*TAU),v*length*sin(a)+w*cos(a))
    }
    fins.kind=M.fan
    fins.patch(detail?10:4,detail?10:4,(u,v)=>{
      fins.part=[5,v,0,0]
      fins.point(end(u,v),tint(blend(gold,clear,.65+.35*v),1-.143*v),[u*2-1,v,5,k])
    })
    if(detail){
      fins.kind=M.filament
      // Raised rays, socket and a fine fringe are attached to each fan blade.
      for(const u of [.21,.5,.81]){
        const ray=Array.from({length:10},(_,j)=>end(u,.041+.1*j))
        fins.hose(ray,t=>.0043-.00363*t,t=>blend(gold,clear,t),4,t=>{
          fins.part=[5,.041+.9*t,0,0]
          return [0,t,5,k]
        })
      }
      for(let i=0;i<24;i++){
        const v=.49+min(i,23-i)*.045,u=+(i>11),p=end(u,v)
        const a=k*.32+.52*(u-.5)
        const dist=.016+.009*sin(PI*(v-.5)*2)
        fins.part=[5,v,0,0]
        fins.hose([p,p.clone().add(vec(-dist*cos(a),dist*.36,dist*sin(a)))],[.0013,.00018],clear,3)
      }
    }
  }
  return [core.finish(),fins.finish(),film.finish()]
}
export function makeShrimp(scene,fx,animals,scenery,world,gravel){
  const footholds=support(scene,scenery,world,gravel)
  const species=[buildSpecies(false,false),buildSpecies(false,true),buildSpecies(true,true),buildSpecies(false,false,true),buildSpecies(false,true,true)]
  const shadows=shellShadows(scene,species,animals.length)
  const mounts=animals.map(a=>{
    const root=group(scene),state=gait()
    fx.footprints?.set(a,state.legs)
    const values={resting,stalks:a.stalks,animalSize:a.size,variation:(Math.sin(a.id*6271.64)*.5+.5),flip:0,gait:0,scuttle:0,whiskers:a.whiskers,toes:state.legs.map(l=>l.move),hinges:state.legs.flatMap(l=>l.links)}
    const uniform=Object.fromEntries(Object.entries(values).map(([k,value])=>[k,{value}]))
    const body=fx.material({SHRIMP:1},false,uniform)
    const membrane=fx.material({SHRIMP:1},true,uniform)
    membrane.depthWrite=true
    const outer=fx.material({SHRIMP:1},true,uniform)
    outer.side=THREE.FrontSide
    outer.depthWrite=true
    const parts=[body,membrane,outer].map((material,i)=>{
      const part=mesh(root,species[0][i],material)
      part.renderOrder=i
      if(i===0||i===2)part.layers.enable(2)
      return part
    })
    // A close shell can sample the resolved water, gills and muscles
    // in a separate depth-tested pass, without reading its own framebuffer.
    const wet=fx.material({SHRIMP:1,CARAPACE:1},false,uniform)
    wet.side=THREE.FrontSide
    return {root,parts,uniform,wet,state}
  })
  const frustum=new THREE.Frustum(),vp=new THREE.Matrix4(),bounds=new THREE.Sphere()
  function update(camera,t=0){
    frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    shadows.begin()
    for(let i=0;i<animals.length;i++){
      const a=animals[i],{root,parts,uniform,wet}=mounts[i]
      const near=camera.position.distanceToSquared(a.p)
      const slot=a.amano?2:(a.mature?3:0)+(near<41?1:0)
      const shapes=species[slot]
      parts[2].userData.wet=near<41?wet:null
      for(let j=0;j<3;j++)parts[j].geometry=shapes[j]
      root.position.copy(a.p)
      root.quaternion.copy(a.q)
      root.scale.setScalar(a.size)
      shadows.include(slot,a,root)
      uniform.gait.value=a.gait
      uniform.scuttle.value=a.beat
      uniform.flip.value=a.curl
      bounds.set(a.p,.979*a.size)
      poseLegs(a,mounts[i].state,footholds,camera.position,t,near<48&&frustum.intersectsSphere(bounds))
    }
    shadows.end()
  }
  return {mounts,update,footholds}
}
