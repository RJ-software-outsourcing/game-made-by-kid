import {THREE,vec,TAU,PI,sin,cos,min,max,mix,rng,sat,smooth,terrain,materials as M,blend,tint} from './core.js'

// Three prominent stems in the left elevation. Their roots and nodes
// curve towards the light at the four surveyed tips. The divergence of
// consecutive whorls and the sunward inclination of the pinnae make each
// stalk look very different when seen through the other three panes.
const nodes={
  1:[[-14.486,0,-9.323],[-14.316,8.28,-8.68],[-14.196,10.144,-7.719],
    [-13.514,12.063,-6.526],[-12.38,14.24,-5.628],[-10.961,16.171,-4.91]],
  3:[[-14.281,0,-6.78],[-14.38,7.391,-5.91],[-13.561,9.34,-5.105],
    [-10.187,11.29,-4.242],[-6.776,13.407,-3.37],[-5.127,15.411,-2.547]],
  4:[[-13.663,0,-8.673],[-13.771,8.108,-8.237],[-14.226,10.267,-8.541],
    [-14.131,12.301,-8.374],[-14.036,14.118,-8.21]],
  5:[[-14.526,0,-7.347],[-14.68,7.47,-6.041],[-14.712,9.474,-4.907],[-14.697,11.015,-4.363],[-14.606,13.272,-3.268],[-13.684,15.009,-2.403]],
  6:[[-14.62,0,-5.84],[-14.772,6.653,-5.58],[-14.83,7.288,-4.943],[-14.71,7.961,-4.541]],
  7:[[12.778,0,-4.64],[13.163,5.301,-4.24],[13.807,6.629,-3.174],[14.051,7.707,-2.814]],
  8:[[-8.934,0,-8.767],[-8.82,5.922,-8.649],[-8.467,6.75,-8.192]],
  9:[[-9.813,0,-8.262],[-9.654,6.132,-8.062],[-9.811,7.5,-7.831]],
  11:[[-14.232,0,-5.374],[-14.385,6.361,-4.848],[-14.427,7.297,-4.123]],
  12:[[-14.497,0,-3.981],[-14.493,5.129,-3.463],[-14.504,6.622,-3.041]],
  13:[[-14.57,0,-4.722],[-14.673,6.76,-3.659],[-14.677,7.924,-3.114]],
  14:[[-14.608,0,-7.546]],
  15:[[-14.732,0,-6.712],[-14.577,6.194,-6.529]],
  16:[[-14.416,0,-6.017],[-14.588,5.819,-5.927]],
  17:[[-14.619,0,-5.27],[-14.381,5.894,-5.161]],
  18:[[-14.663,0,-4.889],[-14.691,5.641,-4.735]],
  19:[[-14.578,0,-4.154],[-14.719,5.319,-3.989]],
  20:[[-14.739,0,-4.266],[-14.853,5.635,-4.033],[-14.728,6.19,-3.707]],
  10:[[-8.297,0,-8.563],[-8.156,5.438,-8.44],[-8.135,5.861,-8.24]]
}
export function feather(index,crown,g,stem){
  const [x,z,h,dx,dz,pale]=crown
  const random=rng(1647+3497*index)
  const route=nodes[index].map(v=>vec(...v))
  const youngStand=index>=14
  route[0].y=terrain(route[0].x,route[0].z)-.194
  route.push(vec(x+dx,h-(youngStand?.469:pale?.877:1.069),z+dz))
  const curve=new THREE.CatmullRomCurve3(route)
  const id=stem(route[0],route.at(-1),1.036,.921,curve.getPoints(15))
  const base=index>=6?[77,127,6]:[119,158,12],tip=index>=11?[173,204,26]:index>=6?[126,163,11]:pale?[240,162,63]:[196,213,25]
  const tissue=index>=11?[223,236,81]:index>=6?[162,202,16]:pale?[255,232,186]:[243,248,91]
  const stalk=index>=6?[106,128,9]:pale?[163,129,34]:[121,146,8]
  const radius=t=>(youngStand?.042:index>=7?.053:index===5?.066:index===4?.077:index===3?.098:.088)*(.962-.28*t+.16*expNode(t))
  const expNode=t=>Math.pow(.5+.5*cos(88*t),8)
  g.kind=M.frond
  g.hose(curve.getPoints(68),radius,t=>tint(blend(stalk,tip,t**1.67),index===5?.832:1),12,(t,j,u)=>[5,t,id,t])
  const position=vec(),offset=vec()
  // Narrow folded ribbons. Both faces are photographed, with the inner
  // fold catching highlights next to the darker rachis.
  function pinna(a,b,c,width,axis,colour,t,steps=3){
    const root=g.length
    const end=tint(colour,index>=6?1.051:1.17)
    for(let j=0;j<=steps;j++){
      const v=j/steps,w=1-v
      position.copy(a).multiplyScalar(w*w).addScaledVector(b,2*w*v).addScaledVector(c,v*v)
      const s=width*(.094+.94*(1-v**2.67))
      offset.copy(axis).multiplyScalar(s)
      const left=position.clone().sub(offset),right=position.clone().add(offset)
      if(index>=5)for(const p of [left,right]){
        p.x=THREE.MathUtils.clamp(p.x,-14.953,14.953)
        if(index>=8)p.z=max(p.z,-9.93)
      }
      const ink=blend(colour,end,v)
      const k=g.length
      g.point(left,ink,[4,t,id,t])
      g.point(right,tint(ink,.924),[4,t,id,t])
      if(k>root)g.index.push(k-2,k-1,k,k,k-1,k+1)
    }
  }
  function fan(p,a,reach,rise,t,colour,young,slender=1){
    const f=vec(cos(a),rise,sin(a)).normalize()
    const flat=vec(-sin(a),random(-.28,.28),cos(a)).normalize()
    const bend=vec().crossVectors(flat,f).normalize()
    if(bend.y<0)bend.negate()
    const yaw=random(-.43,.52),sweep=random(-.153,.187)
    const forward=q=>p.clone().addScaledVector(f,q*reach).addScaledVector(bend,reach*yaw*q*(1-q))
      .addScaledVector(flat,reach*sweep*q*q)
    const across=flat.clone().addScaledVector(bend,random(-.86,.78)).normalize()
    const w=random(.015,.0234)*slender*(youngStand?.803:index>=11?.754:index>=8?1.208:index>=5?.778:1)
    const mid=forward(.5),end=forward(1)
    pinna(p,mid,end,w*1.478,across,tint(colour,.962),t,6)
    const n=index>=8?4:young?4:7
    const spread=random(.86,1.2)*(index>=8?1.046:1)
    for(let j=0;j<n;j++){
      const r=.117+.686*(j+.08)/n
      const start=forward(r)
      for(const s of [-1,1]){
        const length=(1-r)*random(.64,.94)
        const lateral=s*spread*reach*(.047+.36*(1-r))*random(.72,1.21)
        const terminal=forward(r+length).addScaledVector(flat,lateral).addScaledVector(bend,reach*random(-.091,.138))
        const node=forward(r+.51*length).addScaledVector(flat,lateral*.836).addScaledVector(bend,reach*random(-.053,.083))
        const ink=tint(colour,random(.881,1.092))
        const normal=across.clone().addScaledVector(bend,random(-.94,.98)).normalize()
        pinna(start,node,terminal,w,normal,ink,t)
        if(index<8&&j<4&&random()<(young?.09:.511)){
          const v=start.clone().lerp(node,.74)
          const q=terminal.clone().addScaledVector(flat,lateral*.426).addScaledVector(f,-.117*reach)
          pinna(v,node.clone().lerp(q,.48).addScaledVector(flat,lateral*.28),q,w*.727,flat,ink,t,2)
        }
      }
    }
  }
  const count=index>=8?4:index===3?11:index===1?12:index===5?9:index>=6?6:10
  for(let i=0;i<count;i++){
    const t=(i+.936+random(-.119,.145))/(count+1.17)
    const p=curve.getPoint(t)
    const growing=smooth(.66,.986,t)
    const hue=blend(base,tip,t**1.8)
    const length=(youngStand?.847:index===3?1.687:index===1?1.74:index===5?1.47:index>=6?1.183:1.826)*(.76+.29*sin(PI*t))*(1-.16*growing)
    for(let j=0;j<7;j++){
      const a=i*2.39996+j*TAU/7+random(-.157,.157)
      const rise=random(-.12,.913)+.553*growing
      const front=(index===7?1:-1)*cos(a)
      // A short, still-emerging whorl leaves a clear length of stalk.
      const slim=index===3&&t>.219&&t<.691&&(i%2===0||front>.491)||index===5&&t>.248&&t<.91
      if(slim&&j%3!==1)continue
      const scale=slim?.45:random(.743,1.199)
      let reach=length*scale
      if(front>.21)reach=min(reach,((index===7?-p.x:p.x)+(index>=5?14.93:14.796))/front)
      if(sin(a)<-.29)reach=min(reach,(p.z+9.842)/-sin(a))
      if(reach<.19)continue
      const colour=blend(hue,tissue,random(.021,.278)*smooth(.321,.969,t))
      fan(p,a,reach,rise,t,tint(colour,random(.828,1.074)),false)
    }
  }
  if(index===5){
    // The upper node of this long stalk is a fine sunlit whorl.
    for(const t of [.352,.49,.674,.837]){
      const origin=curve.getPoint(t)
      for(let k=0;k<9;k++){
        const a=k*2.39996+.961*t
        const angled=a+random(-.17,.161)
        let l=random(.824,1.41)*(.73+.31*t)
        if(cos(a)<-.258)l=min(l,(14.93+origin.x)/-cos(a))
        if(l>.239)fan(origin,angled,l,random(-.461,.832),t,blend([117,154,16],[253,234,128],t*t+.07),false,.783)
      }
    }
  }
  // Growth at the terminal bud is stratified into a few young nodes.
  const cap=route.at(-1)
  const rays=youngStand?21:index>=11?36:index>=8?13:index===5?21:index>=6?31:pale?38:46
  for(let i=0;i<rays;i++){
    const a=i*2.39996
    const v=i/(rays-1)
    const whorl=v*.664-.275
    const origin=cap.clone().add(vec(.083*cos(a),whorl,.083*sin(a)))
    const rise=mix(-.137,pale?.676:2.77,v**1.316)+random(-.141,.373)
    let length=(youngStand?.893:index>=11?1.516:index>=8?1.08:index>=6?1.321:index===5?1.159:pale?1.25:1.637)*random(.671,1.12)*(1-.394*v)
    if(index>=5){
      const d=(index===7?1:-1)*cos(a)
      if(d>.17)length=min(length,(14.921-Math.abs(origin.x))/d)
      if(length<.151)continue
    }
    const c=blend(tip,tissue,random(.136,.89))
    const stemTip=cap.clone().add(vec(0,whorl,0))
    g.hose([stemTip,origin],[.022,.016],c,4,()=>[5,1,id,1])
    fan(origin,a,length,rise,1,youngStand?tint(c,.866):c,true,random(.827,1.126))
  }
  g.hose([cap.clone().add(vec(0,-.275,0)),cap,cap.clone().add(vec(0,.392,0))],[.021,.029,.011],tip,6,()=>[5,1,id,1])
}
