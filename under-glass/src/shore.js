import {vec,rng,TAU,PI,cos,sin,sqrt,min,max,abs,mix,sat,smooth,tint,blend,terrain,materials as M} from './core.js'
import {rocks} from './habitat.js'
import {stoneDistance} from './pebbles.js'
import {sampleLobe} from './springs.js'

// Forked thalli creeping around the stones on the two open banks.
// Roots anchor in the cracks. Rising shoots fork, roll, and open out
// toward the surface. Each fork follows the flex of its parent stem.
export function shore(getShape,flush,stem,bubble){
  const random=rng(1280089)
  const normal=vec()
  // The leaf may overhang a small stone, but must skirt its surface.
  function guide(p){
    for(const rock of rocks){
      const r=rock.r,c=rock.p
      if(abs(p.z-c.z)>r.z+.209||abs(p.x-c.x)>r.x+.209)continue
      const d=stoneDistance(p,rock,normal)
      if(d<.045)p.addScaledVector(normal,.045-d)
    }
    return p
  }
  function shoot(x,z,height,width,run,angle,upright,rich){
    const g=getShape()
    g.kind=M.moss
    const base=vec(x,terrain(x,z)-.065,z)
    const tip=base.clone().add(vec(run*cos(angle),height,run*sin(angle)))
    guide(tip)
    const phase=random(0,TAU)
    const pigment=blend([67,101,11],[151,165,28],random(.1,.92))
    const waver=min(.123,run*.32+.032)
    const spine=Array.from({length:11},(_,j)=>{
      if(j===0)return base
      if(j===10)return tip
      const t=j/10,p=base.clone().lerp(tip,t)
      const roll=sin(t*PI)*waver
      const bow=run*(upright?-.228:.146)
      p.x+=roll*cos(t*6.78+phase)+bow*t*(1.-t)*cos(angle)
      p.z+=roll*sin(t*8.53+phase)+bow*t*(1.-t)*sin(angle)
      p.y+=(upright?.026*height:.121*run)*sin(t*PI)+.037*sin(11.34*t+phase)
      return guide(p)
    })
    const lobes=[]
    const id=stem(base,tip,width+.008,.794,spine,lobes)
    function blade(samples,w,twist,from,to,spangle){
      const n=samples.length-1
      const axis=vec(),side=vec(),across=vec()
      const seed=random(0,TAU),turn=random(-2.83,2.83)
      const hand=vec(cos(twist),.19,sin(twist))
      g.patch(2,n,(u,v,i,j)=>{
        const weight=mix(from,to,v)
        if(i===0){
          axis.subVectors(samples[min(n,j+1)],samples[max(j-1,0)]).normalize()
          side.crossVectors(hand,axis).normalize().applyAxisAngle(axis,turn*v+.316*cos(seed+6.51*v))
          across.crossVectors(axis,side)
          if(spangle&&j%2===0)sampleLobe(lobes,samples[j],weight,w+.03)
        }
        const scale=(.613+.552*sqrt(sin(PI*v))+.179*cos(v*14.71+seed))*(1-.916*smooth(.874,1,v))
        const span=w*scale
        const p=samples[j].clone().addScaledVector(side,(2*u-1)*span)
        p.addScaledVector(across,(i===1?.346:-.113)*span)
        const c=tint(pigment,(.63+.495*sqrt(weight))*(i===1?1:1.12))
        g.point(p,c,[5.25+u,weight,id,weight])
      })
    }
    blade(spine,width,angle+random(-1.,1.),0,1,false)
    const n=rich?5:3
    for(let j=0;j<n;j++){
      const node=rich?2+Math.floor(j*1.5):3+j*2
      const root=spine[node],w=node/10
      const theta=phase+j*2.379
      const h=random(.082,.217)+.089*height
      const reach=random(.064,.199)+.094*run
      const twig=Array.from({length:5},(_,k)=>{
        if(!k)return root
        const t=k*.25,d=reach*t*(1+.284*sin(t*PI)),a=theta+.47*t
        return guide(root.clone().add(vec(d*cos(a),t*t*h+.036*sin(8.42*t+phase),d*sin(a))))
      })
      const end=min(1,w+.273)
      blade(twig,width*random(.55,.96),theta,w,end,true)
    }
    if(random()<.116)bubble(spine[random()<.7?10:6],random(.012,.029),id,1)
    if(g.length>62000)flush()
  }
  // Taller vertical fans grow in a few protected places. Between them
  // the runners are low, trailing over the front face of the gravel.
  function tuft(x,z,n,s,h,spread,upright=false){
    const offset=random(0,TAU)
    for(let i=0;i<n;i++){
      const a=offset+i*2.414,d=s*sqrt(random())
      const bx=x+d*cos(a),bz=z+d*sin(a)
      const gain=random(.52,1.06)
      shoot(bx,bz,h*gain,random(.022,.047)*(.851+.226*gain),spread*random(.34,1.04),a,upright,i%3===0||n>=9)
    }
  }
  for(const fan of [
    [13.913,4.711,6,.227,1.167,.493],[13.794,3.992,9,.318,1.758,.693],
    [14.074,3.146,14,.314,1.184,.717],[14.223,2.111,10,.199,1.346,.343,true],
    [14.297,1.634,5,.13,.958,.639],[14.667,1.357,5,.08,.491,.336],
    [14.617,-1.433,8,.232,.363,.487],[14.26,-3.434,7,.235,.438,.482],
    [14.128,-4.511,9,.193,.618,.595],[13.934,-3.427,7,.137,.52,.421],
    [5.094,7.277,6,.179,.157,.264],[6.985,8.248,11,.17,.41,.493],
    [8.292,7.527,8,.069,1.671,.253,true],[8.697,8.336,6,.182,.411,.483],
    [9.43,7.549,6,.272,.319,.461],[10.117,8.11,5,.117,.342,.459]
  ])tuft(...fan)
  for(let j=0;j<133;j++){
    const x=j<47?random(14.593,14.907):random(4.76,10.923)
    const z=j<47?random(-3.481,4.598):random(8.435,9.677)
    const a=j<47?(j%2?1.57:-1.57):(j%2?0:PI)
    shoot(x,z,random(.074,.279),random(.019,.042),random(.343,.788),a+random(-.439,.461),false,false)
  }
}
