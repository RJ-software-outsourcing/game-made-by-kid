import {vec,rng,sat,max,min,smooth,sin,cos,TAU,tint,blend,terrain,materials as M} from './core.js'

// Roots press up against the glass as the grains settle. The fine ends
// turn around the clumps at the surface, then re-enter the substrate.
// Only the short, buried portions are static.
export function rootlets(g){
  g.kind=M.frond
  function hair(side,u,length,width,slant,reach,level,seed,anchor=null){
    const r=rng(seed)
    const phase=r(0,TAU),frequency=r(6,15),bow=r(-.156,.233)*min(length,1.21)
    const reference=side===0?terrain(-14.94,u):side===1?terrain(u,-9.88):terrain(u,9.91)
    const y=anchor?anchor.y:reference+reach
    const z=anchor?(side===0?anchor.x+15:side===1?anchor.z+10:10-anchor.z):r(.041,.172)
    const hue=blend([79,54,33],side===0?[174,137,92]:[201,147,76],r(.18,.94))
    const n=level?38:21
    const ps=Array.from({length:n+1},(_,i)=>{
      if(i===0&&anchor)return anchor
      const t=i/n,wiggle=min(.108,.046*length)*sin(t*frequency+phase)
      const roll=t*slant+bow*sin(3.487*t)+wiggle+.018*sin(t*29.17+phase*3.661)
      const along=u+roll*smooth(0,.142,t)
      const below=y-length*t+.028*sin(13*t+phase)*t
      const gap=sat(z-smooth(0,.291,t)*(z-.029)+.029*sin(12*t+phase)+.013*sin(t*31.18),.011+width,.229)
      return side===0?vec(-15+gap,below,sat(along,-9.963,9.843)):
        vec(sat(along,-14.982,14.881),below,side===1?-10+gap:10-gap)
    })
    g.hose(ps,t=>width*(.059+.97*Math.pow(1-t,.681))*(1+.098*sin(t*92+phase)),
      t=>tint(hue,1.163-.172*t),4,t=>[0,t,0,5])
    if(level>0){
      const nBranches=r(1.7,3.6)|0
      for(let i=0;i<nBranches;i++){
        const k=Math.floor((i===0?.134:r(.2,.72))*n)
        const p=ps[k]
        const s=side===0?p.z:p.x
        hair(side,s,length*(1-k/n)*r(.34,1.17),width*r(.514,.741),r(-.416,.418),0,level-1,seed+971*(i+1),p)
      }
    }
  }
  const r=rng(239127)
  for(let j=0;j<118;j++){
    const side=j<57?0:1
    const u=side?r(-14.74,-7.241):r(-9.664,-3.039)
    const hinge=r(.052,.163)
    const long=j%11===0
    const d=long?r(1.716,3.414):r(.217,.811)
    hair(side,u,d,r(.007,.013),long?r(-.81,.73):r(-.323,.411),hinge,long?1:0,571+517*j)
  }
  // Longer taproots and the yellow hairs on the crown of the bank.
  for(const [side,u,d,s] of [
    [0,-8.541,3.51,-.24],[0,-7.733,4.739,.392],[0,-6.394,3.9,.561],
    [0,-5.072,3.341,.436],[0,-4.193,3.281,.273],[0,-3.566,2.928,.282],
    [1,-13.461,3.73,.893],[1,-11.973,2.526,.653],[1,-10.562,3.254,.684],
    [1,-9.621,2.943,.816],[1,-8.243,1.691,.728]
  ])hair(side,u,d,.0141,s,.113,1,Math.round(53-u*467))
  // Compact tangles grow out from a smaller number of attachment points.
  for(let j=0;j<54;j++){
    const side=j<27?0:j<48?1:2
    const u=side===0?r(-9.861,-3.218):side===1?r(-14.561,-6.684):r(-1.861,.374)
    const x=side===0?-14.892:u,z=side===1?-9.823:side===2?9.777:u
    const y=terrain(x,z)-r(.046,.307),phase=r(0,TAU)
    for(let k=0;k<6;k++){
      const a=k+phase,c=r(.112,.262)
      const points=Array.from({length:16},(_,i)=>{
        const t=i/15,w=t*7.83+a
        const gap=.137+.072*sin(8.91*t+2.433*a)+.046*cos(14.122*t+phase)
        const h=y+c*(cos(w)*.711+.134*sin(w*4.1))-.048*t
        const s=u+c*sin(w)+.06*sin(14.19*t+a)+.316*t*cos(a)
        return side===0?vec(-15+gap,h,max(-9.966,s)):vec(max(-14.968,s),h,side===1?-10+gap:10-gap)
      })
      g.hose(points,t=>.0161-.0091*t,tint([135,101,64],r(.723,1.167)),4,t=>[0,t,0,4])
    }
  }
  g.data=[0,0,0,0]
}
