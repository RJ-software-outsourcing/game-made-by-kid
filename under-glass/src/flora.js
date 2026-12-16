import {fork} from './sections.js'
import {THREE,vec,PI,TAU,cos,sin,sqrt,exp,hypot,min,max,sat,abs,mix,rng,flow,smooth,tint,blend,mesh,materials as M,terrain} from './core.js'
import {Secondary} from './secondary.js'
import {archRoof,timber,rocks} from './habitat.js'
import {runners} from './runners.js'
import {crests} from './crests.js'
import {mossGrowth,indent,combEdge,featherCrown} from './cushion.js'
import {den,trayTop,traySurface} from './ceramic.js'
import {sightLines} from './sight.js'
import {springTree,lobeContact,sampleLobe} from './springs.js'
import {fronds} from './fronds.js'
import {Shape} from './shape.js'
import {rosettes} from './rosettes.js'
import {ribbons} from './ribbons.js'
import {trailingMoss} from './hardwood.js'
import {whorls} from './whorls.js'
import {perches} from './perches.js'
import {trainStem,trainLeaves,rootOnSponge} from './clearance.js'
import {fans} from './fans.js'
import {ferns} from './fern.js'
import {shore} from './shore.js'
import {leaders} from './leaders.js'
import {feather} from './feather.js'

export const crowns=[
    [-13.613,-6.222,17.992,.829,2.372,0],
    [-12.83,-7.68,18.44,2.917,3.379,0],
    [-10.31,-8.48,17.33,2.916,2.292,0],
    [-9.47,-5.21,18.33,5.552,3.698,0],
    [-12.337,-8.971,17.197,1.079,.733,1],
    [-14.283,-8.577,15.682,.231,2.68,1],
    [-13.861,-6.817,13.908,-.058,3.663,1],
    [-12.32,-4.08,14.37,1.72,.49,0],
    [-10.77,-6.47,13.43,1.481,3.04,0],
  ]

// Elastic stems have fixed roots and a separate deflection at each tip.
// Nearby animals, the passing suit, wash from the nozzles and filter flow
// apply forces to the same spring. The vertex shader interpolates along it.
import {bentgrass} from './bentgrass.js'
export function grow(scene,world,fx,emit=null){
  const {plants,shapes}=buildPlants(scene,world,fx,emit)
  return plantMotion(world,fx,plants,shapes)
}

