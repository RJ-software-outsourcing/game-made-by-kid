import {vec,PI,sin,cos,min,mix,blend,tint,rng,materials as M} from './core.js'
import {joints} from './tarsi.js'

// Canonical positive-side joints. The shader mirrors the rest pose,
// then rotates each rigid segment with the solved contact points.
export const resting=[0,1,2,3,4].flatMap(i=>joints(i,1))

export function leg(fins,index,sign,paint,clear,dark){
  const joint=joints(index,sign)
  const id=2*index+(sign>0?1:0)
  const hair=rng(590+13*id)
  const width=index<3?[.0089,.00727,.00675,.00419,.00266,.00036]:[.0078,.0071,.00638,.00558,.00468,.00073]
  fins.kind=M.filament
  const base=fins.data
  for(let k=0;k<5;k++){
    const root=joint[k],tip=joint[k+1]
    const tag=(v,j,u)=>{
      fins.part=[6,v,id,k]
      return [cos(2*PI*u),v,4,k+1]
    }
    // Shell at the hinge, then a slightly fuller muscle belly, a
    // smooth taper and a translucent flexible ring at the distal end.
    const line=[0,.089,.236,.71,.925,1].map(t=>root.clone().lerp(tip,t))
    const radii=(v,j)=>{
      const r=mix(width[k],width[k+1],v)
      return r*[.812,.939,1.081,.854,.699,.735][j]
    }
    fins.hose(line,radii,(v,j)=>tint(blend(paint,dark,[.38,.44,.21,.084,.29,.045][j]),.922+.068*sin(PI*v)),8,
      (v,j,u)=>tag([0,.089,.236,.71,.925,1][j],j,u))
    if(k<4){
      const w=width[k+1]*(k===3?1.226:1.065)
      fins.part=[6,1,id,k]
      fins.data=[0,1,6,k+1]
      fins.oval(tip,[w,w*1.106,w],clear,8,6)
    }
    // Individual sensory bristles turn with the distal segment. The
    // hooked dactyl remains the point used for substrate contact.
    if(k>=1&&k<4){
      const count=index>=3?3:k===1?4:k===2?8:9
      const length=index>=3?.009:k===1?.013:.023
      for(let j=0;j<count;j++){
        const t=(j+hair(.12,.812))/count
        const p=root.clone().lerp(tip,t)
        const d=vec(hair(-.72,.88),hair(-1.5,-.721),sign*hair(.44,1.21)).multiplyScalar(length)
        const q=p.clone().addScaledVector(d,.64)
        const r=p.clone().add(d)
        r.x+=.004
        fins.part=[6,t,id,k]
        fins.hose([p,q,r],[.00094,.00048,.000079],clear,3,v=>[0,v,7,0])
      }
    }
  }
  if(index>=3){
    const tip=joint[5],wrist=joint[4]
    const root=wrist.clone().lerp(tip,.187)
    for(const branch of [-1,1]){
      const b=root.clone().lerp(tip,.66)
      b.x+=branch*.0079;b.z+=branch*.0027*sign
      const c=tip.clone().add(vec(.0031*branch,0,.003*sign*branch))
      fins.hose([root,b,c],[.0037,.0024,.00137],clear,5,v=>{
        fins.part=[6,v,id,4];return [0,v,6,6]
      })
      for(let h=0;h<9;h++){
        const end=c.clone().add(vec(hair(-.014,.014)+.009*branch,hair(-.012,.0041),hair(-.017,.017)))
        const centre=c.clone().lerp(end,.57)
        centre.y+=.002
        fins.part=[6,1,id,4]
        fins.hose([c,centre,end],[.00088,.00047,.000086],clear,3,v=>[0,v,7,0])
      }
    }
  }
  fins.data=base
}

// Each swimmeret has a basal stalk and two fine lobes. Store its point
// of insertion in shell coordinates. The same distal stroke drives
// the ribs, membrane and setae, including during an escape tail flip.
export function paddle(fins,k,sign,profile,detail,clear,gold){
  const [,cy,h,w]=profile
  const x=-.092-k*.114,y=cy-.543*h
  const root=vec(x,y,sign*.541*w)
  const length=.97-.057*k
  const stalk=root.clone().add(vec(-.024,-.053,.012*sign).multiplyScalar(length))
  const bone=v=>{fins.part=[1,v,x,y]}
  const colour=blend(gold,clear,.758)
  if(!detail){
    fins.kind=M.fan
    fins.patch(4,5,(u,v)=>{
      bone(v)
      const a=(2*u-1)*.026*sin(PI*v)**.667
      const p=root.clone().add(vec(-.118*v+a,-.123*v-.71*a,sign*(.028*sin(PI*v)+.019*v)).multiplyScalar(length))
      fins.point(p,colour,[2*u-1,v,1,sign])
    })
    return
  }
  fins.kind=M.filament
  fins.hose([root,stalk],[.00521,.0048],colour,6,v=>{
    bone(.241*v);return [0,v,1,sign]
  })
  const hair=rng(319+k*41+sign)
  for(const lobe of [1,-1]){
    const scale=(lobe===1?1:.807)*(1+.058*sin(k*4.728+sign*.139))
    function blade(u,v){
      const mid=sin(PI*v)**.677
      const span=u*mid*(.0271+.0017*k)
      const a=(-.069+(.016*lobe))*v+.009*sin(PI*v)+span*.871
      const b=-.089*v-span*.574+.019*v*v
      const c=(.018*lobe+.007)*v+.018*mid*lobe+.0041*mid*u*u
      return stalk.clone().addScaledVector(vec(a,b,c*sign),length*scale)
    }
    fins.kind=M.fan
    fins.patch(6,8,(u,v)=>{
      bone(.241+.759*v)
      const t=u*2-1
      const tinting=blend(colour,clear,.284+.392*v)
      fins.point(blade(t,v),tint(tinting,1.014-.136*v),[t,v,1,lobe])
    })
    fins.kind=M.filament
    const rib=Array.from({length:7},(_,i)=>blade(.072,i/6))
    fins.hose(rib,v=>.00184*(1-.891*v),colour,4,v=>{
      bone(.241+.759*v);return [0,v,1,lobe]
    })
    for(let j=0;j<13;j++){
      const u=(j<6?-1:1),f=min(j,12-j)
      const t=.403+.095*f+hair(-.024,.015)
      const p=blade(u,t)
      const d=vec(-.029+.012*u,-.026-.014*u,sign*(.006+.009*lobe)).multiplyScalar(hair(.713,1.093)*length)
      const q=p.clone().addScaledVector(d,.617)
      bone(.241+.759*t)
      fins.hose([p,q,p.clone().add(d)],[.00094,.00056,.000077],clear,3,v=>[u,v,7,lobe])
    }
  }
}
