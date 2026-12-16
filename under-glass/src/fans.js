import {THREE,vec,up,TAU,sin,cos,min,max,sqrt,smooth,blend,rng,terrain,tint,materials as M} from './core.js'
import {sampleLobe} from './springs.js'

// The two stands of fine lime-green stems grow on opposite sides of
// a clump of Java fern. Each entry describes the rooted shoot, the
// internodes below its crown, the size of the fan and new leaf colour.
const stands=[
  [[8.541,-2.39],[8.544,5.973,-1.782],[8.236,6.846,-1.546],[8.237,7.351,-1.212],.816,.41],
  [[9.98,-2.411],[9.628,5.482,-2.209],[9.925,6.432,-1.819],[10.475,7.354,-1.543],.878,.56],
  [[8.908,-1.925],[8.629,5.918,-1.189],[8.376,7.354,-.884],[8.624,8.643,-.744],[8.914,9.553,-.097],1.176,.86],
  [[8.462,-2.542],[8.827,6.112,-1.683],[8.249,7.559,-1.174],[7.839,8.217,-.966],.954,.687],
  [[8.614,-2.365],[8.394,6.071,-1.923],[8.326,7.461,-1.926],[8.846,8.676,-1.832],.931,.64],
  [[9.703,-2.494],[9.261,5.943,-1.134],[9.048,6.994,-.431],[9.504,7.664,-.082],1.052,.73],
  [[10.442,-2.377],[10.166,5.526,-1.616],[10.085,6.853,-1.258],[10.832,7.517,-1.319],.873,.41],
  [[10.173,-2.115],[9.736,6.335,-.947],[10.071,7.713,-.699],[9.949,8.793,-.286],1.182,.85],
  [[9.843,-2.68],[9.314,6.198,-1.268],[9.868,7.584,-.412],[10.647,8.337,-.41],.971,.92],
  [[13.211,-4.17],[13.603,5.216,-2.562],[13.976,6.311,-1.673],[14.199,7.239,-2.263],[14.187,8.054,-2.021],[14.147,8.535,-2.076],1.201,.789],
  [[13.316,-4.742],[13.119,6.084,-4.152],[13.271,7.236,-3.844],[13.421,8.199,-3.779],[13.615,8.731,-3.636],1.053,.521],
  [[13.07,-4.43],[13.369,5.632,-3.821],[13.642,6.334,-3.347],[13.861,7.561,-2.989],1.012,.658],
  [[12.778,-4.64],[12.957,5.731,-3.539],[13.132,6.923,-2.744],[13.271,7.876,-2.547],1.147,.732]
]

