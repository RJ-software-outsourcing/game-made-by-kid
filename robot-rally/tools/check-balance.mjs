// Sample the same number of legal builds for each chassis and fighting style.
// A fixed seed makes changes to difficulty reproducible across releases.
import assert from 'node:assert/strict'
import { bareBuild, cost, frames, modes, ability, cupRound, partGain, weaponRange, parts, rounds, slots } from '../js/catalog.js'
import { tacticFit } from '../js/counterplay.js'
import { createMatch, step, roundSeed, ENDURANCE_RULES, PIT_RULES, MATCH_RULES, fightPace } from '../js/match.js'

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
function samples(chassis, mode, round) {
  const budget = round.budget
  const builds = new Map()
  while (builds.size < 60) {
    const build = { ...bareBuild(chassis), mode }
    for (const { id } of slots) build[id] = pick(parts[id].length + 1) - 1
    const price = cost(build)
    if (price > budget || price < budget * .74) continue
    if (round.style.ability === 'flight' && weaponRange(build.weapon) !== 'long') continue
    builds.set(slots.map(({ id }) => build[id]).join(','), build)
  }
  return builds.values()
}
const heats = rounds.map((_,stage) => frames.map((__,variant) => cupRound({ draw:1 + variant * 6 ** stage },stage)))
function wins(build, stage, variant, draw = 0) {
  const match = createMatch(build, heats[stage][variant].build, roundSeed(stage,draw))
  while (match.winner === null) step(match)
  return match.winner === 0
}

