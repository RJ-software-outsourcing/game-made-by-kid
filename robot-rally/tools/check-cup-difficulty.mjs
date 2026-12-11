// Compare the same legal purchases, opponents and cup draws across rulesets.
// Random kits spend the entire purse. All four tactics face the same fight.
import assert from 'node:assert/strict'
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads'
import { frames, modes, slots, parts, rounds, weaponRange, cupRound } from '../js/catalog.js'
import { tacticFit, fitLabel } from '../js/counterplay.js'
import { createMatch, MATCH_RULES, roundSeed, step } from '../js/match.js'

const options = workerData?.options ?? Object.fromEntries(process.argv.slice(2).map(arg => arg.replace(/^--/,'').split('=')))
const samples = Number(options.samples ?? 48), seed = Number(options.seed ?? 74113)
const rules = Number(options.rules ?? MATCH_RULES)
const verify = process.argv.includes('--verify')

function kitsByPurse(requireWeapon = true) {
  const bins = new Map(rounds.map(r => [r.budget, []]))
  const kit = {}
  function visit(index, spent) {
    if (index === slots.length) {
      bins.get(spent)?.push({...kit})
      return
    }
    const id = slots[index].id
    for (let i = requireWeapon && id === 'weapon' ? 0 : -1; i < parts[id].length; i++) {
      const next = spent + (parts[id][i]?.price ?? 0)
      if (next > rounds.at(-1).budget) continue
      kit[id] = i
      visit(index + 1, next)
    }
  }
  visit(0, 0)
  return bins
}

function experiment(variant) {
  const bins = kitsByPurse()
  let random = (seed + variant * 83491) >>> 0
  function pick(n) {
    random = (Math.imul(random,1664525) + 1013904223) >>> 0
    return Math.floor(n * random / 4294967296)
  }
  return rounds.map(({budget}, stage) => {
    const place = 6 ** stage
    const rival = cupRound({draw:1 + variant * place},stage,rules)
    const kits = bins.get(budget).filter(b => rival.style.ability !== 'flight' || weaponRange(b.weapon) === 'long')
    const groups = {}
    let maxLoss = 0, fullHealthKOs = 0, fastestKO = Infinity
    let worstHit = null
    function record(key, won) {
      const cell = groups[key] ??= {played:0, wins:0}
      cell.played++
      cell.wins += Number(won)
    }
    for (const chassis of frames.keys()) for (let n = 0; n < samples; n++) {
      const kit = {...kits[pick(kits.length)], chassis}
      const rest = pick(216)
      const draw = 1 + rest % place + variant * place + Math.floor(rest / place) * place * 6
      const fightSeed = roundSeed(stage,draw,rules)
      const fits = modes.map((_,i) => tacticFit(kit,i))
      const best = fits.indexOf(Math.max(...fits))
      for (const mode of modes.keys()) {
        const build = {...kit,mode}
        const m = createMatch(build,rival.build,fightSeed,rules)
        const plan = m.plan
        const fit = fitLabel(fits[mode])
        const noGoal = !plan.leads.length && !(plan.cover && plan.covered.length)
        while (m.winner === null) {
          const [p,q] = m.robots, before = [p.hp,q.hp]
          step(m)
          for (const [side,bot] of m.robots.entries()) {
            const loss = (before[side] - bot.hp) / bot.s.hp
            if (loss > maxLoss) {
              maxLoss = loss
              worstHit = {build,variant,draw,side,tick:m.tick}
            }
            if (before[side] === bot.s.hp && bot.hp === 0) fullHealthKOs++
          }
        }
        if (m.robots.some(b => b.hp <= 0)) fastestKO = Math.min(fastestKO,m.time)
        const won = m.winner === 0
        record('all',won)
        if (mode === best) record('bestStyleBlindKit',won)
        const group = plan.ready && fit === 'Good fit' ? 'readyGood'
          : noGoal && fit === 'Hard fit' ? 'noGoalsHard' : 'partial'
        record(group,won)
        if (plan.ready && fit === 'OK fit') record('readyOK',won)
        if (plan.ready && fit === 'Hard fit') record('readyHard',won)
        if (!plan.ready && fit === 'Good fit') record('incompleteGood',won)
      }
    }
    return {groups,maxLoss,fullHealthKOs,fastestKO,worstHit}
  })
}

