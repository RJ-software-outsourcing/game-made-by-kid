import { walks } from './footprint.js'
import { rivalStyle } from './rival-styles.js'
import { rivalKits, copperRexOpening } from './cup-draw.js'
export const modes = [
  { name: 'Rush in', fit: 'Close range', icon: 'rush', line: 'Dash up close.', good: 'Hits hard', weak: 'No shield' },
  { name: 'Circle', fit: 'Long range', icon: 'rotate', line: 'Circle around the rival.', good: 'Hard to hit', weak: 'No shield' },
  { name: 'Guard', fit: 'Heavy armor', icon: 'shield', line: 'Face the rival and block.', good: 'Hits back up close', weak: 'Moves slowly' },
  { name: 'Zigzag', fit: 'All-rounder', icon: 'zigzag', line: 'Dodge to the side.', good: 'Hits twice', weak: 'Lighter hits' }
]

export const slots = [
  { id: 'brain', name: 'Hit timer', short: 'Timer', icon: 'chip', stat: 'Quick hits', base: 44 },
  { id: 'motor', name: 'Drive wheels', short: 'Wheels', icon: 'wheel', stat: 'Speed', base: 44 },
  { id: 'cell', name: 'Battery', short: 'Battery', icon: 'battery', stat: 'Battery', base: 40 },
  { id: 'shell', name: 'Armor plates', short: 'Armor', icon: 'shield', stat: 'Armor', base: 39 },
  { id: 'lens', name: 'Sight', short: 'Sight', icon: 'scan', stat: 'Aim', base: 48 },
  { id: 'weapon', name: 'Weapons', short: 'Weapon', icon: 'weapon', stat: 'Hit strength', base: 43 }
]

