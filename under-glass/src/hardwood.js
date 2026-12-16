import {vec,rng,TAU,PI,min,max,sin,cos,tint,blend,materials as M} from './core.js'

// Pale, partially submerged roots hang from the two branches. Walk along
// the actual taper of the wood, then curl the unattached ends over a ridge.
export function trailingMoss(shape,stem,timber){
  const r=rng(5059563)
  shape.kind=M.frond
  for(let i=0;i<337;i++){
    const upper=i<291
    const branch=timber[upper?0:1]
    const index=upper?19+Math.floor(19*r()**1.58):9+Math.floor(26*r())
    const phi=r(.21,1.073),length=r(.18,1.32)
    const axial=r(-1.01,1.26)
    const twist=r(.21,.91)*(r()<.52?-1:1)
    const lift=r(.012,.217)*(index>27?.46:.92),phase=r(0,TAU),drift=r(.11,.33)
    const curve=Array.from({length:15},(_,j)=>{
      const u=j/14
      const w=min(branch.length-1.001,max(.001,index+axial*length*u*2.8))
      const a=branch[w|0],b=branch[(w|0)+1],v=w%1
      const p=a.p.clone().lerp(b.p,v)
      const angle=phi+twist*u+.095*sin(phase+u*9)
      const radius=(a.r*(1-v)+b.r*v)*(1.084-.191*(1-u)**6)+.021
      p.y+=radius*cos(angle)+lift*u-drift*max(0,angle-1.42)*u
      p.z-=radius*sin(angle)+.217*length*u
      p.y+=.04*sin(phase+u*11.7)+.023*sin(23*u+phase)*u
      p.x+=.059*sin(phase+u*8)*u
      return p
    })
    const id=stem(curve[0],curve.at(-1),.038,1.43,curve)
    const c=blend([142,94,51],upper?[171,178,47]:[162,113,38],r(.19,1))
    const width=r(.0062,.0176)*(upper&&index>28?.56:1.)
    shape.hose(curve,t=>width*(1-.757*t),tint(c,r(.7,1.1)),4,t=>[6.7,t,id,t])
    if(i%4===0){
      const first=r(3,9)|0
      const lateral=curve.slice(first).map((p,j)=>p.clone().add(vec(.031*j,.092*sin(j*.74*PI/3),-.019*j)))
      shape.hose(lateral,t=>width*.55*(1-.814*t),c,4,t=>[6.7,t,id,(first+t*(14-first))/14])
    }
  }
}

// Layers of partially detached bark on the exposed sides of the fork.
// At both ends the strand dives back under the original surface. A few
// split into two fibres running at slightly different angles.
export function flakingBark(g,id,line,sample,lengths){
  const rand=rng(3761416+id*381)
  const side=id<2?-1:1
  const strips=id<2?67:id<5?42:19
  for(let i=0;i<strips;i++){
    let theta=0,best=-99
    const start=Math.floor(rand(id===0?12:0,34)),end=min(45,start+Math.ceil(rand(5,18)))
    const k=(start+end)>>1
    const a=rand(-.6,2.87)
    // Choose the face relative to the changing frame of each branch.
    for(let j=0;j<28;j++){
      const phi=TAU*j/28
      const b=sample(phi,k).sub(line[k].p).normalize()
      const score=b.z*side*cos(a)+b.y*sin(a)-.071*Math.abs(b.x)
      if(score>best){best=score;theta=phi}
    }
    const step=rand(-.947,.876)
    const turn=rand(-.231,.399)
    const roll=rand(-.449,.281)
    const width=rand(.014,.041)
    const lift=rand(.041,.109)
    const color=tint([188,113,74],rand(.763,1.123))
    function path(source,from,deviation,shade,radius){
      const points=[],tag=[]
      let height
      for(let j=from;j<=end;j++){
        const t=(j-start)/(end-start),s=(j-from)/(end-from)
        const y=sin(t*PI)
        const theta_=theta+step*t+turn*sin(1.74*PI*t)+roll*sin(8*t)*y+deviation*s
        const envelope=y*.179+lift*sin(PI*2*t)**2-.115
        const p=j===from&&source?source:sample(theta_,j,envelope)
        height=(p.y-line[j].p.y)/line[j].r
        points.push(p)
        tag.push([lengths[j],theta_,height,1])
      }
      g.hose(points,(u,j)=>radius*(.216+.861*sin(PI*u))*(.997-.213*cos(u*12))*min(1.,1.74*line[from+j].r),
        shade,5,(u,j)=>tag[j])
      return points
    }
    const ps=path(null,start,0,color,width)
    if(i%3===0)path(ps[k-start],k,rand(-.487,.484),tint(color,1.12),width*.756)
  }
}
