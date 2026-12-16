import {sprigView} from './sprig-view.js'
import {hardscapeRay} from './foot-grid.js'
import {THREE,vec,up,X,Z,PI,sin,cos,sat,min,max,smooth,damp,mix,turn,stations,abs} from './core.js'
import {paneCamera} from './optics.js'
import {nearEye} from './cornea.js'
import {visible} from './picking.js'
import {correctedPick,overscan} from './calibration.js'
const arc=(a,b)=>Math.atan2(sin(b-a),cos(b-a))
const orbitOrder=[0,2,3,1]
const options=[
 [0,0],[0,.33],[.37,0],[-.37,0],[0,.73],[.66,.38],[-.66,.38],
 [.32,.29],[-.32,.29],[.87,0],[-.87,0],[0,1.04],[0,1.24],[0,-.64],[1.51,.41],[-1.51,.41],[PI,.29],[PI,0],
 [1.04,.54],[-1.04,.54],[.81,.84],[-.81,.84],[PI,.746],[PI,1.072]
]

const broadside=[...options,
  [.524,.212],[-.524,.212],[.52,-.12],[-.52,-.12],[.16,.15],[-.16,.15],
  [.36,-.322],[-.36,-.322],[0,-.32],[.22,.083],[-.22,.083],[0,.177],[.64,.11],[-.64,.11],
  [.47,-.34],[-.47,-.34],[.66,-.27],[-.66,-.27],[.47,.101],[-.47,.101],[.53,-.408],[-.53,-.408],[.76,-.20],[-.76,-.20]
]
// An animal can enter the underside of an arch or a diagonal opening
// in the nursery. Search the lower obliques only if the regular arc
// cannot fit the animal or has an obstruction.
const lowAngles=[.84,1.108,1.319,1.539,.456,0].flatMap(yaw=>
  [-.166,-.356,-.618,-.894].flatMap(y=>yaw?[[yaw,y],[-yaw,y]]:[[0,y]]))