// Part indices and prices stay stable across saved garages. Shelf gains are scaled by the chosen chassis.
// Reach, weight and angle describe how a part handles.
const part = (name, price, tag, description, properties = {}) => ({ name, price, tag, description, ...properties })
export const parts = {
  brain: [
    part('Tap Timer', 22, 'Quick', 'Your weapon gets ready sooner after each hit.'),
    part('Beat Timer', 31, 'Quicker', 'Shorter waits let you swing again sooner.'),
    part('Flash Timer', 35, 'Quickest', 'Get ready fast after each hit.'),
    part('Snap Timer', 32, 'Very quick', 'Wind up fast for your next hit.'),
    part('Drum Timer', 48, 'Rapid fire', 'Hit again in a flash. Fast hits use up your battery sooner.')
  ],
  motor: [
    part('Steel Wheels', 11, 'Steady', 'Roll a little faster on steel wheels.', { force: 13 }),
    part('Race Wheels', 22, 'Light', 'These light wheels help you chase a rival.', { force: 14 }),
    part('Grip Tracks', 29, 'Strong grip', 'Fast tracks grip the floor and push hard.', { force: 22 }),
    part('Twin Drive', 40, 'Fastest', 'Race across the ring on four fast wheels.', { force: 21 }),
    part('Sprint Drive', 48, 'Top speed', 'Catch a fast bot. Save coins for armor too.', { force: 18 })
  ],
  cell: [
    part('Spark Cell', 10, 'Small', 'A small pack gets you back in the fight.', { capacity: 32 }),
    part('Coil Cell', 20, 'Quick', 'Carry more charge before a corner stop.', { capacity: 37 }),
    part('Stack Cell', 27, 'Big tank', 'A big pack lasts longer between swaps.', { capacity: 65 }),
    part('Twin Cells', 39, 'Quickest', 'Go longer before you need a fresh pack.', { capacity: 74 }),
    part('Marathon Pack', 52, 'Long fight', 'Stay in the fight longer. Snap in a fresh pack fast.', { capacity: 92 })
  ],
  shell: [
    part('Steel Skin', 10, 'Light', 'A thin plate takes the sting out of a hit.', { mass: .93 }),
    part('Guard Plate', 22, 'Medium', 'A steel guard soaks up a harder hit.', { mass: 1 }),
    part('Iron Wall', 32, 'Heavy', 'Thick plates take big hits. Their weight slows you down.', { mass: 1.24 }),
    part('Alloy Shell', 43, 'Toughest', 'Strong, light plates help you keep moving.', { mass: .96 }),
    part('Fortress Plates', 53, 'Extra heavy', 'Take big hits. These thick plates slow you down.', { mass: 1.43 })
  ],
  lens: [
    part('Pin Sight', 9, 'Straight ahead', 'Spot a rival right in front of you.', { field: 92 }),
    part('Wide Sight', 19, 'Wide view', 'See a rival coming from the side.', { field: 118 }),
    part('Long Sight', 27, 'Narrow view', 'Aim well ahead. Watch out at the sides.', { field: 78 }),
    part('Twin Sight', 38, 'Sharpest', 'Two sights aim well and see wide.', { field: 110 })
  ],
  weapon: [
    part('Spring Glove', 10, 'Close range', 'A spring shoots a steel fist straight ahead.', { gain: 30, reach: 1.52, drain: 1, delay: .90 }),
    part('Forge Hammer', 18, 'Close range', 'Swing a heavy hammer across the rival.', { gain: 36, reach: 1.85, drain: 1.17, delay: 1.10 }),
    part('Rocket Pod', 26, 'Long range', 'Fire from far away and keep moving.', { gain: 11, reach: 3.75, drain: 1, delay: 1.10 }),
    part('Laser Cannon', 32, 'Long range', 'Mark a line, then fire a beam along it.', { gain: 16, reach: 3.50, drain: 1.1, delay: 1.14 }),
    part('Iron Knuckles', 22, 'Close range', 'A heavier spring fist punches through a small gap.', { gain: 40, reach: 1.62, drain: 1.12, delay: 1.03 }),
    part('Siege Maul', 28, 'Close range', 'A giant hammer hits hard. Its swing takes time.', { gain: 46, reach: 1.97, drain: 1.35, delay: 1.23 }),
    part('Heavy Rocket', 38, 'Long range', 'A big rocket flies far and lands a harder hit.', { gain: 21, reach: 3.90, drain: 1.16, delay: 1.16 }),
    part('Arc Laser', 42, 'Long range', 'Long rails focus a stronger beam across the ring.', { gain: 25, reach: 3.72, drain: 1.22, delay: 1.18 }),
    part('Piston Fist', 32, 'Close range', 'A huge fist hits hard. Each punch uses lots of charge.', { gain: 47, reach: 1.58, drain: 1.44, delay: 1.06 }),
    part('Pile Hammer', 36, 'Close range', 'One big swing hits hardest. It takes time to lift.', { gain: 49, reach: 2.02, drain: 1.58, delay: 1.32 }),
    part('Longshot Rocket', 46, 'Long range', 'Shoot from across the ring. Wait longer for the next shot.', { gain: 28, reach: 4.40, drain: 1.32, delay: 1.28 }),
    part('Rail Laser', 51, 'Long range', 'A long, straight beam hits hard. It drains the pack fast.', { gain: 29, reach: 4.16, drain: 1.48, delay: 1.24 })
  ]
}
const bare = {
  brain: { name: 'Stock timer' }, motor: { name: 'Stock wheels', force: 10 },
  cell: { name: 'Built-in cell', capacity: 21 }, shell: { name: 'Bare frame', mass: .91 },
  lens: { name: 'Basic sight', field: 70 },
  weapon: { name: 'Body bump', reach: 1.48, drain: .92, delay: 1.14 }
}
// Saved slots keep their indices. Both grades of a weapon share a combat motion.
export const weaponKind = index => index >= 0 ? index % 4 : -1
export const weaponRange = index => weaponKind(index) >= 2 ? 'long' : 'close'
const legSets = [
  ['Steel Legs', 'Strong knees help you take bigger steps.'],
  ['Runner Legs', 'Light feet help you chase a fast bot.'],
  ['Grip Boots', 'Wide boots grip the floor when you push.'],
  ['Power Knees', 'Twin pistons drive each step.'],
  ['Sprint Legs', 'Long, fast steps carry you across the ring.']
]
export function driveSlots(chassis) {
  return walks(chassis) ? slots.map(s => s.id === 'motor' ? {...s, name:'Drive legs', short:'Legs', icon:'leg'} : s) : slots
}
export function partFor(id, index, chassis) {
  const item = parts[id]?.[index] ?? { ...bare[id], price: 0 }
  if (id !== 'motor' || !walks(chassis)) return item
  const [name, description] = legSets[index] ?? ['Stock legs', 'Standard walking legs.']
  return { ...item, name, description }
}
export const statScales = Object.fromEntries(slots.map(({ id, stat, base }) =>
  [id, [stat, base, parts[id].map(p => p.gain ?? p.price)]]))
