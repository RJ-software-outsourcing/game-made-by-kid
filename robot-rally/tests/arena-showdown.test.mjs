import test from 'node:test'
import assert from 'node:assert/strict'
import { Group, Raycaster, Vector3 } from '../vendor/three.module.js'
import { bareBuild, cupRound, driveSlots, partFor, weaponKind } from '../js/catalog.js'
import { SCOUT_RULES, createMatch, roundSeed, step } from '../js/match.js'
import { altitude } from '../js/rival-styles.js'
import { rating } from '../js/radar.js'
import { createRivalRobot } from '../js/rival-robot.js'
import { createRobot } from '../js/robot.js'

const opponent = (stage,variant) => cupRound({draw:1+variant*6**stage},stage)
const player = { ...bareBuild(0), weapon:1, shell:1, cell:1, motor:1, brain:0, mode:2 }

test('airborne opponents take no melee or shield-counter damage, including at the swap station',()=>{
  for(let variant=0;variant<6;variant++) {
    const rival=opponent(1,variant)
    for(const weapon of [-1,0,1,4,5,8,9]){
      const match=createMatch({...player,weapon},rival.build,roundSeed(1))
      while(match.winner===null) {
        step(match)
        assert.ok(altitude(match.robots[1],match.time)>1)
        assert.equal(match.robots[1].hp,match.robots[1].s.hp)
      }
      assert.equal(match.plan.needsRange,true)
    }
    for(const weapon of [2,3]){
      const m=createMatch({...player,weapon},rival.build,roundSeed(1))
      while(m.winner===null)step(m)
      assert.ok(m.robots[0].hits>0)
      assert.equal(m.plan.needsRange,false)
    }
    const old=createMatch(player,rival.build,roundSeed(1),SCOUT_RULES)
    assert.equal(altitude(old.robots[1],1),0)
  }
})

test('a jumper evades swings in the air and takes hits on landing',()=>{
  let evaded=0, grounded=0
  for(let variant=0;variant<6;variant++){
    const m=createMatch(player,opponent(2,variant).build,roundSeed(2))
    while(m.winner===null){
      step(m)
      for(const e of m.events) if(!e.side && e.weapon<2) {
        if(e.airborne) evaded++
        if(e.damage){
          assert.ok(altitude(m.robots[1],m.time)<=.38)
          grounded++
        }
      }
    }
  }
  assert.ok(evaded>0 && grounded>0)
})

test('every fitted boot stays above the deck, with alternating stance and clear swing phases',()=>{
  const vertex=new Vector3()
  for(const chassis of [0,3,4]) for(const motor of [-1,0,1,2,3,4]) {
    const bot=createRobot({...player,chassis,motor},'#738595',true)
    try {
      const boots=bot.shadowParts().filter(x=>x.node.name==='Rear tire and rim')
      let peak=0, grounded=0
      for(let i=0;i<=32;i++){
        bot.update({time:i/30,move:1,wheelLeft:i*.82/32,wheelRight:i*.82/32})
        bot.group.updateMatrixWorld(true)
        for(const {node,geometry} of boots){
          let floor=Infinity
          const pos=geometry.attributes.position
          for(let k=0;k<pos.count;k++) floor=Math.min(floor,vertex.fromBufferAttribute(pos,k).applyMatrix4(node.matrixWorld).y)
          assert.ok(floor>=-.0001)
          if(floor<.01)grounded++
          peak=Math.max(peak,floor)
        }
      }
      assert.ok(peak>.15 && grounded>=32)
      assert.equal(driveSlots(chassis)[1].short,'Legs')
      assert.doesNotMatch(partFor('motor',motor,chassis).name,/wheel/i)
    } finally {bot.dispose()}
  }
})

test('every ranged weapon follows the grip or clears the turret through a full turn',()=>{
  const ray=new Raycaster(), muzzle=new Vector3(), direction=new Vector3(), target=new Vector3()
  const ranged=[2,3,6,7,10,11]
  const families=new Map()
  for(let stage=0;stage<4;stage++) for(let v=0;v<6;v++){
    const r=opponent(stage,v)
    families.set(r.style.shape,r)
  }
  assert.equal(families.size,9)
  for(const weapon of ranged) {
    const rigs=[]
    for(let chassis=0;chassis<6;chassis++){
      const bot=createRobot({...player,chassis,shell:4,brain:4,cell:4,motor:4,lens:3,weapon},'#b67a39',true)
      rigs.push({bot,hand:[0,3,4].includes(chassis),name:'frame '+chassis})
    }
    for(const [shape,r] of families) if(shape!=='shrimp') rigs.push({bot:createRivalRobot({...r.build,weapon},r.style),hand:!['manta','wasp'].includes(shape),name:shape})
    for(const {bot,hand,name} of rigs) try {
      if (name==='manta' || name==='wasp') bot.group.position.y=1.23
      const hull=[...new Set(bot.shadowParts().map(piece=>piece.node))].filter(n=>!['Competition tool','Rival weapon'].includes(n.name))
      for(let step=0;step<16;step++) for(const y of [.23,.70,1.90]) for(const radius of [1.40,2.70]){
        const angle=step*Math.PI/8
        bot.group.rotation.y=hand?angle:0
        target.set(radius*Math.sin(angle),y,radius*Math.cos(angle))
        bot.update({toolAim:target,time:2.34,move:.6,guard:.8,fire:.6})
        bot.group.updateMatrixWorld(true)
        bot.getToolRay(muzzle,direction)
        const pose=name+' weapon '+weapon+' angle '+step+' height '+y+' radius '+radius
        assert.ok(direction.dot(target.clone().sub(muzzle).normalize())>.999,pose)
        ray.set(muzzle,direction)
        ray.near=.006;ray.far=muzzle.distanceTo(target)
        const hits=ray.intersectObjects(hull,false)
        assert.ok(!hits.length,pose+' clipped '+hits[0]?.object.name)
      }
      if(hand){
        bot.group.rotation.set(0,0,0)
        bot.update({toolAim:target.set(0,.8,-3)})
        bot.getToolRay(muzzle,direction)
        assert.ok(direction.z>0,'a wrist cannot fire backwards: '+name)
      }
    } finally {bot.dispose()}
  }
})

