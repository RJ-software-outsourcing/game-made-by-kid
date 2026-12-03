import { ability, weaponRange, slots, partGain, framePercent, scoutTarget } from './catalog.js'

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
