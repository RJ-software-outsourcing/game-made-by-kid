import {test} from 'node:test'
import assert from 'node:assert/strict'
import {vec,THREE,pumps,filterZ,up} from '../src/core.js'
import {Habitat,foamTop,foamCenter} from '../src/habitat.js'
import {readFileSync} from 'node:fs'
import {Colony,shellPose,shellSegments} from '../src/colony.js'
import {Diver} from '../src/diver.js'
import {grow} from '../src/flora.js'
import {springPoint,toePosition} from '../src/forage.js'
import {visible} from '../src/picking.js'

const close=(a,b,epsilon=.0001)=>assert.ok(Math.abs(a-b)<epsilon,a+' vs '+b)
test('flat filter core never holds a shrimp above the foam or blocks the annular gaps',()=>{
  const w=new Habitat()
  for(const x of pumps){
    for(const dx of [-1.88,-1.57,-1,0,.6,1.26,1.79,2.02]){
      for(const h of [0,.031,.452,.97]){
        const gap=w.distance(vec(x+dx,foamTop+h,filterZ))
        const radial=Math.abs(x+dx-7.55)
        const collar=Math.hypot(radial-.713,Math.max(0,foamTop+h-15.771,15.688-foamTop-h))-.028
        const pipe=Math.min(collar,radial-.669)
        if(pipe<h){
          assert.equal(w.surface,'riser')
          close(gap,pipe)
          continue
        }
        close(gap,h)
        assert.equal(w.surface,'foam')
        assert.equal(w.pad,w.pads.find(p=>p.cx===x).rings[8])
        close(w.normal.y,1)
      }
    }
    for(let j=0;j<7;j++){
      const y=(foamCenter(j)+foamCenter(j+1))*.5
      close(w.distance(vec(x+1.768,y,filterZ)),.158)
      assert.equal(w.surface,'riser')
      close(w.distance(vec(x+1.924,y,filterZ)),.1975)
      assert.equal(w.surface,'foam')
    }
    close(w.distance(vec(x+1.24,4.185,filterZ)),.03)
    assert.equal(w.surface,'riser')
    close(w.normal.y,-1)
  }
})
test('a shrimp feeding on foam descends with the compressed layer and rides its rebound',()=>{
  const w=new Habitat(),d=new Diver(w),c=new Colony(w,d),a=c.animals[21]
  assert.ok(a.foam)
  const ring=w.pads[1].rings[8],site=a.p.clone().setY(foamTop)
  const height=a.p.y
  for(let i=0;i<55;i++){
    ring.press(site.clone().addScaledVector(up,-ring.dent(site)),3.19,up)
    ring.advance(1/60)
    c.swim(a,1/60,i/60,d)
  }
  assert.ok(ring.depth>.218)
  // The middle is softer than the rim under the tip of the long tail.
  // Rear feet still have to touch, with the head free to graze.
  assert.ok(height-a.p.y>.21&&height-a.p.y<=ring.depth+.001)
  for(let k=2;k<6;k++)close(w.distance(toePosition(a,k,vec(),true,true)),0,.016)
  assert.ok(c.clearance(a)>-.002)
  for(let j=0;j<120;j++){
    ring.advance(1/60)
    c.swim(a,1/60,1+j/60,d)
  }
  close(a.p.y,height,.012)
})
test('a living shoot carries its shrimp, releases it on a disturbance and remains rooted',()=>{
  const w=new Habitat(),d=new Diver(w),fx={uniforms:{bends:{}}}
  const plants=grow(new THREE.Scene(),w,fx)
  const c=new Colony(w,d,plants),a=c.animals[23]
  // Include the less conspicuous shoots just under the front lip,
  // on the far end of the arch and on the fern by the water outlet.
  const perching=[13,14,15,16,17,18,23,24,25,26,27,28]
  for(const i of perching){
    const shrimp=c.animals[i]
    assert.ok(shrimp.perch&&shrimp.perch.weight>0,`Missing living perch for shrimp ${i}`)
    const leg=shrimp.p.clone().addScaledVector(shrimp.up,-.257*shrimp.size)
    assert.ok(leg.distanceTo(shrimp.perch.anchor)<.001,`Out of reach for shrimp ${i}`)
    const line=new THREE.Line3(),nearest=leg
    const spine=shrimp.perch.stem.spine
    for(let j=1;j<spine.length;j++){
      line.set(spine[j-1],spine[j])
      for(const b of shrimp.shell){
        line.closestPointToPoint(b.pos,true,nearest)
        assert.ok(nearest.distanceTo(b.pos)>b.radius+.044,`Shrimp ${i} intersects its feeding stem`)
      }
    }
  }
  assert.ok(a.perch&&a.perch.weight>.2)
  const stem=a.perch.stem,root=stem.base.clone(),anchor=a.perch.anchor.clone()
  const atRest=springPoint(a.perch,.9,vec())
  stem.bend.set(.413,.048,-.26)
  const shifted=springPoint(a.perch,.9,vec())
  close(shifted.distanceTo(atRest),a.perch.weight*stem.bend.length())
  for(let j=0;j<54;j++)c.swim(a,1/60,(j+1)/60,d)
  close(a.p.y-shifted.y,.257*a.size*a.up.y,.041)
  close(a.p.x,shifted.x,.056)
  c.flee(a,root,2.1)
  for(let j=0;j<13;j++)c.swim(a,1/60,.9+(j+1)/60,d)
  assert.equal(a.mode,'escape')
  assert.ok(a.p.distanceTo(shifted)>.46)
  assert.equal(root.distanceTo(stem.base),0)
  assert.equal(anchor.distanceTo(a.perch.anchor),0)
})
test('outside clicks stop at opaque equipment, not at the glass',()=>{
  const w=new Habitat(),eye=vec(pumps[0],foamCenter(5),-90)
  const front={pos:vec(eye.x,eye.y,-9.71)}
  const rear={pos:vec(eye.x,eye.y,-4.23)}
  assert.equal(visible(w,eye,front),true)
  assert.equal(visible(w,eye,rear),false)
})

