import {vec,up,min,max,sqrt,sin,cos,PI,TAU,tint,blend,rng,materials as M} from './core.js'

// The finer walls of the large vesicles stand proud of the stone.
// Vary the shape and direction of their lips in the rock's own tangent
// plane. Slender, second-growth seams connect neighbouring openings.
export function vesicles(g,{p,r}){
  const seed=Math.round(672314*p.x)
  const random=rng(seed)
  const count=r.x>1?333:239
  const lifts=[]
  const place=n=>{
    const a=n.x,b=n.y,c=n.z
    const rib=sin(a*7.74+2.71*b)*cos(c*5.8+b*3.6)
    return n.clone().multiply(r).multiplyScalar(1.019+.033*rib+.011*sin(17*a+9*b+11*c)).add(p)
  }
  g.kind=M.lava
  for(let k=0;k<count;k++){
    const y=1.-2*(k+.5)/count
    if(y<-.62||y<-.29&&random()<.37)continue
    const a=k*2.39996323+random(-.087,.087)
    const s=sqrt(max(0,1-y*y))
    const n=vec(cos(a)*s,y,sin(a)*s)
    const x=vec().crossVectors(n,up).normalize().applyAxisAngle(n,random(0,TAU))
    const z=vec().crossVectors(n,x).normalize()
    const radius=random(.054,.163),h=radius*random(.389,.984)
    const wall=random(.0079,.0189)
    const phase=random(0,TAU),flex=random(.14,.414)
    const c=blend([87,57,39],[168,126,81],random(.16,.92))
    const rim=[]
    for(let j=0;j<=13;j++){
      const u=TAU*j/13
      const rad=1+.14*cos(u*3+phase)+.081*sin(u*5+1.967*phase)
      const dx=sin(u)*radius*rad,dy=(cos(u)+flex*sin(u*1.+phase))*h*rad
      const q=n.clone().addScaledVector(x,dx).addScaledVector(z,dy).normalize()
      const t=place(q).addScaledVector(n,.021*sin(2*u+phase))
      rim.push(t)
    }
    g.data=[phase,radius,h,2]
    if(random()>.49)g.hose(rim,t=>wall*(1+.284*sin(TAU*3*t+phase)),t=>tint(c,.837+.19*cos(t*TAU+phase)),4)
    if(k>9){
      const near=lifts.filter(t=>t.n.dot(n)>.946).sort((a,b)=>b.n.dot(n)-a.n.dot(n))
      for(const next of near.slice(0,k%2+1)){
        const q=next.n
        const chain=Array.from({length:10},(_,j)=>{
          const t=j/9
          const h=n.clone().lerp(q,t).normalize()
          h.addScaledVector(x,.048*sin(PI*t)*cos(5.96*t+phase)).normalize()
          return place(h).addScaledVector(h,.023*cos(9.7*t+phase))
        })
        g.hose(chain,t=>wall*(.483+.381*sin(PI*t)),tint(c,random(.77,1.09)),4)
      }
    }
    lifts.push({n})
  }
  g.data=[0,0,0,0]
}
