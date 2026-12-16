import {vec,TAU,PI,cos,sin,max,min,rng,mix,blend,tint,materials as M} from './core.js'
import {sampleLobe} from './springs.js'

// Fine, translucent grass tufts interlaced with much shorter, forked
// thalli on the two exposed gravel runs. Each tuft has a common sheathed
// base. Leaves share a bend at the node where they diverge. Swept
// samples on each branch participate in the same spring contact solve.
export function bentgrass(world,current,flush,stem){
  const r=rng(911563)
  let g=current()
  function sprout(x,z,height,reach,twist,lean,blade){
    const y=world.height(x,z)-.103
    const root=vec(x,y,z),long=vec(cos(lean),0,sin(lean))
    const tip=root.clone().addScaledVector(long,reach*.526)
    tip.y+=height
    const w=blade?r(.0131,.0287):r(.0176,.038)
    const hue=blend([87,125,8],[181,197,26],r())
    const feet=[],id=stem(root,tip,reach*.194,.813,null,feet)
    const split=r(.119,.32)
    const node=root.clone().lerp(tip,split)
    const pigment=tint(hue,r(.739,1.138))
    g.kind=M.moss
    g.hose([root,root.clone().lerp(node,.54),node],[.029,.028,.022],tint(hue,.634),5,(t)=>[-8.5,t,id,t*split])
    function ribbon(start,end,spread,angle,level,at,finish,width){
      const a=r(-1.4,1.4),mode=r(.53,1.211)
      const samples=level?7:11
      const path=[]
      const dir=vec(cos(angle),0,sin(angle))
      const across=vec(dir.z,0,-dir.x)
      const curl=r(.037,.158)
      for(let i=0;i<=samples;i++){
        const t=i/samples,h=sin(t*PI)
        const p=start.clone().lerp(end,t)
        p.addScaledVector(dir,.21*spread*sin(t*TAU+.41)*h)
        p.addScaledVector(across,.17*spread*sin(TAU*t*mode+a)*h)
        p.y+=curl*h*(level?.57:1)+.031*sin(3*t*PI+a)*h
        p.x=min(14.934,p.x);p.z=min(9.931,p.z)
        const t1=mix(at,finish,t)
        if(i>0&&i%3===1)sampleLobe(feet,p,t1,width+.033)
        path.push(p)
      }
      if(!level){
        const k=5
        const joint=path[k],b=angle+twist*r(.673,1.91),d=spread*r(.287,.591)
        const apex=joint.clone().add(vec(d*cos(b),r(.137,.362),d*sin(b)))
        if(!blade||r()<.182)ribbon(joint,apex,d,b,1,mix(at,finish,k/samples),min(1,finish+.076),width*.685)
      }
      const p=vec(),axis=vec(),side=vec(),n=vec()
      g.patch(2,samples,(u,v,i,j)=>{
        if(!i){
          axis.subVectors(path[min(samples,j+1)],path[max(0,j-1)]).normalize()
          n.crossVectors(axis,across).normalize()
          side.crossVectors(n,axis)
          side.applyAxisAngle(axis,a+twist*sin(4.13*v+.35))
          n.crossVectors(axis,side)
        }
        const e=2*u-1
        const size=width*(.519+.655*sin(v*2.372))*(.952+.147*cos(13.762*v+a))*
          (blade?(1-.937*v**3):(1-.89*v**24))
        p.copy(path[j]).addScaledVector(side,size*e).addScaledVector(n,-.292*size*e*e)
        const color=tint(pigment,(.591+.545*v+.074*sin(7*v+a))*(e===0?1:1.129))
        g.point(p,color,[-8.5+.351*e,v,id,mix(at,finish,v)])
      })
    }
    const crown=tip.clone(),count=blade?5:3
    for(let k=0;k<count;k++){
      const angle=lean+k*2.39996+r(-.256,.317),span=reach*r(.411,1.219)
      const end=crown.clone().add(vec(span*cos(angle),0,span*sin(angle)))
      end.y=mix(node.y,tip.y,k?r(.281,1.069):1)
      if(!k)tip.copy(end)
      ribbon(node,end,span,angle,0,split,min((end.y-root.y)/height,1),w*r(.682,1.064))
    }
    if(g.length>52100){flush();g=current()}
  }
  // Longer moss runners creep across the upper row of porous
  // fragments. Bend the whole branch at a series of flexible joints.
  function trailer(x,z,dx,dz){
    const path=[],spikes=[]
    const base=vec(x,world.height(x,z)-.044,z)
    const side=x>13.09,phase=r(0,TAU),fall=r(.313,.647),h=r(.208,.392)
    for(let k=0;k<=13;k++){
      const v=k/13
      const across=1.29*v*v-.29*v*v*v
      const up=h*sin(PI*v)-fall*across
      const a=base.clone().add(vec(dx*v,up,dz*v))
      if(side)a.x=mix(x,14.931+.032*sin(phase+4.39*v),min(1,1.709*v))
      else a.z=mix(z,9.933+.037*sin(phase+3.51*v),min(1,1.709*v))
      a.y+=.053*sin(17.82*v+phase)*sin(PI*v)
      path.push(a)
    }
    const id=stem(base,path.at(-1),.058,.729,path,spikes)
    const hue=blend([96,123,16],[193,184,38],r())
    g.kind=M.moss
    g.hose(path,t=>.011-.006*t,hue,4,t=>[-8.5,t,id,t])
    for(let j=4;j<=12;j++){
      if(r()<.157)continue
      const dir=r.sign(),len=r(.073,.243)
      const a=path[j],mid=a.clone(),b=a.clone()
      mid.y+=len*.23
      mid[side?'z':'x']+=dir*len*.64
      b.y+=len*r(-.92,.997)
      b[side?'z':'x']+=dir*len
      if(b.x>14.946||b.z>9.946||mid.x>14.946||mid.z>9.946)continue
      sampleLobe(spikes,b,(j+1)/13,.043)
      g.hose([a,mid,b],[.005,.016,.006],tint(hue,r(.879,1.181)),4,t=>[-8.5,t,id,(j+t)/13])
    }
    if(g.length>51200){flush();g=current()}
  }
  // Centre, footprint radii and density follow the damp pockets below
  // the white stone group. Leave openings between neighbouring clumps.
  for(const [x,z,u,v,n,h] of [
    [14.19,3.843,.529,.725,17,.643],[14.328,3.221,.337,.728,19,.696],
    [14.387,2.728,.318,.636,36,.912],[14.653,2.135,.218,.753,22,.633],
    [14.549,1.893,.236,.283,12,.456],[14.543,1.452,.356,.408,12,.587],
    [14.667,.672,.197,.472,9,.542],[14.62,-1.936,.237,.49,13,.537],
    [14.376,-2.851,.355,.542,19,.685],[14.418,-3.694,.353,.746,15,.517],
    [5.397,9.286,.391,.44,6,.387],[6.579,8.651,.615,.841,29,.591],
    [7.579,9.454,.842,.272,26,.438],[8.371,9.113,.641,.476,19,.451],
    [9.49,9.484,.626,.308,8,.449],[11.234,9.169,.68,.412,9,.467],
    [12.61,9.477,.338,.31,7,.389]
  ]){
    for(let k=0;k<n;k++){
      const a=r(0,TAU),f=Math.sqrt(r())
      const px=x+u*f*sin(a),pz=z+v*f*cos(a)
      const b=k%4,short=f>.41?r(.621,.982):r(.79,1.276)
      sprout(px,pz,.064+h*short,r(.151,.441),r.sign()*r(.49,1.38),r(0,TAU),b===1||b===2)
    }
  }
  for(let k=0;k<52;k++){
    if(k<23)trailer(r(5.79,12.774),r(9.49,9.724),r(-.714,.688),0)
    else trailer(r(14.453,14.648),r(-1.69,4.971),0,r(-.746,.761))
  }
  if(g.length)flush()
}