const reports = [], opening = []
for (const [stage, round] of rounds.entries()) {
  const byStyle = modes.map(() => 0), byBody = frames.map(() => 0)
  let total = 0, won = 0
  for (const chassis of frames.keys()) for (const mode of modes.keys()) {
    for (const build of samples(chassis, mode, heats[stage][0])) {
      if (!stage) opening.push(build)
      total++
      if (wins(build, stage, total % 6)) {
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
const sweepBuilds = opening.filter(build => rounds.every((_,stage) =>
  heats[stage].every((_,variant) => wins(build,stage,variant))))
const sweeps = sweepBuilds.length
console.log(sweeps + ' of ' + opening.length + ' sampled opening-budget builds beat all 24 possible rivals without a refit.')

// Challenge even the apparent all-round winners with sixteen other cups per
// opponent. Preserve the digit that selects this rival and vary the other three.
const unbeaten = sweepBuilds.filter(build => rounds.every((_,stage) => {
  const place = 6 ** stage
  return heats[stage].every((_,variant) => Array.from({length:16},(_,n) => {
    const other = (n*13 + 7) % 216
    return 1 + other%place + variant*place + Math.floor(other/place)*place*6
  }).every(draw => wins(build,stage,variant,draw)))
}))
console.log(unbeaten.length + ' still sweep all opponents under sixteen additional cup draws per opponent.')

// Exhaust every reachable draw for any survivor. Count its worst matchup
// separately so one rare loss is not mistaken for a difficult counter.
for (const build of unbeaten) {
  let minimum = { wins:217 }
  for (let stage=0;stage<4;stage++) for (let variant=0;variant<6;variant++) {
    const place=6**stage
    let won=0
    for (let other=0;other<216;other++) {
      const draw=1+other%place+variant*place+Math.floor(other/place)*place*6
      won+=Number(wins(build,stage,variant,draw))
    }
    if (won<minimum.wins) minimum={stage:stage+1,variant,wins:won}
  }
  console.log('Survivor on all 1296 draws:', JSON.stringify({build,weakest:minimum,boutsPerRival:216}))
}

// Replay all 216 real draws against the champion that the 205-coin hammer
// knocked out on its very first impact in rule 19. Only two parts change.
const hammer = {chassis:0,mode:0,brain:3,motor:2,cell:2,shell:3,lens:3,weapon:9}
const refit = {...hammer,brain:2,lens:0}
const scorpionWins = [hammer,refit].map(build =>
  Array.from({length:216},(_,i) => wins(build,3,5,1081+i)).filter(Boolean).length)
console.log('Player wins against Solar Scorpion in 216 draws:', JSON.stringify([
  {purse:cost(hammer),wins:scorpionWins[0]}, {purse:cost(refit),wins:scorpionWins[1]}]))
assert.equal(cost(hammer),205)
assert.ok(cost(refit)<cost(hammer) && scorpionWins[0]<=65 && scorpionWins[1]>=150,
  'A cheaper refit that meets the second strong-stat goal should outperform the old one-shot build')

// Group by the six ratings a child sees on the radar. A specialist has
// one clear peak; a balanced build keeps its six spokes within 24 points.
function profile(build) {
  const row = slots.map(({id,stat}) => [stat,ability(build,id)]).sort((a,b) => b[1]-a[1])
  if (row[0][1] - row.at(-1)[1] <= 24) return 'Balanced'
  return row[0][1] - row[1][1] >= 12 ? row[0][0] : null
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
const profiles = [...slots.map(s => s.stat), 'Balanced']
const byProfile = Object.fromEntries(profiles.map(name => [name, {}]))
const seenWins = new Map(profiles.map(name => [name, []]))
seed = 812
for (const [stage, round] of rounds.entries()) {
  const flyingHeat = heats[stage].every(rival => rival.style.ability === 'flight')
  const buckets = new Map(profiles.map(name => [name, new Map()]))
  while ([...buckets.values()].some(group => group.size < 48)) {
    const b = { ...bareBuild(pick(6)), mode: pick(4) }
    for (const { id } of slots) b[id] = pick(parts[id].length + 1) - 1
    if (cost(b) > round.budget || cost(b) < round.budget - 12) continue
    // The garage requires a ranged weapon before a flying heat.
    if (flyingHeat && weaponRange(b.weapon) !== 'long') continue
    // Probe each radar specialty with a style its body handles well. The
    // full-budget paired panel measures the penalty for choosing a poor one.
    b.mode = modes.reduce((best,_,i) => tacticFit(b,i)>tacticFit(b,best) ? i : best,0)
    const bucket = buckets.get(profile(b))
    if (bucket && bucket.size < 48) bucket.set(JSON.stringify(b), b)
  }
  for (const [name, bucket] of buckets) {
    let won = 0
    let variant = 0
    for (const build of bucket.values()) {
      const rival = heats[stage][variant++ % 6]
      const count = [0, 17, 48].filter(offset => play(build, rival.build, roundSeed(stage) + offset).won).length
      won += count
      if (count === 3) seenWins.get(name).push([stage, build])
    }
    byProfile[name][round.stage] = won
    assert.ok(won > 0, name + ' should have a winning matchup in ' + round.stage)
  }
}
console.log('Wins in 144 bouts per cell (48 distinct builds, three seeds, within 12 coins of the cap, ranged weapon against flyers)')
console.table(byProfile)
assert.ok(sweeps < opening.length * .05, 'Too many first-round builds sweep the cup without a refit')
for (const [profileName, examples] of seenWins) {
  assert.ok(examples.length, profileName + ' needs a build that wins on all three seeds')
  assert.ok(Object.values(byProfile[profileName]).some(w => w < 144),profileName + ' should meet a counter')
}

// Isolate the rule change. Both versions get identical, historically available
// equipment, the same opponent and the same seed. Count completed swaps on either side.
const endurance = [ENDURANCE_RULES, PIT_RULES, MATCH_RULES].map(rules => ({ rules, bouts: 0, watchSeconds: 0, completed: 0, withSwap: 0 }))
for (const [stage, round] of rounds.entries()) for (let i = 0; i < 60; i++) {
  const b = { ...bareBuild(pick(6)), mode: pick(4) }
  for (const { id } of slots) b[id] = pick(id === 'weapon' ? 9 : 5) - 1
  if (cost(b) > round.budget) { i--; continue }
  for (const sample of endurance) {
    // Compare archived endurance on the original fixture and check modern
    // pit stops in an actual drawn cup, with its real fight modifiers.
    const rival = sample.rules === MATCH_RULES ? heats[stage][i % 6].build : round.build
    const fight = play(b, rival, roundSeed(stage) + i, sample.rules)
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
const current = endurance[2]
assert.ok(current.withSwap >= .9 * current.bouts && current.completed >= current.bouts * 3)
assert.ok(current.watchSeconds > endurance[0].watchSeconds)