export const partGain = (id, index) => parts[id]?.[index]?.gain ?? parts[id]?.[index]?.price ?? 0
function oldBasePoints(id, chassis = 0) {
  const frame = frames[chassis] ?? frames[0]
  return statScales[id][1] + (frame.strong === id ? 8 : frame.weak === id ? -8 : 0)
}
// Bare chassis ratings in shelf order. The strongest fitted part can still fit
// on the child's 100-point radar. Each frame has its own second strength too.
const framePoints = {
  brain:  [37, 40, 18, 32, 52, 38],
  motor:  [29, 52, 38, 17, 46, 40],
  cell:   [14, 32, 42, 38, 31, 48],
  shell:  [43, 27, 31, 47, 29, 15],
  lens:   [34, 42, 62, 36, 20, 43],
  weapon: [51, 19, 37, 45, 38, 32]
}
const classicBase = (id, chassis = 0) => framePoints[id][chassis] ?? framePoints[id][0]
// Percent of the stock unit and each upgrade this frame can use. Each column
// totals 600, so every body gets the same allowance across its six ratings.
const tuning = {
  brain:  [100,110, 68,100,125,100],
  motor:  [ 90,124,100, 72,106,102],
  cell:   [ 82,100,110,100, 93,120],
  shell:  [103,100,100,120,100, 80],
  lens:   [100, 98,122,100, 76,106],
  weapon: [125, 68,100,108,100, 92]
}
const stock = {brain:32,motor:32,cell:31,shell:30,lens:32,weapon:31}
export const framePercent = (id, chassis = 0) => tuning[id][chassis] ?? 100
export const basePoints = (id, chassis = 0) => Math.round(stock[id]*framePercent(id,chassis)/100)
const fittedRatings = Object.fromEntries(slots.map(({id}) => [id, tuning[id].map(percent => {
  const ratings = []
  const previous = new Map()
  for (const index of [...parts[id].keys()].sort((a,b)=>partGain(id,a)-partGain(id,b))) {
    const range = id === 'weapon' ? weaponRange(index) : id
    const scaled = Math.round((stock[id]+partGain(id,index))*percent/100)
    ratings[index] = Math.max(scaled,(previous.get(range) ?? 0)+1)
    previous.set(range,ratings[index])
  }
  return ratings
})]))
const fittedRating = (id,index,chassis=0) => fittedRatings[id][chassis]?.[index] ?? basePoints(id,chassis)
// The Goldback's pinch is part of its body and never occupies a shop slot.
const twinClaws = { name:'Twin claws', gain:49, reach:1.56, delay:.87, drain:1.18 }
export const attackFor = build => build.naturalAttack==='claws' ? twinClaws : partFor('weapon',build.weapon ?? 0)
const fittedGain = (build,id) => build.naturalAttack==='claws' && id==='weapon' ? twinClaws.gain : partGain(id,build[id])
export const classicAbility = (build,id) => classicBase(id,build.chassis)+fittedGain(build,id)
// The nine boss bodies have their own authored stat sheets and natural attacks.
export const ability = (build,id) => Number.isInteger(build.scoutStage)
  ? classicAbility(build,id) : fittedRating(id,build[id],build.chassis)
export function comparePart(id, index, fitted, chassis = 0) {
  const from = fittedRating(id,fitted,chassis), to = fittedRating(id,index,chassis)
  const gain = to - basePoints(id,chassis)
  return { stat: statScales[id][0], gain, from, to, delta: to - from }
}
export function partReading(id, index, fitted = -1, chassis) {
  const item = partFor(id,index,chassis)
  // The generic recording describes the neutral shelf. A fitted comparison
  // always uses the selected body's effective ratings.
  const { stat, gain, delta } = chassis === undefined
    ? { stat: statScales[id][0], gain: partGain(id,index), delta: partGain(id,index)-partGain(id,fitted) }
    : comparePart(id, index, fitted, chassis)
  let change = `${stat}. Plus ${gain} points.`
  if (index === fitted) change = 'Already equipped. No change.'
  else if (fitted >= 0) {
    const amount = Math.abs(delta)
    change = delta
      ? `${stat}. ${amount} ${delta > 0 ? 'more' : 'fewer'} points than your part.`
      : `${stat} stays the same.`
  }
  return [`${item.name}. ${item.price} coins.`, change, item.description]
}
export const readPart = (id, index, fitted, chassis) => partReading(id, index, fitted, chassis).join(' ')
export const makeBuild = (_cpu, brain, motor, cell, shell, lens, weapon = 0, chassis = 0) =>
  normalizeBuild({ brain, motor, cell, shell, lens, weapon, chassis })
