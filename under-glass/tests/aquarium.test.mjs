import test from 'node:test'
import assert from 'node:assert/strict'
import {THREE,vec,TOP,up,flow} from '../src/core.js'
import {suitScale} from '../src/space.js'
import {Diver} from '../src/diver.js'
import {Colony} from '../src/colony.js'
import {Gravel} from '../src/gravel.js'
import {grow} from '../src/flora.js'
import {lenses} from '../src/optics.js'
import {View} from '../src/camera.js'
import {Habitat,caveZ,foamCenter} from '../src/habitat.js'
import {buildTank} from '../src/landscape.js'
import {buildDiver} from '../src/suit.js'
import {irradiance} from '../src/light.js'

function makeDive(scale=1){
  const world=new Habitat()
  const player=new Diver(world,scale)
  return {world,player}
}
function advance(world,d,seconds,keys,hz=60){
  const events=[]
  for(let i=0;i<Math.round(seconds*hz);i++){
    const input=typeof keys==='function'?keys(i/hz):keys
    for(const pad of world.pads)pad.advance(1/hz)
    d.integrate(1/hz,i/hz,input,(what,p,speed)=>events.push({what,p:p.clone(),speed}))
  }
  return events
}
const almost=(a,b,epsilon=1e-6)=>assert.ok(Math.abs(a-b)<epsilon,a+' should be within '+epsilon+' of '+b)

test('one tap lifts, glides and lands, and repeated taps renew lift before landing',()=>{
  for(const scale of [suitScale,1])for(const hz of [30,60,120]){
    const {world,player}=makeDive(scale)
    const start=player.p.y
    const tap=t=>({boost:t===0})
    advance(world,player,.5,tap,hz)
    assert.ok(player.p.y>start+.32&&player.vel.y<0&&player.vel.y> -1.2)
    assert.ok(player.thrust<.01)
    advance(world,player,1,{},hz)
    assert.ok(player.grounded&&!player.flying)
    for(let i=0;i<5;i++){
      const y=player.p.y
      advance(world,player,.5,tap,hz)
      assert.ok(player.flying&&player.p.y>y+.32)
    }
  }
})

test('the jets stay available through long holds, glides and immediate restarts',()=>{
  for(const scale of [suitScale,1])for(const hz of [30,60,120]){
    const {world,player}=makeDive(scale)
    assert.equal(player.flying,false)
    advance(world,player,69,{boost:true},hz)
    assert.equal(player.flying,true)
    const surface=player.p.y
    advance(world,player,1,{},hz)
    assert.ok(player.p.y<surface-.65&&player.p.y>surface-1.2)
    assert.equal(player.flying,true)
    const top=player.p.y
    advance(world,player,1,{down:true},hz)
    assert.ok(player.p.y<top-1.85)
    advance(world,player,1,{boost:true},hz)
    assert.ok(player.flying&&player.vel.y>0)
    player.reset()
    assert.equal(player.flying,false)
    player.integrate(1/hz,0,{boost:true})
    assert.equal(player.flying,true)
  }
})

test('turning at rest rotates both view and suit, walking follows the new heading',()=>{
  const {world,player}=makeDive()
  const start=player.p.clone(),yaw=player.yaw
  advance(world,player,.68,{pan:-1})
  assert.ok(player.yaw<yaw-1.21&&player.heading<yaw-.98)
  assert.ok(player.p.distanceTo(start)<.1)
  advance(world,player,.68,{pan:1})
  almost(player.yaw,yaw,.001)
  const pitch=player.pitch
  advance(world,player,.21,{tilt:1})
  almost(player.aim.y,Math.sin(pitch+13/60*1.4),.000001)
  assert.ok(player.aim.y>0)
  advance(world,player,.46,{z:1})
  assert.ok(player.p.z<start.z-.54)
})

test('first frame, idle breathing, walk and jet transforms remain finite',()=>{
  const {world,player}=makeDive()
  const human=buildDiver(new THREE.Scene(),new THREE.MeshBasicMaterial())
  for(const dt of [0,1/120,1/60,1/30]){
    player.integrate(dt,1,{})
    human.animate(dt,1,player)
    human.model.updateMatrixWorld()
    human.model.traverse(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite)))
  }
  const start=player.p.clone()
  advance(world,player,1.1,{z:1})
  assert.ok(player.p.distanceTo(start)>2)
  assert.equal(player.mode,'Walking')
  let h=player.p.y
  advance(world,player,1,{boost:true})
  assert.ok(player.p.y>h+2)
  assert.equal(player.mode,'Flying')
  advance(world,player,1,{})
  h=player.p.y
  advance(world,player,1,{})
  almost(player.p.y,h-1.05,.05)
  advance(world,player,3,{down:true})
  assert.ok(player.grounded)
  assert.equal(player.flying,false)
  advance(world,player,1,{boost:true})
  assert.equal(player.flying,true)
  player.reset()
  assert.equal(player.flying,false)
})

