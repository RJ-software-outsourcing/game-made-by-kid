import {vec,sin,cos,rng,TAU,min,tint,blend} from './core.js'
import {sampleLobe} from './springs.js'

// The stalk ends in a dome of whorls. Outer pinnae arch away from
// their own nodes, with opposed narrow fingers, sunlit tips and tiny
// droplets. The crown axis is allowed to follow the last internode.
export function tassel(index,cap,curve,atHeight,shaft,twig,lobes,bubbles,g,id){
  const r=rng(565621+index*5861),air=rng(621841+index*38432)
  const [sx,sy,sz,thickness]=[
    [1.312,1.527,1.124,1.055],[1.123,1.643,1.281,1.053],[1.141,1.594,1.261,1.092],
    [1.632,1.972,1.691,1.286],null,null,null,[.58,1.706,1.503,.959],
    [.834,1.308,.937,.864],[.956,1.341,.931,.882],[.768,1.704,1.341,1.017]
  ][index]??(index===21?[.712,1.676,1.012,.916]:[1.026,1.309,1.026,.976])
  const h=cap.y,phase=r(0,TAU)
  const tilt=cap.clone().sub(curve.getPoint(atHeight(h-1.7))).setY(0).clampLength(0,1.014)
  const tone=r(.811,1.081),pale=[222,226,26],fresh=[191,205,8],old=[146,161,12]
  for(let j=0;j<6;j++){
    const depth=sy*[.213,.343,.526,.711,.867,1.114][j]
    const t=atHeight(h-depth),start=curve.getPoint(t)
    const tube=shaft(t)
    g.data=[7,t,id,t]
    g.oval(start,[tube*1.213,tube*.681,tube*1.214],[172,178,16],9,5)
    const n=(index===3?[8,10,12,11,9,7]:index===7||index===21?[3,5,5,5,4,3]:index===2?[5,7,8,8,7,6]:[4,6,7,6,6,5])[j]
    for(let k=0;k<n;k++){
      const angle=phase+j*2.391+TAU*(k+r(-.107,.148))/n
      const e=cos(angle),f=sin(angle)
      const radial=vec(e*sx,0,f*sz)
      const transverse=vec(-f*sx,r(-.028,.035),e*sz)
      const radius=[.319,.596,.802,.939,1.002,.974][j]*r(.914,1.045)
      const distance=[.061,.133,.217,.337,.529,.791][j]*sy
      const end=cap.clone().addScaledVector(tilt,(index===3?-.52:-.632)*distance)
        .addScaledVector(radial,radius).addScaledVector(transverse,r(-.071,.081))
      if(index===3){
        end.z+=.196*radius
        end.x+=.061*radius+.013
      }
      end.y=h-distance*r(.773,1.162)-.052*tilt.dot(radial)+r(-.066,.042)
      const height=end.y-start.y
      const bend=start.clone().lerp(end,.49).addScaledVector(transverse,r(-.114,.098)*radius)
      bend.y+=height*r(-.018,.223)
      const at=u=>start.clone().multiplyScalar((1-u)**2).addScaledVector(bend,2*u*(1-u)).addScaledVector(end,u*u)
      const w=r(.0171,.0242)*thickness
      const shade=tint(blend(pale,fresh,min(.98,(j+r())*.157)),tone*r(.947,1.164))
      twig(start,bend,end,w*1.22,blend(old,shade,.637),t,9,6,5)
      sampleLobe(lobes,at(.414),t,.096)
      sampleLobe(lobes,at(.87),t,.083)
      const pairs=j===0||j===5?1:index===3||index===2?3:2
      for(let pair=0;pair<pairs;pair++){
        const u=[.211,.439,.702][pair]+r(-.071,.066)
        const node=at(u)
        for(let sign of [-1,1]){
          const spread=sign*(.347+radius)*(1-u)*r(.221,.376)
          const v=u+(1-u)*r(.712,1.118)
          const tip=at(v).addScaledVector(transverse,spread).addScaledVector(radial,r(-.149,.048)*radius)
          tip.y=min(h-.021,tip.y+height*r(-.251,.364))
          const middle=node.clone().lerp(tip,.58).addScaledVector(transverse,spread*r(-.068,.081))
          middle.y+=r(-.081,.167)
          const c=tint(shade,r(.98,1.143))
          twig(node,middle,tip,w*r(.827,1.146),c,t,9,5,4)
          if(air()<.127){
            const a=air(.568,.941)
            const p=node.clone().multiplyScalar((1-a)**2).addScaledVector(middle,2*a*(1-a)).addScaledVector(tip,a*a)
            bubbles.push({p,r:air(.017,.032),t})
          }
          sampleLobe(lobes,tip,t,.057)
        }
      }
    }
  }
}
