import test from 'node:test'
import assert from 'node:assert/strict'
import { ability, bareBuild, cupRound, framePercent, frames, modes, parts, slots } from '../js/catalog.js'
import { counterEdge, fightProfile, fitLabel, openingFactor, tacticFit } from '../js/counterplay.js'
import { createMatch, roundSeed } from '../js/match.js'

test('the same premium gear keeps all six bodies distinct inside the radar', () => {
  const premium = Object.fromEntries(slots.map(({ id }) => [id,parts[id].length-1]))
  for (const [c,frame] of frames.entries()) {
    assert.equal(slots.reduce((sum,{ id }) => sum+framePercent(id,c),0),600)
    const bot = { ...bareBuild(c), ...premium }
    for (const { id } of slots) assert.ok(ability(bot,id) > 0 && ability(bot,id) <= 100)
    for (const [id,strong] of [[frame.strong,true],[frame.weak,false]]) {
      const all = frames.map((_,chassis) => ability({ ...bot,chassis },id))
      assert.equal(ability(bot,id),strong ? Math.max(...all) : Math.min(...all))
    }
    const score = modes.map((_,i) => tacticFit(bot,i))
    assert.equal(fitLabel(Math.max(...score)),'Good fit')
    assert.equal(fitLabel(Math.min(...score)),'Hard fit')
  }
})

test('counter pressure is reciprocal and interpolates throughout mixed builds', () => {
  const power = [1,0,0], chase = [0,1,0], shield = [0,0,1]
  const mix = (a,b,t) => a.map((n,i) => (1-t)*n+t*b[i])
  for (const [a,b] of [[power,chase],[chase,shield],[shield,power]]) {
    assert.ok(counterEdge(a,b)>0)
    const rival = fightProfile({...bareBuild(4),shell:0,lens:1,cell:2})
    for (const t of [0,.2,.4,.5,.6,.8,1]) {
      const blended = mix(a,b,t)
      assert.ok(Math.abs(counterEdge(blended,rival)+counterEdge(rival,blended))<1e-12)
      assert.ok(Math.abs(counterEdge(blended,rival)-((1-t)*counterEdge(a,rival)+t*counterEdge(b,rival)))<1e-12)
      assert.equal(counterEdge(blended,blended),0)
    }
  }
})

test('archived rule 19 first weak spot ramps up on either side of its published goal', () => {
  const rival = cupRound({draw:4},0,19)
  const helpers = parts.brain.map((_,brain)=>({...bareBuild(0),brain}))
  const near = [...helpers,bareBuild(0)].sort((a,b)=>ability(a,'brain')-ability(b,'brain'))
  const bonuses = near.map(b=>openingFactor(b,rival))
  assert.equal(bonuses[0],1)
  assert.ok(bonuses.some(n=>n>1 && n<3.9))
  assert.equal(bonuses.at(-1),3.9)
  assert.ok(bonuses.every((n,i)=>!i || n>=bonuses[i-1]))
})

test('tactic fit changes live tempo and impacts using identical parts and purse', () => {
  const b = {...bareBuild(3),shell:4,weapon:1,cell:2}
  const rival = cupRound({draw:4},0)
  const fit = mode => createMatch({...b,mode},rival.build,roundSeed(0,4)).robots[0]
  const good=fit(2), hard=fit(3)
  assert.equal(fitLabel(good.styleFit),'Good fit')
  assert.equal(fitLabel(hard.styleFit),'Hard fit')
  assert.ok(good.s.tempo>hard.s.tempo && good.contactPower>hard.contactPower)
  assert.deepEqual(fightProfile(good.build),fightProfile(hard.build))
  assert.notEqual(roundSeed(0,4),roundSeed(0,10))
  assert.equal(roundSeed(0,4,18),roundSeed(0,10,18))
})

test('the archived full-health hammer KO now needs at least six damaging exchanges in a final', async () => {
  const {step} = await import('../js/match.js')
  const build = {brain:3,motor:2,cell:2,shell:3,lens:3,weapon:9,chassis:0,mode:0}
  const draw = 1138
  for (const rules of [19,20]) {
    const rival = cupRound({draw},3,rules)
    const match = createMatch(build,rival.build,roundSeed(3,draw,rules),rules)
    const exchanges = [0,0]
    while (match.winner === null) {
      const before = match.robots.map(r => r.hp)
      step(match)
      for (const [i,robot] of match.robots.entries()) {
        const loss = before[i] - robot.hp
        if (loss > 0) exchanges[i]++
        if (rules === 20) assert.ok(loss <= robot.s.hp * .18 + 1e-10)
      }
    }
    if (rules === 19) {
      assert.deepEqual(exchanges,[0,1])
      assert.equal(match.tick,27)
      assert.equal(match.winner,0)
    } else {
      assert.ok(match.tick > 27)
      for (const [i,robot] of match.robots.entries()) if (robot.hp === 0) assert.ok(exchanges[i] >= 6)
    }
  }
})

test('simultaneous contacts in either direction share the championship damage ceiling', async () => {
  const {step} = await import('../js/match.js')
  const rival = cupRound({draw:1081},3)
  const m = createMatch({...bareBuild(0),weapon:11,mode:0},rival.build,7)
  for (const [side,bot] of m.robots.entries()) {
    bot.contactPower = 1000
    const target = m.robots[1-side]
    for (let n=0;n<4;n++) m.beams.push({id:10*side+n,side,aimed:true,end:0,
      x:bot.x,z:bot.z,tx:target.x,tz:target.z,height:.8})
  }
  step(m)
  for (const [side,bot] of m.robots.entries()) {
    const limit = bot.s.hp * .18
    assert.ok(Math.abs(bot.s.hp - bot.hp - limit) < 1e-8)
    const contacts = m.events.filter(e => e.side !== side && e.damage !== undefined)
    assert.equal(contacts.length,4)
    assert.ok(Math.abs(contacts.reduce((n,e) => n+e.damage,0)-limit) < 1e-8)
  }
})

test('missing every stat goal with a Hard fit cannot advance even at an untouched bell', async () => {
  const {step,TIME_LIMIT,STEP} = await import('../js/match.js')
  const {fightReadiness,nextScoutGoal} = await import('../js/counterplay.js')
  const rival = cupRound({draw:1},0)
  const bot = {...bareBuild(3),mode:3}
  const match = createMatch(bot,rival.build,42)
  assert.ok(fightReadiness(bot,match.plan).armorHolds)
  assert.ok(Number.isFinite(nextScoutGoal(bot,rival,match.plan).extra))
  assert.ok(!createMatch({...bot,mode:2},rival.build,42).robots[1].armorHolds)
  let stopped = false
  while (match.winner === null) {
    step(match)
    stopped ||= match.events.some(e => e.armorStop)
    assert.equal(match.robots[1].hp,match.robots[1].s.hp)
  }
  assert.ok(stopped)
  assert.equal(match.winner,1)
  const bell = createMatch(bot,rival.build,42)
  bell.tick = Math.round(TIME_LIMIT/STEP)-1
  step(bell)
  assert.equal(bell.winner,1)
})
