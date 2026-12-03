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

test('the first weak spot ramps up on either side of its published goal', () => {
  const rival = cupRound({draw:4},0)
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