const letters =
  typeof Intl.Segmenter === 'function' ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null
export function limitNameInput(value) {
  if (typeof value !== 'string') return ''
  let text = '',
    count = 0
  for (const entry of letters ? letters.segment(value) : value) {
    if (count++ === 16) break
    text += letters ? entry.segment : entry
  }
  return text
}
export function cleanName(value) {
  if (typeof value !== 'string') return ''
  const text = value
    .normalize('NFC')
    .replace(/\s+/gu, ' ')
    .replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/gu, '')
    .trim()
  return limitNameInput(text).trim()
}
export function normalizeBuild(build) {
  if (!build) return build
  const brain = build.brain ?? build.logic ?? build.cpu
  const { cpu, logic, ...rest } = build
  return {
    weapon: 0,
    chassis: 0,
    ...rest,
    ...(build.name !== undefined ? { name: cleanName(build.name) } : {}),
    brain,
    mode: build.mode ?? (modes[brain] ? brain : 0)
  }
}
export const bareBuild = (chassis = 3) => makeBuild(-1, -1, -1, -1, -1, -1, -1, chassis)
export const starter = makeBuild(0, 0, 0, 0, 1, 0)
export const withPart = (build, id, index) => normalizeBuild({ ...normalizeBuild(build), [id]: index })
export function buyPart(build, id, index, budget) {
  if (!slots.some((s) => s.id === id) || build[id] !== -1 || !Number.isInteger(index) || !parts[id]?.[index])
    return null
  return cost(build) + parts[id][index].price <= budget ? withPart(build, id, index) : null
}
export function tradePart(build, id, fitted, index, budget) {
  if (build[id] !== fitted || fitted === index) return null
  const empty = fitted >= 0 ? sellPart(build, id) : build
  return empty && buyPart(empty, id, index, budget)
}
export function sellPart(build, id) {
  return slots.some((s) => s.id === id) && build[id] >= 0 ? withPart(build, id, -1) : null
}
export const frames = [
  { name: 'Rivet', role: 'Heavy hitter', strong: 'weapon', good: 'Hits hard', weak: 'cell', trade: 'Needs more battery swaps', center: .86 },
  { name: 'Rover', role: 'Runner', strong: 'motor', good: 'Moves fast', weak: 'weapon', trade: 'Hits lightly', center: .71 },
  { name: 'Rotor', role: 'Sharpshooter', strong: 'lens', good: 'Aims well', weak: 'brain', trade: 'Waits between hits', center: .8 },
  { name: 'Knuckle', role: 'Blocker', strong: 'shell', good: 'Takes big hits', weak: 'motor', trade: 'Moves slowly', center: .96 },
  { name: 'Strider', role: 'Quick striker', strong: 'brain', good: 'Hits often', weak: 'lens', trade: 'Misses more', center: .9 },
  { name: 'Comet', role: 'Battery saver', strong: 'cell', good: 'Needs fewer battery swaps', weak: 'shell', trade: 'Dents easily', center: .69 }
]
export function guideReading(section, index) {
  if (section === 'body') {
    const f = frames[index]
    return `${f.name}. Strong ${statScales[f.strong][0]}. ${f.good}. Low ${statScales[f.weak][0]}. ${f.trade}.`
  }
  const m = modes[index]
  return `${m.name}. ${m.line} ${m.good}. Watch out! ${m.weak}. Try this with ${['a close-range bot', 'a long-range bot', 'heavy armor', 'an all-round bot'][index]}.`
}
export const botName = (build) => cleanName(build.name) || frames[build.chassis ?? 0].name
export function ringName(build, rival) {
  const name = botName(build)
  return name.localeCompare(rival, undefined, { sensitivity: 'base' }) === 0 ? 'Your ' + name : name
}
export const rounds = [
  {
    stage: 'Round of 16',
    budget: 124,
    rival: 'Buckler',
    code: 'TUK',
    color: '#eca044',
    build: makeBuild(0, 2, 0, 1, 2, 0, 0, 4),
    habit: 'Patrols the ring with a thick shield.',
    hint: 'Circle around the shield, or fire a Rocket Pod from far away.',
    focus: 'tactics'
  },
  {
    stage: 'Quarterfinal',
    budget: 161,
    rival: 'Whirl',
    code: 'ZIP',
    color: '#71b9d5',
    build: makeBuild(0, 1, 3, 1, 1, 1, 2, 1),
    habit: 'Circles wide and fires from far away.',
    hint: 'Whirl stays far away. Chase with fast wheels or fire a rocket.',
    focus: 'weapon'
  },
  {
    stage: 'Semifinal',
    budget: 190,
    rival: 'Bramble',
    code: 'POM',
    color: '#cb6571',
    build: makeBuild(1, 3, 2, 2, 2, 1, 1, 3),
    habit: 'Cuts across the ring and sweeps twice.',
    hint: 'Bramble is heavy. Stay away and fire from afar, or guard up close.',
    focus: 'weapon'
  },
  {
    stage: 'Final',
    budget: 205,
    rival: 'Goldcap',
    code: 'REX',
    color: '#efb546',
    build: makeBuild(3, 2, 2, 3, 2, 3, 3, 5),
    habit: 'Guards a lane and fires a laser.',
    hint: 'The laser uses lots of charge. Keep out of its reach, or circle past the shield.',
    focus: 'weapon'
  }
]
// The first release promised 235 coins for its final. A tournament already
// saved under that purse keeps it through the podium, including its replays.
const originalFinal = { ...rounds.at(-1), budget: 235 }
export const CUP_PRESSURE_RULES = 20
export function cupRound(cup, stage = cup?.round, rules = Infinity) {
  const round = stage === rounds.length - 1 && cup?.finalBudget === originalFinal.budget
    ? originalFinal : rounds[stage]
  // A pre-draw garage gets the first lineup for new fights. Its saved fights
  // still reconstruct the original fixed opponents under their own rules.
  const draw = cup?.draw === 0 && rules >= CUP_PRESSURE_RULES ? 1 : cup?.draw
  if (!round || !Number.isInteger(draw) || draw < 1 || draw > 1296) return round
  const variant = Math.floor((draw - 1) / 6 ** stage) % 6
  const kit = stage === 0 && variant === 1 && rules >= revisedOpening.build.kitRules
    ? revisedOpening : tournamentKits[stage][variant]
  return { ...round, ...kit, ...(rules >= CUP_PRESSURE_RULES ? { lowGoal:[68,68,70,72][stage], coverGap:6 } : {}) }
}
export const cost = (build) => slots.reduce((sum, s) => sum + partFor(s.id, build[s.id]).price, 0)
export function validBuild(build, budget) {
  return (
    build &&
    (build.chassis === undefined ||
      (Number.isInteger(build.chassis) && build.chassis >= 0 && build.chassis < frames.length)) &&
    (build.mode === undefined || (Number.isInteger(build.mode) && !!modes[build.mode])) &&
    slots.every(({ id }) => Number.isInteger(build[id]) && (build[id] === -1 || parts[id][build[id]])) &&
    cost(build) <= budget
  )
}
export function cornerStats(build, base = oldBasePoints, gain = fittedGain) {
  const points = (id) => base(id, build.chassis) - statScales[id][1] + gain(build,id)
  const shell = partFor('shell', build.shell)
  const tool = attackFor(build)
  return {
    cornerBattery: true,
    tool: { ...tool, power: .68 + points('weapon') * .032 },
    speed: (1.35 + points('motor') * .041) / shell.mass,
    force: partFor('motor', build.motor).force,
    hp: 68 + points('shell') * .97,
    armor: Math.max(0, .035 + points('shell') * .005),
    mass: shell.mass,
    regen: 3.5 + points('cell') * .15,
    capacity: 35 + points('cell') * 1.22,
    tempo: .85 + points('brain') * .014,
    draw: 1,
    aim: .53 + points('lens') * .011,
    field: partFor('lens', build.lens).field
  }
}

