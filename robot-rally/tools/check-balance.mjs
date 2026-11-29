// Sample the same number of legal builds for each chassis and fighting style.
// A fixed seed makes changes to difficulty reproducible across releases.
import assert from 'node:assert/strict'
import { bareBuild, cost, frames, modes, partGain, weaponRange, parts, rounds, slots } from '../js/catalog.js'
import { createMatch, step, roundSeed, ENDURANCE_RULES, MATCH_RULES, fightPace } from '../js/match.js'

let seed = 3619
function pick(n) {
  seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
  return Math.floor(seed / 4294967296 * n)
}
for (const { id } of slots) {
  for (const [i, item] of parts[id].entries()) {
    if (id !== 'weapon') assert.equal(partGain(id,i), item.price)
    for (const [j, other] of parts[id].entries())
      if ((id !== 'weapon' || weaponRange(i) === weaponRange(j)) && item.price < other.price)
        assert.ok(partGain(id,i) < partGain(id,j))
  }
}
function samples(chassis, mode, budget) {
  const builds = new Map()
  while (builds.size < 60) {
    const build = { ...bareBuild(chassis), mode }
    for (const { id } of slots) build[id] = pick(parts[id].length + 1) - 1
    const price = cost(build)
    if (price > budget || price < budget * .74) continue
    builds.set(slots.map(({ id }) => build[id]).join(','), build)
  }
  return builds.values()
}
function wins(build, stage) {
  const match = createMatch(build, rounds[stage].build, roundSeed(stage))
  while (match.winner === null) step(match)
  return match.winner === 0
}

const reports = [], opening = []
for (const [stage, round] of rounds.entries()) {
  const byStyle = modes.map(() => 0), byBody = frames.map(() => 0)
  let total = 0, won = 0
  for (const chassis of frames.keys()) for (const mode of modes.keys()) {
    for (const build of samples(chassis, mode, round.budget)) {
      if (!stage) opening.push(build)
      total++
      if (wins(build, stage)) {
        won++
        byStyle[mode]++
        byBody[chassis]++
      }
    }
  }
  reports.push({ round: round.stage, budget: round.budget, tested: total, wins: won,
    ...Object.fromEntries(modes.map((m, i) => [m.name, byStyle[i]])) })
  assert.ok(byBody.every(n => n > 0) && byStyle.every(n => n > 0), 'Each body and style needs a winning build in ' + round.stage)
}
console.table(reports)
const sweeps = opening.filter(build => rounds.every((_, stage) => wins(build, stage))).length
console.log(sweeps + ' of ' + opening.length + ' sampled opening-budget builds swept all four rounds.')

// Compare specialists at the same stage and in the same narrow price band.
// Only one of the four specialties may be high. A balanced entry fills all six
// sockets and stays below every specialty threshold. Body and tactic stay free.
function profile(build) {
  const high = [
    ['Speed', build.motor >= 3], ['Power', build.weapon >= 4 && weaponRange(build.weapon) === 'close'],
    ['Armor', build.shell >= 3], ['Battery', build.cell >= 3]
  ].filter(([, qualifies]) => qualifies)
  if (high.length === 1) return high[0][0]
  if (!high.length && slots.every(({ id }) => build[id] >= 0)) return 'Balanced'
  return null
}
function play(build, rival, fightSeed, rules) {
  const m = createMatch(build, rival, fightSeed, rules)
  let swaps = 0
  while (m.winner === null) {
    step(m)
    for (const e of m.events) if (e.kind === 'ready') swaps++
  }
  return { won: m.winner === 0, seconds: m.time, swaps }
}
const profiles = ['Speed', 'Power', 'Armor', 'Battery', 'Balanced']
const byProfile = Object.fromEntries(profiles.map(name => [name, {}]))
const seenWins = new Map(profiles.map(name => [name, []]))
seed = 812
for (const [stage, round] of rounds.entries()) {
  const buckets = new Map(profiles.map(name => [name, new Map()]))
  while ([...buckets.values()].some(group => group.size < 48)) {
    const b = { ...bareBuild(pick(6)), mode: pick(4) }
    for (const { id } of slots) b[id] = pick(parts[id].length + 1) - 1
    if (cost(b) > round.budget || cost(b) < round.budget - 12) continue
    const bucket = buckets.get(profile(b))
    if (bucket && bucket.size < 48) bucket.set(JSON.stringify(b), b)
  }
  for (const [name, bucket] of buckets) {
    let won = 0
    for (const build of bucket.values()) {
      const count = [0, 17, 48].filter(offset => play(build, round.build, roundSeed(stage) + offset).won).length
      won += count
      if (count === 3) seenWins.get(name).push([stage, build])
    }
    byProfile[name][round.rival] = won
    assert.ok(won > 0 && won < 144, name + ' should have winning and losing matchups against ' + round.rival)
  }
}
console.log('Wins in 144 bouts per cell (48 distinct builds, three seeds, within 12 coins of the round cap)')
console.table(byProfile)
assert.ok(sweeps < opening.length * .05, 'Too many first-round builds sweep the cup without a refit')
for (const [profileName, examples] of seenWins)
  assert.ok(examples.length, profileName + ' needs a build that wins on all three seeds')

// Isolate the rule change. Both versions get identical, historically available
// equipment, the same opponent and the same seed. Count completed swaps on either side.
const endurance = [ENDURANCE_RULES, MATCH_RULES].map(rules => ({ rules, bouts: 0, watchSeconds: 0, completed: 0, withSwap: 0 }))
for (const [stage, round] of rounds.entries()) for (let i = 0; i < 60; i++) {
  const b = { ...bareBuild(pick(6)), mode: pick(4) }
  for (const { id } of slots) b[id] = pick(id === 'weapon' ? 9 : 5) - 1
  if (cost(b) > round.budget) { i--; continue }
  for (const sample of endurance) {
    const fight = play(b, round.build, roundSeed(stage) + i, sample.rules)
    sample.bouts++
    sample.watchSeconds += fight.seconds / fightPace(sample.rules)
    sample.completed += fight.swaps
    sample.withSwap += Number(fight.swaps > 0)
  }
}
console.table(endurance.map(s => ({ rules: s.rules, bouts: s.bouts,
  watchSeconds: +(s.watchSeconds / s.bouts).toFixed(1), swapsPerFight: +(s.completed / s.bouts).toFixed(2),
  boutsWithSwap: s.withSwap })))
assert.ok(endurance[1].completed >= endurance[0].completed && endurance[1].watchSeconds > endurance[0].watchSeconds)