test('defeated robots scatter their own parts onto the floor and rewind intact',async()=>{
  const { WreckEffects }=await import('../js/wreck-effects.js')
  const r=opponent(3,0), other=createRivalRobot(r.build,r.style), own=createRobot(player,'#ba6530')
  const models=[own,other], scene=new Group(), fx=new WreckEffects(scene)
  const hull=other.shadowParts().find(piece=>piece.node.name==='Overlapping hull and keel').geometry
  const original=hull.attributes.position.array.slice()
  scene.add(...models.map(m=>m.group))
  try{
    other.scar(Math.PI,18)
    assert.notDeepEqual(hull.attributes.position.array,original)
    for(const side of [0,1]){
      const match=createMatch(player,r.build,1)
      match.robots[side].defeated=true
      fx.update(match,models,1.8,1.8,false)
      const {pieces}=fx.wrecks.get(side)
      assert.equal(models[side].group.visible,false)
      assert.equal(models[1-side].group.visible,true)
      assert.ok(pieces.length>=7)
      scene.updateMatrixWorld(true)
      for(const {pivot} of pieces){
        const mesh=pivot.children[0],v=new Vector3()
        let low=Infinity
        for(let i=0;i<mesh.geometry.attributes.position.count;i++)
          low=Math.min(low,mesh.getVertexPosition(i,v).applyMatrix4(mesh.matrixWorld).y)
        assert.ok(Math.abs(low-.014)<.001)
      }
      fx.clear()
      assert.ok(models[side].group.visible)
      assert.equal(fx.wrecks.size,0)
    }
    other.clearScars()
    assert.deepEqual(hull.attributes.position.array,original)
  } finally {models.forEach(b=>b.dispose())}
})

test('a handheld gun waits for the body to turn before releasing, and lock cycles off in the pit',()=>{
  const r=opponent(3,0), match=createMatch({...player,chassis:3,weapon:3},r.build,3)
  const [own,boss]=match.robots
  own.bodyHeading+=Math.PI
  own.charge=.001
  step(match)
  assert.ok(!match.events.some(e=>e.side===0 && e.kind==='beam'))
  let released=false, locked=false, opened=false
  while(match.winner===null){
    step(match)
    if(match.events.some(e=>e.side===0 && e.kind==='beam')) released=true
    if(boss.locked) {locked=true;assert.equal(boss.rest,false)} else opened=true
  }
  assert.ok(released && locked && opened)
  assert.equal(createMatch(player,r.build,3,17).robots[1].special,null)
})

test('one cup finalist picks forward then curls its linked tail to escape a close attacker',async()=>{
  const {curlPhase}=await import('../js/rival-styles.js')
  const r=opponent(3,1),m=createMatch({...player,chassis:3,weapon:3},r.build,roundSeed(3))
  assert.equal(r.style.shape,'shrimp')
  assert.equal(r.build.weapon,-1)
  assert.match(r.habit,/Twin claws/)
  assert.equal(Math.round(rating(r.build).at(-1)*100),68)
  const model=createRivalRobot(r.build,r.style)
  try {
    assert.equal(model.shadowParts().filter(({node})=>node.name==='Curved pincer finger').length,4)
    assert.ok(!model.shadowParts().some(({node})=>node.name==='Rival weapon'))
    const target=new Vector3(.23,.56,1.02), tip=new Vector3(),dir=new Vector3()
    model.update({time:1,fire:0})
    model.getToolRay(tip,dir)
    const rest=tip.distanceTo(target)
    model.update({time:1,fire:1,hand:1,toolContact:target})
    model.getToolRay(tip,dir)
    assert.ok(tip.distanceTo(target)<.03 && tip.distanceTo(target)<rest)
  } finally {model.dispose()}
  let pinches=0
  assert.equal(opponent(3,5).style.shape,'scorpion')
  let started=-10,bursts=0,backedUp=false,uncurled=false
  while(m.winner===null){
    step(m)
    const shrimp=m.robots[1]
    pinches+=m.events.filter(e=>e.naturalAttack==='claws' && e.kind==='hit').length
    if(m.events.some(e=>e.kind==='tailflip')){
      assert.ok(m.time-started>4.7)
      started=m.time;bursts++
    }
    const age=m.time-started
    if(age>.15 && age<.34 && !shrimp.rest){
      assert.ok(curlPhase(shrimp,m.time)>.24)
      backedUp ||= shrimp.vx*Math.sin(shrimp.flipHeading)+shrimp.vz*Math.cos(shrimp.flipHeading)<-1.8
    }
    if(bursts && age>.65 && curlPhase(shrimp,m.time)===0) uncurled=true
  }
  assert.ok(bursts && backedUp && uncurled && pinches)
  assert.equal(createMatch(player,r.build,2,17).robots[1].special,null)
})