test('water surface stops ascent, landing ends the glide, lift-off is immediate',()=>{
  const {world,player}=makeDive()
  advance(world,player,7,{boost:true})
  almost(player.p.y,TOP-.958,.03)
  advance(world,player,1,{})
  assert.ok(player.flying)
  const events=advance(world,player,7,{down:true})
  assert.ok(player.grounded)
  assert.ok(!player.flying)
  assert.ok(events.some(e=>e.what==='land'&&e.speed>2))
  advance(world,player,.25,{boost:true})
  assert.ok(player.flying&&!player.grounded)
})

test('solid cave walls, open tunnel, clear nursery box and real glass limits',()=>{
  const w=new Habitat()
  for(const pos of [[-3.14,5.75,caveZ],[-3.14,5.75,4],[-3.14,5.75,7.4]])assert.ok(w.distance(vec(...pos))>.64)
  for(const pos of [[0,4,caveZ],[-14,13,7],[16,8,0],[7,20,0],[-12,9,11]])assert.ok(w.distance(vec(...pos))<0)
  // The rounded heel now reaches z = 8.95 cm on this section. The
  // remaining channel must admit the whole climbing suit.
  const hit=w.ray(vec(0,5.79,9.89),vec(0,0,-1),3,.05)
  almost(9.89-hit,8.95,.012)
  assert.ok(w.distance(vec(0,5.79,9.437))>.41)
})

test('climb clear of the arch with the jets off at both suit sizes',()=>{
  for(const scale of [suitScale,1])for(const hz of [30,60,120])for(const x of [0,.4,-.1,1.02]){
    const {world,player}=makeDive(scale)
    player.place(x,9.66,0)
    let peak=0
    const events=advance(world,player,4.21,t=>{
      peak=Math.max(peak,player.p.y)
      // Include the starting pose. A pack protruding through the pane
      // may otherwise resolve itself before the end of the climb.
      assert.ok(player.body.every(b=>world.distance(b.pos)>b.radius-.003),
        `scale ${scale}, ${hz} Hz at ${x} and ${t} seconds`)
      return {z:1,climb:t>.5}
    },hz)
    assert.ok(events.find(e=>e.what==='grip'))
    // Check boot clearance at the lip, independent of suit scale.
    assert.ok(peak-player.boots>8.655)
    assert.ok(player.p.z<8.8)
    assert.equal(player.flying,false)
    assert.ok(player.body.every(b=>world.distance(b.pos)>b.radius-.003))
  }
})

test('both sponges deform on impact and restore their shape when released',()=>{
  for(const x of [4.35,10.75]){
    const {world,player}=makeDive()
    const pad=world.pads.find(s=>s.cx===x)
    player.place(x,-4,0,7)
    const events=advance(world,player,1.35,{z:1})
    assert.ok(events.some(e=>e.what==='foam'))
    assert.ok(pad.depth>.02)
    assert.ok(pad.dent(pad.hit)>pad.dent(pad.hit.clone().addScaledVector(up,1.4)))
    advance(world,player,1.1,{z:-1})
    assert.ok(pad.depth<.002)
    player.place(x,-4,0)
    advance(world,player,7.48,t=>({z:1,climb:t>.53}))
    assert.ok(player.p.y>15)
  }
})

test('loose gravel receives landing impulse, rolls and settles',()=>{
  const {world,player}=makeDive(),bed=new Gravel(world)
  const start=bed.stones.map(s=>s.p.clone())
  player.place(1.14,-1.34,0,9)
  let peak=0
  for(let i=0;i<450;i++){
    player.integrate(1/60,i/60,{})
    bed.tick(1/60,player,[])
    peak=Math.max(peak,bed.live.size)
  }
  assert.ok(peak>4)
  assert.ok(bed.stones.some((s,i)=>start[i].distanceTo(s.p)>.1))
  assert.ok(bed.stones.every(s=>s.vel.length()<.05))
  assert.equal(bed.live.size,0)
  const b=bed.stones.find(s=>bed.at(s.p.x,s.p.z)>world.height(s.p.x,s.p.z)+s.r)
  assert.ok(b)
  assert.ok(bed.stones.length>800)
})

