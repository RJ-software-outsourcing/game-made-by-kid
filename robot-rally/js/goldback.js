import * as T from '../vendor/three.module.js'
import { finishes, ram } from './metalwork.js'

const amber='#ba8125', gold='#dfa839', stripe='#fff2a2', bronze='#765125', dark='#363026'
const {metal,lit,glass}=finishes

// Cross sections run along the shrimp rather than stacking a humanoid rig.
// The broad, pale strip follows the actual crown of every articulated shell.
export function buildGoldback(p,body,head,mount) {
  const joints=[],legs=[],feelers=[]
  const claws=[]
  let leading=0
  function joint(parent,position) {
    const g=new T.Group()
    parent.add(g);g.position.fromArray(position)
    return g
  }
  function shell(name,stations,color) {
    const bands=[[-Math.PI,-.34,color],[-.34,-.29,bronze],[-.29,.29,stripe],[.29,.34,bronze],[.34,Math.PI,color]]
    for(const [lo,hi,tint] of bands){
      const key='goldback '+name+lo
      const g=p.template(key,()=>{
        const pos=[],index=[],sides=tint===bronze?1:tint===stripe?4:12
        for(const [z,w,h,y] of stations) for(let i=0;i<=sides;i++){
          const a=lo+(hi-lo)*i/sides
          pos.push(w*Math.sin(a),y+h*Math.cos(a),z)
        }
        for(let j=0;j<stations.length-1;j++) for(let i=0;i<sides;i++){
          const a=j*(sides+1)+i,b=a+sides+1
          index.push(a,b,a+1,a+1,b,b+1)
        }
        const geo=new T.BufferGeometry()
        geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setIndex(index);geo.computeVertexNormals()
        return geo
      })
      p.add(g,tint,metal,[0,0,0])
    }
  }
  function wire(name,points,r,color) {
    const g=p.template(name,()=>new T.TubeGeometry(new T.CatmullRomCurve3(points.map(v=>new T.Vector3(...v))),18,r,5,false))
    p.add(g,color,metal,[0,0,0])
  }
  // A broad tail scale with a raised center vein; each lobe overlaps the next.
  function fanLobe(angle,width,length) {
    const g=p.template('uropod '+width+length,()=>{
      const outline=[[0,0,.045],[-width,.008,-length*.45],[-width*.77,0,-length*.80],
        [-width*.30,-.012,-length],[width*.49,-.012,-length*.97],[width,.005,-length*.63],[width*.65,.018,-length*.29]]
      const pts=[],index=[]
      for(const y of [-.028,0]) for(const [x,h,z] of outline) pts.push(x,h+y,z)
      pts.push(0,.054,-length*.49,0,-.030,-length*.49)
      for(let i=0;i<7;i++){const j=(i+1)%7;index.push(7+i,14,7+j,i,j,15,i,j,7+i,j,7+j,7+i)}
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pts,3));g.setIndex(index);g.computeVertexNormals()
      return g
    })
    p.add(g,angle===0?stripe:gold,metal,[0,0,0],[1,1,1],[0,angle,angle*.22])
    p.rod([0,.025,0],[-Math.sin(angle)*length*.9,.022,-Math.cos(angle)*length*.9],.012,stripe,metal,6)
  }
  shell('thorax',[[-.38,.12,.135,.105],[-.30,.233,.228,.106],[-.14,.279,.293,.079],
    [.10,.289,.27,.058],[.32,.228,.212,.052],[.46,.166,.145,.052],[.56,.077,.087,.071],[.62,.014,.030,.097]],gold)
  for(const s of [-1,1]){
    // Short glints on the side skirt reveal the segment edge below the back stripe.
    wire('gill seam '+s,[[s*.20,.19,.33],[s*.265,.095,.18],[s*.28,-.03,0],[s*.216,-.114,-.11]],.013,bronze)
    const at=[s*.265,.11,.14]
    for(let i=0;i<4;i++) p.rod([at[0],at[1]-.028*i,at[2]-.10*i],[s*(.29-.014*i),-.086,-.055-i*.045],.010,bronze)
    p.cylinder([s*.306,.086,.043],.034,.015,stripe,'x',metal,8)
    p.rod([s*.154,.115,.38],[s*.263,.201,.461],.046,bronze)
    p.ball([s*.265,.207,.462],[.060,.061,.063],dark,glass)
    p.ball([s*.28,.224,.507],[.017,.016,.012],stripe,lit)
  }
  const hull=mount(body,'Gold carapace and continuous dorsal stripe')
  head.position.set(0,.04,.36)
  p.rod([0,.09,.045],[0,.186,.57],.030,gold)
  for(let i=0;i<7;i++) p.rod([0,.109+i*.009,.12+.056*i],[0,.17+i*.007,.14+.056*i],.012,stripe)
  mount(head,'Serrated rostrum')
  for(const s of [-1,1]){
    const feeler=joint(head,[s*.13,.06,.16])
    wire('long antenna '+s,[[0,0,0],[s*.13,.10,.19],[s*.29,.19,.48],[s*.48,.11,.75],[s*.66,-.05,.92]],.014,stripe)
    wire('short antenna '+s,[[0,0,0],[s*.09,.008,.19],[s*.17,-.068,.44],[s*.24,-.089,.57]],.011,amber)
    mount(feeler,'Paired golden feelers');feelers.push({feeler,s})
  }
  let parent=body
  for(let i=0;i<6;i++){
    const segment=joint(parent,i===0?[0,.15,-.243]:[0,0,-.179])
    const w=.229-i*.0165,h=.239-i*.024
    shell('segment '+i,[[-.184,w*.68,h*.72,0],[-.164,w*.97,h*.99,.003],
      [-.135,w,h,.006],[-.084,w*.97,h*.96,.006],[.023,w*.82,h*.84,0],[.052,w*.67,h*.72,0]],i%2?amber:gold)
    for(const s of [-1,1]){
      if(i<5) {
        wire('scute lip '+s+i,[[s*w*.31,h*.96,-.144],[s*w*.80,h*.61,-.149],
          [s*w*.96,-.012,-.164],[s*w*.70,-h*.62,-.164]],.011,bronze)
        p.rod([s*w*.76,-h*.57,-.075],[s*w*.81,-h-.08,-.119],.019,bronze)
        p.ball([s*w*.81,-h-.085,-.129],[.026,.077,.038],amber,metal)
      }
      p.cylinder([s*w*.95,0,-.108],.025,.018,bronze,'x',metal,8)
    }
    mount(segment,'Abdominal shell '+(i+1));joints.push(segment);parent=segment
  }
  const tail=joint(parent,[0,0,-.165])
  for(const a of [-.89,-.45,0,.45,.89]) fanLobe(a,a?.139:.103,a?.48:.50)
  mount(tail,'Five-blade golden tail fan')
  for(const s of [-1,1]) for(let i=0;i<5;i++){
    const leg=joint(body,[s*(.19+.008*i),-.066,.362-.108*i])
    const reach=.19+.036*i, fwd=.27-.091*i
    if(i===0) {
      // Two exposed links and a palm. Their hinges keep the tips on the
      // actual strike point without extending the fingers into a weapon.
      const upper=joint(leg,[0,0,0]), lower=joint(leg,[0,0,0]), palm=joint(leg,[0,0,0])
      for(const [link,length,r] of [[upper,.27,.035],[lower,.31,.031]]) {
        ram(p,[0,0,0],[0,0,length],r,amber)
        p.cylinder([0,0,0],r*1.43,r*1.82,bronze,'x',metal,10)
        mount(link,'Jointed golden claw arm')
      }
      p.ball([0,0,.032],[.056,.042,.080],amber,metal)
      p.cylinder([0,0,.078],.035,.047,stripe,'y',metal,10)
      mount(palm,'Small claw palm')
      const fingers=[]
      for(const sign of [-1,1]){
        const finger=joint(palm,[sign*.032,0,.071])
        p.rod([0,0,0],[sign*.018,.005,.062],.020,gold)
        p.rod([sign*.018,.005,.062],[-sign*.025,.005,.125],.012,stripe)
        mount(finger,'Curved pincer finger')
        fingers.push({finger,sign})
      }
      claws.push({leg,upper,lower,palm,fingers,s})
      continue
    }
    const knee=[s*reach,-.13,fwd*.31], foot=[s*(reach+.041),-.477,fwd]
    ram(p,[0,0,0],knee,.038,bronze)
    p.rod(knee,foot,.022,gold,metal,8)
    p.ball(knee,[.033,.034,.034],stripe,metal)
    for(const claw of [-1,1]) p.rod(foot,[foot[0]+claw*.026,foot[1]-.028,foot[2]+.072],.012,stripe)
    mount(leg,'Walking and picking leg');legs.push({leg,i,s})
  }
  const forward=new T.Vector3(0,0,1),rest=new T.Vector3(),aim=new T.Vector3(),axis=new T.Vector3(),bend=new T.Vector3()
  const elbow=new T.Vector3(),wrist=new T.Vector3(),link=new T.Vector3()
  function reachWithClaws(time,fire,windup,hand,target) {
    for(const [i,{leg,upper,lower,palm,fingers,s}] of claws.entries()){
      const picks=(1+Math.sin(time*6.1+s*1.8))*.5
      rest.set(s*(.202-.063*picks),-.245+.082*picks,.34+.087*picks)
      if(s===hand) leading=i
      const strike=s===hand && target ? Math.sin(fire*Math.PI*.5) : 0
      if(strike) leg.worldToLocal(aim.copy(target))
      else aim.copy(rest)
      aim.lerpVectors(rest,aim,strike)
      axis.copy(aim).normalize()
      // The pincer tips sit .19 ahead of the wrist. The upper link bends
      // out and down, keeping the forelimb clear of the carapace.
      const distance=T.MathUtils.clamp(aim.length()-.19,.09,.574)
      const along=(.27**2-.31**2+distance**2)/(2*distance)
      bend.set(s*.73,-1,-.10).addScaledVector(axis,-(s*.73*axis.x-axis.y-.10*axis.z)).normalize()
      elbow.copy(axis).multiplyScalar(along).addScaledVector(bend,Math.sqrt(Math.max(0,.27**2-along**2)))
      wrist.copy(axis).multiplyScalar(distance)
      upper.quaternion.setFromUnitVectors(forward,link.copy(elbow).normalize())
      lower.position.copy(elbow)
      lower.quaternion.setFromUnitVectors(forward,link.subVectors(wrist,elbow).normalize())
      palm.position.copy(wrist)
      palm.quaternion.setFromUnitVectors(forward,axis)
      const spread=strike ? .04+(1-strike)*.55 : .22+.28*picks+(s===hand?.22*windup:0)
      for(const {finger,sign} of fingers) finger.rotation.y=sign*spread
    }
  }
  return {hull,
    tip(out){return claws[leading].palm.localToWorld(out.set(0,0,.193))},
    direction(out){return out.set(0,0,1).transformDirection(claws[leading].palm.matrixWorld)},
    update(time,move,flip,fire,windup,hand,target){
    reachWithClaws(time,fire,windup,hand,target)
    for(const [i,segment] of joints.entries()){
      segment.rotation.x=[.31,.14,-.12,-.34,-.35,-.30][i] - flip*(.14+.06*i)
      segment.rotation.y=.034*Math.sin(time*2.7-i*.63)
    }
    tail.rotation.x=.35-flip*.41
    for(const {feeler,s} of feelers){
      feeler.rotation.y=s*(.13*Math.sin(time*2.1+s)-.26*flip)
      feeler.rotation.x=.07*Math.sin(time*3.1+s)-.24*flip
    }
    for(const {leg,i,s} of legs){
      const pick=i<2,phase=time*(pick?7.7:5+4*move)+i*1.74+s
      leg.rotation.x=Math.sin(phase)*(pick?.38:.10+.23*move)+flip*.52
      leg.rotation.z=s*(.045+.074*Math.max(0,Math.cos(phase))+.15*flip)
    }
  }}
}