export function enduranceStats(build, base = oldBasePoints, gain = fittedGain) {
  const s = cornerStats(build, base, gain)
  const points = id => base(id, build.chassis) - statScales[id][1] + gain(build,id)
  const cell = points('cell')
  return { ...s, hp: 118 + points('shell') * 1.15, capacity: 27 + cell * .84,
    draw: 1.14, swapSeconds: 1.32 - cell * .013 }
}

export function pitStats(build) {
  const s = enduranceStats(build)
  return { ...s, hp: s.hp * 1.25 }
}

export function stats(build, classic = false) {
  const historic = classic || Number.isInteger(build.scoutStage)
  const score = historic ? classicAbility : ability
  const s = historic ? enduranceStats(build,classicBase) :
    enduranceStats(build,basePoints,(b,id)=>score(b,id)-basePoints(id,b.chassis))
  // A stock cell must be able to pay for one swing of any weapon.
  return { ...s, hp: s.hp * 1.25, capacity: 22 + (score(build, 'cell') - 14) * .79,
    tool: { ...s.tool, power: classic ? Math.max(.24 + (score(build, 'weapon') - 19) * .012, s.tool.power) : .72 + (score(build,'weapon')-25)*.017 } }
}

export function strikeForce(build, s = stats(build)) {
  if (s.cornerBattery) return 15 + .12 * s.force
  if (weaponKind(build.weapon) === 2) return 13.4 + 0.15 * s.force
  if (weaponKind(build.weapon) === 3) return 12 + s.force * 0.42
  return s.force
}
// The coach and shop both credit the full price of the fitted part.
export function quoteSwap(build, id, index, budget) {
  const next = withPart(build, id, index)
  const delta = partFor(id, index).price - partFor(id, build[id]).price
  const remaining = budget - cost(next)
  return { next, delta, remaining, shortfall: Math.max(0, -remaining) }
}

