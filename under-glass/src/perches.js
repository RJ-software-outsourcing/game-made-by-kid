import {THREE,vec,up,rng,PI,TAU,sin,cos,min,max,smooth,terrain,tint,blend,materials as M} from './core.js'
import {archRoof} from './ceramic.js'
import {sampleLobe} from './springs.js'

// Several outward-reaching twigs in the areas where shrimp feed. Each
// stalk has a narrow, nearly horizontal section with pairs of branchlets.
// Their spring weights are barycentric along the stalk. The animal can
// grab any nearby point, and can also leave without moving the plant.
export function perches(g,stem){
  const r=rng(233889)
  const substrate=(x,z)=>vec(x,terrain(x,z)-.099,z)
  const ledge=(x,z)=>vec(x,archRoof(x,z)-.092,z)
  const q=(...ps)=>ps.map(p=>vec(...p))
  function sprout(root,turns,mid,axis,extent,kind){
    const fern=kind===M.blade,fan=kind===M.frond
    const a=axis.normalize(),along=vec().crossVectors(up,a).normalize()
    const n=vec().crossVectors(a,along).normalize()
    const p=mid.clone().addScaledVector(n,fern?-.01:-.023)
    const at=t=>p.clone().addScaledVector(a,t*extent)
    const growth=new THREE.CatmullRomCurve3([root,...turns,at(-1),at(0),at(1)])
    const lobes=[],knots=growth.getPoints(48)
    const id=stem(root,knots.at(-1),fern?.213:.096,.783,knots,lobes)
    const width=fern?.05:fan?.057:.032
    const tag=fan?7:0
    const old=fan?[113,142,5]:fern?[38,78,8]:[91,66,8]
    const hue=fan?[142,179,11]:fern?[92,146,12]:[112,151,3]
    g.kind=kind
    const onset=1.-2/(growth.points.length-1)
    g.hose(knots,t=>width*(1.06-t*.466)*(1-.779*smooth(.912,1,t)),t=>blend(old,hue,smooth(.12,onset,t)),7,t=>[tag,t,id,t])
    if(fern){
      const center=vec()
      g.patch(10,42,(u,t,i,j)=>{
        const w=2*u-1
        const z=.327*(1.+.098*sin(25*t)+.06*sin(41*t))*Math.pow(max(.001,sin(t*PI)),.482)
        const h=1.-onset+.5/(growth.points.length-1)
        const f=1-h+h*t
        growth.getPoint(f,center)
        const pt=center.clone().addScaledVector(along,w*z)
        pt.y+=.041*(1.-w*w)+w*w*.067*cos(24.38*t+.312*w)
        if(i===5&&j%4===0)sampleLobe(lobes,pt,f,z)
        g.point(pt,tint(hue,.844+.113*w*w+.141*t),[w,t,id,f])
      })
      return
    }
    const count=fan?21:29
    for(let j=0;j<count;j++){
      const f=.095+.891*(j+.31)/count
      if(f<onset*.7&&j%3!==1)continue
      const node=growth.getPoint(f)
      const tangent=growth.getTangent(f)
      const scale=(fan?.381:.184)*(.783+.414*r())
      const spread=sin(.32+f*2.211)
      const rad=fan?.022:.015
      for(const sign of [-1,1]){
        const shift=(f<onset?.524:.119)*cos(j*1.71)
        const ray=along.clone().multiplyScalar(sign*scale)
          .addScaledVector(n,scale*(.23+sign*shift)).addScaledVector(tangent,scale*.714)
        const tip=node.clone().addScaledVector(ray,.833+.44*spread)
        const bend=fan?smooth(onset*.69,onset,f):0
        if(fan){
          const under=sign<0?.681:.149
          ray.addScaledVector(n,-scale*under*bend)
          tip.addScaledVector(n,-scale*under*bend)
          if(sign<0)tip.addScaledVector(along,.42*scale*bend)
        }
        tip.x=max(-14.935,tip.x)
        const bow=node.clone().lerp(tip,.5).addScaledVector(up,.039*cos(21*f))
        const twig=tint(hue,r(.553,1.202))
        const color=blend(old,twig,smooth(.03,onset,f))
        const data=t=>[fan?8:0,t,id,f]
        g.hose([node,bow,tip],t=>rad*(1.17-.799*t),color,5,data)
        sampleLobe(lobes,bow,f,scale*.51)
        if(f<.37)continue
        for(let i=0;i<(fan?5:3);i++){
          const k=.177+.62*i/5
          const start=node.clone().lerp(tip,k)
          const end=start.clone().addScaledVector(ray,.395)
            .addScaledVector(n,scale*(i%2?.599-.834*bend:-.171))
            .addScaledVector(tangent,r(.113,.213)*scale)
          end.x=max(-14.921,end.x)
          g.hose([start,end],[rad*.807,rad*.182],tint(color,r(.931,1.334)),4,data)
        }
      }
    }
  }
  sprout(ledge(-6.482,8.613),q([-6.556,10.313,8.868]),vec(-6.122,10.328,9.179),vec(.983,.178,-.043),.471,M.moss)
  sprout(substrate(-14.439,-8.231),q([-14.263,9.406,-8.546],[-14.393,11.926,-8.18],[-14.513,13.428,-7.844]),vec(-14.672,14.139,-7.119),vec(-.207,.49,.841),.354,M.frond)
  sprout(ledge(-8.392,3.344),q([-8.416,12.112,2.867],[-8.541,12.754,1.732]),vec(-8.794,12.239,1.91),vec(-.606,-.468,.643),.373,M.moss)
  sprout(substrate(-14.461,7.257),q([-14.483,1.783,7.596],[-14.634,1.977,8.26]),vec(-14.685,2.344,7.512),vec(.048,.349,-.936),.659,M.moss)
  sprout(vec(-9.269,9.24,1.874),q([-9.789,8.92,1.944],[-9.835,9.172,1.961]),vec(-9.863,9.487,1.464),vec(-.017,.412,-.911),.223,M.moss)
  sprout(substrate(-14.611,-5.567),q([-14.573,6.381,-6.09],[-14.635,8.284,-5.694],[-14.682,9.124,-5.30]),vec(-14.793,8.983,-4.731),vec(.036,-.314,.97),.391,M.frond)
  sprout(substrate(14.439,6.267),q([14.539,2.283,6.472],[14.636,2.664,7.318],[14.691,2.873,7.69]),vec(14.741,3.037,6.837),vec(.038,.099,-.981),.563,M.moss)
  // New lateral growth following the sloping moss bed. The last two
  // branchlets are inclined where the ceramic drops away sharply.
  sprout(ledge(-5.284,3.442),q([-5.156,9.856,3.361]),vec(-4.66,10.004,3.24),vec(.999,0,-.054),.394,M.moss)
  sprout(ledge(-4.516,7.099),q([-4.469,10.017,6.997]),vec(-3.98,10.105,6.84),vec(.996,0,-.085),.411,M.moss)
  sprout(ledge(-2.551,6.381),q([-2.397,9.392,6.247]),vec(-1.846,9.338,5.943),vec(.943,-.248,-.221),.475,M.moss)
  sprout(ledge(-.169,1.381),q([-.087,8.03,1.411]),vec(.535,7.887,1.529),vec(.9,-.387,.203),.511,M.moss)
  sprout(substrate(-13.455,9.426),q([-13.377,1.459,9.536]),vec(-12.595,1.666,9.645),vec(.989,.125,-.074),.593,M.moss)
}
