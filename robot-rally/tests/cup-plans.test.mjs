import test from 'node:test'
import assert from 'node:assert/strict'
import { ability, bareBuild, cupRound, frames, parts, scoutPlan, slots, validBuild } from '../js/catalog.js'
import { createMatch, roundSeed, step } from '../js/match.js'
import { roundDebrief, attemptSummary } from '../js/coach.js'
import { newCupDraw } from '../js/cup-draw.js'
import { readCup } from '../js/progress.js'
import { recordedHighlight } from '../js/replay.js'

test('all 24 opponent kits have the promised strengths, openings and affordable goals', () => {
  for (const [i,frame] of frames.entries()) {
    const body = bareBuild(i)
    const scores = slots.map(s => ability(body,s.id))
    assert.equal(ability(body,frame.strong), Math.max(...scores))
    assert.equal(ability(body,frame.weak), Math.min(...scores))
  }
  const openingGoals = new Set(frames.flatMap((_,i)=>cupRound({draw:1+i},0).weak))
  assert.deepEqual([...openingGoals].sort(),slots.map(s=>s.id).sort())
  for (let stage=0; stage<4; stage++) for (let variant=0; variant<6; variant++) {
    const r = cupRound({draw:1 + variant * 6 ** stage},stage)
    assert.ok(validBuild(r.build,r.budget))
    assert.equal(r.strong.length,[1,2,3,3][stage])
    assert.equal(r.weak.length,[3,3,2,1][stage])
    assert.ok(r.strong.every(id => ability(r.build,id)>=65))
    assert.ok(r.weak.every(id => ability(r.build,id)<=42))
    // Look for a plan-fitting build inside the real wallet, starting with
    // stock parts. Only pay for shelves that actually help meet a target.
    const feasible = frames.some((_,chassis) => {
      const build = bareBuild(chassis)
      if (r.style.ability === 'flight') build.weapon = 2
      const scores = [...r.weak,...r.strong].map(id => {
        const goal = r.weak.includes(id) ? Math.max(56,ability(r.build,id)+12) : ability(r.build,id)-10
        const options = [-1,...parts[id].keys()].filter(tier =>
          (id !== 'weapon' || r.style.ability !== 'flight' || tier % 4 >= 2) && ability({...build,[id]:tier},id) >= goal)
        options.sort((x,y) => (parts[id][x]?.price || 0)-(parts[id][y]?.price || 0))
        return {id,tier:options[0],price:parts[id][options[0]]?.price || 0}
      }).filter(o => o.tier !== undefined).sort((a,b)=>a.price-b.price)
      const plan = scoutPlan(build,r,stage)
      for (const [ids,need] of [[r.weak,plan.need],[r.strong,plan.cover]])
        for (const {id,tier} of scores.filter(o=>ids.includes(o.id)).slice(0,need)) build[id] = tier
      return validBuild(build,r.budget) && scoutPlan(build,r,stage).ready
    })
    assert.ok(feasible,'Unreachable plan in round '+stage+', kit '+variant)
  }
})

test('reload preserves all four opponents and a fresh cup changes every encounter', () => {
  const disk = new Map()
  const storage = {getItem:key=>disk.get(key),setItem:(k,v)=>disk.set(k,v)}
  const cup = readCup(storage)
  assert.ok(cup.draw >= 1 && cup.draw <= 1296)
  assert.equal(readCup(storage).draw,cup.draw)
  const again = {...cup,draw:newCupDraw(cup.draw)}
  for (let stage=0; stage<4; stage++)
    assert.notEqual(cupRound(cup,stage).build.chassis,cupRound(again,stage).build.chassis)
})

test('a named drawn rival replays its scored plan and debrief from the same hits', () => {
  const draw=4, stage=0, rival=cupRound({draw},stage)
  const build={...bareBuild(0),mode:1,weapon:1,cell:1,motor:1,brain:2}
  const m=createMatch(build,rival.build,roundSeed(stage,draw))
  assert.equal(m.plan.ready,true)
  while(m.winner === null) step(m)
  assert.ok(m.robots[0].planDamage>0)
  const [me] = m.robots
  const record=m.winner===0 ? {build,rules:m.rules,draw,tick:m.tick,hits:me.hits,blocks:me.blocks,flanks:me.flanks}
    : attemptSummary(m,stage,draw)
  assert.deepEqual(recordedHighlight(record,stage).final.robots,m.robots)
  const report=roundDebrief(m,['Rivet','Buckler'])
  assert.match(report,/Rivet/)
  assert.match(report,/Buckler/)
  assert.match(report,/Try .+ to raise your /)
  assert.doesNotMatch(report,/damage|saved.*health|health.*hit/i)
})

test('the result names a winning strength and the separate rating the child can improve', () => {
  const build = {chassis:3, brain:2, motor:1, cell:2, shell:2, lens:0, weapon:3, mode:2}
  const rival = cupRound({draw:25},1)
  const match = createMatch(build,rival.build,roundSeed(1,25))
  while (match.winner === null) step(match)
  const report = roundDebrief(match,['Knuckle','Whirl'])
  assert.match(report,/Knuckle had better Aim than Whirl \(41 to 29\)/)
  assert.match(report,/Knuckle had lower Speed than Whirl \(39 to 68\)/)
  assert.match(report,/Try a faster drive to raise your Speed/)
})

test('a winner with equal ratings gets credit for its actual play', () => {
  const build = bareBuild(0)
  const match = createMatch(build,build,roundSeed(0))
  match.winner = 1
  match.robots[1].cleanHits = 2
  const report = roundDebrief(match,['Blue','Iron'])
  assert.match(report,/Iron landed more clean hits/)
  assert.doesNotMatch(report,/had better|had lower/)
})