test('turning about the contact point frees the tail between a boot and a river stone',()=>{
  // Failing frame from the free-play replay at 66.512 seconds, seed 917.
  const sample=JSON.parse(readFileSync(new URL('./corner.json',import.meta.url)))
  const w=new Habitat(),p=new Diver(w),c=new Colony(w,p)
  const a=c.animals[sample.id]
  for(const mature of [false,true]){
  a.size=sample.size
  a.mature=mature
  a.shell=shellSegments(sample.size,mature)
  p.p.fromArray(sample.player)
  p.touch=sample.parts.map(([x,y,z,radius])=>({pos:vec(x,y,z),radius}))
  c.animals=[a]
  a.p.fromArray(sample.p);a.q.fromArray(sample.q)
  a.vel.fromArray(sample.v);a.curl=sample.curl;a.gait=sample.gait
  shellPose(a)
  c.release.neighbours(a,c.animals,p)
  // The oval cross section on an adult is narrower from the side.
  assert.ok(c.release.contact(a)>(mature?.2:.22))
  const before=a.q.clone()
  c.slip(a,p)
  assert.ok(c.release.contact(a)<.002)
  assert.ok(c.clearance(a)>-.002)
  assert.ok(before.angleTo(a.q)>.11)
  close(a.q.lengthSq(),1,1e-10)
  }
})

test('ankles reach separate surfaces without changing the lengths of the upper and lower legs',async()=>{
  const {buildDiver,blink}=await import('../src/suit.js')
  const {footCycle}=await import('../src/footing.js')
  const {STRIDE_RATE}=await import('../src/diver.js')
  const w=new Habitat(),p=new Diver(w)
  const diver=buildDiver(new THREE.Scene(),new THREE.MeshBasicMaterial())
  for(let i=0;i<60;i++){
    p.integrate(1/60,i/60,{})
    diver.animate(1/60,i/60,p)
  }
  const pos=obj=>obj.getWorldPosition(vec())
  let gap=0
  for(const {sole,hip,knee,ankle} of diver.limbs){
    close(pos(hip).distanceTo(pos(knee)),.407,1e-5)
    close(pos(knee).distanceTo(pos(ankle)),.389,1e-5)
    close(pos(ankle).distanceTo(sole.ankle),0)
    let lowest=1
    for(let j=0;j<7;j++)for(const dx of [-.074,0,.074]){
      lowest=Math.min(lowest,w.distance(ankle.localToWorld(vec(dx,-.107,.077-.046*j))))
    }
    assert.ok(Math.abs(lowest)<.012,lowest)
    gap+=Math.abs(sole.tilt)
  }
  assert.ok(gap>.24)
  for(const phase of [1.64,2.54,3.23,4.37]){
    const [a,h]=footCycle(phase)
    const [b,k]=footCycle(phase+.01*STRIDE_RATE)
    close(a-b,.01,1e-7)
    assert.equal(h+k,0)
  }
  assert.equal(blink(2.79),1)
  assert.equal(blink(2.34),0)
})

