import { ability, weaponRange, parts, slots, partGain, framePercent, scoutTarget } from './catalog.js'

const clamp = (n, low, high) => Math.min(high, Math.max(low, n))

// Rows follow the garage chassis order. Columns are Rush, Circle, Guard and Zigzag.
const handling = [
  [1,   -.55,  .35, -.75], // Rivet
  [.20, 1,   -1,     .65], // Rover
  [-.80, 1,   .35,  -.60], // Rotor
  [.30, -.75, 1,   -1   ], // Knuckle
  [.35, -.15, -.85, 1   ], // Strider
  [-.75, .50, -.15, 1   ]  // Comet
]

export function tacticFit(build, mode = build.mode ?? 0) {
  const ranged = weaponRange(build.weapon) === 'long'
  const equipment = [
    (ranged ? -.65 : .55) + (ability(build, 'weapon') - 55) / 65,
    (ranged ? .7 : -.65) + (ability(build, 'motor') + ability(build, 'lens') - 100) / 130,
    (ability(build, 'shell') - 46) / 30,
    (ability(build, 'brain') + ability(build, 'cell') - 95) / 62
  ]
  const body = handling[build.chassis ?? 0][mode]
  return clamp(.78 * body + .22 * clamp(equipment[mode], -1, 1), -1, 1)
}

export const fitLabel = score => score >= .36 ? 'Good fit' : score <= -.30 ? 'Hard fit' : 'OK fit'
export const tacticTempo = fit => 1 + .18 * fit

export function fightProfile(build) {
  const weight = (a, b) => Math.max(5, ability(build, a) + ability(build, b) - 50)
  const power = weight('weapon', 'brain')
  const chase = weight('motor', 'lens')
  const shield = weight('shell', 'cell')
  const total = power + chase + shield
  return [power / total, chase / total, shield / total]
}

export function profileHint(build) {
  const weights = fightProfile(build)
  const [first, second] = [0, 1, 2].sort((a, b) => weights[b] - weights[a])
  if (weights[first] - weights[second] < .08) return 'Mixed build. Look for a low stat.'
  return ['Big hitter. Try a tough shield.', 'Fast chaser. Try big hits.',
    'Tough shield. Try speed and aim.'][first]
}

// Reversing the fighters reverses the edge. A mixture of profiles interpolates
// their three matchup edges against a fixed opponent.
export function counterEdge([power, chase, shield], [otherPower, otherChase, otherShield]) {
  return 2.2 * (power * otherChase - chase * otherPower) +
    .77 * (chase * otherShield - shield * otherChase) +
    2.35 * (shield * otherPower - power * otherShield)
}

export function openingFactor(build, opponent) {
  const margin = Math.max(...opponent.weak.map(id => ability(build, id) - scoutTarget(opponent, id, true)))
  return 1 + 2.90 * clamp((margin + 8) / 15, 0, 1)
}

// Carry chassis efficiency into the impact of a fitted build. The stock
// allowance keeps a single cheap part from determining the whole multiplier.
function equipmentEfficiency(build) {
  let gains = 0, extra = 0
  for (const { id } of slots) {
    const gain = partGain(id, build[id])
    gains += gain
    extra += gain * (framePercent(id, build.chassis) / 100 - 1)
  }
  return extra / (30 + gains)
}

export function prepareCounterplay(robots, opponent, plan) {
  const edge = counterEdge(fightProfile(robots[0].build), fightProfile(robots[1].build))
  for (const [side, bot] of robots.entries()) {
    const boss = side === 1 && opponent
    const fit = boss ? 0 : tacticFit(bot.build)
    const efficiency = boss ? 0 : equipmentEfficiency(bot.build)
    const advantage = side === 0 ? edge : -edge
    bot.styleFit = fit
    bot.contactPower = Math.exp((fit < 0 ? 1.95 : .52) * fit + 6 * efficiency + advantage)
    bot.s.tempo *= tacticTempo(fit)
  }

  // In the last two rounds the rival can exploit a gap in its strong stats,
  // just as the challenger can exploit its weak ones. The next uncovered
  // target sets the size of the opening, so each rating point closes it.
  if (plan?.cover && plan.covered.length < plan.cover) {
    const gaps = opponent.strong.map(id =>
      scoutTarget(opponent,id,false) - ability(robots[0].build,id)).sort((a,b) => a-b)
    const gap = gaps[plan.cover-1]
    robots[1].contactPower *= 1 + 1.8 * clamp(gap / 12, 0, 1)
  }

  // A champion's anchored ranged gun takes longer to cycle between shots.
  if (opponent?.build.scoutStage === 3 && opponent.style.ability === 'lock' &&
      weaponRange(opponent.build.weapon) === 'long') {
    robots[1].s.tool.delay *= 1.7
    robots[1].contactPower *= .70
  }
  if (opponent?.build.scoutStage === 0) return openingFactor(robots[0].build, opponent)
  return plan?.ready ? 2.60 : 1
}