// Search for a single 205-coin garage that clears every champion, including
// stock weapons. Play all six opponents, even after the first loss.
function championshipSweep(chassis) {
  const stage = 3, kits = kitsByPurse(false).get(rounds[stage].budget)
  const winsAgainst = Array(7).fill(0)
  const contenders = []
  function wins(build,variant,index) {
    const draw = 1 + 216*variant + (seed + index*37) % 216
    const rival = cupRound({draw},stage,rules)
    const match = createMatch(build,rival.build,roundSeed(stage,draw,rules),rules)
    while (match.winner === null) step(match)
    return match.winner === 0
  }
  for (const kit of kits) for (const mode of modes.keys()) {
    const build = {...kit,chassis,mode}
    const victories = frames.filter((_,v) => wins(build,v,0)).length
    winsAgainst[victories]++
    if (victories >= 5) {
      const byRival = frames.map((_,variant) => {
        let count = 0
        for (let i=0;i<216;i++) count += Number(wins(build,variant,i))
        return count
      })
      contenders.push({build,byRival})
    }
  }
  return {winsAgainst,contenders}
}

if (!isMainThread) {
  parentPort.postMessage(Object.hasOwn(options,'finals') ? championshipSweep(workerData.variant) : experiment(workerData.variant))
} else {
  assert.ok(Number.isSafeInteger(samples) && samples > 0 && Number.isInteger(seed))
  const panels = await Promise.all(frames.map((_,variant) => new Promise((resolve,reject) => {
    const worker = new Worker(new URL(import.meta.url),{workerData:{variant,options}})
    worker.once('message',resolve).once('error',reject).once('exit',code => {if(code) reject(Error('worker '+code))})
  })))
  if (Object.hasOwn(options,'finals')) {
    const winsAgainst = Array.from({length:7},(_,n) => panels.reduce((sum,p) => sum+p.winsAgainst[n],0))
    const contenders = panels.flatMap(p => p.contenders)
    console.log(JSON.stringify({rules,seed,builds:winsAgainst.reduce((n,v) => n+v,0),winsAgainst,contenders}))
    if (verify) assert.ok(contenders.every(c => Math.min(...c.byRival)/216 < .60),
      'Every five- or six-win finalist should face a real counter across all draws')
  } else {
    const totals = rounds.map((_,stage) => {
      const rivalRows = panels.map(p => p[stage])
      const groups = {}
      for (const row of rivalRows) for (const [key,cell] of Object.entries(row.groups)) {
        const total = groups[key] ??= {played:0,wins:0}
        total.played += cell.played
        total.wins += cell.wins
      }
      const peak = rivalRows.reduce((a,b) => a.maxLoss > b.maxLoss ? a : b)
      return {groups, maxLoss:peak.maxLoss, worstHit:peak.worstHit,
        fullHealthKOs:rivalRows.reduce((n,r) => n + r.fullHealthKOs,0),
        fastestKO:Math.min(...rivalRows.map(r => r.fastestKO)),
        preparedByRival:rivalRows.map(r => r.groups.readyGood ?? {played:0,wins:0})}
    })
    console.log(JSON.stringify({rules,samples,seed,totals},null,2))
    if (verify) {
      assert.ok(samples >= 48)
      for (const [stage,row] of totals.entries()) {
        const rate = cell => cell.wins / cell.played
        assert.ok(rate(row.groups.readyGood) >= .65)
        assert.ok(rate(row.groups.partial) <= .40)
        assert.ok(rate(row.groups.readyGood) - rate(row.groups.partial) >= .35)
        assert.ok(row.groups.noGoalsHard?.played > 0, 'No fully mismatched builds sampled')
        assert.equal(row.groups.noGoalsHard.wins,0)
        assert.ok(row.preparedByRival.every(c => c.played >= 10 && rate(c) >= .50))
        assert.equal(row.fullHealthKOs,0)
        if (stage === 3) assert.ok(row.maxLoss <= .18 + 1e-10)
      }
    }
  }
}