test('a feeding switch several centimetres above the sand produces a descent, without snapping to a foothold',()=>{
  const w=new Habitat(),p=new Diver(w),c=new Colony(w,p)
  const a=c.animals[44],x=-12.83,z=-.24
  const base=w.height(x,z)
  a.p.set(x,base+4.52,z)
  a.mode='graze'
  a.delay=12
  a.goal.copy(a.p).setY(base)
  a.q.identity()
  a.vel.setScalar(0)
  shellPose(a)
  c.swim(a,1/60,0,p)
  assert.equal(a.mode,'settle')
  for(let i=0;i<130;i++){
    c.swim(a,1/60,(i+1)/60,p)
    assert.ok(a.p.distanceTo(a.old)<.047)
    assert.ok(c.clearance(a)>-.003)
  }
  assert.ok(a.p.y<base+3.4&&a.p.y>base+1.94)
})

test('a tail turning against a steep gravel face cannot throw the shell across the grain',()=>{
  // Trial 899 previously shifted a stationary shrimp by .246 cm in 14 ms.
  const w=new Habitat(),p=new Diver(w),c=new Colony(w,p),a=c.animals[35]
  // The sand has been regraded since that run. Replay the same stroke
  // both at the original x,z and over the steeper grain 2.2 mm away.
  for(const [x,y,z,depth] of [[-13.879,3.1678,.3093,.098],[-13.759,2.8816,.4953,.478]]){
  a.old.set(x,y,z)
  a.prior.set(-.0183,-.647,.0682,.7592).normalize()
  a.p.set(x-.001,y-.0158,z-.0005)
  a.q.set(-.0118,-.6814,.0679,.7287).normalize()
  a.vel.set(-.0689,0,-.033)
  a.gait=54.7281
  a.mode='graze'
  shellPose(a)
  assert.ok(c.clearance(a)<-depth)
  c.moveShell(a,.0141,0,54.6839)
  assert.ok(c.clearance(a)>-.003)
  assert.ok(a.p.distanceTo(a.old)<.033)
  }
})

test('the helmet compresses the underside of the lowest sponge when pinned next to the riser',()=>{
  const w=new Habitat(),p=new Diver(w),pad=w.pads[0],ring=pad.rings[0]
  p.place(4.141913,-5.391,Math.PI/2,3.497036)
  p.yaw=Math.PI/2
  for(let i=0;i<90;i++){
    pad.advance(1/60)
    p.integrate(1/60,i/60,{})
    for(const b of p.body)assert.ok(w.distance(b.pos)-b.radius>-.003)
  }
  assert.ok(ring.axis.y<-.97&&ring.depth>.16)
  assert.ok(p.p.distanceTo(vec(4.141913,3.497036,-5.391))<.13)
  p.reset()
  for(let k=0;k<90;k++)pad.advance(1/60)
  assert.ok(ring.depth<.0001)
})


test('a tail can flex and turn through the gap between a lattice rib and a boot',()=>{
  const frames=JSON.parse(readFileSync(new URL('./lattice.json',import.meta.url)))
  const world=new Habitat(),p=new Diver(world)
  for(const frame of frames){
    const c=new Colony(world,p)
    const a=c.animals[frame.id]
    p.p.fromArray(frame.player)
    p.touch=frame.parts.map(([x,y,z,radius])=>({pos:vec(x,y,z),radius}))
    c.animals=[a]
    for(const k of ['p','q','old','prior'])a[k].fromArray(frame[k])
    a.vel.fromArray(frame.v)
    a.curl=frame.curl
    a.gait=frame.cycle
    shellPose(a)
    c.release.neighbours(a,c.animals,p)
    assert.ok(c.release.contact(a)>.007)
    c.slip(a,p)
    assert.ok(c.release.contact(a)<.002)
    assert.ok(a.p.distanceTo(a.old)<.13)
    assert.ok(Math.abs(frame.curl-a.curl)<.2)
  }
})

test('contacts on steep grains and at a pane are released on the same side',()=>{
  const frames=JSON.parse(readFileSync(new URL('./panels.json',import.meta.url)))
  const world=new Habitat(),p=new Diver(world)
  for(const [index,frame] of frames.entries()){
    const c=new Colony(world,p),a=c.animals[frame.id]
    p.p.fromArray(frame.player)
    p.touch=frame.parts.map(([x,y,z,radius])=>({pos:vec(x,y,z),radius}))
    c.animals=[a]
    for(const k of ['p','q','old','prior'])a[k].fromArray(frame[k])
    a.vel.fromArray(frame.v)
    a.curl=frame.curl
    a.gait=frame.cycle
    shellPose(a)
    c.release.neighbours(a,c.animals,p)
    c.slip(a,p)
    assert.ok(c.release.contact(a)<.002)
    // Last case had cleared the shoulder by jumping .246 cm in one
    // stroke. Its alternate solution uses a small rotation of the shell.
    assert.ok(a.p.distanceTo(a.old)<[.029,.029,.204,.052][index])
    assert.ok(a.q.angleTo(a.prior)<.146)
  }
})