export function buildPlants(scene,world,fx,emit,section=0){
  let random=rng(99012)
  const first=section===2?fork:0
  const plants=new Array(first),shapes=[]
  function complete(){
    for(let i=first;i<plants.length;i++)trainStem(plants[i])
    return {plants:first?plants.slice(first):plants,shapes}
  }
  const Leaves=fx.secondary?Secondary:Shape
  let g=new Leaves()
  function flush(){
    trainLeaves(g,plants)
    const geom=g.finish()
    geom.boundingSphere.radius+=1.7
    if(emit)emit(geom,plants)
    else{
      mesh(scene,geom,fx.plant)
      shapes.push(geom)
    }
    g=g.reset?g.reset():new Leaves()
  }
  function stem(base,tip,radius,rigidity,spine=null,lobes=null){
    const axis=tip.clone().sub(base),len=axis.length(),id=plants.length
    const p={base,tip,axis,len,radius,rigidity,spine,lobes,contactRadius:0,bend:vec(),rate:vec(),force:vec(),id,frame:0,contact:null}
    plants.push(p)
    return id
  }
  function bubble(p,r,id,w){
    g.kind=M.pearl
    g.data=[0,0,id,w]
    g.oval(p,[r,r*1.04,r],[206,233,214],7,5)
  }
  function broad(x,z,n,size,fern=false,offset=0){
    const ground=terrain(x,z)+offset
    for(let i=0;i<n;i++){
      const a=2.4*i+random(-.38,.38)
      const base=vec(x+random(-.31,.31),ground-.17,z+random(-.23,.23))
      const f=vec(cos(a),0,sin(a)),side=vec(-sin(a),0,cos(a))
      const clearance=!fern&&x>3.62&&x<12&&z>-2.14&&size>2.45?(x>10.11?.47:x>7.01?.62:.769):1
      const h=size*clearance*(!fern&&size>4.9?.862:1)*(fern?random(size>14.11?.94:.52,1.04):random(.58,1.19))*(x>13.34&&z< -4.98&&size<13.7?.697:1),length=h*random(.41,.97)
      const width=(fern?(x>11.31?.017:.019):.211*sqrt(clearance))*size*random(.51,1.22)
      const phase=random(0,6),rot=random(-.73,.77),bow=random(.051,.32)
      const pigment=fern?blend([61,111,8],[131,171,17],random()):blend([31,73,22],[89,139,29],random())
      const mid=v=>{
        const p=base.clone().addScaledVector(f,fern?h*(.041+bow*v)*v:length*v**1.6)
        p.y+=h*(fern?v:.87*sin(v*1.95)+.091*v)
        p.addScaledVector(side,h*(fern?.07:.028)*v*sin(phase+v*(fern?6.3:4.4)))
        if(fern){
          p.addScaledVector(f,.065*v*sin(phase+.81*h*v*3.71))
          if(z< -6.65){
            const clear=1-smooth(11.03,15.52,p.y)
            if(x<3)p.x=min(p.x,2.01-clear*.32)
            else p.x=max(p.x,13.13+clear*.14)
            if(x<2.8&&size<14.11){
              const spare=smooth(5.26,8.88,p.y)
              p.x=mix(p.x,1.919+.308*sin(v*5+phase),spare)
            }
            if(size>14.11){
              const curl=smooth(6.42,17.11,p.y),hand=x<3?1:-1
              const xpos=x<3?1.59:13.53
              p.x=mix(p.x,xpos+.39*v*sin(5*v+i*1.41)+hand*curl*(2.75+1.58*cos(i*2.71+2*v)),.94)
              const reach=smooth(2.94,7.52,p.y)
              p.z=mix(z,-4.48+.241*sin(14*v+phase),reach)+.16*v*cos(i*3.76+6.29*v)
              p.y+=(.66*sin(i*1.68)-.743-(x<3?.282:0))*v
              // Curls grow towards the open centre, clear of the foam.
              if(x<3) p.x+=2.18*smooth(8.87,15.26,p.y)
              else p.z+=(.79+.958*(.5+.5*cos(4.431*i+z*3.23)))*smooth(8.22,15.1,p.y)
              if(p.x>2.08&&p.x<13.04&&p.y<15.16)p.z=max(p.z,-4.81)
            }
          }
        }
        // Rooted ferns grow toward the lamp, away from the space
        // occupied by the porous rings.
        if(fern&&x>11.3&&z>=-3.5){
          const roll=smooth(4.28,7.48,p.y)
          const gap=1-smooth(8.4,12.29,p.y)
          p.z=mix(p.z,i%4===0?-4.67+.409*sin(6.41*v+phase):-4.29+.61*sin(7.14*v+phase),roll*gap)
          p.x-=.98*roll*gap
        }
        if(fern&&x>11.7&&z< -3.5){
          p.z+=(z< -5.94?.33:.913)*smooth(5.87,11.7,p.y)
          if(z>=-5.14&&z< -3.8){
            const guide=smooth(4,7.6,p.y)
            p.z=mix(p.z,-4.672+.579*sin(5.91*v+phase),guide)
          }
          p.x=max(p.x,13.31-(1.-smooth(-4.9,-6.,p.z))*1.57)
        }
        // Keep the tall Windelov leaves inside the fork between the two
        // pads. Spent leaves curl away from the air column as they unfurl.
        if(fern&&x>2.49&&x<12.05){
          const blend=smooth(8.24,14.78,p.y)
          const lo=4.18+.43*sin(phase+v*7.53),hi=9.07+.76*cos(phase+v*4.3)
          p.x=mix(p.x,sat(p.x,lo,hi),blend*.89)
          p.y-=blend*(.54+.91*(x>8?1:0)+.23*cos(phase))
        }
        if(fern&&x>12.06&&z< -6.17&&size>14){
          p.x+=.913*smooth(12.,16.3,p.y)
          p.z-=.889*smooth(8.,14.86,p.y)
        }
        if(fern){
          // Juvenile Windelov leaves emerge beneath the long, crested
          // ones. Only the oldest carry a second rank of plantlets.
          const folded=x>12.12||x<2.3?.68:.63
          const end=size>14.11?.602:i%4===2?.816:folded
          // The two broad arches and the tall central blades grow above a
          // low bed of folded pinnae. Leave a gap under the arch to
          // expose the texture of the foam to light from the side.
          const foldedHeight=x>12.146&&z< -3.04?(z< -7.276?.763:z< -5.1?.742:.572):1
          p.y=mix(base.y,p.y,end*foldedHeight)
          // The return current combs juvenile leaves in the channel
          // between filters forward, clear of the lift pipe.
          if(x>6.18&&x<7.216&&z< -3.76){
            const drift=smooth(6.77,10.28,p.y)
            p.z=mix(p.z,sat(p.z,-3.147+.186*sin(phase+v*5.71),-2.087+.182*cos(phase+v*5.31)),drift)
          }
        }
        if(!fern&&x>10.181&&x<11.921&&z>-.941&&z<2.133){
          p.x-=max(0,p.x-11.23)*smooth(0.,.38,v)
        }
        // Small pinnae follow the flow along the rock, behind the two
        // exposed hearts. Stagger the junctions around the bare crown.
        if(fern&&x>12.83&&z> -5.72&&z< -3.44){
          const cover=smooth(.016,.639,v)*(1-smooth(5.21,8.44,p.y))
          const age=.5+.5*sin(phase+2.717*i)
          p.x=mix(p.x,13.219+.41*age,cover)
          p.z=mix(p.z,-5.262-.921*age+.227*sin(v*7.92+phase),cover)
        }
        // The juvenile rosettes grow in the shadow of the outer leaves.
        // Fold back both the stem and its petiole before shaping the blade.
        if(!fern&&x>11.2&&z< -2.6){
          const shelter=smooth(2.66,4.96,p.y)*smooth(-7.81,-5.797,p.z)
          p.x-=max(0,p.x-13.614)*shelter*.853
        }
        p.x=sat(p.x,-14.46,14.47)
        p.z=sat(p.z,-9.51,9.41)
        return p
      }
      const id=stem(base,mid(1),width+.11,fern?1.24:1.6,Array.from({length:fern?13:8},(_,j)=>mid(j/(fern?12:7))))
      const cut=fern?random(.049,.189):random(.27,.54)
      const stalk=Array.from({length:9},(_,k)=>mid(cut*k/8))
      g.kind=M.frond
      g.hose(stalk,v=>.043*(1-.38*v),tint(pigment,.96),6,(v)=>[0,0,id,v*cut])
      const blade=(u,v)=>{
        const t=mix(cut,1,v),p=mid(t)
        const edge=sin(t*h*(fern?6.37:7.4)+phase+2*u)+.44*sin(14*t*h+phase-u)
        const w=width*(.014+sin(PI*v)**(fern?.52:.65))*(1+(fern?.175:.062)*edge)
        const twist=rot+(fern?.88:.39)*sin(5*v+phase)+v*(fern?1.98:.41)*sin(phase*5)
        p.addScaledVector(side,w*u*cos(twist))
        const ridge=abs(u)**1.6*w*(.25+.21*sin(v*5+phase))
        const roll=w*u*sin(twist)+(fern?.33:.049)*w*u*u*edge
        if(fern)p.addScaledVector(f,roll-ridge+.077*sin(t*h*3+phase))
        else{
          p.y+=roll-ridge
          if(x>11.2&&z< -2.6){
            const shelter=smooth(2.66,4.96,p.y)*smooth(-7.81,-5.797,p.z)
            p.x-=max(0,p.x-13.931)*shelter*.928
          }
        }
        return p
      }
      g.kind=fern?M.blade:M.leaf
      g.patch(8,fern?61:22,(u,v)=>{
        const w=2*u-1
        g.point(blade(w,v),tint(pigment,.61+.59*sqrt(v)+.043*cos(v*55+w)),[w,v,id,mix(cut,1,v)])
      })
      if(random()<.48)bubble(blade(random(-.78,.88),.79),random(.012,.039),id,.84)
      if(fern){
        // The frayed crown branches a second time, with small ochre
        // growing tips, new plantlets and the odd browned frond.
        const mature=i%4===2&&size<13.732
        const twig=(origin,bearing,length,level,t)=>{
          const b=bearing.clone().normalize()
          const v=vec().crossVectors(b,f).normalize()
          const phi=random(0,TAU),dry=random()<.22
          const line=Array.from({length:11},(_,k)=>{
            const u=k/10
            return origin.clone().addScaledVector(b,length*u).addScaledVector(v,length*u*.158*sin(phi+5*u))
              .addScaledVector(f,.075*sin(9*u+phi)*u)
          })
          g.kind=M.frond
          if(mature)g.hose(line,(u)=>max(.006,(level?.014:.021)+(1-u)*(level?.011:.049)+.013*sin(u*23+phi)),
            u=>blend(pigment,dry?[206,117,28]:[192,209,45],u**2),5,(u)=>[0,u,id,t+u*(1-t)])
          if(level===0)for(let k=3;k<10;k+=2){
            twig(line[k],b.clone().addScaledVector(v,random(.56,1.45)*(k%4===1?1:-1)).addScaledVector(f,random(-.59,.59)),random(.25,.6)*length,1,t)
          }
          if(random()<.29){
            const r=random(.012,.029)
            if(mature)bubble(line[6],r,id,t)
          }
        }
        const origin=blade(0,.924)
        for(let k=0;k<3;k++){
          twig(origin,side.clone().multiplyScalar((k-1)*.8).setY(random(.41,.94)).addScaledVector(f,random(-.54,.69)),random(.69,1.842),0,.94)
        }
      }
    }
  }
  if(section!==2){
    for(const [x,z,s,n] of [[5.54,-1.13,5.07,16],[6.24,1.1,4.21,19],[9.47,-1.58,3.05,15],[10.631,.433,3.61,16],[13.47,-4.65,4.01,19],[1.85,-6.38,2.79,18],[1.5,-4.39,3.46,16],[-11.4,2,2.5,9],[4.02,2.72,2.94,19],[8.21,2.44,2.59,11],[10.67,2.32,1.93,11],[12.608,-4.311,2.443,11]])broad(x,z,n,s)
    for(const [x,z,h,n] of [[5.03,-4.16,10.68,9],[7.14,-3.84,12.71,13],[9.62,-3.31,11.03,9],[12.79,-3.1,8.32,9],[14.046,-3.916,7.171,8],[3.75,-2.31,7.6,7],[13.52,-6.78,10.2,5],[1.87,-6.76,9.95,4]])broad(x,z,n,h,true)
    flush()
  }

  // Subwassertang forms rounded, forked translucent lobes. The final
  // millimetres curl back over the tips. Roots share deflection along
  // each ribbon, and do not move when the long leaves are pushed aside.
  function liverwort(x,y,z,range,depth,h,n){
    for(let i=0;i<n*.69;i++){
      const a=random(0,TAU),r=sqrt(random()),s=random(.57,1.132)
      const base=vec(x+cos(a)*r*range,y-.116,z+sin(a)*r*depth)
      if(z>4 && y>4)base.z=min(base.z,8.31)
      // Only the upper thallus can spill over the lip. Stems rooted
      // below the tray grow against the open face, clear of its underside.
      const shaded=z>2.6&&y<2.4&&base.x<-11.38
      // A clear path to the recessed den between the two mats.
      if(z<-2.5&&base.x<-4.41)base.x=-4.41+.37*(base.x+4.41)
      const tip=vec(sat(base.x+cos(a)*s*.76,-14.41,14.48),y+h*s*(1-.17*r*r),sat(base.z+sin(a)*s*.84,-9.57,9.4))
      const originalLength=base.distanceTo(tip)
      // The low, bright bank curls around an open tongue of sand.
      // Fold overhanging tips towards the nearer, planted side.
      const sandEdge=x<-7.18&&z<2.52&&z>-1.1
      if(sandEdge){
        const edge=(x,z)=>-.814+.357*smooth(-13.008,-8.241,x)-.329*smooth(-12.08,-13.95,x)
           +.116*sin(3.15*x)+.209*sin(2.86*z+.312*x)
        base.z=max(base.z,edge(base.x,base.z))
        base.y=terrain(base.x,base.z)-.116
        tip.z=max(tip.z,edge(tip.x,tip.z)+.238)
        tip.y-=.631*smooth(.43,-1.27,tip.z)
        const guide=smooth(-10.67,-12.691,x)*smooth(1.33,-.923,tip.z)
        tip.z+=.478*guide
        tip.y-=.609*guide
      }
      const meadow=z< -2.5&&x> -5.56
      if(meadow){
        const h=tip.y-base.y
        base.y=terrain(base.x,base.z)-.104
        const length=z< -6?.947:1.046
        tip.y=base.y+h*length*(1-.203*smooth(5.26,8.44,-base.z))
        tip.y=min(tip.y,5.721+.23*sin(tip.x*2.35+tip.z)+.219*cos(a))
        if(z> -6)tip.y=max(base.y+.26,tip.y)
      }
      if(z>4&&y>4&&base.x<-11.35){
        const floor=archRoof(base.x,base.z)
        if(floor>3.14)base.y=min(5.41,floor)-.261+.074*cos(2.36*base.z+4.16*base.x)
        const upper=smooth(4.83,7.03,base.z)*smooth(-7.72,-11.4,base.x)
        if(h<1.6&&base.x< -13.36)tip.x=max(-14.723,base.x-.438)
        tip.y+=.142*cos(a*1.93+base.z)+.24*smooth(4.31,6.19,base.z)-.537*smooth(7.13,8.51,base.z)
        const curtain=smooth(9.74,11.99,tip.y)
        tip.y-=upper*(.064+.378*curtain)
      }
      if(shaded){
        base.x=max(base.x,-13.284)
        const weight=smooth(3.73,6.27,base.z)
        tip.x=max(-13.48,tip.x)
        tip.y=min(tip.y,3.38-1.686*weight+.195*cos(a))
      }
      if(y>4&&z>4&&base.x<-12.84){
        base.y=min(base.y-.071,4.323+.271*smooth(7.87,8.68,base.z))
        const turn=smooth(6.441,8.028,base.z)
        base.x+=.135*turn
        if(base.z>7.8&&base.x< -13.84)base.z-=.577*turn
      }
      if(y>4&&z>2.61&&base.x< -13.53){
        base.x=max(-14.44,base.x)
        if(base.z>2.714&&base.z<8.744)base.y=traySurface(base.x,base.z)-.062
      }
      if(y>4&&z>2.61){
        const wall=smooth(-11.048,-13.196,base.x)
        const below=9.29+.318*sin(a*4.67+base.z)+.736*smooth(3.611,5.62,base.z)
        tip.y-=wall*max(0,tip.y-below)
        const rim=smooth(-9.023,-5.731,base.x)*smooth(5.654,8.197,base.z)
        tip.y-=rim*max(0,tip.y-7.612-.221*cos(a))
        tip.x-=rim*max(0,tip.x+5.451)*.428
        // Inner tufts turn towards the left lip below the bridge.
        // Keep these off the outer wall where rhizoids face the glass.
        if(base.x> -7.915&&base.z>6.744){
          const turn=smooth(-7.915,-6.213,base.x)
          base.x-=max(0,base.x+6.217)*.812
          tip.x-=max(0,tip.x+6.42)*.972
          tip.z-=turn*max(0,tip.z-8.189)
          tip.y=min(tip.y,7.436+.221*sin(a))
        }
      }
      if(y>4&&z>2.61&&base.x<-9.3){
        const bend=smooth(3.513,2.781,base.z)*smooth(-11.341,-13.09,base.x)
        base.z+=.379*bend
        tip.z+=.563*bend
        tip.y-=.611*bend*smooth(6.331,8.329,tip.y)
        const outer=smooth(5.637,3.289,tip.z)
        const taper=smooth(6.432,8.621,tip.z)
        const distance=smooth(-9.3,-11.124,base.x)
        tip.y-=max(0,tip.y-8.579)*outer*distance*.834
        tip.y-=max(0,tip.y-8.941)*taper*distance*.653
        tip.z-=max(0,tip.z-7.511)*.43*smooth(-13.066,-14.46,base.x)
      }
      if(z>1.21&&z<4.21&&y<3.77&&x< -8.371){
        const overhang=smooth(.762,1.861,base.z)*smooth(4.819,3.041,base.z)
        const cap=3.031+.261*sin(a*2.961+base.z)+.421*cos(a+base.x*3.72)
        tip.y-=overhang*.856*max(0,tip.y-cap-.146)
        tip.z+=overhang*.631
      }
      // The rock overhang shades the return side of the sand run.
      // This patch hugs the back of the pocket, behind the large lobes.
      const niche=smooth(-8.8,-11.89,base.x)*smooth(-2.526,-.923,base.z)*
        smooth(3.916,1.67,base.z)*smooth(4.831,3.416,base.y)
      if(niche>0){
        tip.y-=niche*smooth(-.67,1.847,base.z)*1.68*smooth(3.584,6.171,tip.y)
        tip.z+=niche*max(0,-.36-tip.z)*.78
        tip.x+=niche*max(0,-12.626-tip.x)*.491
      }
      const lobes=[]
      const id=stem(base,tip,.211,.93,null,lobes)
      const col=tint(blend([69,116,9],[159,192,28],random()),(x<-8&&y<4&&z<3.3?.742:x<-9.41&&y>4&&z>2.61?.912:1)*(1-.387*niche))
      const phase=random(0,TAU),size=random(.76,1.32)
      const route=t=>base.clone().lerp(tip,t).add(vec(.16*sin(t*10+phase),.054*sin(t*13),.15*cos(t*9+phase)))
      g.kind=M.frond
      const length=base.distanceTo(tip)
      const nLeaves=max(2,Math.ceil(originalLength/(1.13*size)))
      const path=Array.from({length:18},(_,i)=>route(.857*i/17))
      g.hose(path,t=>.027*(1-.45*t),tint(col,.69),5,t=>[0,t,id,.857*t])
      g.kind=M.thallus
      for(let j=0;j<nLeaves;j++){
        const top=j===nLeaves-1
        const root=j/nLeaves,origin=route(root)
        const k=random(0,4)|0
        const [points,triangles]=fronds[k]
        const start=g.length
        const yaw=phase+2.41*j
        const width=random(.968,1.642)*size*(meadow?.737:sandEdge?.922:y>4&&z>2.61?.824:1)
        const len=length/nLeaves*random(1.043,1.474)*(sandEdge?.911:1)
        const lean=top?random(.159,.717):random(.53,1.29)
        const roll=random(-.84,.86),twist=random(-1.39,1.48),bow=random(.218,.613)
        const f=vec(cos(yaw),0,sin(yaw)),side=vec(-sin(yaw),0,cos(yaw))
        const q=vec(),c=tint(col,random(.86,1.12))
        const samplePeriod=Math.max(1,Math.floor(points.length/17))
        for(const [px,py] of points){
          const u=(px-312)/627,v=(615-py)/607,t=sat(root+v/nLeaves)
          const theta=roll+v*twist*.797+.27*sin(11*u+yaw)*v
          const flutter=.0461*sin(v*10+u*7+yaw)*sin(9*u+phase)
          const dx=u*width*(1.018+.23*cos(v*6+phase))
          const bend=lean*v+bow*v*v+.134*sin(14*u+phase)*v+.055*sin(22*v+phase)*abs(u)
          const along=len*v*(.927+.073*cos(7*u+phase))
          q.copy(origin).addScaledVector(side,dx*cos(theta)+flutter)
            .addScaledVector(f,along*sin(bend)+dx*sin(theta)*cos(bend)+.13*abs(u))
          q.y+=along*(.24+.76*cos(.71*bend))-dx*sin(theta)*sin(bend)+flutter+.054*sin(18*u+v*7+phase)*v
          q.x=sat(q.x,-14.966,14.967)
          q.z=sat(q.z,-9.961,9.972)
          if(y>4&&z>4){
            q.z=min(q.z,8.68+smooth(5.4,6.59,q.y)*1.19-.07*sin(q.x*9+q.y))
            q.x=max(q.x,-14.159-.771*smooth(5.24,6.87,q.y)+.053*sin(q.z*4.72))
            const spill=smooth(-13.61,-14.929,q.x)*smooth(6.696,8.419,q.z)
            q.z-=spill*.433
            if(q.y<6.147)q.x+=.424*spill
            if(q.x< -13.821&&q.z>2.449){
              q.y=max(q.y,traySurface(q.x,q.z)-.023)
              q.x=max(q.x,-14.261-.298*smooth(5.402,6.341,q.y)+.087*sin(v+q.z*2.53+phase))
              q.z-=.667*smooth(7.268,8.819,q.z)*smooth(7.237,5.318,q.y)
            }
            if(q.x< -12.046){
              const wall=10.334+1.445*smooth(4.462,5.388,q.z)*smooth(7.028,5.833,q.z)
                    -.679*smooth(7.582,8.682,q.z)+.128*sin(1.337*q.x+2.87*q.z)
              if(q.y>wall)q.y-=.86*(q.y-wall)
            }
            if(q.x> -9.48&&q.z>7.861){
              const near=smooth(-9.48,-6.91,q.x)*smooth(7.861,9.241,q.z)
              q.y-=near*max(0,q.y-7.82)*.61
              q.z-=near*.432
              const rim=smooth(-7.95,-6.348,q.x)*smooth(5.31,6.071,q.y)
              q.x-=max(0,q.x+6.191)*.957
              q.z-=rim*max(0,q.z-8.297)
            }
          }
          if(shaded){
            q.x=max(q.x,-13.87)
            const cap=3.453-1.795*smooth(3.23,5.672,q.z)+.118*cos(q.x*4.8+q.z)-.19*smooth(4.91,6.15,q.z)
            if(q.y>cap)q.y=cap+.111*(q.y-cap)
          }
          if(y>4&&z>2.61&&q.x< -10.38){
            const seam=smooth(-10.391,-12.36,q.x)*smooth(7.351,5.19,q.y)
            q.z+=seam*max(0,3.138+.178*sin(q.y*3.681+q.x)-q.z)*.951
          }
          if(sandEdge){
            const rim=smooth(-11.26,-10.24,q.x)*smooth(-9.716,-9.934,q.x)*smooth(7.112,8.472,q.y)
            q.z-=rim*max(.0,q.z-.34)
            const shore=smooth(3.18,4.39,q.y)*smooth(10.31,8.73,q.y)
            const border=-1.143+.917*smooth(-14.68,-9.113,q.x)+.177*sin(2.91*q.y)+.15*sin(1.88*q.x)
            if(q.z<border)q.z+=shore*(border-q.z)*.921
            const channel=smooth(5.737,7.966,q.y)*smooth(10.681,8.926,q.y)*smooth(-10.215,-13.147,q.x)
            q.z+=channel*max(0,-.441-q.z)*.987
            if(q.x< -12.46&&q.y<4.182)q.z+=.144*smooth(4.182,3.571,q.y)*smooth(.261,-.328,q.z)
          }
          if(meadow&&q.x<-4.419)q.y-=smooth(-4.419,-5.381,q.x)*.439
          if(z<-2.5&&q.x<-4.73)q.x=max(q.x,-4.78-.12*sin(q.y*4)-.09*sin(q.z*3))
          if((g.length-start)%samplePeriod===0)sampleLobe(lobes,q,t,.172)
          g.point(q,tint(c,.62+.39*t),[(px+627*(k%2))/1254,1-(py+627*(k>>1))/1254,id,t])
        }
        if(g.leaf)g.leaf(start,points,triangles)
        else for(const v of triangles)g.index.push(start+v)
      }
      if(random()<.24)bubble(route(.74),random(.014,.041),id,.74)
      if(g.length>62500)flush()
    }
  }
  if(section!==2){
    liverwort(-11.41,4.93,6.19,3.13,2.86,5.69,333)
    liverwort(-8.01,5.09,8.02,2.53,1.02,4.759,218)
    liverwort(-13.01,4.91,4.07,1.41,1.73,5.22,133)
    liverwort(-12.69,1.71,3.43,1.76,2.64,4.13,124)
    liverwort(-9.36,2.24,1.75,2.72,1.7,5.75,123)
    liverwort(-2.96,2.98,-7.03,2.04,1.93,1.48,172)
    liverwort(-2.18,4.68,-4.51,2.29,1.26,2.61,226)
    liverwort(-8.28,5.22,6.83,1.21,1.58,4.41,68)
    liverwort(-6.81,5.23,8.68,1.18,.49,3.81,103)
    liverwort(-12.57,1.25,7.91,1.88,1.17,1.59,68)
    liverwort(-13.35,1.1,5.83,1.03,2.25,2.51,82)
    liverwort(-11.85,3.09,-.29,2.04,1.62,5.14,76)
    liverwort(-12.83,3.21,-.92,1.23,1.09,4.62,63)
    liverwort(-1.16,2.97,-7.28,1.08,1.58,2.43,91)
    liverwort(-4.52,3.66,5.29,1.4,2.53,.99,62)
    flush()
  }

  // Independent nursery seeds keep each bank stable as neighbouring plants change.
  random=rng(2152008016)
  // Cabomba / Limnophila. Each whorl divides into thin filaments in
  // several planes. The youngest growth makes a compact spherical crown.
  function plume(x,z,tall,dx,dz,pale=false,full=1,arc=0){
    const bottom=terrain(x,z)-.24,phase=random(0,6)
    const s=full*random(.93,1.072),h=tall-bottom-.784*s
    if(h<.47)return
    // Nodes grow around the lower fork of the driftwood before reaching
    // sideways into the open water above it. The crowns retain their survey.
    const pos=t=>{
      const p=vec(x+dx*t+.33*sin(t*5+phase)*sin(t*PI),bottom+h*t,z+dz*t+.21*sin(t*8)*sin(t*PI))
      if(x< -10&&tall>11.6&&p.z>-.51&&p.y>11.43)p.y-=.73*smooth(11.43,13.92,p.y)
      if(x< -7&&z< -5.71){
        const reach=1-smooth(11.48,Math.max(13.17,bottom+h-.21),p.y)
        const wall=-10.65-.32*sin(3.4*t+phase)
        p.x-=max(0,p.x-wall)*reach*smooth(-4.01,-5.19,p.z)
      }
      if(x< -8&&z< -3.18&&p.y<11.17){
        const flow=smooth(11.17,8.629,p.y)
        p.z-=flow*max(0,p.z+3.228)*.821
      }
      // Old growth at the back of the sloping bank trails towards the
      // centre. This leaves the reflected acrylic return in open water.
      if(x< -13.72&&z< -7.79&&tall>12.5){
        const t=smooth(7.16,12.216,p.y)
        if(z< -8.84){
          // The older plume bends inwards behind the foreground pair.
          // Leave a clear gap for the two lighter growth tips at the pane.
          p.x+=t*.697
          p.z+=1.851*smooth(6.284,9.369,p.y)
          p.y-=t*2.137
        }else{
          p.x+=t*1.822
          p.y-=t*1.082
        }
      }
      p.y-=arc*smooth(.11,1,t)
      if(z< -8.96&&x> -11.8&&x< -11.5)p.z+=1.931*smooth(6.056,9.728,p.y)
      return p
    }
    const canopy=x< -13.72&&z< -8.84&&tall>12.5?.638:z< -8.96&&x> -11.8&&x< -11.5?.755:1
    const id=stem(pos(0),pos(1),s*.94*canopy,.89,Array.from({length:9},(_,j)=>pos(j/8)))
    g.kind=M.frond
    const paleTip=pale?[245,194,107]:[207,224,48]
    g.hose(Array.from({length:31},(_,i)=>pos(i/30)),v=>s*(.087-.049*v),t=>blend([132,163,18],paleTip,t*t),8,t=>[0,t,id,t])
    const rows=max(4,Math.floor(h*1.22/s)),p=vec()
    function frill(a,b,c,f,w,col,t){
      const k=g.length
      const data=[3,t,id,t]
      const color=tint(col,1.17)
      g.point(p.copy(a).addScaledVector(f,w),col,data)
      g.point(p.copy(a).addScaledVector(f,-w),col,data)
      g.point(p.copy(b).addScaledVector(f,w*.73),tint(col,1.11),data)
      g.point(p.copy(b).addScaledVector(f,-w*.73),tint(col,1.11),data)
      g.point(c,color,data)
      g.index.push(k,k+1,k+2,k+2,k+1,k+3,k+2,k+3,k+4)
      g.blade?.(k,3)
    }
    for(let i=1;i<=rows+2;i++){
      const young=i>rows-2
      const phaseT=(i+random(-.19,.2))/(rows+2)
      const t=min(1,phaseT+.22*sin(phaseT*PI)/PI+.12*smooth(.68,1,phaseT)*(1-phaseT))
      const origin=pos(t)
      const m=random(.87,1.17)*s*(1.04+.31*sin(t*PI)+.092*smooth(.61,.92,t))*(i>rows+1?.763:1.)
      const color=blend([93,136,9],paleTip,t**1.43)
      const count=(young?7:6)+Math.round(random(0,2))
      for(let j=0;j<count;j++){
        const a=j/count*TAU+i*1.34+phase+random(-.22,.22)
        const left=x<-10&&z<-3.13
        const expand=left&&full>1.21?1.079:left&&full<=1.14?.856:1
        const l=canopy*m*random(.79,1.11)*(t<.685&&x< -7?.89:1)*expand
        const lift=random(-.34,.72)+random(.19,.55)*t+(i>rows+1?.31:i>rows?.091:0)
        const f=vec(cos(a),lift+(young?.238:.02),sin(a)).normalize()
        const u=vec(-sin(a),random(-.5,.5),cos(a)).normalize()
        const up=u.clone().cross(f).normalize()
        if(up.y<0)up.negate()
        const bend=random(-.164,.252),curl=random(-.12,.12)
        const along=t=>origin.clone().addScaledVector(f,l*t).addScaledVector(up,l*bend*sin(PI*t))
          .addScaledVector(u,l*curl*sin(t*4.1))
        const hue=tint(color,random(.752,1.14))
        const across=u.clone().addScaledVector(up,random(-1.5,1.5))
        frill(origin,along(.46),along(1),across,.028*s,hue,t)
        for(let k=1;k<=6;k++){
          const q=.124*k,base=along(q)
          for(const d of [-1,1]){
            const end=along(random(.54,.72)+.357*q)
              .addScaledVector(u,d*l*(.56-.51*q)*random(.66,1.14))
              .addScaledVector(up,l*random(-.083,.19))
            const mid=base.clone().lerp(end,.52).addScaledVector(up,l*random(-.044,.071))
            frill(base,mid,end,across,.0189*s,hue,t)
            if(k<5 && (t<.566||k%2===0)&&j%3!==1){
              frill(mid,mid.clone().lerp(end,.49).addScaledVector(u,d*l*.086),
                end.clone().addScaledVector(u,d*l*.128).addScaledVector(f,-.082),up,.0113*s,hue,t)
            }
          }
        }
      }
    }
    // The last unexpanded node carries fine whorls growing outwards
    // from a ball of tiny, upright leaves. The smaller leaflets split in
    // pairs in the plane of their pinna.
    const crown=rng(Math.floor((85+x*3+z+tall)*73181))
    const broad=pale?1.17:1
    const n=tall>14.51?44:23
    for(let j=0;j<n;j++){
      const a=j*2.39996+phase
      const y=mix(-.31,.993,(j+.3)/n)
      const r=sqrt(1-y*y)
      const start=pos(1).add(vec(.089*cos(a),.27*s*y,.089*sin(a)))
      const dir=vec(cos(a)*r*broad,(pale?.58:.82)*y,sin(a)*r*broad)
      const length=crown(.65,1.06)*s*canopy
      const left=vec(-sin(a),crown(-.38,.38),cos(a)).normalize()
      const normal=vec().crossVectors(left,dir).normalize()
      const axis=left.clone().addScaledVector(normal,crown(-.92,.92))
      const hue=tint(blend(paleTip,pale?[255,236,177]:[242,245,68],crown(.07,.79)),crown(.71,1.02))
      const tip=start.clone().addScaledVector(dir,length)
      const center=start.clone().lerp(tip,.53).addScaledVector(normal,length*crown(-.09,.16))
      frill(start,center,tip,axis,.017*s,hue,1)
      for(let k=0;k<5;k++){
        const f=.13+.126*k
        const b=f<.53?start.clone().lerp(center,f/.53):center.clone().lerp(tip,(f-.53)/.47)
        for(const sign of [-1,1]){
          const end=b.clone().addScaledVector(dir,length*crown(.52,.9)*(1-f)).addScaledVector(left,sign*length*(.293-.231*f))
          const mid=end.clone().lerp(b,.59).addScaledVector(normal,length*crown(.024,.129))
          frill(b,mid,end,axis,.0127*s,hue,1)
        }
      }
    }
    if(random()<.81)bubble(pos(.99),random(.027,.048),id,1)
    if(g.length>62500)flush()
  }
  if(section!==2){
    // Place the four high crowns in three dimensions from the side and
    // front photographs. Shorter stems fill in below, leaving visible gaps
    // between the bright tips.
    for(let j=0;j<crowns.length;j++){
      const [x,z,h,dx,dz,pale]=crowns[j]
      if(j<7){
        if(g.length)flush()
        whorls(j,crowns[j],g,stem)
        flush()
      }else plume(x,z,h,dx,dz,pale,1.162)
    }
    random=rng(2002103303)
    for(let i=0;i<13;i++){
      const x=random(-14.39,-8.82),z=random(-9.1,-3.37)
      plume(max(x,-12.83),z,random(9.22,12.41),random(-.42,1.71),random(-.22,1.2),i%17===0,random(.67,.931))
    }
    for(let i=0;i<21;i++){
      const x=random(-13.551,-11.47),z=random(-8.98,-3.24)
      plume(x,z,terrain(x,z)+random(1.341,3.54),random(-.24,1.37),random(-.2,1.27),false,random(.64,.986))
    }
    fans(0,9,()=>g,flush,stem)
    if(g.length)flush()
  }
  random=rng(3960271081)
  // Thousands of individually rooted moss sprays. Leaf pairs alternate
  // around each stem and thin out towards the translucent new growth.
  function spray(x,y,z,h,dx,dz,small=false,dorsal=false,turning=false){
    const phase=random(0,TAU)
    const color=blend([72,104,7],[168,198,21],random())
    const gold=blend([117,73,12],[179,137,39],random())
    const base=vec(x,y,z),tip=vec(x+dx,y+h,z+dz)
    const mat=z>1&&x> -9.231&&x<3.27&&y>4.65
    const crown=mat&&!small
    if(crown&&!dorsal)mossGrowth(base,tip,phase)
    if(mat&&!dorsal)indent(base,tip,h,small,phase)
    // The undercut opens towards the short pane, where a low mat
    // clings to the grains. Long wisps are sparse on the outer side.
    if(x< -13.56&&y<2.43&&z>4.31&&z<9.211){
      const border=smooth(-13.53,-14.792,x)*smooth(4.31,5.51,z)
      const cap=1.809+.21*abs(z-7.066)+.16*sin(phase*6.1)
      tip.y=mix(tip.y,min(tip.y,cap),border)
      tip.x=max(-14.873,tip.x+border*.161)
      tip.z=min(tip.z,9.48-.153*sin(phase*2.95))
    }
    if(x< -13.17&&y<2.53&&z>4.53&&z<9.232){
      const cap=2.164+.165*abs(z-7.04)+.109*cos(phase)
      tip.y=min(tip.y,cap-.487*smooth(5.32,6.85,z)+.17*smooth(7.81,8.48,z))
    }
    if(x< -10.147&&z>4.61&&y<3.3){
      const under=smooth(4.443,5.301,z)*smooth(-9.981,-11.391,x)
      const cap=2.29-.411*smooth(5.118,8.17,z)+.191*cos(x*2.73+phase)
      tip.y=max(y+.043,tip.y-under*max(0,tip.y-cap))
    }
    if(!turning&&crown&&x>1.34&&h>1.12&&z>5.318){
      tip.z+=.273*sin(1.78*phase+2.34*x)
      tip.x+=.191*sin(phase)
    }
    // The other side of the arch is exposed below the foliage. Shade
    // drives its older growth inland, leaving more of the curved base.
    if(!turning&&crown&&x>-.67&&z>6.241){
      const turn=smooth(-.67,.47,x)*smooth(6.241,8.622,z)
      tip.z-=turn*(.371+.266*sin(phase)+.116*h)
    }
    if(!turning&&mat&&x>-.967&&z>6.285){
      const round=smooth(-.936,1.481,x)*smooth(6.285,8.477,z)
      base.z-=.834*round
      tip.z-=.553*round
    }
    if(mat&&tip.z>7.286&&x< -5.32){
      tip.z-=.439*smooth(7.286,8.79,tip.z)*smooth(10.173,11.139,tip.y)
    }
    if(crown&&tip.x> -4.92){
      const reach=smooth(-4.92,-1.036,tip.x)
      tip.y-=reach*smooth(10.781,13.662,tip.y)*(.341+.253*cos(phase))
    }
    if(small&&x>4.137&&x<11.611&&z>5.871){
      const curl=smooth(4.137,5.703,x)*smooth(5.871,6.457,z)
      tip.y=mix(tip.y,base.y+h*.312,curl)
      tip.x+=.137*curl*sin(phase)
    }
    if(crown&&x< -5.27&&z>6.732){
      const shelf=smooth(-5.27,-6.685,x)*smooth(6.428,7.356,tip.z)
      const low=11.564+.893*cos(phase*.62)+.69*smooth(8.603,7.071,tip.z)
      tip.y-=shelf*max(0,tip.y-max(low,base.y+.351))*.941
    }
    const terminal=crown&&!turning?smooth(11.89,14.11,tip.y):0
    if(terminal>0){
      const depth=smooth(1.174,1.951,tip.z)*smooth(6.935,6.224,tip.z)
      tip.y-=terminal*depth*(.394+.261*cos(phase*2.3+z))
      if(tip.x < -3.219)tip.z=mix(tip.z,z,.163*terminal*depth)
    }
    if(crown)combEdge(base,tip,phase)
    // Trim the most exposed corner against the outside face of the arch.
    if(mat&&base.x< -7.07&&z>6.342&&base.y>9.736){
      const gather=smooth(6.342,7.113,z)*smooth(-7.07,-7.993,base.x)
      base.x+=gather*.83
      base.y=min(base.y,archRoof(base.x,base.z)-.071)
      tip.x+=gather*max(.324,-6.906-tip.x)
      tip.z-=gather*.62
    }
    const bubbleHeight=tip.y
    if(crown)featherCrown(base,tip,phase)
    const id=stem(base,tip,small?.092:.176,.66)
    const n=small?h>.391?9:7:Math.floor(random(13,22))
    const flex=small?sat(h*1.04,.112,.54):sat(h*1.23,.23,1)
    const ps=[]
    const wavy=random(.74,1.6)
    for(let i=0;i<=n;i++){
      const t=i/n,osc=flex*(sin(t*PI)*.126+.061*t)
      const p=base.clone().lerp(tip,t)
      if(turning){
        const shag=smooth(10.12,6.552,p.y)
        const curl=shag*(.195+.813*sin(t*PI))
        p.x+=curl*(.126*sin(33.79*t+phase*2.618)+.081*sin(54.621*t+phase*3.166))
        p.z+=curl*(.127*cos(37.2*t+phase)+.063*cos(52.621*t-phase*2.166))
        p.x+=sin(t*PI)*(.197+.117*cos(phase))
        p.z+=sin(t*PI)*(.149-.317*sin(phase*3.66))
      }
      if(dorsal&&x< -6.401&&z>8.429)p.z-=.11*h*sin(t*PI)
      const lean=!small?smooth(1.41,3.61,h):0
      p.x-=sin(PI*t)*lean*(.053+.117*sin(2*x+z)+.147*sin(3.98*phase))
      p.x+=osc*(1.-.36*lean)*sin(phase+t*(small?3.7:7)*wavy)+.033*flex*sin(t*(small?8:19)+phase)
      p.z+=osc*(1.-.26*lean)*cos(phase+t*(small?4.8:9)*wavy)+.043*flex*cos(t*(small?11:25)+phase)
      if(lean>.17){
        const w=lean*sin(PI*t)
        p.x+=w*(.117*sin(phase+t*5.411)+.071*sin(2.731*phase+t*7.123))
        p.z+=w*.113*cos(phase*2.684+t*5.017)
      }
      if(turning&&x>.083&&x<3.16&&z>3.3){
        const drift=smooth(6.39,8.72,p.y)*(1.-.62*smooth(6.434,8.217,z))
        p.z+=sin(PI*t)*drift*(.222+.142*sin(phase*3.17))
      }
      if(terminal>0){
        const ease=.798*terminal*smooth(.449,.97,t)
        p.x=mix(p.x,mix(base.x,tip.x,t),ease)
        p.z=mix(p.z,mix(base.z,tip.z,t),ease)
      }
      ps.push(p)
    }
    g.kind=M.moss
    const width=small?(mat?.0159:.0113):random(.0089,.0177)*(turning?2.13:crown?1.91:1)
    const bark=blend(gold,[82,104,11],smooth(.581,2.312,x)*smooth(7.717,8.56,z))
    const hue=t=>turning?tint(blend([67,106,5],color,smooth(.03,.6,t)),.751+.337*t):tint(blend(bark,color,smooth(.04,small?.23:.444,t)),.578+.581*t)
    g.hose(ps,t=>width*(1-.28*t)*(crown?1.057+.157*cos(t*73.7+phase):1),t=>hue(t),small?3:4,t=>[0,t,id,t])
    for(let j=0;j<n;j++){
      const a=phase+j*2.41,t=(j+1)/n
      const p=ps[j],q=ps[j+1],w=width*(small&&j>=6?1.097+.25*sin(phase+j*3.75):random(.736,1.361))
      const c=hue(t)
      const spike=!small&&j%5===2
      for(const sign of [-1,1]){
        const f=vec(cos(a)*w,0,sin(a)*w)
        const across=vec(sin(a)*sign,.6,-cos(a)*sign)
        const tip=q.clone().addScaledVector(across,w*(turning?(3.401-1.94*t):spike?(crown?1.912:4.68):crown?1.19:1.89))
        // The translucent, ovate tips clasp the axis. Alternating
        // leaflets are asymmetric, glossy and slightly folded.
        if(!small){
          const amount=sat(1.31*t)
          tip.lerp(p,amount*(.16+.27*cos(j*1.21+phase)**2))
          tip.y+=amount*w*1.25
          f.multiplyScalar((1+.43*amount)*(turning?.968:crown?.629:1))
        }
        const mid=p.clone().lerp(tip,.59).addScaledVector(across,w*.79)
        const k=g.length
        g.point(p,c,[0,t,id,j/n])
        g.point(mid.clone().sub(f),c,[-1,t,id,t])
        g.point(mid.clone().add(f),c,[1,t,id,t])
        if((!small&&j>n*.46)||(small&&j>=n-2)){
          const curl=mid.clone().lerp(tip,.73).addScaledVector(across,w*.31)
          g.point(curl.clone().addScaledVector(f,-.74),tint(c,1.09),[-.71,t,id,t])
          g.point(curl.clone().addScaledVector(f,.71),tint(c,1.125),[.71,t,id,t])
          g.point(tip,tint(c,1.25),[0,t,id,t])
          g.index.push(k,k+1,k+2,k+1,k+3,k+2,k+2,k+3,k+4,k+3,k+5,k+4)
          g.blade?.(k,4)
        }else{
          g.point(tip,tint(c,1.13),[0,t,id,t])
          g.index.push(k,k+1,k+2,k+2,k+1,k+3)
        }
      }
      if(spike&&j<n-3){
        const scale=random(.11,.37)*(1.-terminal*smooth(.215,.793,t)*.73),hand=random.sign()
        const b=ps[j+1].clone().add(vec(scale*cos(a),.042,scale*sin(a)))
        const end=ps[j+3].clone().add(vec((scale+.15*(1.-.81*terminal))*cos(a),random(-.17,.31)*(1.-.728*terminal),scale*sin(a)*hand))
        g.hose([p,b,end],v=>w*(.79-.65*v),c,3,v=>[0,t,id,(j+3*v)/n])
      }
    }
    if(turning&&random()<.15+.74*smooth(7.311,9.847,bubbleHeight)){
      const k=n-(random()<.53?0:Math.floor(random(1,6)))
      bubble(ps[k],random(.019,.036),id,k/n)
    }
    if(!small&&random()<(turning?.113:.31))bubble(ps[n],random(.013,.032)*(crown?1.216:1),id,1)
    if(!small&&id%4===1&&(!turning||bubbleHeight>8.675))bubble(ps[n-3],.026+.012*cos(phase),id,(n-3)/n)
    if(crown&&id%5<2&&(!turning||bubbleHeight>8.321)){
      const k=n-2-Math.floor(.38*n*(1.+cos(phase)))
      bubble(ps[k].clone().add(vec(width*.92,.019,width*.781)),width*(1.023+.237*cos(phase*2.6)),id,k/n)
    }
    if(g.length>64000)flush()
  }
  if(section!==2){
    // The high moss has a lobed silhouette in the front elevation, yet
    // extends almost the whole depth of the tank as seen from the sides.
    for(let i=0;i<2119;i++){
      const x=random(-8.11,2.74),z=random(1.27,8.89)
      const y=archRoof(x,z)
      if(y<5||x>2.08&&z>7.42)continue
      const tip=14.956-.178*(x+7.5)-.174*max(0,x+2.77)**1.57-.104*(z-3.54)**2-.29*max(0,3.46-z)-1.28*smooth(4.23,6.86,z)+.19*sin(x*1.84+.53*z)+.17*sin(x*.42-z*1.93)
      const mound=.547*smooth(2.1,4.03,z)*smooth(6.81,5.523,z)
      const h=max(.5,tip-y+mound)
      spray(x,y-.195,z,h*random(.518,1.04),random(.091,2.117),random(-1.01,.694)-.54*smooth(3.9,7.67,z))
      if(i%3!==0)spray(x,y-.099,z,h*random(.11,.5),random(-.46,.57),random(-.68,.57),true)
    }
    // A cascade down the rear wall and a fringe in the driftwood forks.
    for(let i=0;i<840;i++){
      const x=random(-8.27,.56),z=random(-3.53,1.34),y=terrain(x,z)
      if(x>-5.38&&x<.35)continue
      spray(x,y-.06,z,max(.33,archRoof(x,3)-y)*random(.37,1.06),random(-.34,.57),random(-.57,.34))
    }
    for(let i=0;i<802;i++){
      const x=random(-8.27,2.18),y=archRoof(x,8.86)
      if(y>5.4)spray(x,y-.078,random(8.41,8.92),random(.19,.93),random(-.49,.59),random(-.13,.49),true)
    }
    for(let i=0;i<516;i++){
      const x=random(-5.096,-.53),z=random(-3.84,-2.49),y=terrain(x,z)
      spray(x,y-.081,z,random(1.53,2.88)*.912,random(-.54,.63),random(-.76,.57))
    }
    for(let i=0;i<355;i++){
      const w=random(),x=mix(-9.86,.77,w),z=mix(-3.77,-4.62,w)+random(-.33,.31)
      const y=10.95+.96*(1-w)**2-.12*sin(8*w)
      spray(x,y+.31*(1-w),z,random(.15,.75)*(1-.57*w),random(-.47,.41),random(-.2,.27),true)
    }
    for(let i=0;i<717;i++){
      const a=random(0,TAU),r=2.1*sqrt(random()),x=12.63+r*sin(a),z=6.47+r*cos(a)
      spray(x,terrain(x,z),z,random(.81,2.382)*(1-r/2.83),random(-.21,.21),random(-.13,.12),true)
    }
    for(let i=0;i<379;i++){
      const x=i<186?random(3.54,14.46):random(-14.56,14.54)
      let z=i<186?random(2.15,9.39):random(-9.13,9.38)
      if(abs(x-den.x)<1.27&&abs(z-den.z)<2.37)z=-3.076
      if(abs(x+2)<2.7&&z>3.4)continue
      const h=random(.17,i<186?.75:.61)
      for(let j=0;j<6;j++){
        const a=random(0,TAU)
        spray(x+random(-.16,.16),terrain(x,z),z+random(-.16,.16),h*random(.63,1.24),.25*cos(a),.25*sin(a),true)
      }
    }
    flush()
    random=rng(1520198008)
    // Ferns skirt both sponges. Their tallest tips reappear above the rim
    // of the foam as the viewer passes behind the tank.
    broad(13.98,-6.31,11,9.56,true)
    broad(13.82,-8.46,7,11.42,true,.63)
    broad(1.45,-6.91,6,9.41,true)
    broad(13.55,-7.38,23,3.14)
    broad(13.95,-5.33,11,2.41)
    broad(1.76,-8.57,12,3.31)
    broad(13.693,-3.926,8,1.329)
    broad(11.37,1.403,9,.742)
    plume(-13.35,-3.19,9.223,1.81,.136,false,.891)
    plume(-13.98,-4,10.86,.343,1.63,false,.92)
    plume(-14.58,-6.2,9.51,1.34,-.29,false,.69)
    plume(-14.25,-8.17,10.53,.65,.41,false,.81)
    flush()
    // Red-brown rhizoids knit together the base of the moss. Individual
    // threads bow outward, growing paler where they meet the water.
    for(let i=0;i<832;i++){
      const x=random(-7.34,2.85),z=random(8.213,8.593)-.596*smooth(-3.571,2.161,x)
      const y=archRoof(x,z)
      if(y<4.51)continue
      const a=random(-.67,.67),h=random(.184,1.2),phase=random(0,TAU)
      const base=vec(x,y-.026,z),rise=vec(x+a,y+h,z+random(-.21,.124)-.19*smooth(-4.25,1.82,x))
      const id=stem(base,rise,.04,1.8)
      g.kind=M.frond
      const points=Array.from({length:10},(_,k)=>{
        const t=k/9
        return base.clone().lerp(rise,t).add(vec(.117*sin(t*8+phase),.091*sin(t*7+phase),.109*cos(t*12+phase)))
      })
      const hue=tint([148,106,34],random(.493,1.091))
      g.hose(points,t=>.0202*(1-.731*t),t=>blend(hue,[166,157,34],t**2),3,t=>[0,t,id,t])
      if(g.length>61000)flush()
    }
    // A low mat is visible through the front arch, and at the feet of
    // the lattice. It collects sediment in the gaps between the beads.
    for(let k=0;k<648;k++){
      const x=k<275?random(-4.71,-1.79):random(10.62,14.41)
      const z=k<275?random(3.08,7.9):random(4.37,8.93)
      spray(x,terrain(x,z)-.046,z,random(.24,.93),random(-.26,.26),random(-.27,.27),true)
    }
    // Rootlets follow the raised grain of the top fork of the branch.
    // Each strand is connected to the trunk, including along the lower edge.
    for(let k=0;k<576;k++){
      const j=17+Math.floor(random()**2.43*24),a=timber[0][j],b=timber[0][j+1]
      const v=random(),r=mix(a.r,b.r,v),yaw=random(-1.09,1.16)
      const base=a.p.clone().lerp(b.p,v).add(vec(0,r*cos(yaw)*.89,-r*sin(yaw)*.833))
      const leg=random(-.37,.83),lift=random(.139,.71)*(1.47-j/49)*mix(.646,.244,smooth(22,32,j)),side=random(-.29,.3)
      const tip=base.clone().add(vec(leg,lift,side))
      const id=stem(base,tip,.053,1.12)
      const phase=random(0,TAU)
      const points=Array.from({length:12},(_,i)=>{
        const t=i/11
        return base.clone().lerp(tip,t).add(vec(.082*sin(phase+t*7),.068*sin(phase+t*7)+.032*sin(t*19),.07*cos(phase+14*t)))
      })
      const c=blend([146,104,47],[157,181,18],random()*(1.-.56*smooth(27,39,j)))
      g.kind=M.frond
      g.hose(points,t=>.015*(1-.77*t)*(1-.61*smooth(27,39,j)),c,4,t=>[6.7,t,id,t])
      if(k%4===0)spray(base.x,base.y+.041,base.z,lift*.73,leg*.86,side*.87,true)
      if(g.length>64000)flush()
    }
    // Moss in the shadow of the ceramic ledge and a narrow fringe of fine
    // plants around the rear filter inlet. Small groups keep gaps for feet.
    for(let j=0;j<3;j++)for(let k=0;k<253;k++){
      const x=j===0?random(-14.89,-10.71):j===1?random(-5.46,-1.06):random(12.12,14.78)
      const z=j===0?random(5.31,9.45):j===1?random(-9.69,-7.35):random(-9.59,-6.26)
      let h=j?random(.27,1.51):random(.83,2.4)
      if(j===1)h*=.94-.89*smooth(-4.74,-5.33,x)
      spray(x,terrain(x,z)-.059,z,h,random(-.32,.32),random(-.25,.2),k%3!==0)
    }
    if(g.length)flush()
    broad(1.63,-7.27,4,14.19,true)
    broad(13.69,-7.52,4,14.53,true)
    // Tall tips peek above each of the sponge stacks.
    broad(6.29,-4.17,4,13.61,true)
    // Soft growth in the two pockets, below the left lip and above its
    // stem, then a carpet following the diagonal exposed beach.
    liverwort(-13.23,1.49,5.94,.37,.9,3.37,36)
    liverwort(-8.33,5.23,8.27,.91,.39,4.84,48)
    liverwort(-5.56,4.86,8.46,.618,.41,2.84,32)
    liverwort(-6.52,3.94,-7.66,1.09,.76,.971,68)
    liverwort(-3.89,3.56,-7.14,1.21,.76,1.21,83)
    for(let i=0;i<307;i++){
      const x=random(13.73,14.643),z=random(-2.23,4.65),y=terrain(x,z)
      spray(x,y-.067,z,random(.213,.657),random(-.31,.12),random(-.31,.24),true)
    }
    plume(-14.19,-4.47,9.49,.91,1.661,false,1.18)
    plume(-14.54,-5.42,9.71,.75,1.06,false,1.07)
    plume(-13.27,-4.04,9.41,-.67,.717,false,.94)
    plume(-13.86,-8.94,13.661,.15,-.21,false,1.22)
    broad(11.31,-3.12,6,11.66,true)
    broad(13.14,-5.25,5,3.553)
    broad(1.51,-7.41,9,3.119)
    broad(13.7,-7.85,6,4.73)
    broad(13.54,-4.97,5,9.686,true)
    plume(-9.81,-.711,12.117,1.13,.683,false,.863)
    // Smaller shoots cross the shoulder of the ceramic lip at the left
    // pane. Leave spaces through which the box and rock can still be seen.
    for(let i=0;i<109;i++){
      const x=random(-8.27,-5.12),z=random(5.71,8.72)
      const base=archRoof(x,z)
      spray(x,base-.09,z,max(.43,random(12.47,13.88)-base),random(-.52,.83),random(-.06,.476))
    }
    broad(13.51,-7.54,4,14.72,true,.24)
    broad(12.98,-4.23,5,3.13)
    broad(1.29,-8.93,8,2.59)
    broad(5.83,1.03,6,4.391)
    // A handful of copper braids run along the underside of the fork.
    for(let i=0;i<46;i++){
      const c=timber[1][i],p=c.p.clone().add(vec(0,-.11,-c.r*.85))
      spray(p.x,p.y,p.z,random(.037,.167),random(.04,.13),random(-.06,.04),true)
    }
    if(g.length)flush()
    // A fan of fine lime-green leaves seen between the taller ferns from
    // the right pane. Leave room at the base for the long green river stone.
    fans(9,12,()=>g,flush,stem)
    if(g.length)flush()
    random=rng(3893112972)
    // A smaller second ridge, just inside the shoulder of the arch, can
    // be seen through both side panels. Variations follow the crown rather
    // than the uneven surface on which each thread is rooted.
    for(let i=0;i<659;i++){
      const x=random(-7.98,-4.48),z=random(3.29,8.94)
      const base=archRoof(x,z)
      const v=1-smooth(4.39,7.63,z)
      const upper=14.472+.213*v+.29*sin(2.5*x+1.1*z)+.136*sin(3*x-2.3*z)
         -.219*(x+6.023)-.81*(1-v)*max(0,x+6.12)-1.46*smooth(5.26,8.94,z)
      const h=max(.31,upper-base)*random(.56,1.056)
      spray(x,base-.092,z,h,random(.761,1.72),random(-.19,.312))
    }
    // Broad arching leaves reach towards the front pane. The small rosette
    // next to the dark lava stone catches a stripe of light from above.
    broad(7.341,1.175,4,5.16)
    broad(10.224,1.018,4,3.04)
    // The partly buried side lip carries trailing tufts below the upper mat.
    for(let j=0;j<89;j++){
      const x=random(-14.87,-13.41),z=random(8.37,9.81)
      spray(x,terrain(x,z)-.097,z,random(.64,2.56),random(-.1,.32),random(-.39,.146))
    }
    if(g.length)flush()
    // The short sprays on the far shoulder curve toward the light. They
    // close the gap between the two branches as seen from the right pane.
    for(let i=0;i<435;i++){
      const x=random(-5.39,.071),z=random(1.44,2.54)
      const base=archRoof(x,z)
      if(base<5.06)continue
      const upper=14.42-.37*smooth(-4,-1,x)-1.16*smooth(-2.72,-.13,x)
        +.26*sin(x*3.39+z)+.21*cos(7.71*z+x*2.21)
      const tilt=random(-.91,.94),back=random(-1.14,.102)
      spray(x,base-.083,z,max(.71,upper-base)*random(.668,1.035),tilt,back)
    }
    if(g.length)flush()
  }
  // The arching Anubias in front of the fern is visible in two
  // elevations. Trace the central vein in space and curve a single
  // continuous paddle around it, keeping the petiole on the rhizome.
  function paddle(start,root,landmarks,span,camber,colour,twist){
    const rhizome=vec(start,terrain(start,root)-.067,root)
    if(start>11.23&&start<11.81&&root>1.84&&root<2.89){
      // Anubias attaches to the pitted crown. Its petioles start
      // above the rim of the rock, leaving the near face exposed.
      const {p,r}=rocks.find(s=>s.p.x===11.46)
      const w=((start-p.x)/r.x)**2+((root-p.z)/r.z)**2
      rhizome.y=p.y+sqrt(max(.12,1-w))*r.y-.104
    }
    if(start>4.58&&start<5.06&&root>6.011&&root<6.41){
      const {p,r}=rocks.find(s=>s.p.x===4.345)
      const w=((start-p.x)/r.x)**2+((root-p.z)/r.z)**2
      rhizome.y=p.y+sqrt(max(.12,1-w))*r.y-.113
    }
    if(start>13.219&&start<13.392&&root< -3.25&&root>-3.795)rhizome.y=4.926
    if(start===9.43&&root===5.926){
      const {p,r}=rocks.find(s=>s.p.x===9.191)
      const w=((start-p.x)/r.x)**2+((root-p.z)/r.z)**2
      rhizome.y=p.y+sqrt(max(.12,1-w))*r.y-.09
    }
    const vein=new THREE.CatmullRomCurve3(landmarks.map(p=>vec(...p)))
    const shoulders=landmarks[0].length===4
    // These leaves face the side light and bend back at their tips. Use
    // the lateral frame to avoid a half-turn as the vein becomes vertical.
    const lateral=shoulders&&start>13.22&&start<13.39&&root< -3.25&&root>-3.795
    // These larger blades have individually measured rolls along their
    // midribs. Smoothly interpolate their inclination in the tangent frame.
    function inclination(t){
      const j=Math.min(landmarks.length-2,Math.floor(t*(landmarks.length-1)))
      const a=landmarks[j][3],b=landmarks[j+1][3]
      const q=t*(landmarks.length-1)-j
      const h=(b-landmarks[max(j-1,0)][3])*.5
      const k=(landmarks[min(j+2,landmarks.length-1)][3]-a)*.5
      return mix(a,b,q*q*(3-2*q))+q*(1-q)*((1-q)*h-q*k)
    }
    const base=vein.getPoint(0),tip=vein.getPoint(1)
    const joint=vein.getTangent(0),reach=base.distanceTo(rhizome)
    const stemCurve=shoulders?new THREE.CatmullRomCurve3([
      rhizome,rhizome.clone().lerp(base,.48).add(vec(-.059,.084,.111)),
      base.clone().addScaledVector(joint,-min(.282,reach*.185)),base
    ]):new THREE.CatmullRomCurve3([rhizome,rhizome.clone().lerp(base,.44).add(vec(-.31,.08,.13)),
      base.clone().addScaledVector(vein.getTangent(0),-.372),base])
    const id=stem(rhizome,tip,.707*span,1.26,[...stemCurve.getPoints(10),...vein.getPoints(8).slice(1)])
    g.kind=M.frond
    g.hose(stemCurve.getPoints(15),t=>shoulders?.046-.016*t:.06-.023*t,t=>tint(colour,.79+.304*t),9,t=>[1.48,t,id,.55*t])
    g.kind=M.leaf
    const axis=vec(),normal=vec(),d=vec(),a=vec(),out=vec()
    g.patch(22,48,(u,v)=>{
      const c=vein.getPoint(v),w=2*u-1,f=Math.abs(w)
      const scale=.014+.94*Math.pow(Math.sin(Math.PI*v),shoulders?.672:.655)*(shoulders?1.268-.542*v:1.19-.422*v)
      const width=span*scale*(1+.036*sin(12*v+twist)+.029*sin(21*v+1.67*w))
      const tan=vein.getTangent(v)
      if(lateral)axis.set(0,-tan.z,tan.y).normalize()
      else axis.set(tan.z,0,-tan.x).normalize()
      normal.crossVectors(tan,axis).normalize()
      const roll=shoulders?inclination(v):root< -8.64?
        twist*(.914+.116*v)+.137*sin(v*5.871+twist):
        twist*(.546+.72*v)+.243*sin(v*6.17+twist)
      d.copy(axis).multiplyScalar(cos(roll)).addScaledVector(normal,sin(roll))
      a.crossVectors(tan,d).normalize()
      const curl=camber*f**(shoulders?1.64:1.29)+(shoulders?.039:.073)*sin(12*v+2*w)*f*f
      const ripple=(shoulders?.0072:.019)*sin(28*v+twist+8*f)*f
      out.copy(c).addScaledVector(d,w*width).addScaledVector(a,width*(ripple-curl))
      out.addScaledVector(tan,.077*scale*w*w*sin(7*v+w))
      g.point(out,tint(colour,.82+.14*v+.053*cos(5*v+w)+.051*f),[w,v,id,.55+.45*v])
    })
  }
  if(section!==2){
    paddle(6.542,-.814,[[5.892,8.342,-.382,.33],[5.716,8.561,-.189,.55],
      [5.32,8.692,.202,.62],[4.911,8.567,.551,.614],[4.672,7.934,.981,.78]],.46,.231,[61,119,17],.434)
    paddle(6.21,.697,[[6.,6.984,-.418],[7.44,7.548,-.082],[8.46,7.665,.472],[9.234,7.262,.847]],.714,.313,[64,112,27],-.216)
    paddle(9.26,.525,[[9.503,5.811,.676],[9.661,6.769,1.88],[10.01,6.71,3.06],[10.02,6.14,3.931]],.755,.289,[57,114,17],-.17)
    paddle(9.21,.64,[[9.017,6.117,.871],[9.15,7.739,1.78],[10.06,7.694,2.34],[11.53,7.238,2.87]],.542,.241,[48,106,22],.54)
    paddle(5.42,-.39,[[5.881,6.249,.521],[5.911,7.245,1.47],[6.6,7.162,2.597],[6.935,6.52,3.16]],.662,.217,[56,108,28],.21)
    if(g.length)flush()
  }
  if(section===1){
    if(plants.length!==fork)throw Error('Stale spring numbering')
    return complete()
  }
  random=rng(3191053065)
  // Dark, fine moss attaches under the ledge and inside the small
  // grazing lattice. Both patches are attached to the substrate.
  for(let i=0;i<189;i++){
    const x=random(-14.958,-13.31),z=random(4.47,7.56)
    const ground=terrain(x,z)
    const top=mix(3.825,2.393,smooth(4.64,7.73,z))-random(0,1.023)
    spray(x,ground-.076,z,max(.33,top-ground),random(-.62,.17),random(-.533,.171),i%4!==0)
  }
  for(let i=0;i<213;i++){
    const angle=random(0,TAU),r=sqrt(random())*1.59
    const x=12.164+cos(angle)*r,z=7.22+sin(angle)*r,y=terrain(x,z)
    const h=(5.33-1.04*r-y)*random(.484,1.154)
    spray(x,y-.07,z,max(.417,h),random(-.33,.21),random(-.33,.27),i%4!==0)
  }
  for(let i=0;i<68;i++){
    const x=random(-8.1,-6.23),z=random(5.16,6.032),y=archRoof(x,z)
    const h=random(13.02,14.126)-y
    spray(x,y-.065,z,max(.29,h),random(.17,.72),random(-.12,.14))
  }
  // A high outside cluster is visible alongside the clear suspension.
  for(let k=0;k<218;k++){
    const z=random(4.71,6.338),x=random(-7.921,-6.52)
    const y=archRoof(x,z)
    const upper=14.118+.181*sin(z*3.551+x)+.117*cos(x*4.913+z*2.17)
      -.481*smooth(5.82,6.33,z)
    spray(x,y-.077,z,max(.23,upper-y)*random(.538,1.028),random(-.153,.871),random(-.093,.112),false,true)
  }
  // A few pale rhizoids hang down over the top split.
  for(let j=0;j<103;j++){
    const v=14+Math.floor(random()**1.78*22)
    const {p,r}=timber[0][v]
    const root=p.clone().add(vec(0,r*random(.637,1.064),-r*random(.26,.751)))
    const tip=root.clone().add(vec(random(-1.37,.51),random(-.726,.13),random(-.43,.21)))
    const id=stem(root,tip,.043,.761)
    const phase=random(0,TAU)
    const points=Array.from({length:21},(_,k)=>{
      const t=k/20
      return root.clone().lerp(tip,t).add(vec(.117*sin(phase+t*8),.119*sin(phase*2+t*9)+.054*sin(22*t),.094*cos(phase+14*t)))
    })
    g.kind=M.frond
    g.hose(points,t=>.018*(1-.67*t),tint([162,151,27],random(.82,1.41)),4,t=>[0,t,id,t])
    if(g.length>61220)flush()
  }
  if(g.length)flush()
  // The whorls around the left point of the shelf are taller and
  // thinner, with a few individual blades reaching the acrylic return.
  liverwort(-13.82,5.13,7.417,1.07,1.17,5.641,71)
  liverwort(-12.37,5.19,8.216,1.14,.752,5.431,54)
  liverwort(-13.258,1.453,8.13,1.226,1.45,3.246,51)
  if(g.length)flush()

  // Broad leaves. These veins were located independently in the short
  // and long views and the span is rolled around each spatial curve.
  paddle(7.656,-1.259,[[8.426,8.472,-1.129,-.221],[8.298,8.724,-.761,-.39],
    [8.16,8.916,-.347,-.159],[7.812,8.938,-.113,-.063]],.497,.055,[87,139,23],-.271)
  paddle(7.641,-.871,[[7.798,7.433,-.234,.154],[7.727,7.874,.268,.411],
    [7.727,8.206,.835,.372],[7.715,8.371,1.387,.675],[7.531,8.136,1.823,.49]],.649,.226,[54,108,11],.371)
  paddle(9.58,-1.67,[[9.91,5.16,-2.47],[10.3,6.474,-1.52],[10.45,6.916,-.28],[10.43,6.896,.59],[10.31,6.626,1.09]],.687,.231,[53,104,15],-.487)
  paddle(9.981,-.46,[[10.05,5.67,-1.35],[10.49,6.43,-.01],[10.97,6.84,.9],[11.17,7.07,1.98],[11.31,6.733,2.57]],.646,.519,[47,98,23],-.204)
  paddle(11.18,-2.63,[[11.5,5.43,-2.99],[12.48,6.07,-3.01],[13.31,6.2,-3.75],[13.55,5.85,-4.3]],.626,.266,[56,96,20],-.58)
  paddle(6.08,2.78,[[6.991,7.104,2.338],[7.419,7.39,2.836],[7.716,7.604,3.098],[8.014,7.416,3.684],[8.221,7.419,4.104]],.571,.265,[74,121,19],-.464)
  // A leaf curled towards the front of the shelter, rooted in the
  // seam below the green stone. It shades the gap between the rear rods.
  paddle(9.43,5.926,[[9.481,5.627,6.044,-.381],[9.615,6.121,6.442,-.764],
    [9.848,6.107,6.959,-1.038],[10.081,5.873,7.483,-1.218],
    [10.144,5.51,7.91,-1.451]],.646,.364,[44,82,13],-.813)
  broad(1.276,-8.17,11,3.61)
  broad(13.9,-7.68,8,4.23)
  broad(11.972,-3.778,12,2.684)
  if(g.length)flush()
  // Soil and rhizoids at the shelf. Young growth extends up into
  // the open water on the left, short of the curved acrylic bottom.
  liverwort(-13.656,4.818,6.497,.72,.782,6.84,24)
  liverwort(-12.16,4.715,5.13,1.034,.866,6.601,21)
  if(g.length)flush()
  for(let i=0;i<112;i++){
    const x=random(-8.026,-7.07),z=random(8.21,8.923)
    const y=archRoof(x,z)
    const height=max(.247,random(11.76,12.76)-y)
    spray(x,y-.112,z,height,random(-.34,.936),random(-.059,.314))
  }
  for(let i=0;i<87;i++){
    const x=random(-14.892,-13.846),z=random(7.7,8.941)
    const y=terrain(x,z)
    spray(x,y-.06,z,max(.31,random(3.85,4.968)-y),random(-.319,.318),random(-.253,.379),i%3!==0)
  }
  shore(()=>g,flush,stem,bubble)
  if(g.length)flush()
  // Creeping lobes carry the planted bank all the way to the ceramic
  // edge. The low mat below it leaves room around the grazing ledge.
  random=rng(7764103)
  liverwort(-14.116,4.889,6.287,.52,1.572,1.041,81)
  liverwort(-14.341,4.811,4.27,.53,.99,1.161,61)
  liverwort(-12.128,4.897,8.537,1.913,.41,1.352,64)
  liverwort(-7.371,4.817,8.296,1.133,.38,1.382,38)
  liverwort(-13.612,2.863,3.069,.69,.591,2.212,78)
  if(g.length)flush()
  for(let k=0;k<138;k++){
    const x=random(-14.83,-13.648),z=random(1.104,3.702)
    const bottom=terrain(x,z)
    // Under the raised shelf, the darker low carpet stops at the
    // sloping edge of the sand. Leave clearance beneath the return.
    const fringe=smooth(2.257,3.642,z)
    const h=random(2.76,3.43)+.489*fringe
    spray(x,bottom-.066,z,max(.27,h-bottom),random(-.11,.294),random(-.066,.411))
  }
  // Scattered low crypts and feeding moss occlude the exposed edge
  // of the quartz bed behind the trellis, leaving the jade stone clear.
  broad(9.359,2.207,9,1.342)
  broad(9.664,2.911,6,1.121)
  for(let i=0;i<134;i++){
    const x=random(9.566,10.83),z=random(2.772,3.679),base=terrain(x,z)
    spray(x,base-.068,z,max(.18,random(4.665,5.107)-base),random(-.42,.12),random(-.07,.412))
  }
  if(g.length)flush()
  // A tapering green runner curls around the driftwood split, throwing
  // a scalloped shadow onto the lower branch and the breeding tube.
  for(let k=0;k<206;k++){
    const {p,r}=timber[0][random(8,25)|0]
    const h=random(.11,1.041)
    const x=p.x+random(-.11,.11),z=p.z-r*random(.491,1.147)
    spray(x,p.y+.426*r,z,h,random(-.591,.31),random(-.61,.038),true)
  }
  if(g.length)flush()
  for(let i=0;i<105;i++){
    const x=random(-4.974,-.832),z=random(-6.92,-5.82)
    const ground=terrain(x,z)
    spray(x,ground-.047,z,max(.34,random(4.425,6.462)-ground),random(-.581,.283),random(-.13,.734))
  }
  plume(-11.633,-9.09,14.468,1.27,.458,false,1.01)
  plume(-11.173,-8.49,12.972,-.153,.512,false,1.04)
  plume(-13.98,-7.88,14.784,.753,1.319,false,1.21)
  plume(-14.292,-7.17,13.868,1.38,1.084,false,1.123)
  plume(-13.81,-5.52,11.018,.86,.643,false,1.055)
  if(g.length)flush()
  // A small fan at the exposed foot of the lip, in front of the
  // undercut. Plant it in the narrow channel between ceramic and glass.
  for(let i=0;i<139;i++){
    const x=random(-14.631,-12.679),z=random(9.041,9.353),y=terrain(x,z)
    const h=(3.153-y+.311*cos(2.31*x)-.846*smooth(-13.809,-14.536,x))*random(.523,1.029)
    const front=vec(x+random(-.46,.367),y+h,z+random(-.11,.533))
    const root=vec(x,y-.114,z)
    front.x=max(-14.819,front.x+.267)
    const id=stem(root,front,.118,.663)
    const phase=random(0,6.28)
    const ps=Array.from({length:21},(_,i)=>{
      const t=i/20
      const p=root.clone().lerp(front,t)
      p.x=sat(p.x+.12*sin(phase+t*7.118)+.047*sin(phase+13*t),-14.941,-12.271)
      p.z+=.097*sin(phase+t*5)
      return p
    })
    const colour=blend([74,108,12],[126,177,26],random())
    g.kind=M.moss
    g.hose(ps,t=>.023*(1-.38*t),t=>tint(colour,.496+.434*t),4,t=>[0,t,id,t])
    for(let j=2;j<20;j++){
      const a=2.4*j+phase,t=j/20
      const base=ps[j],tip=ps[j+1].clone().add(vec(.171*sin(a),.061,.103*cos(a)))
      const mid=base.clone().lerp(tip,.621)
      const k=g.length
      for(const [u,w] of [[base,0],[mid,-1],[mid,1],[tip,0]]){
        const v=u.clone().add(vec(.055*w*cos(a),-.021*w,.038*w*sin(a)))
        g.point(v,tint(colour,.613+.487*t),[w,t,id,t])
      }
      g.index.push(k,k+1,k+2,k+2,k+1,k+3)
    }
    if(g.length>62000)flush()
  }
  if(g.length)flush()
  // New folded laminae hide the short petioles at the side of the shelf.
  liverwort(-14.497,4.601,5.76,.36,1.185,1.017,48)
  liverwort(-14.457,4.668,7.63,.29,.629,1.127,33)
  if(g.length)flush()
  whorls(7,[-11.086,-8.761,18.306,1.113,3.323,0],g,stem)
  flush()
  whorls(8,[-12.218,-8.161,16.519,3.323,2.412,0],g,stem)
  flush()
  whorls(9,[-6.641,-2.27,16.236,-.559,-1.064,0],g,stem)
  if(g.length)flush()
  // Fine, interwoven fans crawl along the shaded side of the fork.
  // The same spring bends a fork and both of its terminal branchlets.
  random=rng(525388)
  function tendril(base,tip,wide){
    // Thread the stem and both edges of each leaf around the outside
    // of the ceramic. The bend is gradual near the two ends of the tube.
    const near=abs(den.x-base.x)<3.12&&abs(den.z-base.z)<4.031&&base.y<7.64
    const wrap=q=>{
      if(!near)return q
      const lateral=q.x-den.x,vertical=q.y-den.y
      const r=hypot(lateral,vertical)
      const d=smooth(2.112,1.816,abs(q.z-den.z))*max(0,1.347-r)
      if(d>0&&r>.0001){q.x+=lateral*d/r;q.y+=vertical*d/r}
      return q
    }
    const hue=blend([47,87,5],[122,174,13],random())
    const phase=random(0,TAU),yaw=random(-.748,.77)
    const stages=wide?11:8
    // At the mouth of the den the stem grows out into shade, bends
    // down and turns back towards the filtered light in a loose spiral.
    const hang=wide?smooth(-3.703,-4.626,base.z)*smooth(-1.614,-2.843,base.x)*smooth(5.186,6.597,tip.y):0
    const stemAt=t=>{
      const p=base.clone().lerp(tip,t).add(vec(.123*sin(phase+t*7.9),.031*sin(9.4*t),.102*cos(phase+t*11.45)))
      if(hang){
        const drift=hang*smooth(.274,.84,t)
        p.z-=drift*(1.19+.284*sin(phase+4.631*t))
        p.x+=drift*(.379*cos(phase+t*9.37)-.249)
        p.y+=drift*(.656*sin(t*6.853-2.921)+.147*cos(t*18.681+phase))
      }
      return wrap(p)
    }
    const line=Array.from({length:stages+1},(_,i)=>stemAt(i/stages))
    const id=near?stem(line[0],line.at(-1),.216,1.11,line):stem(base,tip,.216,1.11)
    g.kind=M.moss
    g.hose(line,t=>.033-.019*t,t=>tint(hue,.394+.515*t),4,t=>[0,t,id,t])
    const piece=(a,b,t,v,turn,level)=>{
      const n=level===1?4:6,k=g.length
      const side=vec(-sin(turn),.17,cos(turn))
      const col=tint(hue,random(.64,1.082))
      for(let j=0;j<=n;j++){
        const u=j/n
        const mid=a.clone().lerp(b,u).addScaledVector(side,.061*sin(PI*u)*cos(phase+j*1.57))
        mid.y-=.08*sin(3.14*u)+hang*.085*sin(PI*u)*cos(phase+turn+2.1*u)
        const w=(1.+.158*hang)*(level?.022:.035)*(.97-.41*u+.312*sin(14*u+turn))
        const s=mix(t,v,u)
        for(let d of [-1,1]){
          const q=mid.clone().addScaledVector(side,w*d)
          q.y+=d*w*sin(phase+u*5.95)
          g.point(wrap(q),tint(col,.52+.47*s+.264*u),[d,s,id,s])
        }
        if(j){
          const p=k+j*2
          g.index.push(p-2,p-1,p,p,p-1,p+1)
        }
      }
    }
    for(let j=1;j<stages;j++){
      const t=j/stages,dir=phase+j*2.339
      const a=line[j],v=min(1,t+.171)
      const reach=random(.132,.46)*(wide?1.071:.626)
      const b=stemAt(v).add(vec(reach*cos(dir)+yaw*.229,.081*cos(4*dir)-.067*hang*smooth(.37,.87,t),reach*sin(dir)))
      piece(a,b,t,v,dir,0)
      for(const sign of [-1,1]){
        const turn=dir+sign*random(.261,1.083),l=(.83+sign*.176)*reach
        const c=b.clone().add(vec(l*cos(turn),random(.044,.21)-.087*hang,l*sin(turn)))
        piece(b,c,v,min(1,v+.092),turn,1)
      }
    }
    if(g.length>61500)flush()
  }
  // Rooted in the shadow behind the thin ceramic den.
  for(let i=0;i<418;i++){
    const x=random(-4.839,.45),z=random(-5.267,-3.168)
    const base=vec(x,terrain(x,z)-.127,z)
    const roof=7.919-.273*sin(2.381*x+z)+.259*cos(z*1.38)
    const h=max(.51,roof-base.y)*random(.513,1.071)
    const tip=base.clone().add(vec(random(-.571,.387),h,random(-1.293,-.331)))
    if(tip.x<-4.822){
      tip.x=max(tip.x,-4.886)
      tip.y=max(6.917,tip.y)
    }
    // Low light below the fork favours lateral growth around the
    // den. Preserve the tall, finely divided fronds at either end.
    const shelf=smooth(-.232,-3.44,x)*smooth(-3.762,-4.884,z)
    const dip=shelf*max(0,tip.y-6.398-.17*sin(2.42*x+z))
    tip.y-=.681*dip
    tip.z-=.251*dip
    tendril(base,tip,true)
  }
  // Low acidic green against the dark bank follows the wall of the tunnel.
  for(let i=0;i<122;i++){
    const x=random(-4.931,-1.631),z=random(-8.68,-6.269)
    const v=smooth(-8.78,-6.061,z)
    const root=vec(x,terrain(x,z)-.09,z)
    tendril(root,root.clone().add(vec(random(-.289,.212),random(.572,1.36)+.45*v,random(-.333,.193))),false)
  }
  if(g.length)flush()
  // A distinct Anubias rosette rises from the small, lower carpet.
  broad(-.72,-7.16,9,3.026)
  paddle(-.656,-7.81,[[-.419,5.834,-7.16],[.143,6.812,-7.198],[.762,7.238,-7.34],[1.203,7.044,-7.67],[1.289,6.813,-7.82]],.601,.413,[69,118,13],.256)
  paddle(-.644,-7.34,[[-.651,5.594,-7.519],[-.732,6.36,-7.569],[-1.041,6.807,-7.681],[-1.462,6.938,-7.891],[-2.016,6.926,-7.942]],.534,.385,[69,117,17],.393)
  paddle(-.94,-7.442,[[-.751,4.803,-7.783],[-.927,5.661,-7.978],[-1.477,5.948,-8.125],[-1.889,5.69,-8.29],[-1.918,5.28,-8.412]],.458,.347,[76,119,19],.172)
  paddle(-.714,-7.625,[[-.766,5.109,-7.451],[-.49,6.353,-7.751],[.246,6.578,-7.922],[.822,6.215,-8.134]],.687,.408,[64,104,18],-.344)
  if(g.length)flush()
  // Under the cap of the moss, a few shoots reach the falling edge.
  for(let i=0;i<216;i++){
    const x=random(-5.452,.794),z=random(1.351,2.192)
    const base=archRoof(x,z)
    if(base<5.206)continue
    const top=14.916-1.998*smooth(-2.531,1.141,x)+.24*sin(2.21*x+4.533*z)
    const scale=random(.643,1.018)
    spray(x,base-.074,z,max(.54,top-base)*scale,random(-.267,1.13),random(-1.74,-.56))
  }
  if(g.length)flush()
  // A narrow margin of moss hides the rim where the upper side of
  // the breeding tube emerges through the rough bank. Keep its mouth clear.
  for(let i=0;i<138;i++){
    const x=random(-7.956,-5.432),z=random(-6.85,-5.891)
    const roof=den.y+sqrt(max(0,1.219**2-(x-den.x)**2))
    const root=vec(x,max(terrain(x,z)-.107,roof),z)
    if(x<den.x-1.216){
      root.x=min(x,den.x-1.381)
      root.y=terrain(root.x,z)-.102
    }
    const h=max(root.y+.162,random(6.843,7.52))
    tendril(root,vec(root.x+random(-.336,.341),h,z+random(-.59,.219)),false)
  }
  for(let i=0;i<87;i++){
    const x=random(-14.04,-12.638),z=random(4.273,7.829)
    const root=vec(x+.061,trayTop(z)-.059,z)
    tendril(root,vec(max(-13.942,x+random(-.48,.04)),random(5.36,5.724),z+random(-.219,.31)),false)
  }
  if(g.length)flush()
  // A shaded ribbon attaches to the root above the sand path.
  random=rng(650912)
  liverwort(-10.84,8.161,-.739,.838,.273,2.16,41)
  liverwort(-12.91,4.31,-.24,.632,.44,2.413,24)
  liverwort(-11.294,7.791,-2.841,.492,.232,1.846,21)
  liverwort(-3.687,3.214,-8.714,1.724,.611,1.212,77)
  paddle(-1.522,-7.803,[[-1.106,5.146,-7.38],[-1.318,6.283,-7.965],[-1.699,6.803,-8.189],[-2.293,6.616,-8.168]],.486,.317,[76,129,23],.42)
  // A few stray rootlets tint the edge of the dark corner below the filter.
  broad(13.477,-8.723,6,4.039)
  broad(13.517,-8.795,4,3.581)
  if(g.length)flush()
  // A thread of lighter tufted growth fills the sky between the wood
  // and the fern, immediately behind the mound.
  random=rng(92170301)
  plume(-9.663,-1.771,13.114,1.19,1.343,false,.949)
  plume(-7.073,-.438,14.486,1.381,.731,false,.909)
  plume(-7.936,-.941,14.821,2.149,2.897,false,.921,1.184)
  if(g.length)flush()
  // Upright, irregular branchlets follow the end wall of the shelter.
  for(let i=0;i<226;i++){
    const z=random(5.041,8.316),x=random(.424,2.286)
    const y=archRoof(x,z)
    if(y<5.012)continue
    const root=vec(x,y-.081,z)
    const top=11.214-2.097*smooth(5.984,8.136,z)+.131*sin(3.763*z)-1.514*smooth(.523,2.259,x)
    const tip=vec(x+random(.171,1.342),y+random(.452,.988)*max(.573,top-y),z+random(-2.176,-1.163))
    tendril(root,tip,false)
  }
  // Compact basal leaves make a low, scalloped bed against the tray.
  for(let i=0;i<127;i++){
    const z=random(4.066,7.751),x=random(-14.518,-14.097)
    const origin=vec(x+.579,trayTop(z)-.11,z)
    const end=vec(x+random(.349,.717),random(5.391,6.319),z+random(-.469,.237))
    const id=stem(origin,end,.163,.81)
    const axis=random(0,TAU),s=random(.741,1.09)
    g.kind=M.frond
    const col=blend([53,93,6],[129,171,9],random())
    for(let j=0;j<4;j++){
      const a=j*2.39996+axis
      const f=vec(cos(a),0,sin(a)),u=vec(-sin(a),0,cos(a))
      const out=vec()
      g.patch(4,13,(w,t)=>{
        const b=w*2-1,v=t*(.416+.149*j)
        const r=.156*s*(.663+.352*sin(v*17+axis+j)+.281*sin(8.38*t-b))*(.211+.893*sin(PI*t))
        out.copy(origin).lerp(end,v).addScaledVector(f,.371*v+.092*b*b+.064*sin(t*8.31+j))
          .addScaledVector(u,r*b+.099*sin(v*5.32+j))
        out.y-=.161*v*v+.093*b*sin(v*16+j)
        g.point(out,tint(col,.491+.711*t),[b,t,id,v])
      })
    }
    if(g.length>60992)flush()
  }
  if(g.length)flush()
  // Feathery crowns and the Windelov tips grazing the film of air.
  broad(1.571,-7.162,3,14.862,true)
  broad(13.632,-7.27,3,14.92,true)
  if(g.length)flush()
  // Shorter stems along the fronts of both stands and the raised bank.
  for(const [i,profile] of [[10,[-14.412,-7.163,17.631,2.031,6.132,0]],
      [11,[-14.573,-6.423,9.923,.511,2.612,0]],
      [12,[-14.411,-8.846,13.133,.436,2.863,0]],
      [13,[-11.772,-9.293,16.633,2.734,3.111,0]],
      [14,[-9.753,.56,15.408,1.998,.597,1]],
      [15,[-8.311,-1.558,15.953,1.567,-.216,0]],
      [16,[-12.246,-9.62,10.628,.323,-.087,0]],
      [17,[-12.282,-9.654,9.311,-1.35,-.044,0]],
      [18,[-13.826,-9.016,12.019,-.151,-.258,0]],
      [19,[-10.024,-9.523,9.437,.115,.16,0]],
      [20,[-14.229,-9.521,8.617,-.002,.586,0]],
      [21,[-6.25,-.142,17.209,-.134,-.891,0]],
      ]){
    whorls(i,profile,g,stem)
    flush()
  }
  fans(12,13,()=>g,flush,stem)
  if(g.length)flush()
  // These blades root in the narrow strip in front of the tray.
  random=rng(660813)
  for(let i=0;i<73;i++){
    const x=random(-14.758,-12.818),z=random(8.819,9.472)
    const base=vec(x,terrain(x,z)-.092,z)
    const tip=vec(max(-14.896,x+random(-.393,.481)),random(1.964,2.594)+.278*smooth(-13.92,-14.719,x),min(9.733,z+random(-.591,.13)))
    tendril(base,tip,false)
  }
  if(g.length)flush()
  // The rear rim is planted with a low mat on the slope. Leave a
  // narrow band of open, pale sand in front of the spawning tube.
  random=rng(5249917)
  liverwort(-3.507,3.72,-7.369,1.451,.951,2.18,94)
  liverwort(-1.301,3.328,-7.91,1.47,.872,2.447,77)
  liverwort(-4.26,3.962,-8.157,.764,.968,1.244,51)
  if(g.length)flush()
  paddle(-.643,-7.45,[[-.608,6.208,-7.81],[-.933,7.12,-8.226],[-.97,7.574,-8.267],[-.804,7.849,-8.074],[-.673,7.801,-7.943]],.687,.34,[76,132,14],-.534)
  paddle(-.658,-7.622,[[-.811,6.45,-7.788],[-1.376,7.121,-8.174],[-2.003,7.514,-8.291],[-2.454,7.602,-8.193],[-2.592,7.462,-8.196]],.513,.37,[69,135,19],.374)
  paddle(-.663,-7.285,[[-.44,5.84,-7.78],[-.105,6.92,-8.302],[.43,7.174,-8.484],[1.165,7.027,-8.423],[1.516,6.643,-8.302]],.72,.44,[71,129,28],.389)
  paddle(-.669,-7.711,[[-.681,5.923,-8.281],[-.119,6.231,-8.631],[.51,6.024,-8.853],[.866,5.783,-9.078],[.983,5.444,-9.15]],.62,.37,[65,118,18],.531)
  for(let k=0;k<117;k++){
    const x=random(-7.478,-4.612),z=random(-9.589,-7.292)
    const shelter=1.-smooth(-7.15,-5.37,x)
    const gap=Math.exp(-2.01*(x+6.159)**2-1.27*(z+7.45)**2)
    if(random()<gap*.73)continue
    const h=random(.117,.447)*(1-.791*gap)+.122*(1-shelter)
    spray(x,terrain(x,z)+.011,z,h,random(-.208,.221),random(-.237,.185),true)
  }
  if(g.length)flush()
  random=rng(496713)
  plume(-9.405,-8.151,8.714,.584,.752,false,.913)
  if(g.length)flush()
  random=rng(44801)
  // An interlocking rim of liverwort follows the inside of the bank.
  for(let i=0;i<91;i++){
    const x=random(-6.096,-4.129),z=random(-9.538,-7.623)
    if(x< -5.37&&z> -8.988)continue
    const root=vec(x,terrain(x,z),z)
    const open=smooth(-6.21,-4.76,x)
    const h=random(.192,.482)+open*.351
    const tip=root.clone().add(vec(random(-.379,.22),h,random(-.23,.3)))
    tip.y=max(root.y+.052,min(5.107+.28*open,tip.y))
    tendril(root,tip,false)
  }
  if(g.length)flush()
  // Sparse whorls in front of the downward-curving branch, in
  // shallower water than the taller stem plants around the corner.
  feather(8,[-8.934,-8.767,8.411,.753,.572,0],g,stem)
  flush()
  feather(9,[-9.813,-8.262,9.788,.051,.816,0],g,stem)
  flush()
  feather(10,[-8.297,-8.563,7.35,.289,.814,0],g,stem)
  flush()
  random=rng(4148787)
  for(let i=0;i<124;i++){
    const x=random(-7.283,-6.32),z=random(8.543,8.877)
    const y=archRoof(x,z)
    spray(x,y-.069,z,random(.31,1.86),random(-.411,.691),random(-.837,-.29),false,true)
  }
  flush()
  // The thin wall on the left of the bed turns up at its point.
  // Early growth is rooted just inside the return, 1-2 mm apart.
  for(let i=0;i<47;i++){
    const x=random(-7.606,-7.114),z=random(8.462,8.927)
    const y=11.241+.926*(8.913-z)+random(-.38,.052)
    const h=max(.251,random(12.627,13.059)-y)
    const dx=random(-.174,1.043),dz=random(-1.83,-.893)
    spray(x,y,z,h,dx,dz,false,true)
  }
  if(g.length)flush()
  // Individual tips lean into the current around the short side
  // and lift away from the drooping mat on the high shoulder.
  random=rng(336821)
  for(let i=0;i<287;i++){
    const x=random(-1.29,1.227),z=random(5.871,8.59)
    const rise=archRoof(x,z)
    const trail=smooth(5.79,8.84,z)
    const h=min(13.106-.725*x,13.29-1.21*trail-.423*x)-.426*smooth(-.591,.02,x)
    const end=h+random(-1.481,.206)
    const dx=random(.491,1.94),dz=random(-2.866,-1.181)
    const target=min(end,13.01-1.189*max(0,x+dx-.218))
    spray(x,rise-.136,z,max(.397,target-rise),dx,dz,false,true)
  }
  if(g.length)flush()
  for(let k=0;k<133;k++){
    const x=random(-1.03,2.26),z=random(7.438,7.992)
    const base=vec(x,archRoof(x,z)-.093,z)
    const tip=base.clone().add(vec(random(-.116,.47),random(.397,1.35),random(-.061,.31)))
    tendril(base,tip,false)
  }
  if(g.length)flush()
  // Long sparse shoots on the older left lobe. Each carries a tiny
  // air bubble and a few leaflets, surrounded by a much lower mat.
  random=rng(8475442)
  for(let i=0;i<64;i++){
    const x=random(-8.29,-6.321),z=random(2.52,3.768)
    const y=archRoof(x,z)
    const h=14.855-.168*Math.abs(x+7.622)+.157*sin(4*x+z)-y
    spray(x,y-.07,z,max(.16,h)*random(.583,1.047),random(-.125,1.433),random(-.813,-.184),false,true)
  }
  if(g.length)flush()
  random=rng(22789)
  for(let i=0;i<91;i++){
    const x=random(-7.517,-6.453),z=random(8.611,9.097)
    const base=11.074-1.231*smooth(-7.514,-6.696,x)
    const q=smooth(-7.543,-6.441,x)
    const h=(13.95-base)*random(.251,.99)
    spray(x,base,z,h,random(.16,1.523),-h*(.393+.111*q+random(.166,.37)),false,true)
  }
  if(g.length)flush()
  // The left margin of the cushion has sparse, emergent leaders.
  // Their highest buds are just below the tops of the feather leaves.
  random=rng(61022071)
  for(const [x,z,a,b,h] of [
    [-8.16,6.213,-7.31,4.519,14.611],[-7.714,6.536,-6.81,5.772,14.786],
    [-7.863,6.331,-6.34,5.121,14.153],[-8.219,7.66,-6.92,6.037,14.311],
    [-7.468,7.163,-5.76,6.50,14.49],[-7.621,5.383,-7.86,4.11,13.94],
    [-6.971,7.521,-6.33,5.713,14.096],[-7.957,7.19,-7.73,5.271,14.086],
  ]){
    const y=archRoof(x,z)-.069
    spray(x,y,z,h-y,a-x,b-z,false,true)
  }
  if(g.length)flush()
  trailingMoss(g,stem,timber)
  flush()
  // Bright, round new growth beneath the far side of the arch.
  random=rng(7752863)
  liverwort(-3.143,6.267,-2.847,1.954,.537,2.524,137)
  // The low leaves here have enough clearance to unfurl below the rim.
  liverwort(-13.174,1.354,9.09,.998,.462,2.263,41)
  if(g.length)flush()
  ribbons(()=>g,flush,stem)
  if(g.length)flush()
  rosettes(()=>g,flush,stem)
  if(g.length)flush()
  // The current rolls around the rounded end of the ceramic shelf.
  // Root and height are determined by the same rolled surface as the
  // collision mesh. The foremost strands sweep towards the back.
  random=rng(2734021)
  for(let j=0;j<207;j++){
    const x=random(1.34,2.81),z=random(5.091,8.341)
    const y=archRoof(x,z)
    if(y<4.657)continue
    const angle=sin(random(0,TAU))
    const raise=2.875-.331*Math.max(0,x-2.19)
    const h=raise*(.889+.187*angle)+random(-.63,.76)
    const dz=-h*random(.662,1.223)
    const dx=random(.431,1.322)
    spray(x,y-.166,z,h,dx,dz,false,true)
  }
  if(g.length)flush()
  // A younger, well-oxygenated skirt bends around the shoulder.
  // Rooted front strands fan out, while the exposed ends turn aft.
  random=rng(697142)
  for(let i=0;i<381;i++){
    const x=random(1.629,2.946),z=random(4.317,8.097)
    const y=archRoof(x,z)-.089
    if(y<5.032)continue
    const reach=random()
    const h=1.121+reach*(4.012-.217*(x-1.9))+.22*sin(z*3.23)
    const dz=-h*random(.26,1.063)+random(-.23,.234)
    const extent=4.069-.561*max(y+h-8.944,0)-.511*smooth(7.27,8.3,z)
    const dx=max(.19,extent-x-random(.039,.883))
    spray(x,y,z,h,dx,dz,false,true,true)
  }
  if(g.length)flush()
  // At the upright edge the low, branched shoots grow in the lee
  // of the ledge, then straighten once they clear the taller ones.
  random=rng(91753)
  for(let i=0;i<126;i++){
    const x=random(.52,2.78),z=random(7.533,7.968)
    const y=archRoof(x,z)-.143
    const high=random(8.861,10.768)+.467*sin(x*5.331)
    const tip=random(1.893,3.183)+.346*smooth(9.73,8.4,high)
    const dz=.13*cos(i*1.33)+random(-1.343,.259)
    spray(x,y,z,max(.32,high-y),max(.211,tip-x),dz,false,true,true)
  }
  if(g.length)flush()
  random=rng(917537)
  for(let i=0;i<81;i++){
    const x=random(1.57,2.89),z=random(7.456,8.678)
    const y=archRoof(x,z)-.141
    const h=random(.517,2.187)
    spray(x,y,z,h,random(.132,.813),random(-.453,-.131),false,true)
  }
  if(g.length)flush()
  // The higher spray fans away from the corner of the front glass.
  random=rng(373175)
  for(let i=0;i<162;i++){
    const x=random(1.627,2.61),z=random(5.119,7.489)
    const y=archRoof(x,z)-.06
    const high=random(9.361,11.283)+.186*sin(x*4.92)
    const tip=random(2.988,3.97)-.47*(high-9.541)
    const dz=-min(z-1.15,random(2.881,4.87))
    spray(x,y,z,max(.32,high-y),max(.161,tip-x),dz,false,true,true)
  }
  if(g.length)flush()
  leaders(()=>g,flush,stem)
  ferns(()=>g,flush,stem)
  // Old exposed rhizoids grow over the inward turn of the rim.
  random=rng(127319)
  for(let i=0;i<261;i++){
    const x=random(-6.57,3.003)
    const tuck=smooth(-3.734,1.932,x)
    const z=random(8.347,8.87)-.763*tuck
    const y=archRoof(x,z)
    if(y<5.25)continue
    const foot=vec(x,y-.018,z)
    const r=smooth(.33,2.059,x)
    const tip=vec(min(3.675,x+random(-.196,.632)),y+random(.161,.881)+r*random(.076,.926),z+random(-.096,.429))
    const side=sin(i*3.783)
    const path=Array.from({length:13},(_,k)=>{
      const t=k/12
      const p=foot.clone().lerp(tip,t)
      p.x+=sin(t*PI)*(.171*sin(18*t+i*4.77)+.164*side)
      p.z+=sin(t*PI)*(.127*cos(21*t+i*8.311)+.227)
      p.y+=.091*sin(t*15+i*1.92)*t
      return p
    })
    const id=stem(foot,tip,.077,.98,path)
    const hue=blend([111,72,14],[217,171,79],random())
    g.kind=M.moss
    g.hose(path,t=>.021-.009*t,t=>tint(hue,.633+.569*t),4,t=>[0,t,id,t])
    for(let j=4;j<12;j+=3){
      const n=path[j].clone().add(vec(random(-.237,.339),random(-.152,.284),random(-.14,.17)))
      g.hose([path[j],n.clone().lerp(path[j],.56).add(vec(.093,.075,.061)),n],t=>.017-.007*t,hue,3,t=>[0,(j+t)/12,id,(j+t)/12])
    }
  }
  if(g.length)flush()
  // The large rhizome next to the lava and the two heart-shaped
  // leaves growing out over the white gravel on the far side.
  paddle(11.531,1.961,[[12.222,6.343,1.68],[12.267,6.578,1.089],[12.304,6.729,.611],[12.527,6.689,.02],[12.662,6.387,-.46]],.725,.301,[54,121,9],.434)
  paddle(10.867,0.217,[[11.584,7.343,.41,.042],[11.629,7.788,-.131,.262],[11.722,7.894,-.614,.498],[11.819,7.832,-1.084,.487],[11.863,7.689,-1.507,.367],[11.978,7.468,-1.79,.347],[12.041,7.133,-1.944,.108]],.787,.128,[107,162,54],.383)
  paddle(13.246,-3.453,[[13.998,4.861,-3.511],[14.166,5.147,-3.755],[14.242,5.33,-3.941],[14.216,5.356,-4.327],[14.177,5.261,-4.681]],.389,.231,[99,155,35],-.359)
  paddle(13.312,-3.627,[[13.949,4.932,-3.624],[14.226,5.105,-3.431],[14.397,5.013,-3.189],[14.44,4.758,-3.017],[14.463,4.528,-2.966]],.319,.271,[63,127,15],-.813)
  paddle(11.528,2.013,[[12.471,7.024,2.556,-0.433],[12.563,7.235,2.88,-0.536],[12.585,7.39,3.381,-0.52],[12.597,7.399,3.734,-0.444],[12.63,7.146,4.136,-0.371]],0.594,0.32,[77,132,23],-0.52)
  paddle(11.721,1.884,[[12.329,7.105,1.762,.156],[12.411,7.317,1.498,.458],[12.524,7.39,1.182,.591],[12.642,7.417,.697,.451],[12.71,7.212,.274,.264]],.47,.146,[109,161,56],.491)
  paddle(11.593,1.954,[[12.169,7.14,2.148,0.576],[12.331,7.32,2.096,0.928],[12.519,7.657,2.047,0.793],[12.585,7.834,1.922,0.522],[12.624,8.033,1.794,0.395]],0.271,0.517,[112,147,19],0.793)
  // Two leaves tilted toward the long pane. Both open above the
  // smaller rosette rooted between the arch and the first white rock.
  paddle(4.766,6.137,[[4.749,7.006,7.239,-0.121],[4.75,7.248,7.146,-0.368],[4.689,7.439,6.95,-0.43],[4.543,7.591,6.773,-0.38],[4.268,7.664,6.646,-0.196]],0.49,0.336,[102,148,46],-0.43)
  paddle(4.794,6.115,[[4.907,6.871,6.577,0.351],[5.264,6.854,6.785,0.536],[5.641,6.783,6.988,0.416],[5.953,6.578,7.166,0.261],[6.159,6.353,7.314,0.23]],0.421,0.231,[71,131,23],0.416)
  paddle(4.703,6.131,[[4.289,6.979,6.69,-0.235],[4.055,7.193,6.847,-0.572],[3.695,7.318,6.991,-0.751],[3.358,7.38,7.13,-0.576],[3.169,7.314,7.237,-0.262]],0.413,0.351,[88,140,22],-0.751)
  paddle(6.938,.952,[[6.234,7.312,3.633],[6.928,7.624,3.781],[7.53,7.681,4.032],[8.086,7.488,4.376],[8.496,7.248,4.61]],.575,.246,[105,149,32],.312)
  paddle(7.684,1.136,[[5.703,6.482,3.899,0.221],[6.316,6.515,4.156,0.614],[6.855,6.552,4.463,0.628],[7.417,6.569,4.654,0.593],[7.992,6.416,4.927,0.475]],0.763,0.212,[49,111,11],0.628)
  flush()
  perches(g,(...args)=>{
    const i=stem(...args)
    plants[i].perch=true
    return i
  })
  if(g.length)flush()
  feather(11,[-14.232,-5.374,10.184,-.213,1.672,0],g,stem)
  flush()
  feather(12,[-14.497,-3.981,8.846,-.008,1.291,0],g,stem)
  flush()
  feather(13,[-14.57,-4.722,9.19,-.038,1.684,0],g,stem)
  flush()
  // Understory at the front left-hand seam. Trailing runners curl
  // around the pebbles without closing the low passage under the tray.
  random=rng(76731)
  for(let i=0;i<63;i++){
    const x=i<32?random(-14.88,-14.29):random(-11.721,-9.31)
    const z=random(8.71,9.67),y=terrain(x,z)
    spray(x,y-.071,z,max(.16,random(i<32?2.924:2.632,i<32?4.727:3.242)-y),random(-.31,.237),random(-.172,.275),true)
  }
  if(g.length)flush()
  // A high, shaded bank lies behind the open lattice. Short stems
  // occupy the lower openings, with only a few long stems reaching
  // through the upper crossbars.
  random=rng(721712)
  for(let i=0;i<184;i++){
    const z=random(5.362,7.557),x=random(10.237,11.208)
    const base=vec(x,terrain(x,z)-.054,z)
    const h=random(4.045,5.348)-.853*smooth(5.676,7.03,z)
    tendril(base,base.clone().add(vec(random(-.12,.591),max(.438,h-base.y),random(-.461,.493))),true)
  }
  if(g.length)flush()
  for(let i=0;i<149;i++){
    const x=random(11.139,14.029),z=random(5.122,8.961),y=terrain(x,z)
    const base=vec(x,y-.039,z)
    const h=random(3.061,4.191)+.278*smooth(5.481,7.12,z)-.74*smooth(8.07,9.18,z)
    const tip=vec(x+random(-.316,.421),max(h,y+.341),z+random(-.399,.322))
    tendril(base,tip,true)
  }
  if(g.length)flush()
  // Crests recede behind the lattice. This mat has a scalloped lower
  // edge, with loose branches bending towards the two open faces.
  random=rng(350292)
  for(let i=0;i<283;i++){
    const z=random(3.995,6.658),x=random(2.974,4.34)
    const root=vec(x,max(terrain(x,z),archRoof(x,z))-.113,z)
    const y=6.984+.841*smooth(4.141,5.66,z)+.658*sin(3.723*z+1.11*x)
        +.215*sin(2.913*x-8.67*z)-1.411*smooth(5.175,6.664,z)
    const dx=random(-.796,-.131)-.11*smooth(5.956,4.331,z)
    const tip=vec(x+dx,root.y+max(.656,y-root.y)*random(.729,1.286),z+random(-.382,.669))
    tendril(root,tip,true)
  }
  if(g.length)flush()
  random=rng(54817170)
  for(let i=0;i<168;i++){
    const z=random(5.916,6.825),x=random(12.113,13.297)
    const root=vec(x,terrain(x,z)-.089,z)
    const height=random(5.021,5.899)+.193*cos(x*13.)-.951*smooth(12.781,13.257,x)
    tendril(root,vec(x+random(-.217,.036),height,z+random(-.138,.471)),false)
  }
  if(g.length)flush()
  random=rng(735272)
  for(let i=0;i<174;i++){
    const x=random(9.635,10.933),z=random(6.09,8.892)
    const root=vec(x,terrain(x,z)-.093,z)
    const h=4.189+.348*cos(4.12*z)+.174*sin(7.411*x-1.63*z)-.275*smooth(10.62,9.73,x)
    tendril(root,vec(x+random(-.422,.011),max(h,root.y+.301),z+random(-.147,.17)),false)
  }
  if(g.length)flush()
  random=rng(561612)
  // A handful of new shoots thread through the apertures. Amber leaf
  // scales on a winding stalk split into a flattened fork at the tip.
  for(const [x,y,z,lean,turn] of [
    [13.472,6.173,6.116,.291,-.672],[13.479,6.052,6.57,.093,-.479],
    [13.269,6.138,6.689,.247,.362],[13.677,5.916,6.336,.366,-.619],
    [12.958,6.421,7.311,.099,-.296],[13.291,6.217,7.404,.277,.217],
    [13.063,6.346,7.864,.275,.549],[12.085,6.246,7.678,-.092,-.218],
  ]){
    const foot=vec(x-.427,terrain(x-.427,z+.13)-.057,z+.13),tip=vec(x,y,z)
    const spine=Array.from({length:18},(_,j)=>{
      const t=j/17,b=sin(PI*t)
      return foot.clone().lerp(tip,t).add(vec(.149*b*sin(15*t+x),-.126*b,.149*b*sin(9*t+z)))
    })
    const id=stem(foot,tip,.064,.987,spine)
    g.kind=M.moss
    g.hose(spine,t=>.018-.008*t,t=>blend([62,68,11],[134,156,23],t),4,t=>[0,t,id,t])
    function fernlet(start,dir,len,at,level){
      const ps=[start],phi=random(0,TAU)
      const side=vec(-dir.z,random(-.214,.216),dir.x).normalize()
      const count=level===0?10:5,h=level===0?.013:.007
      for(let j=1;j<=count;j++){
        const t=j/count
        const q=start.clone().addScaledVector(dir,len*t).addScaledVector(side,.024*sin(11*t+phi))
        q.y+=len*(.091*sin(t*10+phi)+.163*t*t)
        ps.push(q)
      }
      const tint0=tint([174,193,19],random(.761,1.16))
      g.hose(ps,t=>h*(1.-.593*t),t=>tint(tint0,.831+.21*t),3,t=>[-6,t,id,at])
      for(let j=1;j<count;j++){
        const d=side.clone().multiplyScalar((j%2===1?-1:1)*random(.43,1.))
        d.addScaledVector(dir,.653);d.y+=random(-.12,.541);d.normalize()
        const l=len*random(.117,.441)
        if(level===0&&j%2===1){
          fernlet(ps[j],d,l,at,1)
          continue
        }
        const crown=ps[j].clone().addScaledVector(d,l+.038)
        const w=vec().crossVectors(d,dir).normalize().multiplyScalar(random(.007,.022))
        const mid=ps[j].clone().lerp(crown,.68)
        const k=g.length
        for(const a of [ps[j],mid.clone().sub(w),mid.add(w),crown])g.point(a,tint0,[-6,j/count,id,at])
        g.index.push(k,k+1,k+2,k+2,k+1,k+3)
      }
    }
    fernlet(tip,vec(lean,random(.073,.361),turn).normalize(),random(.439,.726),1,0)
    for(let j=14;j<=16;j++){
      const a=random(0,TAU)
      fernlet(spine[j],vec(.411*cos(a),random(.031,.631),.412*sin(a)).normalize(),
        random(.271,.523),j/17,0)
    }
  }
  if(g.length)flush()
  // Two small rosettes grow in the strip of light behind the return
  // pipe. Their petioles point out of the shadow and away from the pump.
  paddle(13.646,-8.953,[[12.947,7.145,-9.268],[13.083,7.692,-9.388],[13.319,7.841,-9.511],[13.693,7.693,-9.683],[14.277,7.47,-9.733]],.411,.469,[98,152,37],-1.011)
  paddle(13.717,-9.261,[[13.167,6.241,-9.162],[13.386,6.41,-9.327],[13.864,6.154,-9.448],[14.389,5.719,-9.559],[14.653,5.081,-9.739]],.417,.399,[89,141,29],-1.048)
  paddle(13.538,-8.883,[[13.397,4.312,-9.242],[13.506,4.52,-9.491],[13.937,4.526,-9.543],[14.336,4.229,-9.681],[14.562,3.731,-9.774]],.314,.364,[92,136,27],-1.122)
  paddle(13.379,-8.726,[[13.237,3.322,-9.377],[12.931,3.713,-9.486],[12.581,3.73,-9.562],[12.297,3.487,-9.674],[12.123,3.182,-9.751]],.315,.219,[61,94,9],.679)
  paddle(13.432,-8.991,[[13.588,4.712,-9.139],[14.121,5.07,-9.324],[14.568,4.922,-9.568]],.274,.234,[71,111,23],-.717)
  paddle(13.421,-8.926,[[13.463,6.129,-8.983],[13.964,6.858,-9.131],[14.331,6.956,-9.239],[14.831,6.642,-9.381]],.416,.271,[47,99,22],-.538)
  paddle(13.688,-8.821,[[13.392,5.609,-9.459],[13.106,5.553,-9.681],[12.846,5.279,-9.738]],.318,.226,[36,92,17],.684)
  paddle(13.456,-8.947,[[13.132,7.469,-9.099],[13.037,7.811,-9.142],[12.667,7.982,-9.338],[12.268,7.827,-9.411]],.397,.238,[83,132,31],.62)
  if(g.length)flush()
  // A small rosette peels away from the left pad towards the den.
  // Point the stalks in an open fan with a separate pair of low runners.
  paddle(.586,-8.131,[[.852,6.992,-8.947],[.906,7.462,-9.076],[.702,7.792,-9.361],[.416,7.833,-9.45],[.251,7.399,-9.481]],.439,.312,[85,132,24],.956)
  paddle(.663,-8.642,[[.361,6.946,-9.163],[.64,7.186,-9.329],[1.059,7.232,-9.531],[1.531,6.972,-9.649],[1.827,6.744,-9.861]],.423,.348,[93,145,31],-.713)
  paddle(.528,-8.824,[[.372,6.492,-9.283],[.826,6.511,-9.439],[1.392,6.314,-9.633],[1.826,6.288,-9.743]],.366,.14,[66,107,19],-.623)
  paddle(.668,-8.713,[[.448,5.522,-9.274],[.108,6.17,-9.351],[-.474,6.29,-9.434],[-.521,5.874,-9.646]],.331,.377,[62,101,29],.857)
  paddle(.58,-8.731,[[.861,5.285,-9.355],[1.283,5.597,-9.411],[1.616,5.468,-9.553],[1.962,5.176,-9.623]],.312,.346,[78,121,19],-.671)
  paddle(.696,-8.924,[[.926,5.176,-9.513],[.841,5.091,-9.611],[.583,4.653,-9.741],[.419,4.018,-9.882]],.361,.431,[77,126,26],1.066)
  paddle(.561,-8.996,[[1.138,3.307,-9.393],[1.579,3.734,-9.539],[1.838,3.71,-9.611],[2.03,2.862,-9.784]],.323,.247,[38,77,14],-.946)
  paddle(.296,-8.654,[[.251,5.781,-8.716],[-.077,6.687,-9.012],[-.331,6.952,-9.219],[-.841,6.936,-9.409],[-1.321,7.243,-9.439]],.319,.239,[94,140,33],.814)
  paddle(.312,-8.277,[[-.271,5.393,-8.81],[-.466,5.629,-9.276],[-.867,5.723,-9.451],[-1.216,5.61,-9.768]],.276,.372,[78,137,11],.731)
  if(g.length)flush()
  // Outer heart-shaped leaves of the rosette that wraps around the
  // lava stone. The leaf axis bisects the two raised lobes.
  paddle(4.681,3.471,[[4.549,7.198,5.894],[4.637,7.389,6.027],[4.739,7.693,6.199],[4.802,7.959,6.317],[4.896,8.042,6.448]],.482,.441,[103,158,45],-.071)
  paddle(4.758,3.538,[[4.349,6.978,5.836],[4.595,7.362,6.109],[4.774,7.522,6.401],[5.102,7.63,6.533],[5.268,7.607,6.594]],.512,.339,[102,149,31],.632)
  paddle(4.943,3.491,[[4.273,7.026,5.797],[4.117,7.243,6.149],[3.945,7.279,6.546],[3.687,7.156,6.764],[3.409,7.062,6.936]],.435,.28,[93,145,32],-.372)
  paddle(4.643,3.713,[[4.039,6.387,6.032],[4.279,6.694,6.207],[4.726,6.829,6.393],[5.083,6.788,6.631],[5.506,6.482,6.798]],.392,.259,[91,141,17],-.614)
  if(g.length)flush()
  // Trailing moss rooted between the grains in the mouth of the tube.
  // Strands near the wall curl along the clay instead of growing through.
  random=rng(31186721)
  for(let i=0;i<133;i++){
    const x=random(-7.265,-5.113),z=random(-8.609,-7.147)
    const foot=vec(x,terrain(x,z)-.048,z)
    const tip=foot.clone().add(vec(random(-.173,.233),random(.104,.244),random(-.129,.219)))
    spray(x,foot.y,z,tip.y-foot.y,tip.x-x,tip.z-z,true)
  }
  if(g.length)flush()
  random=rng(1804151)
  for(let i=0;i<126;i++){
    const x=random(-5.096,-2.126),z=random(-8.638,-6.936)
    const foot=vec(x,terrain(x,z)-.057,z)
    const tip=foot.clone().add(vec(random(-.393,.17),random(.784,1.512),random(-.268,.182)))
    tip.y+=.491*smooth(-5.117,-2.741,x)
    tendril(foot,tip,false)
  }
  if(g.length)flush()
  // A light veil of trailing filaments grows over the shallow crease
  // where the driftwood, the upper plate and the return lip meet.
  random=rng(26438567)
  for(let i=0;i<9;i++){
    const z=random(4.343,6.399),x=random(-9.081,-8.107)
    const base=vec(x,archRoof(x,z)-.049,z)
    const rise=random(.433,.883)
    const tip=vec(x+random(-.592,.054),base.y+rise,z+random(-.391,.376))
    if(i%4===1)tendril(base,tip,false)
    else spray(x,base.y,z,rise,tip.x-x,tip.z-z,true)
  }
  if(g.length)flush()
  // A few young leaders run along the exposed flank.
  random=rng(650137)
  for(let i=0;i<59;i++){
    const x=random(.887,2.346),z=random(7.184,7.891)
    const h=archRoof(x,z)
    const shift=random(.251,.926)
    const target=10.381+.996*sin(2.93*x)+random(-.54,1.17)
    spray(x,h-.07,z,max(.59,target-h),shift,random(-.434,.16),false,true,true)
  }
  if(g.length)flush()
  // Small green shoots bend over the exposed short bank. The
  // central stalks run down into the gaps between the round grains.
  for(const [index,x,z,h,dx,dz] of [
    [14,-14.608,-7.546,7.687,-.084,-.212],
    [15,-14.732,-6.712,7.326,.218,.314],
    [16,-14.416,-6.017,6.794,-.288,.369],
    [17,-14.619,-5.27,7.259,.045,.446],
    [18,-14.663,-4.889,6.411,.014,.056],
    [19,-14.578,-4.154,6.352,-.162,.507],
    [20,-14.739,-4.266,7.679,.171,.997]
  ]){
    if(g.length>51600)flush()
    feather(index,[x,z,h,dx,dz,0],g,stem)
  }
  if(g.length)flush()
  crests(()=>g,flush,stem)
  runners(()=>g,flush,stem)
  bentgrass(world,()=>g,flush,stem)
  // Low rosettes sit on the back of the smaller lava stone. The tips
  // flare over the delicate fronds of the taller plants along the pane.
  paddle(13.246,-3.43,[[14.481,5.49,-3.109,.071],[14.553,5.987,-2.863,.018],
    [14.612,6.238,-2.597,-.391],[14.613,6.339,-2.217,-.551],[14.529,6.401,-1.953,-.228]],.396,.247,[156,203,14],1.266)
  paddle(13.298,-3.49,[[14.465,5.397,-3.243,.073],[14.538,5.963,-3.082,-.111],
    [14.526,6.279,-3.203,.25],[14.48,6.398,-3.419,.294],[14.41,6.327,-3.781,.481]],.355,.319,[126,177,24],-.136)
  paddle(13.284,-3.446,[[14.574,5.218,-3.471,.058],[14.655,5.081,-3.312,-.125],
    [14.706,4.96,-3.139,-.053],[14.69,4.757,-3.115,-.12],[14.548,4.407,-3.275,-.196]],.411,.364,[99,159,24],1.167)
  paddle(13.269,-3.574,[[14.461,5.132,-3.428,.19],[14.531,5.226,-3.634,.171],
    [14.56,5.136,-3.829,.579],[14.581,5.01,-4.014,.864],[14.603,4.858,-4.179,.78]],.233,.312,[79,135,19],-.291)
  paddle(13.365,-3.737,[[14.571,4.397,-6.304,.354],[14.649,4.673,-5.955,.518],
    [14.651,4.775,-5.481,.572],[14.623,4.751,-5.182,.78],[14.594,4.627,-4.802,.491]],.421,.27,[63,112,19],-.674)
  paddle(13.291,-3.678,[[14.538,4.409,-5.576,.033],[14.664,4.261,-5.164,-.118],
    [14.69,4.052,-4.888,-.024],[14.663,3.791,-4.802,.159],[14.529,3.44,-4.674,.411]],.476,.238,[88,159,16],.546)
  paddle(11.508,-0.681,[[12.366,6.012,-1.961,-.194],[12.631,6.248,-1.168,-.548],[12.839,6.432,-.476,-.602],[12.982,6.428,.395,-.559],[13.121,6.33,.965,-.352]],.962,.182,[49,123,12],-.598)
  paddle(11.842,-1.326,[[12.214,5.887,-.754],[12.267,6.121,-.568],[12.813,5.967,-.211],
    [12.883,5.94,.061],[12.927,5.837,.379]],.602,.239,[53,93,12],-.694)
  paddle(11.744,-.936,[[12.368,6.074,-.248],[12.817,5.923,-.609],[13.119,5.676,-.932],[13.257,5.431,-1.283],[13.42,5.311,-1.376]],.59,.218,[38,96,9],.603)
  if(g.length)flush()
  // The narrow curled leaf above the two larger rosettes.
  paddle(10.237,-1.591,[[10.431,8.162,-1.331],[10.502,8.472,-.941],[10.613,8.842,-.513],[10.572,8.99,-.118],[10.516,8.838,.284],[10.448,8.391,.575]],.195,.114,[126,161,27],-.367)
  paddle(10.374,-1.238,[[10.614,8.267,-.732,-.339],[10.72,8.446,-.572,-.591],[10.918,8.532,-.285,-.534],[11.187,8.359,.129,-.331],[11.328,8.237,.529,-.201]],.525,.184,[47,103,21],-.534)
  paddle(9.124,-.674,[[9.573,8.16,-.417,-.16],[9.717,8.461,-.126,.041],
    [9.879,8.673,.292,.134],[10.032,8.672,.765,.15],[10.124,8.514,1.208,.085]],.452,.239,[69,122,19],-.324)
  if(g.length)flush()
  // Moist, branching carpet over the retaining bank. The root follows
  // the irregular substrate, while tips reach down the face towards the
  // undercut on the right pane. Preserve a band of exposed soil below.
  random=rng(739981)
  for(let j=0;j<246;j++){
    const x=random(10.403,11.011),z=random(3.61,5.457)
    const h=world.height(x,z)
    const outer=smooth(5.674,3.994,z)
    const length=max(.242,6.455+.121*sin(9.7*z)-h+random(-.19,.38))
    spray(x,h-.135,z,length,random(.099,.513),random(-.193,.253)+.189*(1-outer),true,true,true)
    if(g.length>53600)flush()
  }
  if(g.length)flush()
  for(let j=0;j<268;j++){
    const x=random(10.258,10.86),z=random(5.227,6.657)
    const h=world.height(x,z)
    spray(x,h-.158,z,max(.345,5.816-h+random(-.34,.38)-.471*smooth(5.679,6.732,z)),random(.286,.649),random(-.226,.493),false,true,true)
    if(g.length>51500)flush()
  }
  if(g.length)flush()
  // Trail into the gravel behind the mesh. Near the front corner a
  // sparse set of runners on the shaded side breaks up the bare soil.
  for(let j=0;j<166;j++){
    const x=random(9.928,10.577),z=random(6.682,7.871)
    const h=world.height(x,z)
    // Keep the quartz edge visible along the water side of the trellis.
    const height=mix(4.148,5.325,smooth(10.172,10.512,x))
    spray(x,h-.132,z,max(.189,height-h+random(-.344,.264)),random(.213,.514),random(-.528,.36),false,true,true)
    if(g.length>51500)flush()
  }
  if(g.length)flush()
  // A low Anubias offset among the two mats, above the lip of the lava.
  paddle(11.081,3.338,[[11.235,6.464,3.409],[11.319,6.563,3.615],[11.384,6.527,3.834],[11.389,6.415,4.011],[11.396,6.206,4.157]],.292,.128,[87,136,17],.277)
  paddle(11.075,3.307,[[11.286,6.411,3.294],[11.411,6.661,3.308],[11.487,6.723,3.301],[11.547,6.773,3.178],[11.617,6.662,3.116]],.157,.132,[124,171,25],.17)
  if(g.length)flush()
  // Smaller, arching shoots on the pitted rear face of the left stone.
  // Live tips overhang the crown and are visible through the short pane.
  for(let k=0;k<204;k++){
    const x=random(4.167,5.244),z=random(4.692,5.708)
    const h=terrain(x,z)
    spray(x,h-.118,z,6.924+.179*sin(6.2*z+2.47*x)+random(-.398,.277)-h,
      random(-.352,.362),random(.198,.883),false,true,true)
    if(g.length>53000)flush()
  }
  if(g.length)flush()
  // The leaves on this side are smaller than the fully grown hearts in
  // the open. Their upper faces follow the fall of the bed.
  paddle(4.552,5.384,[[4.831,6.372,5.581],[4.897,6.64,5.861],[5.021,6.653,6.154],
    [5.191,6.526,6.283],[5.284,6.345,6.31]],.256,.161,[91,143,29],.383)
  paddle(4.613,5.25,[[4.942,6.721,5.507],[5.136,7.041,5.823],[5.217,7.152,5.957],
    [5.452,7.101,6.238],[5.507,6.908,6.286]],.297,.119,[109,169,27],-.58)
  paddle(4.446,5.241,[[4.819,6.533,5.43],[4.968,6.712,5.543],[5.242,6.825,5.517],
    [5.456,6.751,5.61],[5.51,6.495,5.747]],.256,.098,[79,132,15],-.381)
  if(g.length)flush()
  // The moss clings to the damp upper flank, bending out over the
  // right edge of the stone. A sliver of the porous surface stays clear.
  const slab=rocks.find(s=>s.p.x===4.345)
  for(let k=0;k<161;k++){
    const theta=random(-1.24,1.062)
    const dist=random(.352,.731)
    const x=slab.p.x+slab.r.x*dist*cos(theta),z=slab.p.z+slab.r.z*dist*sin(theta)
    const y=slab.p.y+slab.r.y*sqrt(1-dist*dist)-.132
    const h=random(.236,.64)+.142*sin(theta*3.147)
    spray(x,y,z,h,random(.071,.434),random(-.082,.465),false,true,true)
    if(g.length>52000)flush()
  }
  if(g.length)flush()
  // A few long, low-light strands grow along the sloping foot. Leave
  // the centre of the passage open and the upper rim in shadow.
  for(let k=0;k<51;k++){
    const x=random(-2.986,-1.675),z=random(7.766,9.323)
    const y=world.height(x,z)
    spray(x,y-.122,z,random(.302,1.273),random(-.658,.498),random(-.219,.527),true)
    if(g.length>52500)flush()
  }
  if(g.length)flush()
  // A second canopy curls across the shoulder above the lava.
  paddle(6.68,-1.043,[[6.173,9.054,-.691,-.057],[6.015,9.381,-.627,-.188],
    [5.852,9.551,-.452,-.347],[5.438,9.617,-.067,-.481],[5.071,9.507,.49,-.348],
    [4.588,9.074,1.088,-.241],[4.107,8.478,1.425,-.195]],.637,.189,[82,146,44],-.426)
  paddle(8.137,-.309,[[8.17,8.926,-1.923,-.327],[8.079,9.132,-1.501,-.546],
    [7.956,9.261,-1.169,-.614],[7.895,9.232,-.784,-.59],[7.732,9.194,-.455,-.406]],.427,.239,[51,104,13],-.361)
  paddle(5.631,.361,[[5.021,7.649,.191,-.61],[4.486,8.449,.773,-.718],
    [4.294,8.879,.764,-.611],[4.043,9.16,.541,-.089],[3.997,9.308,-.119,.213]],.418,.203,[98,154,14],.23)
  paddle(11.267,1.063,[[11.264,6.547,1.214,0.5],[11.356,6.669,0.743,0.474],[11.531,6.828,0.194,0.638],[11.688,6.901,-0.049,0.518],[11.909,6.764,-0.528,0.345]],0.828,0.216,[34,80,14],0.638)
  paddle(7.303,-0.312,[[7.491,7.161,-0.913,0.423],[7.544,7.709,-0.986,0.517],[7.637,8.206,-1.593,0.476],[7.653,8.471,-2.277,0.362],[7.68,8.775,-2.568,0.117]],0.467,0.244,[61,106,19],0.476)
  paddle(8.787,1.119,[[9.725,6.641,1.271,-0.511],[9.824,7.071,1.785,-0.626],[10.191,7.355,2.415,-0.436],[10.366,7.418,2.98,-0.343],[10.55,7.229,3.602,-0.31]],0.718,0.264,[44,95,11],-0.436)
  paddle(11.644,1.966,[[11.884,6.79,1.907,-0.33],[11.978,6.973,1.873,-0.137],[12.055,7.084,1.854,-0.29],[12.166,7.159,1.933,-0.91],[12.24,7.215,2.067,-0.81]],0.133,0.409,[152,177,54],-0.29)
  paddle(11.651,1.922,[[11.766,6.405,1.939,-0.345],[11.816,6.546,1.851,-0.246],[11.913,6.675,1.723,0.17],[11.982,6.712,1.671,0.559],[12.063,6.812,1.589,0.923]],0.124,0.453,[141,169,46],0.17)
  paddle(6.081,1.628,[[5.927,7.719,3.109,-0.14],[6.069,7.587,3.579,0.318],[6.371,7.502,3.852,0.791],[6.693,7.475,4.106,0.951],[6.974,7.507,4.252,1.076]],0.323,0.482,[89,131,14],0.791)
  if(g.length)flush()
  return complete()
}

