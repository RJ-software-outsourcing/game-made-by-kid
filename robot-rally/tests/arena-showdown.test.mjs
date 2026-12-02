import test from 'node:test'
import assert from 'node:assert/strict'
import { Group, Raycaster, Vector3 } from '../vendor/three.module.js'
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

test('fully fitted laser turrets clear their own armor through a full turn',()=>{
  const ray=new Raycaster(), muzzle=new Vector3(), direction=new Vector3(), target=new Vector3()
  for(let chassis=0;chassis<6;chassis++){
    const bot=createRobot({...player,chassis,shell:4,brain:4,cell:4,motor:4,lens:3,weapon:3},'#b67a39',true)
    try {
      const hull=[...new Set(bot.shadowParts().map(piece=>piece.node))].filter(node=>node.name!=='Competition tool')
      for(let step=0;step<32;step++) for(const y of [.23,.70,1.90]) for(const radius of [1.40,2.70]) {
        const angle=step*Math.PI/16
        target.set(radius*Math.sin(angle),y,radius*Math.cos(angle))
        bot.update({toolAim:target,time:2.34,move:.6,guard:.8,fire:.6})
        bot.group.updateMatrixWorld(true)
        bot.getToolRay(muzzle,direction)
        assert.ok(direction.dot(target.clone().sub(muzzle).normalize())>.999)
        ray.set(muzzle,direction)
        ray.near=.006
        ray.far=muzzle.distanceTo(target)
        assert.equal(ray.intersectObjects(hull,false).length,0)
      }
    } finally {bot.dispose()}
  }
})

test('detached equipment and dented armor return when a bout is rewound',async()=>{
  const { WreckEffects }=await import('../js/wreck-effects.js')
  const bot=createRivalRobot(opponent(3,0).build,opponent(3,0).style)
  const hull=bot.shadowParts().find(piece=>piece.node.name==='Riveted pressure hull').geometry
  const original=hull.attributes.position.array.slice()
  const scene=new Group()
  scene.add(bot.group)
  bot.update({time:1})
  const fx=new WreckEffects(scene)
  try {
    bot.scar(Math.PI,18)
    assert.notDeepEqual(hull.attributes.position.array,original)
    fx.dropWeapon(bot,.4,1)
    assert.equal(bot.weaponAssembly.visible,false)
    assert.equal(fx.dropped.mesh.parent,scene)
    fx.clear()
    bot.clearScars()
    assert.equal(bot.weaponAssembly.visible,true)
    assert.equal(fx.dropped,null)
    assert.deepEqual(hull.attributes.position.array,original)
  } finally {bot.dispose()}
})