const lensFov=(portrait,length,reach)=>min(105,34+39*portrait+max(0,1-length/reach)*38)
const reticles=[-1,6,5,7,4,8,3,9,2,10,1]
const sightSamples=[10,8,6,4,2,0]
const fineSamples=[10,9,8,7,6,5,4,3,2,1,0]
// Keep camera state separate from locomotion. Looking around never turns
// a grazing animal or moves the diver out of a tight spot.
export class View {
  constructor(fx,world,diver,colony,model,gravel=null,clearSight=null,hardscape=null,bedCover=null){
    this.sprig=sprigView()
    this.bedCover=bedCover
    this.detail=hardscape?hardscapeRay(hardscape):null
    this.obscured=clearSight?.obscured
    this.gravel=gravel
    this.cornea=vec()
    this.fx=fx;this.camera=fx.camera;this.world=world;this.diver=diver
    this.colony=colony;this.model=model
    this.smoothEye=vec();this.from=vec();this.following=false;this.arm=vec();this.look=vec();this.hinge=vec();this.cursor=vec();this.axis=vec();this.aim=vec()
    this.ray=new THREE.Raycaster()
    this.gate=new THREE.Vector2(1,1)
    this.mode='follow'
    this.zoom=1
    this.start=1
    this.boom=5
    this.index=0
    this.theta=0
    this.tilt=0
    this.paneZoom=1
    this.dragging=false
    this.lensId=0
    this.lastLens=0
    this.lensZoom=1
    this.lensElev=.14
    this.lensOrbit=0
    this.lensSide=1
    this.lensArm=vec()
    this.candidate=vec()
    this.probeEye=vec();this.margin=vec()
    this.targetPoint=vec();this.lensLead=vec()
    this.lensEye=vec();this.lensTravel=vec();this.lensOption=vec();this.pupil=vec();this.cone=vec()
    this.slide=vec()
    this.clearArm=vec()
    this.cross=vec()
    this.helmet=false
    this.lastYaw=diver.yaw
    this.turnEnd=vec()
    this.manualPan=this.steering=false
    this.elevation=0;this.lip=0
    this.lean=0;this.flank=1
  }
  get observing(){return this.mode==='lens'||this.mode==='tank'}
  get subject(){return this.colony.animals[this.lensId]}
  dive(){
    this.mode=this.helmet?'helmet':'follow'
    this.boom=5
    this.squeeze=false
    this.following=false
    this.lastYaw=this.diver.yaw
    this.manualPan=this.steering=false
    this.elevation=0;this.lip=0
    this.lean=0;this.flank=1
    this.dragging=false
  }
  reset(){
    this.helmet=false
    this.dive()
    this.zoom=1
    this.start=1
  }
  switchHelmet(){
    this.helmet=!this.helmet
    this.start=0
    this.dive()
  }
  pane(i){
    this.theta=stations[i].theta
    this.index=i
    this.mode='tank'
    this.paneZoom=1
    this.dragging=false
    this.tilt=0
  }
  cycle(step){
    if(this.mode==='tank'){
      this.pane(orbitOrder[(orbitOrder.indexOf(this.index)+step+4)%4])
    }else if(this.mode==='lens'){
      this.lens((this.lensId+step+51)%51)
    }
  }
  lens(id){
    this.mode='lens'
    this.lensId=id
    if(!this.subject.amano)this.lastLens=id
    const subject=this.subject
    this.lensLength=-1
    this.sprig.prepare(subject,this.colony.clock||0)
    // Set a grazing shot slightly above the plane of the feet. A low
    // horizontal shot through the gravel particularly hides the fan.
    const resting=subject.mode==='graze'||subject.mode==='settle'||subject.mode==='moss'&&subject.perch
    this.lensOrbit=subject.amano?.189:0
    this.lensElev=subject.amano?.203:resting?.437:subject.mode==='filter'?.414:.167
    this.lensZoom=1
    // Prefer the clearer of the two broadside views.
    this.axis.set(0,0,1).applyQuaternion(subject.q)
    const right=this.world.ray(subject.p,this.axis,3.1*subject.size,.126)
    const left=this.world.ray(subject.p,this.axis.negate(),3.1*subject.size,.126)
    // At equal clearance, frame the translucent Amano against the
    // dark leaves behind the polished stone instead of the pale gravel.
    this.lensSide=right>left||right===left&&!subject.amano?1:-1
    // Look slightly down the wood grain, avoiding the bright bare
    // backing pane when the two sides have the same clearance.
    if(subject.wood&&subject.mode==='moss'){
      this.lensSide=left>=right?-1:1
      this.lensOrbit=.193
      this.lensElev=.31
    }
    if(subject.mode==='filter'||subject.mode==='moss'&&subject.perch)this.frameSide(subject)
    this.lensArm.set(0,0,this.lensSide).applyQuaternion(subject.q)
    this.lensLead.setScalar(0)
  }
  // At acquisition check both faces of the subject. A stem can curve
  // back across the shell, or another shrimp can be grazing between the
  // eye and the subject on the same foam disc. Leave them in place.
  frameSide(a){
    this.hinge.copy(a.shell[5].pos).lerp(a.shell[6].pos,.49)
    let best=-Infinity,chosen=this.lensSide
    const len=3.06*a.size
    for(const side of [this.lensSide,-this.lensSide]){
      for(const [yaw,lift] of [[0,0],[0,.33],[.37,0],[-.37,0]]){
        const rise=this.lensElev+lift
        const axis=this.axis.set(sin(yaw)*cos(rise),sin(rise),side*cos(yaw)*cos(rise)).applyQuaternion(a.q)
        const offset=(a.mode==='filter'?.197*axis.y:0)-.17*lift-.147*abs(yaw)
        if(1+offset<=best)continue
        const clear=this.lensClear(axis,len)
        if(clear/len+offset<=best)continue
        let score=clear/len-this.hiddenParts(a,axis,clear,clear/len+offset-best)-.17*lift-.147*abs(yaw)
        if(a.mode==='filter')score+=.197*axis.y
        if(score>best){chosen=side;best=score}
      }
    }
    this.lensSide=chosen
  }
  pick(x,y){
    if(this.mode==='tank'){
      const [u,v]=correctedPick(this.index,this.camera.aspect,this.paneZoom,this.correction,x,y)
      x=u*this.gate.x;y=v*this.gate.y
    }
    this.ray.setFromCamera({x,y},this.camera)
    const {origin,direction}=this.ray.ray
    const hits=[]
    for(const a of this.colony.animals)for(const part of a.shell){
      const r=part.radius+.083
      if(this.axis.subVectors(part.pos,origin).dot(direction)<=0)continue
      if(this.ray.ray.distanceSqToPoint(part.pos)<r*r)hits.push({part,id:a.id,distance:part.pos.distanceTo(origin)-part.radius})
    }
    if(!hits.length)return false
    hits.sort((a,b)=>a.distance-b.distance)
    const id=this.fx.selectVisible?this.fx.selectVisible(hits,this.camera):hits.find(h=>visible(this.world,origin,h.part))?.id
    if(id==null||id<0)return false
    this.lens(id)
    return true
  }
  rotate(x,y){
    if(this.mode==='tank'){
      this.theta-=x
      this.tilt=sat(this.tilt+y,-.084,.105)
      this.index=stations.reduce((i,s,j)=>abs(arc(this.theta,s.theta))<abs(arc(this.theta,stations[i].theta))?j:i,0)
    }else if(this.mode==='lens'){
      this.lensOrbit-=x
      this.lensElev=sat(this.lensElev+y,-1.21,1.28)
    }else{
      this.diver.yaw+=x
      this.diver.pitch=sat(this.diver.pitch-y,-1.18,1.24)
      this.start=0
    }
  }
  scale(k){
    if(this.mode==='lens')this.lensZoom=sat(this.lensZoom*k,.53,2.1)
    else if(this.mode==='tank')this.paneZoom=sat(this.paneZoom*k,.43,1.3)
    else if(!this.observing){
      this.zoom=sat(this.zoom*k,.61,1.53)
      this.start=0
    }
  }
  hardLimit(origin,direction,distance,margin){
    if(!this.detail)return distance
    const range=distance+margin
    const hit=this.detail(origin,direction,range)
    return hit<range?max(0,hit-margin):distance
  }
  lensClear(direction,length,origin=this.hinge){
    // A macro lens has a small entrance pupil. A wider clearance
    // around its centre ray would close gaps in the fine lattice when
    // the animal is already safely between two of the rods.
    let clear=this.world.ray(origin,direction,length,.048)
    clear=this.hardLimit(origin,direction,clear,.109)
    for(const ball of this.diver.touch){
      this.cursor.subVectors(ball.pos,origin)
      const along=this.cursor.dot(direction)
      if(along<=0||along>clear+ball.radius+.15)continue
      const hit=(ball.radius+.14)**2-this.cursor.addScaledVector(direction,-along).lengthSq()
      if(hit>0)clear=min(clear,max(0,along-Math.sqrt(hit)))
    }
    // On a sharp soil edge the vertical distance can change faster
    // than the length of a ray step. Bracket the final clear point.
    const q=this.cursor
    if(this.world.distance(q.copy(origin).addScaledVector(direction,clear),'vertical',.05)<.046){
      let bottom=0,top=clear,back=.012
      while(top>back){
        const t=top-back
        if(this.world.distance(q.copy(origin).addScaledVector(direction,t),'vertical',.05)>=.047){
          bottom=t
          break
        }
        back*=2
      }
      for(let i=0;i<9;i++){
        const t=(top+bottom)*.5
        if(this.world.distance(q.copy(origin).addScaledVector(direction,t),'vertical',.05)>=.047)bottom=t
        else top=t
      }
      clear=bottom
    }
    return clear
  }
  // Frame the eye and tail as well as the centre, accounting for the
  // wider field of view as the arm shortens. Use the same sensor axes
  // as lookAt(), including the rolled horizon on a filter.
  frameLoss(a,eye,point,direction,length){
    const aspect=this.camera.aspect
    const tangent=Math.tan(lensFov(smooth(1.25,.48,aspect),length,3.06*a.size*this.lensZoom)*PI/360)
    const right=this.cross.crossVectors(a.pad?a.up:up,direction).normalize()
    const sky=this.cursor.crossVectors(direction,right)
    const offset=this.margin.subVectors(point,eye)
    const height=-offset.dot(direction)*tangent
    if(height<.02)return 7
    const crop=max(abs(offset.dot(right))/aspect,abs(offset.dot(sky)))/height
    return 4.1*smooth(.863,1.11,crop)
  }
  // The central ray can clear a rock while the same rock still hides
  // the head or the tail. Prefer an arm that covers the whole carapace.
  hiddenParts(a,direction,length,limitLoss=Infinity){
    let loss=0
    const eye=this.probeEye.copy(this.hinge).addScaledVector(direction,length)
    // On a grazing animal the stalk is above and ahead of the last
    // shell sphere. A single loose pebble can cover the near eye.
    const pupil=nearEye(this.cornea,a,eye)
    if(length<2.904*a.size||this.camera.aspect<1.24){
      loss+=this.frameLoss(a,eye,pupil,direction,length)
        +this.frameLoss(a,eye,a.shell[0].pos,direction,length)
      if(loss>=limitLoss)return loss
    }
    const reach=this.margin.subVectors(pupil,eye).length()
    const lid=.034*a.size
    if(reach<=lid+.036)loss+=2.6
    else if(this.gravel?.crosses(eye,pupil,lid+.042)||
      this.world.ray(eye,this.margin.divideScalar(reach),reach-lid,.032)<reach-lid-.004)loss+=1.176
    // All following costs are nonnegative. Once a direction cannot
    // beat the current best, skip the remaining cone and fringe rays.
    if(loss>=limitLoss)return loss
    if(this.detail&&reach>.12){
      this.margin.subVectors(pupil,eye).multiplyScalar(1/reach)
      if(this.detail(eye,this.margin,reach-lid)<reach-lid-.014)loss+=1.53
    }
    if(this.bedCover&&loss<limitLoss)loss+=1.493*this.bedCover(eye,pupil,.057*a.size)
    if(this.obscured)loss+=.936*this.obscured(eye,pupil,a.size)
    // A tail fan rests closer to the gravel than the thorax.
    const fan=a.shell[0]
    if(this.lensLength<0&&a.mode==='moss'&&a.perch?.stem?.footing){
      loss+=this.sprig.cover(eye,pupil,.069*a.size)*1.54
      if(loss>=limitLoss)return loss
      loss+=this.sprig.cover(eye,fan.pos,.081*a.size)*.647
    }
    if(this.gravel?.shade)loss+=1.436*this.gravel.shade(eye,fan.pos,.048*a.size)
    else if(this.gravel?.crosses(eye,fan.pos,.038*a.size))loss+=.636
    if(this.bedCover&&loss<limitLoss)loss+=.872*this.bedCover(eye,fan.pos,.071*a.size)
    if(this.obscured&&loss<limitLoss)loss+=.419*this.obscured(eye,fan.pos,a.size,true)
    // In the nursery a thin rod can line up precisely between two
    // sections. Test all eleven sections through a wider entrance pupil.
    const close=a.p.x>8.45&&a.p.z>2.75&&a.p.y<9.48
    for(const i of close?fineSamples:sightSamples){
      if(loss>=limitLoss)return loss
      const part=a.shell[i]
      const dist=this.margin.subVectors(part.pos,eye).length()
      if(dist<=part.radius+.02)continue
      const limit=dist-part.radius*.49
      if(this.world.ray(eye,this.margin.multiplyScalar(1/dist),limit,close?.066:.023)<limit-.002)
        loss+=i===10?.996:i===0?.514:.753
      else if(this.detail&&(i===0||i===6)&&this.detail(eye,this.margin,limit)<limit-.016)
        loss+=i===0?.735:.884
    }
    if(loss>=limitLoss)return loss
    if(a.perch&&a.mode==='moss'&&a.perch.stem.spine){
      const stem=a.perch.stem
      const spine=stem.spine
      for(const i of sightSamples){
        const b=a.shell[i]
        const ray=this.cursor.subVectors(eye,b.pos)
        const end=ray.length()
        if(end<=b.radius)continue
        ray.divideScalar(end)
        if(stem.lobes)for(const lobe of stem.lobes){
          const v=this.margin.copy(lobe).addScaledVector(stem.bend,lobe.w).sub(b.pos)
          const depth=ray.dot(v)
          if(depth<b.radius*.417||depth>end+.08)continue
          const r=.839*lobe.r+b.radius*(1-depth/end)*.863
          if(v.lengthSq()-depth*depth<r*r){loss+=.235;break}
        }
        for(let j=1;j<spine.length;j++){
          const v=this.margin.subVectors(spine[j],b.pos).addScaledVector(stem.bend,j/(spine.length-1))
          const depth=ray.dot(v)
          if(depth<b.radius*.437||depth>end+.06)continue
          const r=.053+b.radius*(1-depth/end)*.84
          if(v.lengthSq()-depth*depth<r*r){loss+=.315;break}
        }
      }
    }
    // Nearby animals remain visible beside the subject. Penalise only
    // bodies crossing the near part of the viewing cone.
    // Hitting the axis of the carapace shortens the whole animal to
    // the size of a head. Prefer a legible profile when acquiring it.
    // Once the user orbits, follow the requested azimuth instead.
    if(this.lensLength<0)loss+=1.543*smooth(.574,.96,abs(a.dir.dot(direction)))
    if(loss>=limitLoss)return loss
    const fanReach=max(.001,fan.pos.distanceTo(eye))
    const tx=(fan.pos.x-eye.x)/fanReach,ty=(fan.pos.y-eye.y)/fanReach,tz=(fan.pos.z-eye.z)/fanReach
    // The centre line can miss a helmet that still hides the entire
    // tail. Test the two additional sight lines against the suit.
    let suit=0
    for(const b of this.diver.touch){
      const u=b.pos.x-eye.x,v=b.pos.y-eye.y,w=b.pos.z-eye.z
      const d2=u*u+v*v+w*w
      const f=u*tx+v*ty+w*tz
      if(f>0&&f<fanReach){
        const r=b.radius+.135*a.size
        suit=max(suit,1.082*(1-(d2-f*f)/(r*r)))
      }
      const h=(u*(pupil.x-eye.x)+v*(pupil.y-eye.y)+w*(pupil.z-eye.z))/max(.001,reach)
      if(h>0&&h<reach){
        const r=b.radius+.097*a.size
        suit=max(suit,2.86*(1-(d2-h*h)/(r*r)))
      }
    }
    loss+=suit
    if(loss>=limitLoss)return loss
    for(const peer of this.colony.animals){
      if(peer===a||peer.p.distanceToSquared(this.hinge)>(length+peer.size*1.623)**2)continue
      // Leave room for outstretched antennae beside the eye, even
      // when the neighbour itself has just slipped behind the lens.
      let near=Infinity,veil=0,across=0
      const inv=1/max(.001,reach)
      const dx=(pupil.x-eye.x)*inv,dy=(pupil.y-eye.y)*inv,dz=(pupil.z-eye.z)*inv
      for(const b of peer.shell){
        const point=b.pos
        const u=point.x-eye.x,v=point.y-eye.y,w=point.z-eye.z
        const d2=u*u+v*v+w*w
        if(near>0&&d2<(near+b.radius)**2)near=Math.sqrt(d2)-b.radius
        const end=u*tx+v*ty+w*tz
        if(end>0&&end<fanReach){
          const width=b.radius+.119*peer.size
          const z=d2-end*end
          if(z<width*width)across=max(across,1-z/(width*width))
        }
        const t=u*dx+v*dy+w*dz
        if(t<0||t>reach)continue
        const r=b.radius+(.061+.107*(1-t*inv))*peer.size
        const clearance=d2-t*t
        if(clearance<r*r)veil=max(veil,1-clearance/(r*r))
      }
      // A blurred foreground animal can cover the entire near eye in a
      // narrow opening even when the rest of the subject is in focus.
      loss+=.784*across+2.75*min(1,2.42*veil)+3.17*smooth(.52*peer.size,.095,near)
      for(const k of [0,2,4,6,8,10]){
        const b=peer.shell[k],v=this.margin.subVectors(b.pos,this.hinge)
        const depth=v.dot(direction)
        if(depth<.16*a.size||depth>length+b.radius)continue
        const r=b.radius+.837*a.size*max(0,1-depth/length)
        const offset=v.lengthSq()-depth*depth
        if(offset<r*r)loss+=.154*(1-max(0,offset)/(r*r))
      }
    }
    if(loss>=limitLoss)return loss
    // Keep the entrance pupil large enough for the sides of the frame.
    // A centre ray alone allows a dark rock to fill a third of the image.
    for(let i=0;i<6;i++){
      const along=.49+.097*i
      this.margin.copy(this.hinge).addScaledVector(direction,length*along)
      const radius=.132+length*(1-along)*.278
      const room=this.world.distance(this.margin,'vertical',radius)
      loss+=.216*sat((radius-room)/radius)
    }
    const portrait=smooth(1.25,.48,this.camera.aspect)
    if(portrait>0||this.camera.aspect>1.81){
      // Low galleries may hide the frame edges even with a clear view
      // of all abdominal segments. Score both axes of a tall sensor.
      const span=Math.tan((34+39*portrait)*PI/360)
      const width=min(2.27,this.camera.aspect)*span
      const x=this.cross.crossVectors(up,direction).normalize()
      const y=this.margin.crossVectors(direction,x).normalize()
      for(const u of [-.84,0,.84])for(const v of [-.89,-.624,-.316,.316,.624,.89]){
        if(loss>=limitLoss)return loss
        const q=this.cursor.copy(direction).negate().addScaledVector(x,u*width).addScaledVector(y,v*span).normalize()
        if(this.world.ray(eye,q,length*.51,0)<length*.51)loss+=abs(v)<.5?.238:.128
      }
    }
    return loss
  }
  frameLens(dt){
    const a=this.subject
    const len=3.06*a.size*this.lensZoom
    // A grain can rise into the space between two valid sections.
    // Give the centre ray a clear starting ball before searching for
    // a camera arm. Marching from inside a grain rejects every direction.
    this.hinge.copy(a.shell[5].pos).lerp(a.shell[6].pos,.49)
    for(let k=0;k<5;k++){
      const d=this.world.distance(this.hinge,true,.124)
      if(d>=.116)break
      if(this.world.surface==='bed')this.hinge.y+=.117-d
      else this.hinge.addScaledVector(this.world.normal,.117-d)
    }
    const last=this.lensLength>0&&dt>0
    this.targetPoint.copy(this.hinge)
    // A fixed-side camera can end up looking through the substrate or
    // a filter. Search a hemisphere around the requested broadside.
    let best=-Infinity
    const first=this.lensLength<0
    const alternatives=this.camera.aspect<1.25||a.mode==='moss'&&a.perch?broadside:options
    // A rib of the cone can hide the head even when the midpoint
    // has a clear broadside. At acquisition also try oblique views
    // from the far side. Keep the chosen side once tracking starts.
    let chosen=this.lensSide
    // Evaluate the full set when acquiring a subject. In continuous
    // tracking retest the requested and previously selected axes every
    // frame and cycle the other directions. The actual swept camera arm
    // and all hard clearances are still solved on every step.
    const total=alternatives.length
    const active=this.preferred||alternatives[0]
    const step=first?total:4
    const index=first?0:(this.nextProbe||0)%(total-1)
    this.nextProbe=first?0:(index+step)%(total-1)
    let preferred=alternatives[0]
    for(let pass=0;pass<2;pass++){
      const side=pass?-this.lensSide:this.lensSide
      for(let i=first?0:-2;i<step+(first?lowAngles.length:0);i++){
        if(i>=step&&best>.532)break
        const mark=i>=step?lowAngles[i-step]:first?alternatives[i]:i===-2?alternatives[0]:i===-1?active:alternatives[1+(i+index)%(total-1)]
        if(!first&&(i===-1&&active===alternatives[0]||i>=0&&mark===active))continue
        const [yawOffset,rise]=mark
        const yaw=this.lensOrbit+yawOffset,el=sat(this.lensElev+rise,-1.42,1.47)
        this.axis.set(sin(yaw)*cos(el),sin(el),side*cos(yaw)*cos(el)).applyQuaternion(a.q)
        // Clearance is bounded by the full arm. Cropping, blocking and
        // foreshortening only decrease this score. Do not march rays
        // in directions which cannot improve the current frame.
        const angle=.147*abs(yawOffset),lift=abs(rise)*.174,dot=.083*this.axis.dot(this.lensArm)
        const profile=first?1.543*smooth(.574,.96,abs(a.dir.dot(this.axis))):0
        if(1-angle-lift+dot-profile<=best)continue
        const clear=this.lensClear(this.axis,len)
        let score=clear/len-angle-lift+dot
        // Looking straight into the end glass can leave only a fraction
        // of a body length for the lens. Prefer a clear oblique view that
        // fits both the rostrum and the abdomen inside the sensor.
        score-=2.674*(1-smooth(.281,1.667,clear/a.size))
        if(score-profile<=best)continue
        const occlusion=this.hiddenParts(a,this.axis,clear,score-best)
        score-=occlusion
        if(score>best){best=score;chosen=side;preferred=mark;this.arm.copy(this.axis)}
        if(clear>=len&&!yawOffset&&!rise&&!occlusion)break
      }
      if(!first||best>.532)break
    }
    this.preferred=preferred
    this.lensSide=chosen
    if(first)this.lensArm.copy(this.arm)
    const turnRate=min(.19,dt*min(5.3,17/len))
    this.aim.subVectors(this.arm,this.lensArm).multiplyScalar(1-Math.exp(-9.7*dt))
      .clampLength(0,turnRate).add(this.lensArm).normalize()
    let clear=this.lensClear(this.aim,len)
    // Do not interpolate through a ridge between two clear viewpoints.
    // Test the tangent directions at the old eye before moving inward.
    const desired=first?len:damp(this.lensLength,len,4.6,dt)
    const limit=max(1.4*a.size,desired-.045)
    if(clear<limit&&!first){
      this.slide.copy(a.up).addScaledVector(this.lensArm,-a.up.dot(this.lensArm))
      if(this.slide.lengthSq()<.02)this.slide.copy(a.dir)
      this.slide.normalize()
      this.cross.crossVectors(this.slide,this.lensArm).normalize()
      this.clearArm.copy(this.aim)
      let grade=clear/len+.5*this.aim.dot(this.arm)
      for(let i=-1;i<24;i++){
        this.candidate.copy(this.lensArm)
        const step=turnRate*(1+Math.floor(i/8))
        if(i>=0)this.candidate.addScaledVector(this.slide,step*cos(i*PI/4)).addScaledVector(this.cross,step*sin(i*PI/4)).normalize()
        const free=this.lensClear(this.candidate,len)
        const score=free/len+.5*this.candidate.dot(this.arm)-step*.65
        if(score>grade){
          grade=score
          this.clearArm.copy(this.candidate)
          clear=free
        }
        if(i%8===7&&clear>=min(limit,desired-.16))break
      }
      this.aim.copy(this.clearArm)
    }
    if(clear<.82*a.size){
      const alternate=this.lensClear(this.arm,len)
      if(alternate>clear){this.aim.copy(this.arm);clear=alternate}
    }
    this.lensArm.copy(this.aim)
    this.lensLength=this.safeFocus(this.lensArm,desired,clear)
    if(last)this.easeLens(dt,a)
    this.lensEye.copy(this.hinge).addScaledVector(this.lensArm,this.lensLength)
    return this.lensLength
  }
  safeFocus(axis,desired,clear){
    // The previous frame's damped arm may end *inside* a projecting
    // edge even when the full-length probe finishes on its far side.
    if(desired<clear){
      const eye=this.cursor.copy(this.hinge).addScaledVector(axis,desired)
      if(this.world.distance(eye,'vertical',.05)<.046)clear=this.lensClear(axis,desired)
    }
    return max(.145,min(desired,clear))
  }
  // Limit sudden camera movement as an animal swims through a gap.
  // Seek a nearby point on the animal if the centre is briefly hidden.
  easeLens(dt,a){
    const start=this.lensEye,goal=this.targetPoint
    const target=this.lensOption.copy(goal).addScaledVector(this.lensArm,this.lensLength)
    const speed=Math.max(.04,Math.min(.4,dt*18.7))
    const motion=this.lensTravel.subVectors(target,start)
    if(motion.lengthSq()<speed*speed)return
    motion.setLength(speed)
    const eye=this.pupil
    const normal=this.slide.copy(a.up).addScaledVector(motion,-motion.dot(a.up)/(speed*speed))
    if(normal.lengthSq()<.01)normal.copy(a.dir).addScaledVector(motion,-motion.dot(a.dir)/(speed*speed))
    normal.normalize()
    this.cross.crossVectors(normal,motion).normalize()
    for(let pass=0;pass<17;pass++){
      eye.copy(start).addScaledVector(motion,pass>8?.52:pass?.925:1)
      if(pass){
        const drift=(pass>8?.846:.371)*speed
        eye.addScaledVector(normal,drift*cos(pass*PI*.25))
          .addScaledVector(this.cross,drift*sin(pass*PI*.25))
      }
      for(let i=0;i<4;i++){
        const free=this.world.distance(eye,true,.196)
        if(free>=.078)break
        eye.addScaledVector(this.world.normal,.081-free)
      }
      if(eye.distanceToSquared(start)>speed*speed*1.49)continue
      const crossing=eye.distanceTo(start)
      const line=this.cone.subVectors(eye,start).normalize()
      if(this.world.ray(start,line,crossing,.029)<crossing-.01)continue
      if(this.detail&&this.detail(start,line,crossing)<crossing)continue
      if(this.retarget(a,eye,goal))return
    }
  }
  retarget(a,eye,goal){
    const test=this.cone
    for(const part of a.shell)if(part.pos.distanceToSquared(eye)<(part.radius+.064)**2)return false
    for(const j of reticles){
      const b=a.shell[j]
      const end=this.candidate.copy(j<0?goal:b.pos)
      const dd=test.subVectors(end,eye).length()
      if(dd<.25*a.size)continue
      test.divideScalar(dd)
      const v=this.world.ray(eye,test,dd,.056)
      if(v<dd-(b?.radius??a.size*.11)*.89)continue
      end.copy(eye).addScaledVector(test,Math.min(v,dd))
      const d=test.subVectors(eye,end).length()
      test.divideScalar(d)
      if(this.lensClear(test,d,end)<d-.001)continue
      this.hinge.copy(end)
      if(j>=0){
        // Walk back toward the centre as far as the intervening rod
        // permits. This minimises angular motion at each retarget.
        let lo=0,hi=1
        for(let k=0;k<6;k++){
          const u=(lo+hi)*.5
          const q=this.probeEye.copy(end).lerp(goal,u)
          const dist=test.subVectors(eye,q).length()
          if(this.lensClear(test.normalize(),dist,q)>=dist-.001){
            this.hinge.copy(q);lo=u
          }else hi=u
        }
      }
      this.lensLength=this.lensArm.subVectors(eye,this.hinge).length()
      this.lensArm.normalize()
      return true
    }
    return false
  }
  // A short obstruction immediately behind a descending diver may
  // have clear water just above it. Seek a nearby elevation before
  // retracting the boom. Keep the yaw intact for keyboard steering.
  skirtEdge(clear,length,unit,dt){
    const preferred=2.76*unit
    if(this.mode!=='follow'||(clear>=preferred&&abs(this.elevation)<.002))return clear
    const {hinge,axis,margin,world}=this
    const horizontal=Math.hypot(axis.x,axis.z)
    const pitch=Math.asin(sat(axis.y,-1,1))
    if(horizontal<.04)return clear
    const dx=axis.x/horizontal,dz=axis.z/horizontal
    let offset=0,best=clear
    if(clear<preferred){
      const sign=this.elevation<-.102?-1:1
      for(let i=1;i<=6;i++){
        const delta=(i%2===1?sign:-sign)*Math.ceil(i*.5)*.302
        const a=pitch+delta
        if(abs(a)>1.384)continue
        margin.set(dx*cos(a),sin(a),dz*cos(a))
        let room=world.ray(hinge,margin,min(preferred,length),.109)
        if(room<=best+.074*unit)continue
        room=this.hardLimit(hinge,margin,room,.143)
        if(room>best+.074*unit){
          best=room
          offset=delta
          if(best>=preferred*.986)break
        }
      }
    }
    this.elevation=damp(this.elevation,offset,offset===0?8:29,dt)
    if(clear<1.54*unit&&best>clear+.18*unit)this.elevation=offset
    const a=sat(pitch+this.elevation,-1.414,1.414)
    margin.set(dx*cos(a),sin(a),dz*cos(a))
    let room=world.ray(hinge,margin,length,.109)
    room=this.hardLimit(hinge,margin,room,.143)
    if(room<min(clear,1.76*unit))return clear
    axis.copy(margin)
    return room
  }
  // The gap between the front terrace and the pane is narrower
  // than the camera boom. Keep an oblique view along the inner glass
  // while the climber is in that gap, then settle behind the pack.
  besidePane(unit,dt){
    const {p}=this.diver
    const dx=X-Math.abs(p.x),dz=Z-Math.abs(p.z)
    const gap=min(dx,dz)
    const side=dx<dz
    let goal=0
    if(gap<2.37*unit&&this.mode==='follow'){
      const angle=Math.atan2(this.arm.x,this.arm.z)
      const outward=side?Math.sign(p.x)*PI/2:p.z<0?PI:0
      const offset=arc(outward,angle)
      const turn=Math.acos(sat((gap-.183)/(2.69*unit),.012,1.))
      if(abs(offset)<turn){
        if(abs(this.lean)<.052)this.flank=offset<0?-1:1
        const room=turn-abs(offset)
        goal=room*this.flank
      }
    }
    // Once the player steers, keep the existing shoulder offset
    // instead of counter-rotating the camera to stay parallel to the
    // pane. Resume normal follow after the corridor opens out.
    const turning=this.following&&abs(arc(this.lastYaw,this.diver.yaw))>.000001
    if(turning&&!this.manualPan){
      this.camera.getWorldDirection(this.margin)
      this.lean=arc(Math.atan2(this.margin.x,-this.margin.z),this.lastYaw)
      this.start=0
      this.manualPan=true
    }
    if(turning)this.turnEnd.copy(p)
    this.lastYaw=this.diver.yaw
    // Hold the final bearing when the key is released. A retracting
    // boom and the introductory shoulder offset may still be settling.
    this.steering=this.manualPan&&this.turnEnd.distanceToSquared(p)<.0009*unit*unit
    if(!this.steering&&gap>2.58*unit)this.manualPan=false
    if(this.manualPan)goal=this.lean
    this.lean=this.following?damp(this.lean,goal,goal===0?7.6:21,dt):goal
    if(abs(this.lean)>.001){
      const {x,z}=this.arm
      const s=sin(this.lean),c=cos(this.lean)
      this.arm.x=x*c+z*s
      this.arm.z=z*c-x*s
    }
  }
  // A clear centre ray may pass between sponge rings while the rim
  // obscures the view. Pressure from a few points along the outer
  // viewing cone drops smoothly as each surface goes out of shot.
  framing(length,portrait){
    if(length<.46)return 0
    const {axis,cursor,cross,margin,world,hinge,probeEye}=this
    cross.crossVectors(up,axis).normalize()
    margin.crossVectors(axis,cross).normalize()
    const span=.54+.493*portrait+.091*max(0,3.6-length)
    const width=span*min(2.2,this.camera.aspect)
    let blocked=0
    for(let ring=0;ring<4;ring++){
      const d=length*(.106+.113*ring)
      probeEye.copy(hinge).addScaledVector(axis,length-d)
      let sum=0
      for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
        if(!i&&!j)continue
        cursor.copy(probeEye).addScaledVector(cross,i*width*d).addScaledVector(margin,j*span*d)
        const gap=world.distance(cursor,true,.17)
        if(world.surface!=='glass')sum+=smooth(.166,-.089,gap)
      }
      blocked=max(blocked,sum)
    }
    return smooth(.291,3.273,blocked)
  }
  followEye(goal,dt){
    const w=this.world
    // A raised hinge or a fast step can put the end of the arm on the
    // far side of a pebble. Resolve it before limiting the rate of travel.
    for(let i=0;i<5;i++){
      const gap=w.distance(goal)-.12
      if(gap>=0)break
      if(w.surface==='bed')goal.y-=gap
      else goal.addScaledVector(w.normal,-gap)
    }
    if(w.distance(goal)<.05)goal.copy(this.hinge)
    if(this.following){
      // Resolve small chords in order so an orbit can't cut through a
      // lattice bar. Slide or retract if the desired arc is obstructed.
      // Keep one pursuit speed across display rates. At the 42 Hz
      // simulation interval this travels less than 0.28 scene units.
      const travel=11.35*dt
      const steps=max(1,Math.ceil(min(travel,this.smoothEye.distanceTo(goal))/.103))
      const stride=travel/steps
      for(let i=0;i<steps;i++){
        const old=this.smoothEye
        this.aim.subVectors(goal,old).clampLength(0,stride)
        this.from.copy(old).add(this.aim)
        if(w.distance(this.from)<.072){
          this.aim.subVectors(this.hinge,old).clampLength(0,stride)
          this.from.copy(old).add(this.aim)
          for(let j=0;j<5;j++){
            const gap=w.distance(this.from)-.097
            if(gap>=0)break
            if(w.surface==='bed')this.from.y-=gap
            else this.from.addScaledVector(w.normal,-gap)
          }
          const length=this.from.distanceTo(old)
          if(length>stride)this.from.lerp(old,1-stride/length)
        }
        if(w.distance(this.from)>.046)old.copy(this.from)
        else if(w.distance(old)<.026)old.copy(this.hinge)
      }
      goal.copy(this.smoothEye)
    }
    this.smoothEye.copy(goal)
    this.following=true
  }
  frame(dt,moved){
    const c=this.camera,d=this.diver
    c.up.copy(up)
    const aspect=c.aspect
    const portrait=smooth(1.25,.48,aspect)
    let focus=4,visible=true
    c.near=.03;c.far=160
    if(this.observing)this.following=false
    if(this.mode==='tank'){
      const nearest=stations[this.index]
      if(!this.dragging){
        this.theta=turn(this.theta,nearest.theta,7.4,dt)
        this.tilt=damp(this.tilt,0,8,dt)
      }
      this.correction=1-smooth(0,.45,abs(arc(this.theta,nearest.theta))+2*abs(this.tilt))
      focus=paneCamera(c,this.index,aspect,this.theta,this.tilt,this.paneZoom)
      overscan(c,this.index,this.paneZoom,this.correction,this.gate)
    }else if(this.mode==='lens'){
      const a=this.subject
      const len=3.06*a.size*this.lensZoom
      focus=this.frameLens(dt)
      c.position.copy(this.hinge).addScaledVector(this.lensArm,focus)
      if(a.pad)c.up.copy(a.up)
      // Focus can land off-centre. Pan toward that mark gradually,
      // even when a lattice wire passes rapidly across the animal.
      const shift=this.aim.subVectors(this.hinge,this.targetPoint)
      this.lensLead.lerp(shift,1-Math.exp(-11.7*dt)).clampLength(0,.196*a.size)
      c.lookAt(this.look.copy(this.targetPoint).add(this.lensLead))
      c.fov=lensFov(portrait,focus,len)
    }else{
      if(moved)this.start=damp(this.start,0,4.9,dt)
      const lead=this.start
      const unit=d.scale||1
      const reach=(4.23-.44*lead)*this.zoom
      this.hinge.copy(d.p).addScaledVector(up,(.32+.12*portrait)*unit)
      this.arm.copy(d.aim).multiplyScalar(-reach)
      this.arm.x+=cos(d.yaw)*lead*.91
      this.arm.z+=sin(d.yaw)*lead*.91
      this.arm.y+=.66-.16*lead
      // Slip under a projecting shelf with the diver. Lower the
      // hinge and flatten only an upward-pointing arm. A deliberate
      // look up from below, and the manual helmet, remain independent.
      let folded=false
      if(d.climbing&&this.mode==='follow'){
        this.cursor.copy(d.p).addScaledVector(up,1.171*unit)
        folded=d.underLip||this.world.distance(this.cursor,false,.361*unit)<.343*unit&&this.world.normal.y<-.41
      }
      this.lip=damp(this.lip,folded?1:0,folded?26:7.9,dt)
      if(this.lip>.001){
        this.hinge.y-=(.371+.155*portrait)*unit*this.lip
        this.arm.y-=max(0,this.arm.y)*this.lip
      }
      this.besidePane(unit,dt)
      const length=this.arm.length()
      this.axis.copy(this.arm).normalize()
      let clear=this.world.ray(this.hinge,this.axis,length,.109)
      clear=this.hardLimit(this.hinge,this.axis,clear,.143)
      clear=this.skirtEdge(clear,length,unit,dt)
      // Retract before crossing the hard casing or a shrimp at the eye.
      for(const a of this.colony.animals){
        if(a.p.distanceToSquared(this.hinge)>(length+1.9)**2)continue
        for(const b of a.shell){
          this.cursor.subVectors(b.pos,this.hinge)
          const dist=this.cursor.dot(this.axis)
          if(dist<.8||dist>clear+.54)continue
          const gap=this.cursor.addScaledVector(this.axis,-dist).length()-b.radius
          if(gap<.28)clear=min(clear,dist-.38-b.radius+max(0,gap)*1.5)
        }
      }
      // Probe a tapered volume, so a branch approaching from the side
      // shortens the arm before it touches the exact line of sight.
      let lengthGoal=clear
      for(let s=.31;s<clear;s+=.114){
        this.cursor.copy(this.hinge).addScaledVector(this.axis,s)
        const gap=this.world.distance(this.cursor)
        if(this.world.surface==='glass')continue
        const pressure=max(s*1.733,s+max(0,gap-.086)*1.76)
        lengthGoal=min(lengthGoal,pressure)
      }
      if(this.mode!=='helmet'&&lengthGoal>.722){
        // A steep bank may hide the next bank. Check the shorter
        // camera arm once more before moving the eye toward it.
        const pressure=this.framing(lengthGoal,portrait)
        if(pressure>0){
          lengthGoal=max(.72,lengthGoal*(1-.377*pressure))
          lengthGoal=max(.72,lengthGoal*(1-.424*pressure*this.framing(lengthGoal,portrait)))
        }
      }
      if(lengthGoal<2.72*unit&&clear>lengthGoal){
        // A shelf near the outside of the frustum need not force a
        // first-person cut. Test the helmet and the hip from the
        // proposed eye point before conceding the room around them.
        const preferred=min(clear,2.72*unit)
        this.probeEye.copy(this.hinge).addScaledVector(this.axis,preferred)
        let blocked=false
        for(let i=0;i<2;i++){
          this.margin.copy(d.p).addScaledVector(up,(i?.73:-.31)*unit)
          this.cursor.subVectors(this.margin,this.probeEye)
          const r=this.cursor.length()
          if(this.world.ray(this.probeEye,this.cursor.normalize(),r,.066)<r-.12*unit){
            blocked=true
            break
          }
        }
        if(!blocked)lengthGoal=preferred
        else lengthGoal=max(lengthGoal,min(clear,1.536*unit))
      }
      // If the back wall leaves too little space to see round the
      // diver, change to the helmet before clipping the suit. Separate
      // thresholds keep the eye steady when skimming a pitched surface.
      const tightSpace=lengthGoal/unit
      if(clear<1.22*unit || tightSpace<1.211)this.squeeze=true
      if(clear>1.68*unit && tightSpace>1.36)this.squeeze=false
      this.boom=min(clear,this.following?damp(this.boom,this.squeeze?0:lengthGoal,10.8,dt):this.squeeze?0:lengthGoal)
      if(this.mode==='helmet'){
        this.following=false
        visible=false
        c.position.copy(d.p).addScaledVector(up,.733*unit)
        c.lookAt(this.look.copy(c.position).add(d.aim))
        c.fov=79+24*portrait
        focus=2.75
      }else{
        this.hinge.y+=(1-smooth(.2,1.21,this.boom/unit))*(.41-.12*portrait)*unit
        const goal=this.cursor.copy(this.hinge).addScaledVector(this.axis,max(0,this.boom))
        this.followEye(goal,dt)
        c.position.copy(goal)
        const dist=c.position.distanceTo(this.hinge)
        const third=smooth(.23,1.39,dist/unit)
        visible=dist>.86*unit
        this.look.copy(this.hinge)
        // When the boom retracts, aim lower to allow for the swept
        // foot of a swimmer. Leave the forward gaze unchanged over
        // open water and for the transition into the face mask.
        const tight=smooth(2.57,1.064,dist/unit)*(1-lead)
        const low=smooth(-.55,.34,d.aim.y)
        this.look.y+=.095-.263*lead-tight*unit*(.257+.236*low)
        const leadOffset=lead*dist*.212*(1-portrait*.18)
        this.look.x+=cos(d.yaw)*leadOffset
        this.look.z+=sin(d.yaw)*leadOffset
        this.aim.copy(d.aim)
        if(abs(this.lean)>.001)this.aim.applyAxisAngle(up,this.lean)
        this.look.lerp(this.aim.add(c.position),1-third)
        // A sliding or retracting boom must not take any yaw out of a
        // manual turn. Preserve the pitch and the horizontal range.
        if(this.steering){
          const radius=Math.hypot(this.look.x-c.position.x,this.look.z-c.position.z)
          const bearing=d.yaw-this.lean
          this.look.x=c.position.x+sin(bearing)*radius
          this.look.z=c.position.z-cos(bearing)*radius
        }
        c.lookAt(this.look)
        c.fov=mix(79+24*portrait,62+portrait*35+3*lead+min(17,max(0,3.6-dist)*8)+(9.4+11.61*low)*tight*(1-.67*portrait),third)
        focus=mix(2.75,dist+.04,third)
      }
    }
    this.model.visible=visible
    if(this.mode!=='tank'){c.updateProjectionMatrix();c.updateMatrixWorld()}
    return {index:this.mode==='tank'?this.index:-1,macro:this.mode==='lens',animal:this.mode==='lens'?this.subject:null,correction:this.correction,gate:this.gate,zoom:this.paneZoom,focus,subject:this.mode==='lens'?this.subject.p:d.p,
      perch:this.mode==='lens'&&this.subject.perch&&this.subject.mode==='moss'?this.subject:null}
  }
}