test('the boot can land on the high bank before sinking into the gravel',()=>{
  const w=new Habitat(),p=new Diver(w)
  const x=-11.62,z=-2.16
  p.place(x,z,-.76,w.height(x,z,w.support)+1.028)
  p.grounded=false
  p.vel.y=-4.34
  const h=w.height(x,z,w.support)+.955
  assert.ok(h-.744>8)
  for(let i=0;i<30;i++){
    const previous=p.p.y
    p.integrate(.012,i*.012,{})
    assert.ok(p.p.y>=w.height(p.p.x,p.p.z,w.support)+.954)
    assert.ok(p.p.y-previous<.015)
  }
  assert.equal(p.grounded,true)
})

test('a closing stroke yields to a shrimp against glass and retains free lateral motion',()=>{
  const world=new Habitat(),p=new Diver(world)
  const c=new Colony(world,p)
  assert.equal(p.shoal,c.animals)
  p.place(6,9.46,Math.PI,15)
  const centre=p.body[3].pos.clone().setZ(9.88)
  const animal={p:centre,size:.79,shell:[{pos:centre,radius:.107}]}
  p.shoal=[animal]
  p.vel.set(-1.31,0,4.62)
  p.giveWay(1/74)
  assert.ok(p.vel.z<.21&&p.vel.z>=0)
  close(p.vel.x,-1.31)
  p.vel.set(0,0,-3.27)
  p.giveWay(1/74)
  close(p.vel.z,-3.27)
  // In open water the animal has room to move away.
  centre.z-=2
  p.place(6,7.46,Math.PI,15)
  p.vel.set(-1.31,0,4.62)
  p.giveWay(1/74)
  close(p.vel.z,4.62)
})

test('a boot cannot be held up by the next bank across the sand channel',()=>{
  const w=new Habitat()
  for(let i=0;i<w.floor.length;i++){
    const gap=w.support[i]-w.floor[i]
    if(gap<0||gap>.211001)assert.fail('impossible sole support at '+i)
  }
  // These positions at the foot of the steep slope used to receive
  // more than three centimetres of lift from a distant crest.
  for(const [x,z] of [[-13.879,.3093],[-13.089,.2915],[-13.1,4.744]]){
    const floor=w.height(x,z)
    assert.ok(w.height(x,z,w.support)-floor<.064)
    const p=new Diver(w)
    p.place(x,z,-.74,floor+1.315)
    for(let i=0;i<75;i++)p.integrate(1/60,i/60,{})
    const gap=p.p.y-.955-w.height(p.p.x,p.p.z)
    assert.ok(gap>=-.001&&gap<=.215,gap)
    assert.ok(p.grounded)
  }
})

// Replays of short steps recorded during the free-play runs. Each starts
// clear of the obstacle, with the camera and body turning independently.
test('a moving dent does not rebound into the waist while the pack skims a sponge',()=>{
  const w=new Habitat(),p=new Diver(w,2/3)
  const disc=w.pads[0].rings[0]
  disc.hit.set(5.85495057,5.01920807,-8.89451756)
  disc.axis.set(.49253337,.69806482,-.51972723)
  disc.depth=.06657537;disc.rate=-.13135309
  p.place(5.961968497,-9.010454734,-11.60753413,4.959958757)
  p.vel.set(-.79529805,-.45832364,-.19124493)
  p.flying=true;p.grounded=false
  const before=disc.hit.clone()
  p.integrate(.01143741672,57.1341445,{z:-1,down:true,climb:true})
  assert.ok(disc.hit.distanceTo(before)>.01)
  for(const b of p.body)assert.ok(w.distance(b.pos)>=b.radius-.0003)
})
test('the pack cannot pass through a ledge or lattice when the soles have room to descend',()=>{
  const w=new Habitat(),p=new Diver(w,2/3)
  for(const [x,y,z,angle,yaw,v,dt,t,keys] of [
    [4.25933165,5.23206738,2.19685353,-.21894188,-.32384087,[-1.92467578,-.02073842,-.93340616],.013342282,50.82763,{x:-1,pan:-.72,down:true}],
    [14.81293333,3.12999152,8.81704375,-36.55866441,-36.66259716,[0,-.98280007,-1.19041011],.015157102,151.91014,{z:1,pan:-.72}]
  ]){
    p.reset();p.place(x,z,angle,y)
    p.yaw=yaw
    p.vel.fromArray(v)
    p.steering=p.grounded=true
    const start=p.p.clone()
    p.integrate(dt,t,keys)
    assert.ok(start.distanceTo(p.p)>.01)
    for(const b of p.body)assert.ok(w.distance(b.pos)>=b.radius-.0003)
  }
})