export function fightReadiness(build, plan) {
  const fit = tacticFit(build)
  const style = fitLabel(fit)
  const goals = Math.min(plan.need,plan.leads.length) + Math.min(plan.cover,plan.covered.length)
  return {fit,style,goals,armorHolds:goals === 0 && style === 'Hard fit',
    ready:plan.ready && style === 'Good fit'}
}

// Point the child to an unfinished goal their current body can actually reach.
export function nextScoutGoal(build, opponent, plan) {
  if (!plan || plan.needsRange) return null
  const candidates = []
  for (const [ids, met, count, low] of [[opponent.weak,plan.leads,plan.need,true],
    [opponent.strong,plan.covered,plan.cover,false]]) {
    if (met.length >= count) continue
    for (const id of ids.filter(id => !met.includes(id))) {
      const target = scoutTarget(opponent,id,low)
      const price = Math.min(...parts[id].flatMap((part,i) => {
        if (id === 'weapon' && opponent.style.ability === 'flight' && weaponRange(i) !== 'long') return []
        return ability({...build,[id]:i},id) >= target ? [part.price] : []
      }))
      candidates.push({id,target,stat:slots.find(slot => slot.id === id).stat,
        extra:price - (parts[id][build[id]]?.price ?? 0)})
    }
  }
  return candidates.sort((a,b) => a.extra - b.extra)[0]
}

// Cup bouts reward two independent choices: an opening in this rival's armor
// and a style the selected body can handle. Keep specialty and equipment edges
// bounded before combining them with either choice.
export function prepareCupFight(robots, opponent, plan) {
  const [player, rival] = robots
  const {fit,goals,armorHolds,ready} = fightReadiness(player.build,plan)
  rival.armorHolds = armorHolds
  player.styleFit = fit
  rival.styleFit = 0
  player.s.tempo *= tacticTempo(fit)
  const edge = counterEdge(fightProfile(player.build),fightProfile(rival.build))
  const buildEdge = clamp(.40 * edge + 1.1 * equipmentEfficiency(player.build), -.42, .42)
  const missing = plan.need + plan.cover - goals
  const stage = opponent.build.scoutStage
  const styleEdge = -.60 + 1.15 * fit + .30 * clamp((fit-.20)/.30,0,1)
  // Credit a near miss on the cheapest outstanding goals. Extra leads in
  // one category cannot pay for missing protection in the other.
  function shortfall(ids, count, low) {
    return ids.map(id => clamp((scoutTarget(opponent,id,low) - ability(player.build,id))/12,0,1))
      .sort((a,b) => a-b).slice(0,count).reduce((sum,gap) => sum+gap,0)
  }
  const gap = shortfall(opponent.weak,plan.need,true) + shortfall(opponent.strong,plan.cover,false)
  // A diving flyer commits to its short-range attack. A locked long-range
  // turret needs extra time to cycle, especially after a two-tap burst.
  const dive = rival.special === 'flight' && weaponRange(rival.build.weapon) === 'close'
  const experience = [.48,.88,.53,.70][stage] + (dive ? .30 : 0)
  if (rival.special === 'lock' && weaponRange(rival.build.weapon) === 'long') {
    rival.s.tool.delay *= rival.mode === 3 ? 1.48 : 1.27
  }
  // The champion punishes even one uncovered target; near the goal there is
  // still room to win on reach, tracking and battery life.
  const crownGap = stage === 3 && missing > 0 ? .65 : 0
  const pressure = buildEdge + styleEdge - experience - .30 * missing - .75 * gap - crownGap
  player.contactPower = Math.exp(.66 * pressure)
  rival.contactPower = Math.exp(-.50 * pressure)
  // Hitting a scouted opening cleanly also helps a lighter weapon. A fixed
  // amount of penetrating power avoids multiplying a heavy hammer again.
  if (ready && stage > 0) return 1.28 + .36 / player.s.tool.power
  return plan.ready ? 1.28 : 1
}
