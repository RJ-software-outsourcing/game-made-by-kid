import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from '../vendor/three.module.js'
import { bareBuild, cupRound, driveSlots, partFor, weaponKind } from '../js/catalog.js'
import { SCOUT_RULES, createMatch, roundSeed, step } from '../js/match.js'
import { altitude } from '../js/rival-styles.js'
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

test('independent rival silhouettes and player cannons point straight at real targets',()=>{
  const target=new Vector3(-2.2,1.63,1.71), muzzle=new Vector3(), dir=new Vector3()
  for(let chassis=0;chassis<6;chassis++){
    const models=[createRobot({...player,chassis,weapon:3},'#c76f47',true)]
    for(let stage=0;stage<4;stage++){
      const r=opponent(stage,chassis)
      const bot=createRivalRobot(r.build,r.style)
      assert.equal(bot.group.getObjectByName('Suspended chassis'),undefined)
      assert.ok(bot.shadowParts().length>=4)
      if(weaponKind(r.build.weapon)>=2) models.push(bot)
      else bot.dispose()
    }
    for(const bot of models) {
      try {
        bot.group.rotation.y=.85
        bot.update({time:1.34,move:.85,toolAim:target,fire:.68})
        bot.getToolRay(muzzle,dir)
        assert.ok(dir.dot(target.clone().sub(muzzle).normalize())>.999)
      } finally {bot.dispose()}
    }
  }
})