function scoutKit(kit, stage, chassis) {
  const [brain, motor, cell, shell, lens, weapon, mode] = kit
  const build = { chassis, brain, motor, cell, shell, lens, weapon, mode, scoutStage: stage }
  const style = rivalStyle(stage,chassis)
  if(style.shape==='shrimp') {build.weapon=-1;build.naturalAttack='claws'}
  const ranked = [...slots].sort((a,b) => ability(build,b.id) - ability(build,a.id))
  const strong = ranked.slice(0, [1,2,3,3][stage]).map(s => s.id)
  const weak = ranked.slice(-[3,3,2,1][stage]).map(s => s.id)
  return { build, style, strong, weak, focus: weak[0],
    habit: style.name + ' · ' + modes[mode].name + ' · ' + attackFor(build).name,
    hint: ['Beat one low stat.', 'This bot flies! Fit a rocket or laser. Beat two low stats.', 'This bot jumps! Swing when it lands, or shoot. Beat both low stats. Keep up in one strong stat.',
      style.ability==='tailflip' ? 'Watch its gold tail. It curls up and darts back! Move in as its tail opens. Beat the low stat and match two strong stats.' : 'Its shell locks shut for a moment. Beat the low stat. Keep up in two strong stats.'][stage] }
}
const tournamentKits = rivalKits.map((heat,stage) => heat.map((kit,chassis) => scoutKit(kit,stage,chassis)))
const revisedOpening = scoutKit(copperRexOpening,0,1)
revisedOpening.build.kitRules = 19

export function scoutTarget(round, id, low, score = ability) {
  const theirs = score(round.build, id)
  return low ? Math.max(round.lowGoal ?? 56, theirs + 12) : theirs - (round.coverGap ?? 10)
}

export function scoutPlan(build, round, stage, specials = true, score = ability) {
  if (!round.weak) return null
  const leads = round.weak.filter(id => score(build,id) >= scoutTarget(round,id,true,score))
  const covered = round.strong.filter(id => score(build,id) >= scoutTarget(round,id,false,score))
  const need = [1,2,2,1][stage], cover = [0,0,1,2][stage]
  const needsRange = specials && round.style?.ability === 'flight' && weaponRange(build.weapon) !== 'long'
  return { leads, covered, need, cover, needsRange, ready: !needsRange && leads.length >= need && covered.length >= cover }
}