// Sprites are never substituted for plant contacts. A planting supplies
// actual rest positions, spines, lobe samples and matching vertex ids.
export function plantMotion(world,fx,plants,shapes,byID=plants){
  const cells=new Map()
  const data=new Float32Array(4*256*128)
  const texture=new THREE.DataTexture(data,256,128,THREE.RGBAFormat,THREE.FloatType)
  fx.uniforms.bends.value=texture
  function indexPlant(p){
    const {base,tip,spine,radius}=p
    const bottom=base.clone().min(tip),top=base.clone().max(tip)
    if(spine)for(const node of spine){bottom.min(node);top.max(node)}
    const reach=radius+1.02
    for(let x=Math.floor((bottom.x-reach)/2);x<=(top.x+reach)/2;x++)
    for(let y=Math.floor((bottom.y-reach)/2);y<=(top.y+reach)/2;y++)
    for(let z=Math.floor((bottom.z-reach)/2);z<=(top.z+reach)/2;z++){
      const key=x+32*y+1024*z
      if(!cells.has(key))cells.set(key,[])
      cells.get(key).push(p)
    }
  }
  if(byID.length*4>data.length)throw Error('Plant texture capacity exceeded')
  const d=vec(),axis=vec(),wind=vec(),active=new Set()
  let pulse=0
  for(const p of plants)indexPlant(p)
  // The youngest fern takes root in the last disc. Recover the
  // binding from the rest pose on both the worker and synchronous paths.
  const attached=plants.find(s=>rootOnSponge(s.base))
  const substrate=attached&&world.pads[1].rings[8]
  if(fx.uniforms.padShoot)fx.uniforms.padShoot.value=attached?.id??-1
  const tree=springTree(plants)
  let bins
  function push(p,r,strength,velocity){
    const list=tree.query(p,r)
    let drag=0
    for(const s of list){
      let t
      if(s.spine){
        const b=s.bend,last=s.spine.length-1
        let best=Infinity
        for(let j=0;j<last;j++){
          const a=s.spine[j],c=s.spine[j+1]
          const u=j/last,v=1/last
          const x=c.x-a.x+b.x*v,y=c.y-a.y+b.y*v,z=c.z-a.z+b.z*v
          const dx=p.x-(a.x+b.x*u),dy=p.y-(a.y+b.y*u),dz=p.z-(a.z+b.z*u)
          const f=sat((dx*x+dy*y+dz*z)/max(.00001,x*x+y*y+z*z))
          const ex=dx-x*f,ey=dy-y*f,ez=dz-z*f
          const dist=ex*ex+ey*ey+ez*ez
          if(dist<best){best=dist;d.set(ex,ey,ez);t=max(.04,(j+f)/last)}
        }
      }else{
        d.subVectors(p,s.base)
        axis.addVectors(s.axis,s.bend)
        t=sat(d.dot(axis)/max(.0001,axis.lengthSq()),.06,1)
        d.addScaledVector(axis,-t)
      }
      let radius=s.radius
      if(s.lobes){
        const weight=lobeContact(s,p,r,d)
        if(weight>=0){radius=s.contactRadius;t=weight}
      }
      const dist=d.length(),penetration=r+radius-dist
      if(penetration<=0)continue
      const e=penetration*t*strength
      drag=max(drag,sat(e))
      s.force.addScaledVector(d,-e/max(.04,dist)).addScaledVector(velocity,.098*e)
      active.add(s)
    }
    return drag
  }
  function update(dt,t,diver,animals){
    // Local compression displaces the root immediately in the vertex
    // shader. The tip follows with the same inertia as a brush by a fin.
    if(substrate&&substrate.depth>.0001){
      const travel=substrate.dent(attached.base)
      if(travel>.0004){
        attached.force.addScaledVector(substrate.axis,-travel*.92)
        active.add(attached)
      }
    }
    tree.refit(active)
    let drag=0
    for(const ball of diver.touch)drag=max(drag,push(ball.pos,ball.radius+.14,1.2,diver.vel))
    if(diver.thrust>.01)push(diver.jet,.89,.97*diver.thrust,diver.wash)
    diver.foliage=drag
    for(const a of animals){
      a.brush=0
      for(const k of [1,4,7]){
        const segment=a.shell[k]
        a.brush=max(a.brush,push(segment.pos,segment.radius+.092*a.size,.59,a.vel))
      }
    }
    // A wake reaches the next stems without a second direct collision.
    if(world.currents){
      const current=world.currents
      if(current.ready&&!bins)bins=Uint16Array.from(plants,s=>current.bin(s.tip))
      pulse=(pulse+1)%12
      for(let i=pulse;i<plants.length;i+=12){
        if(current.ready&&!current.alert[bins[i]])continue
        const s=plants[i]
        if(current.sample(s.tip,wind.setScalar(0)).lengthSq()>.035)active.add(s)
      }
    }
    for(const s of active){
      flow(s.tip,t,wind,world.currents)
      const limit=min(1.52,.83*s.len)
      const k=43*s.rigidity
      s.force.addScaledVector(wind,.134).clampLength(0,limit)
      s.rate.addScaledVector(s.force,k*dt).addScaledVector(s.bend,-k*dt).multiplyScalar(Math.exp(-6.49*dt))
      s.bend.addScaledVector(s.rate,dt).clampLength(0,limit)
      if(s.bend.lengthSq()>.00088){
        // Tip collisions cannot move a rooted plant or stretch it past
        // its relaxed reach. Leave natural resting overlaps untouched.
        s.contact??=min(.039,world.distance(s.tip,true,.04))
        const gap=world.distance(d.copy(s.tip).add(s.bend),true,.04)-s.contact
        if(gap<0){
          s.bend.addScaledVector(world.normal,-gap).clampLength(0,limit)
          s.rate.addScaledVector(world.normal,-min(0,s.rate.dot(world.normal)))
        }
        const reach=axis.addVectors(s.axis,s.bend).length()
        if(reach>s.len*1.018)s.bend.copy(axis.multiplyScalar(s.len*1.018/reach)).sub(s.axis)
      }
      const idx=s.id*4
      if(s.force.lengthSq()<.00025 && s.rate.lengthSq()<.001 && s.bend.lengthSq()<.001){
        active.delete(s);s.bend.setScalar(0);s.rate.setScalar(0)
      }
      s.bend.toArray(data,idx)
      s.force.setScalar(0)
    }
    texture.needsUpdate=true
    return active.size
  }
  const clearSight=sightLines(fx,plants,cells,world)
  const sight=fx.uniforms.sight?.value
  function activate(){
    if(fx.uniforms.padShoot)fx.uniforms.padShoot.value=attached?.id??-1
    fx.uniforms.bends.value=texture
    if(fx.uniforms.sight)fx.uniforms.sight.value=sight
    // Animals use the very same spring in both views, even while others
    // are dormant. Upload the current displacement when switching.
    for(const s of plants)if(s.perch){
      s.bend.toArray(data,s.id*4)
      if(s.bend.lengthSq()||s.rate.lengthSq())active.add(s)
    }
    texture.needsUpdate=true
  }
  return {shapes,plants,byID,update,active,clearSight,activate,springs:texture}
}