test('50 golden-backs, one Amano, filter grazing, escape, shell contact and patrol',()=>{
  const {world,player}=makeDive(),colony=new Colony(world,player)
  const {animals,amano}=colony
  assert.equal(animals.filter(a=>!a.amano).length,50)
  assert.equal(animals.filter(a=>a.amano).length,1)
  assert.equal(animals.filter(a=>a.pad&&a.mode==='filter').length,12)
  const initial=amano.p.clone()
  let curled=false,escaped=false
  for(let i=0;i<480;i++){
    player.integrate(1/60,i/60,{x:i<58?1:0})
    colony.tick(1/60,i/60,player)
    if(animals[0].curl>.36)curled=true
    if(animals[0].mode==='escape')escaped=true
    assert.ok(animals.every(a=>colony.clearance(a)>-.024))
  }
  assert.ok(escaped&&curled)
  assert.ok(initial.distanceTo(amano.p)>2)
  assert.ok(animals.every(a=>a.shell.every(s=>player.body.every(b=>s.pos.distanceTo(b.pos)>s.radius+b.radius-.01))))
})

test('shoots clear the equipment at rest, bend on contact and return to their roots',()=>{
  const {world,player}=makeDive()
  const scene=new THREE.Scene(),fx={uniforms:{bends:{}}}
  const plants=grow(scene,world,fx)
  // Include the paired underside of each leaf, not just its axis.
  const solids=new Set(['glass','foam','lattice','riser','surface','box'])
  const pos=vec()
  let count=0,checked=0
  const verify=p=>{
    count++
    if(p.z> -4.64&&!(p.x>9.17&&p.z>3.555)&&Math.abs(p.x)<14.6&&p.z<9.9&&p.y<19.3
      &&!(p.x< -10.9&&p.y>11.2&&p.z>4.3))return
    if(p.y<.15)return
    checked++
    const d=world.distance(p,false,.132)
    if(d<-.001&&solids.has(world.surface))
      assert.fail(JSON.stringify({point:p.toArray(),surface:world.surface,d}))
  }
  for(const g of plants.shapes){
    const a=g.attributes.position
    for(let j=0;j<a.count;j++)verify(pos.fromBufferAttribute(a,j))
  }
  for(const shoot of plants.plants){
    verify(shoot.base)
    verify(shoot.tip)
    if(shoot.lobes)for(const p of shoot.lobes)verify(p)
    if(shoot.spine)for(const p of shoot.spine)verify(p)
  }
  console.log({shoots:plants.plants.length,count,checked})
  assert.ok(checked>200000&&count>5e6)
  const s=plants.plants[10],root=s.base.clone()
  player.p.copy(s.tip).add(vec(.09,0,.07));player.pose()
  for(let i=0;i<30;i++)plants.update(1/60,i/60,player,[])
  const deflection=s.bend.length()
  assert.ok(deflection>.12)
  assert.equal(s.base.distanceTo(root),0)
  assert.ok(player.foliage>.2)
  player.reset()
  for(let i=0;i<150;i++)plants.update(1/60,i/60,player,[])
  assert.ok(s.bend.length()<deflection*.14)
  assert.ok(plants.plants.length<fx.uniforms.bends.value.image.width*fx.uniforms.bends.value.image.height)
})

test('diffuse bounce, sky occlusion and nonzero current near the outlet',()=>{
  const {world}=makeDive(),scene=new THREE.Scene()
  const g=buildTank(scene,world,{})
  const cache=irradiance(g,world.grains)
  const {width:w,height:h,data}=cache.image
  const key=(x,y,z)=>4*(Math.floor((x+15)*3.2)+w*Math.floor(y*3.2)+w*h*Math.floor((z+10)*3.2))
  assert.ok(data[key(-2.95,4,6)+3]<data[key(-2.95,17,6)+3])
  let bounce=0
  for(let i=0;i<data.length;i+=4)bounce+=data[i+1]
  assert.ok(bounce>1000)
  assert.ok(flow(vec(7.55,18.28,-5.8),1,vec()).z>1)
})

test('all four views, macro subjects and helmet return to the same physical player',()=>{
  const {world,player}=makeDive(),c=new Colony(world,player)
  const camera=new THREE.PerspectiveCamera(55,1.5,.03,160),model={}
  const v=new View({camera},world,player,c,model),start=player.p.clone()
  for(const [i,axis,s] of [[0,'z',1],[1,'x',-1],[2,'x',1],[3,'z',-1]]){
    v.pane(i)
    const frame=v.frame(.016,false)
    assert.equal(frame.index,i)
    const front=axis==='z'?10:15
    const standoff=camera.position[axis]*s-front
    assert.ok(Math.abs(standoff-lenses[i][5])<1e-8)
    assert.ok(camera.near<standoff&&camera.far>standoff+2*front)
    assert.ok(Math.abs(camera.position.y-lenses[i][7])<1e-8)
  }
  for(const i of [0,50,8,33]){
    v.lens(i)
    const frame=v.frame(.016,false)
    assert.ok(frame.macro&&frame.focus>.3)
    assert.ok(world.distance(camera.position)>.01)
  }
  v.switchHelmet();v.frame(.016,false)
  assert.equal(model.visible,false)
  assert.equal(start.distanceTo(player.p),0)
})