export function fans(start,end,current,flush,stem){
  for(let index=start;index<end;index++){
    const r=rng(573+index*11767)
    const g=current()
    const route=stands[index].slice()
    const [x,z]=route.shift(),warm=route.pop(),scale=route.pop()
    const root=vec(x,terrain(x,z)-.116,z)
    const curve=new THREE.CatmullRomCurve3([root,...route.map(([u,v,w])=>{
      // The outer cluster has grown into the light corridor behind the
      // stones. Leave a gap between the fans and the foam intakes.
      if(index>=9){
        const bend=smooth(3.573,7.691,v)
        const rise=index===9?.282:index===10?-.008:.217
        const reach=index===10?.73:index===9?.716:1.769
        return vec(u-bend*reach,v-bend*rise,w+(index===9?-.472:.045)*bend)
      }
      const setback=smooth(3.647,8.475,v)
      // The inner cluster recedes into the lee of the fern, leaving
      // a hollow above the arching Anubias and its small offspring.
      const lean=index===2?.663:index>5?.738:.517
      const drop=index===2?.121:index===7?.098:.037
      return vec(u+.114*setback,v+(.117-drop)*setback,w-setback*(1.402+lean))
    })])
    const l=curve.getLength(),knots=curve.getSpacedPoints(62),lobes=[]
    const id=stem(root,knots.at(-1),.099,1.029,knots,lobes)
    g.kind=M.frond
    const old=blend([54,94,5],[147,167,6],.293+warm*.291)
    const young=blend([113,144,8],[176,197,17],warm)
    const width=t=>.054*scale*(1.146-.431*t+.057*sin(71*t))
    g.hose(knots,width,t=>blend(old,young,.743*t*t),10,t=>[3,t,id,t])
    const side=vec(),across=vec(),p=vec()
    // Two narrow folds catch the light along each leaf. All subdivisions
    // inherit their point of attachment to the moving stem.
    function leaflet(a,b,c,rx,e,color,t){
      side.subVectors(c,a).normalize()
      across.crossVectors(side,e).normalize()
      const w=vec().crossVectors(across,side)
      const phase=r(.19,2.214)
      const base=g.length
      const steps=4
      for(let k=0;k<=steps;k++){
        const u=k/steps,v=1-u
        const radius=rx*(1.081-.13*u-.897*u**4)
        const turn=sin(4.68*u+phase)*.64
        const edge=p.copy(a).multiplyScalar(v*v).addScaledVector(b,2*u*v).addScaledVector(c,u*u)
        for(let j=0;j<3;j++){
          const s=j-1,fold=s===0?-.346:.164
          const q=edge.clone().addScaledVector(w,radius*(s*cos(turn)-fold*sin(turn)))
            .addScaledVector(across,radius*(s*sin(turn)+fold*cos(turn)))
          g.point(q,tint(color,(.904+.217*u)*(s===0?1.093:.992)),[3,t,id,t])
          if(k&&j){
            const i=base+k*3+j
            g.index.push(i-4,i-1,i,i-4,i,i-3)
          }
        }
      }
    }
    const phase=r(0,TAU)
    const head=index===2||index===7||index===8||index===9||index===10
    const gap=index===9?.514:index>=10?.733:.668
    const count=Math.floor(l*.729/gap)
    for(let i=0;i<=count;i++){
      const crown=i===0
      const t=1.-(i+r(-.062,.062)*min(1,i))*gap/l
      const at=curve.getPointAt(t),axis=curve.getTangentAt(t)
      const angle=phase+i*2.415
      const tip=blend(old,young,smooth(.226,1,t))
      const node=width(t)
      g.data=[3,t,id,t]
      g.oval(at,[node*1.284,node*.94,node*1.321],tint(tip,1.072),8,4)
      const rays=crown?(head?13:9):(head?7:6)
      const length=(crown?.979:1.134)*scale*(index<9?1.179:1.009)*smooth(.118,.491,t)
      for(let j=0;j<rays;j++){
        const a=angle+TAU*(j+r(-.139,.16))/rays
        const radial=vec(cos(a),0,sin(a)),e=vec(-sin(a),0,cos(a))
        const lift=crown?r(.094,index===9?.911:.811):r(-.162,.334)
        const dir=radial.clone().addScaledVector(up,lift).addScaledVector(axis,crown?.119:.067).normalize()
        if(index>=9){dir.x*=.483;dir.z*=1.011}
        else dir.z*=.511
        const span=length*r(.784,1.089),rise=r(-.026,.163)*span
        const light=tint(tip,r(.867,1.157)*(index===9?1.132:index===10?1.056:index<9?1.118:.91))
        // Stalks close to the pane turn and fan along the glass.
        const point=u=>{
          const q=at.clone().addScaledVector(dir,u*span)
          q.y+=4.*u*(1.-u)*rise
          if(index>=9)q.y+=.417*u*dir.z*span
          q.x-=max(0,q.x-14.581)*.676
          return q
        }
        const mid=point(.5),end=point(1)
        leaflet(at,mid.clone().addScaledVector(up,rise),end,.0227,e,light,t)
        sampleLobe(lobes,mid,t,.101)
        const splits=crown?3:4
        for(let k=0;k<splits;k++){
          const u=.093+.712*(k+r(-.119,.113))/splits
          const start=point(u)
          for(let sign of [-1,1]){
            const d=r(.399,.813)*(1-u)
            const offset=sign*span*(1-u)*r(.286,.579)
            const last=point(u+d).addScaledVector(e,offset)
            last.y+=span*r(-.154,.258)*(1-u)
            if(index>=9){
              last.y+=.516*offset
              last.z-=offset*dir.y*.573
            }else{
              last.y+=.407*offset
            }
            last.x=min(14.911,last.x)
            const bend=start.clone().lerp(last,.581).addScaledVector(radial,r(-.072,.093))
            bend.y+=span*r(-.071,.13)
            const shade=tint(light,r(.882,1.091))
            leaflet(start,bend,last,r(.0124,.0191)*scale*(index<9?.981:index===9?1.142:.937),radial,shade,t)
            if(k===0||k===3)sampleLobe(lobes,last,t,.056)
          }
        }
      }
    }
    g.data=[0,0,0,0]
    if(g.length>43110)flush()
  }
}
