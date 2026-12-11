import { prepareCounterplay, prepareCupFight } from './counterplay.js'
import { walks } from './footprint.js'
import { altitude, turnsToFire } from './rival-styles.js'
import { legacyStats, steelStats } from './legacy-stats.js'
import { chooseLane } from './positioning.js'
import { settleBots, ringScale } from './court-motion.js'
import { driveManeuver, maneuverState } from './maneuvers.js'
import { bubbleContact } from './bubble-motion.js'
import { wheelState, rollWheels } from './wheel-motion.js'
import { checkBattery, driveState, tickDrive, cornerX } from './drive.js'
import { CUP_PRESSURE_RULES, stats, pitStats, enduranceStats, cornerStats, strikeForce, normalizeBuild, scoutPlan, classicAbility, cupRound, rounds, weaponKind } from './catalog.js'
import {
  guardHalfAngle,
  leadingHand,
  locateContact,
  surfaceContact,
  bodyImpactHeight,
  guardImpactHeight
} from './bumper-contact.js'

export const STEP = 1 / 30
export const TIME_LIMIT = 36
// Bump when a rules change alters the outcome at a given fixed tick.
export const ORIGINAL_REFILL_RULES = 9
export const REFILL_RULES = 10
const FLIGHT_IMPULSE_RULES = 11
export const STEEL_RULES = 12
export const CORNER_RULES = 13
export const ENDURANCE_RULES = 14
export const PIT_RULES = 15
export const SCOUT_RULES = 16
export const SHOW_RULES = 17
export const COUNTERPLAY_RULES = 19
export { CUP_PRESSURE_RULES }
export const MATCH_RULES = CUP_PRESSURE_RULES
// Keep fixed simulation ticks reproducible. Current bouts show three ticks
// in the time older bouts showed four, including travel, shots and pit stops.
export const fightPace = (rules = MATCH_RULES) => rules >= PIT_RULES ? .75 : 1
export const clockLeft = (time, rules) => Math.max(0, Math.ceil((TIME_LIMIT - time) / fightPace(rules)))
export const supportedRules = (rules) => Number.isSafeInteger(rules) && rules >= ORIGINAL_REFILL_RULES && rules <= MATCH_RULES
export function partsForRules(build, rules) {
  if (rules >= ENDURANCE_RULES) return true
  return ['brain', 'motor', 'cell', 'shell', 'lens'].every(id => (build[id] ?? -1) < 4) &&
    (build.weapon ?? 0) < (rules >= CORNER_RULES ? 8 : 4)
}
export const roundSeed = (stage, draw = 0, rules = MATCH_RULES) =>
  (197 + stage * 101 + (rules >= COUNTERPLAY_RULES ? Math.imul(draw, 2654435761) : 0)) >>> 0
function opponentForRules(build,rules) {
  if (build.kitRules > rules) {
    const stage=build.scoutStage
    return cupRound({draw:1+build.chassis*6**stage},stage,rules).build
  }
  if (rules>=18 || build.naturalAttack!=='claws') return build
  const {naturalAttack,...archived}=build
  return {...archived,weapon:9}
}
export function rivalBuild(stage, rules = MATCH_RULES, draw = 0) {
  if (rules >= CUP_PRESSURE_RULES || (draw && rules >= SCOUT_RULES)) return opponentForRules(cupRound({draw}, stage, rules).build,rules)
  const build = rounds[stage].build
  if (rules < ENDURANCE_RULES && stage === 0) return { ...build, cell: 0, lens: 1 }
  if (rules < ENDURANCE_RULES && stage === 1) return { ...build, motor: 1, lens: 2, cell: rules < STEEL_RULES ? 2 : 0 }
  return build
}
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n))
export const GUARD_HALF_ANGLE = guardHalfAngle
const meleeArc = [0.76, 1.24]
export const startReach = (robot) => robot.s.tool.reach + 0.17
export const startArc = (weapon) => weaponKind(weapon) >= 2 ? Math.PI : meleeArc[Math.max(0, weaponKind(weapon))] + 0.18
const shieldEnergy = (robot) => 5.5 * robot.s.draw

const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a))
function fighter(build, side, seed, rules) {
  build = normalizeBuild(build)
  const mode = rules < STEEL_RULES ? build.brain : build.mode
  const s = rules < STEEL_RULES ? legacyStats(build) : rules < CORNER_RULES ? steelStats(build, cornerStats(build)) : rules === CORNER_RULES ? cornerStats(build)
    : rules === ENDURANCE_RULES ? enduranceStats(build) : rules === PIT_RULES ? pitStats(build) : stats(build, rules < COUNTERPLAY_RULES)
  return {
    ...driveState(build, s, rules === ORIGINAL_REFILL_RULES, mode),
    ...maneuverState(),
    pitX: side * cornerX * (rules >= SCOUT_RULES ? ringScale : 1),
    ringScale: rules >= SCOUT_RULES ? ringScale : 1,
    swapping: false,
    ...wheelState((-side * Math.PI) / 2),
    aimRoll: rules >= COUNTERPLAY_RULES ? seed >>> 0 || 1 : undefined,
    aimPhase: 0.45 + ((seed * 37) % 101) / 420,
    x: side * 2.5,
    z: 0,
    heading: (-side * Math.PI) / 2,
    hp: s.hp,
    prevX: side * 2.5,
    prevZ: 0,
    prevHeading: (-side * Math.PI) / 2,
    move: 0,
    hit: 0,
    lastImpact: { tick: -1, bearing: 0, points: 0 },
    vx: 0,
    vz: 0,
    inReach: false,
    hand: 1,
    windingHand: 1,
    palmX: 0,
    palmZ: 0,
    palmY: bodyImpactHeight(build, !!s.cornerBattery),
    guard: 0,
    counter: 0,
    win: 0,
    previousPose: { move: 0, attack: 0, hit: 0, guard: 0, counter: 0, charge: 0 },
    hits: 0,
    longHits: 0,
    doubleHits: 0,
    blocks: 0,
    misses: 0,
    damage: 0,
    cleanDamage: 0,
    cleanHits: 0,
    savedByShell: 0,
    savedByGuard: 0,
    openDamage: 0,
    openHits: 0,
    outsideReach: 0,
    flankBonus: 0,
    flanks: 0,
    pushX: 0,
    pushZ: 0
  }
}
// Both robots plan from the same snapshot. Contacts land together, including double knockouts.
export function createMatch(a, b, seed = 1, rules = MATCH_RULES) {
  b = opponentForRules(b,rules)
  const stage = b.scoutStage
  const opponent = rules >= SCOUT_RULES && Number.isInteger(stage)
    ? cupRound({ draw: 1 + b.chassis * 6 ** stage }, stage, rules) : null
  const plan = opponent && scoutPlan(a, opponent, stage, rules >= SHOW_RULES, rules < COUNTERPLAY_RULES ? classicAbility : undefined)
  const robots = [fighter(a, -1, seed, rules), fighter(b, 1, seed, rules)]
  if (rules >= SHOW_RULES && opponent) {
    robots[1].special = rules === SHOW_RULES && stage === 3 ? null : opponent.style.ability
  }
  if (rules >= 18) for (const [side,bot] of robots.entries()) {
    const forwardMount = side && opponent ? turnsToFire(opponent.style.shape) : walks(bot.build.chassis)
    bot.handheld = forwardMount && weaponKind(bot.build.weapon) >= 2
  }
  const cupFight = rules >= CUP_PRESSURE_RULES && opponent
  let openingPower = plan?.ready ? 1.55 : 1
  if (cupFight) openingPower = prepareCupFight(robots, opponent, plan)
  else if (rules >= COUNTERPLAY_RULES) openingPower = prepareCounterplay(robots, opponent, plan)
  return {
    ...(cupFight ? { impactLimit: stage === 3 ? .18 : .25 } : {}),
    openingPower,
    plan,
    rules,
    robots,
    time: 0,
    tick: 0,
    seed: seed >>> 0 || 1,
    events: [],
    shots: [],
    waves: [],
    beams: [],
    shotId: 0,
    winner: null
  }
}
// Both sides start on the same reproducible aim sequence. Archived rules
// accumulate tracking confidence between attempts.
function aimed(p, chance) {
  if (p.aimRoll !== undefined) {
    p.aimRoll = (Math.imul(p.aimRoll, 1664525) + 1013904223) >>> 0
    return p.aimRoll / 4294967296 < chance
  }
  p.aimPhase += chance
  if (p.aimPhase < 1) return false
  p.aimPhase -= 1
  return true
}
// A wide lens can track a circling opponent better than a more expensive
// narrow lens. The garage uses the same calculation as a push in the ring.
export function trackingChance(p, q, aimError = 0, flanking = false) {
  const evasive = (q.mode ?? q.build.mode) === 1 ? (p.s.field >= 100 ? 0.04 : 0.25) : 0
  return clamp(
    p.s.aim +
      0.12 -
      evasive -
      Math.max(0, aimError - 0.6) * 0.28 +
      0.055 * (p.s.speed - q.s.speed) +
      (flanking ? 0.1 : 0),
    0.37,
    0.98
  )
}
function plan(p, other, index, m) {
  const dx = other.x - p.x,
    dz = other.z - p.z,
    dist = Math.hypot(dx, dz) || 0.001
  const ux = dx / dist,
    uz = dz / dist,
    strategy = p.mode
  const orbit = strategy === 1,
    guarding = strategy === 2
  const wasRefilling = p.rest
  if (checkBattery(p)) m.events.push({ kind: 'charge', side: index, corner: p.s.cornerBattery })
  else if (wasRefilling && !p.rest && m.rules >= REFILL_RULES) {
    p.readyAt = m.time
    m.events.push({ kind: 'ready', side: index })
  }
  if (!p.rest) p.swapping = false
  const guard = guarding && !p.rest && (p.charge <= 0 || other.charge > 0)
  const turning = guarding && dist < 2.65 ? 0.36 + p.s.aim * 0.12 : 4.4 + p.s.tempo
  const desired = Math.atan2(ux, uz)
  const heading = p.heading + clamp(wrapAngle(desired - p.heading), -turning * STEP, turning * STEP)
  const aimError = Math.abs(wrapAngle(desired - heading))
  p.inReach = dist < startReach(p) && aimError <= startArc(p.build.weapon)
  // The counter and a new push may land on the same tick. Save the shield's
  // charge first; a depleted battery cannot power both actions for free.
  const incoming = other.charge > 0 && other.charge <= STEP && dist <= other.s.tool.reach + 0.4
  const reserve = guard && incoming && aimError <= GUARD_HALF_ANGLE ? shieldEnergy(p) : 0
  const intent = {
    vx: 0,
    vz: 0,
    ux,
    uz,
    dist,
    guard,
    heading,
    aimError,
    canStart:
      !p.rest &&
      p.cooldown <= 0 &&
      p.charge <= 0 &&
      p.inReach &&
      p.energy + (p.s.cornerBattery ? 0 : p.s.regen * STEP) >= p.pushCost + reserve
  }
  if (p.s.cornerBattery && p.rest) {
    p.inReach = false
    const dx = p.pitX - p.x, dz = -p.z, distance = Math.hypot(dx, dz)
    if (!p.swapping && distance <= .53) {
      p.swapping = true
      m.events.push({ kind: 'swap', side: index })
    }
    p.maneuver = ''
    p.gateUntil = 0
    p.tactic = p.swapping ? 'Swapping' : 'To corner'
    if (!p.swapping) {
      const speed = Math.min(distance / STEP, p.s.speed * 1.48)
      intent.vx = dx / distance * speed
      intent.vz = dz / distance * speed
      // Steer around a rival parked between the bot and its corner.
      const along = (other.x - p.x) * dx / distance + (other.z - p.z) * dz / distance
      const across = (other.x - p.x) * dz / distance - (other.z - p.z) * dx / distance
      if (along > 0 && along < distance && along < 1.55 && Math.abs(across) < .9) {
        const turn = (across >= 0 ? -1 : 1) * speed * .9
        intent.vx += dz / distance * turn
        intent.vz -= dx / distance * turn
      }
    }
    intent.heading = p.swapping ? p.heading : Math.atan2(dx, dz)
    return intent
  }
  chooseLane(p, other, intent, m.time)
  if (m.rules >= COUNTERPLAY_RULES && guarding && !p.rest && weaponKind(p.build.weapon) < 2 &&
      weaponKind(other.build.weapon) >= 2 && dist > p.s.tool.reach + .35) {
    intent.vx = ux * p.s.speed * .86
    intent.vz = uz * p.s.speed * .86
    p.tactic = 'Shield advance'
  }
  if (m.rules >= CUP_PRESSURE_RULES && p.special === 'flight' && !p.rest &&
      weaponKind(p.build.weapon) < 2 && dist > p.s.tool.reach + .45) {
    intent.vx = ux * p.s.speed * 1.12
    intent.vz = uz * p.s.speed * 1.12
    p.tactic = 'Dive in'
  }
  driveManeuver(p, other, index, m, intent, STEP)
  if (m.rules >= STEEL_RULES && intent.canStart) {
    // A timer sets the shortest break. The pilot chooses whether to swing now.
    const incomingBeam = m.beams.some(b => b.side !== index && b.end - m.time < .25)
    if (guarding && (incoming || incomingBeam)) intent.canStart = false
    if (orbit && weaponKind(p.build.weapon) < 2 && intent.dist > p.s.tool.reach) intent.canStart = false
    if (strategy === 3 && p.maneuver === 'dodge') intent.canStart = false
  }
  // Tires need time to bite when the pilot changes lanes. Grippy wheels and
  // a light shell change heading faster. A powered dodge gets a short boost.
  const dxv = intent.vx - p.vx,
    dzv = intent.vz - p.vz
  const acceleration = ((9 + p.s.force * 0.48) / p.s.mass) * (p.maneuver ? 2.7 : 1)
  const weight = Math.min(1, (acceleration * STEP) / (Math.hypot(dxv, dzv) || 1))
  intent.vx = p.vx + dxv * weight
  intent.vz = p.vz + dzv * weight
  if(p.special==='tailflip') {
    const threatened=dist<2.45 && (other.charge>0 || m.tick-p.lastImpact.tick<11 && p.lastImpact.tick>=0)
    if(threatened && !p.charge && m.time>(p.flipAt ?? -4)+4.8){
      p.flipAt=m.time
      p.flipHeading=Math.atan2(ux,uz)
      m.events.push({kind:'tailflip',side:index})
    }
    const age=m.time-(p.flipAt ?? -10)
    if(age<.65) {
      intent.facing=p.flipHeading
      intent.canStart=false
      const speed=age<.14?0:4.8*Math.max(0,1-(age-.14)/.40)
      intent.vx=-Math.sin(p.flipHeading)*speed
      intent.vz=-Math.cos(p.flipHeading)*speed
      p.tactic=age<.14?'Tail ready':'Tail flip!'
    }
  }
  return intent
}
export function step(m) {
  m.events.length = 0
  if (m.winner !== null) return
  m.tick++
  m.time = m.tick * STEP
  const pair = m.robots,
    intents = pair.map((p, i) => plan(p, pair[1 - i], i, m))
  for (const bot of pair) {
    if (bot.special === 'lock') bot.locked = !bot.rest && (m.time + bot.build.chassis*.41) % 5.8 < 1.15
  }
  const pending = [0, 0],
    shieldCost = [0, 0]
  // A strike and a shield reply can arrive together. Reserve integrity per
  // defender across the entire tick so both the scoreboard and hit events
  // credit only the damage the chassis actually takes.
  function damageRoom(side, points) {
    if (!m.impactLimit) return points
    return Math.min(points, Math.max(0, pair[side].s.hp * m.impactLimit - pending[side]))
  }
  function impact(i, accuracy, inRange, weapon, source, shieldContact = true) {
    const p = pair[i],
      q = pair[1 - i],
      target = intents[1 - i]
    const tooHigh = weapon < 2 && altitude(q,m.time) > .38
    if (!accuracy || !inRange || tooHigh) {
      p.misses++
      m.events.push({ kind: 'miss', side: i, weapon, ...(tooHigh ? { airborne:true } : {}) })
      return
    }
    if (q.armorHolds) {
      q.blocks++
      m.events.push({kind:'guard', side:i, weapon, weaponId:p.build.weapon, armorStop:true,
        damage:0, reply:0, shellSaved:0, counterShellSaved:0, cornerRules:true})
      return
    }
    const error = source
      ? Math.abs(wrapAngle(Math.atan2(source.x - q.x, source.z - q.z) - target.heading))
      : target.aimError
    const flanking = (q.mode ?? q.build.mode) === 2 && error > GUARD_HALF_ANGLE
    const blocked =
      shieldContact && target.guard && !flanking && q.energy - shieldCost[1 - i] >= shieldEnergy(q)
    const strategy = p.mode
    const strength = strategy === 0 ? 1.19 : strategy === 3 ? 0.83 : 1
    const force = strikeForce(p.build, p.s)
    const armor = weapon === 3 ? q.s.armor * 0.18 : q.s.armor
    const absorption = m.rules >= COUNTERPLAY_RULES && weapon === 3 ? .42 : weapon === 1 || weapon === 3 ? 0.68 : 0.38
    const exploit = i === 0 ? m.openingPower : 1
    const opening = blocked ? 1 + (m.rules >= COUNTERPLAY_RULES ? .62 : 0)*(exploit-1) : exploit
    const rawDamage =
      (q.locked ? .69 : 1) * opening * (p.contactPower ?? 1) * 0.85 *
      force *
      p.s.tool.power *
      strength *
      (1 - armor) *
      (blocked ? absorption : 1) *
      (flanking ? 1.47 : 1)
    const damage = damageRoom(1-i,rawDamage)
    const shellSaved = m.impactLimit ? damageRoom(1-i,rawDamage/(1-armor)) - damage : damage*armor/(1-armor)
    if (opening > 1) p.planDamage = (p.planDamage || 0) + damage - damageRoom(1-i,rawDamage/opening)
    p.damage += damage
    p.hits++
    if (flanking) {
      p.flanks++
      p.flankBonus += damage - damageRoom(1-i,rawDamage/1.47)
    }
    const guardSaved = m.impactLimit ? damageRoom(1-i,rawDamage/absorption) - damage : damage*(1/absorption - 1)
    pending[1-i] += damage
    let reply = 0, counterShellSaved = 0
    if (blocked) {
      q.blocks++
      shieldCost[1 - i] += shieldEnergy(q)
      if (!p.armorHolds && intents[i].dist <= 1.95 && altitude(p,m.time) <= .38) {
        const counter = q.s.force * 0.43 * (1 - p.s.armor) * (q.contactPower ?? 1)
        reply = damageRoom(i,counter)
        counterShellSaved = m.impactLimit ? damageRoom(i,counter/(1-p.s.armor)) - reply : reply*p.s.armor/(1-p.s.armor)
        pending[i] += reply
        q.damage += reply
        q.counter = 1
      }
    }
    // Keep the part of a real impact absorbed by the shell. Ring commentary
    // can then explain protection even when the other bot pierces most of it.
    q.savedByShell += shellSaved
    p.savedByShell += counterShellSaved
    if (blocked) q.savedByGuard += guardSaved
    else {
      p.cleanDamage += damage
      p.cleanHits++
      if (q.rest) { p.openHits++; p.openDamage += damage }
    }
    m.events.push({
      kind: blocked ? 'guard' : 'hit',
      side: i,
      weapon,
      weaponId: p.build.weapon,
      cornerRules: m.rules >= CORNER_RULES,
      flanking,
      damage,
      reply,
      shellSaved,
      counterShellSaved
    })
  }
  // A travelling tool can arrive after its owner has steered around the
  // target. Carry its direction into the combined impulse for this tick.
  function rangedImpulse(event, dx, dz) {
    if (!event.damage || m.rules < FLIGHT_IMPULSE_RULES) return
    const length = Math.hypot(dx, dz)
    if (!length) return
    const target = intents[1 - event.side]
    target.kickX = (target.kickX || 0) + event.damage * (dx / length + target.ux)
    target.kickZ = (target.kickZ || 0) + event.damage * (dz / length + target.uz)
    event.impulseBearing = Math.atan2(-dx, -dz)
  }
  pair.forEach((p, i) => {
    const q = pair[1 - i],
      v = intents[i]
    p.prevX = p.x
    p.prevZ = p.z
    p.prevHeading = p.heading
    const pose = p.previousPose
    if (m.rules >= SHOW_RULES && weaponKind(p.build.weapon) === 3 &&
        !p.rest && (p.charge > 0 || m.time < (p.bracedUntil || 0))) {
      v.vx = 0
      v.vz = 0
    }
    pose.move = p.move
    pose.attack = p.attack
    pose.hit = p.hit
    pose.counter = p.counter
    p.counter = Math.max(0, p.counter - STEP * 2.9)
    pose.guard = p.guard
    pose.charge = p.charge
    p.hit = Math.max(0, p.hit - STEP * 3.1)
    p.guard = v.guard ? 1 : 0
    p.move = Math.min(1, Math.hypot(v.vx, v.vz) / 2)
    p.heading = v.heading
    p.vx = v.vx
    p.vz = v.vz
    if (p.handheld || p.build.naturalAttack==='claws') {
      v.facing = Math.atan2(v.ux,v.uz)
      if (Math.abs(wrapAngle(v.facing - p.bodyHeading)) > .26) {
        v.canStart = false
        if (p.charge > 0) p.charge = Math.max(p.charge, STEP*2)
      }
    }
    v.fired = tickDrive(p, STEP, v.canStart)
    if (!pose.charge && p.charge > 0) p.windingHand = p.build.naturalAttack==='claws' ? ((p.hits+p.misses)%2 ? 1 : -1) : leadingHand(p,q)
  })
  for (let n = m.shots.length - 1; n >= 0; n--) {
    const shot = m.shots[n]
    const q = pair[1 - shot.side]
    const canBlock = q.energy - shieldCost[1 - shot.side] >= shieldEnergy(q)
    const touch = bubbleContact(shot, m.time, STEP, q, intents[1 - shot.side], canBlock)
    if (!touch && m.time + 1e-8 < shot.end) continue
    m.shots.splice(n, 1)
    impact(shot.side, true, !!touch, 2, touch || shot, touch?.shield === true)
    const e = m.events.at(-1)
    e.shotId = shot.id
    if (e.kind === 'miss' && shot.aimed === false) e.missedAim = true
    rangedImpulse(e, shot.tx - shot.x, shot.tz - shot.z)
    e.flight = shot
    if (shot.burst) e.burst = shot.burst
    e.contactTime = touch?.time ?? shot.end
    if (e.kind === 'miss' && shot.dodgedBy === 1 - shot.side) {
      e.evaded = true
      q.evades++
    }
    e.x = touch?.x ?? shot.tx
    e.z = touch?.z ?? shot.tz
    e.travel = Math.hypot(e.x - shot.x, e.z - shot.z)
    if (e.weapon < 2 && (e.damage || e.armorStop) && pair[1-e.side].special !== undefined) {
      e.y = (e.kind === 'guard' && !e.armorStop ? guardImpactHeight : .70) + altitude(pair[1-e.side],m.time)
      pair[e.side].palmY = e.y
    }
    if (e.kind === 'hit' && e.travel >= 1.55) pair[shot.side].longHits++
    e.y = e.kind === 'guard' && !e.armorStop ? guardImpactHeight : bodyImpactHeight(q.build, !!q.s.cornerBattery)
    if (q.special !== undefined && (e.kind !== 'guard' || e.armorStop)) e.y = .70
    e.y += altitude(q,e.contactTime)
    e.heading = Math.atan2(shot.x - q.x, shot.z - q.z)
  }
  for (let n = m.beams.length - 1; n >= 0; n--) {
    const beam = m.beams[n]
    if (m.time + 1e-8 < beam.end) continue
    m.beams.splice(n, 1)
    const target = pair[1 - beam.side]
    const dx = beam.tx - beam.x, dz = beam.tz - beam.z
    const t = clamp(((target.x - beam.x) * dx + (target.z - beam.z) * dz) / (dx * dx + dz * dz), 0, 1)
    const x = beam.x + t * dx, z = beam.z + t * dz
    const landed = Math.hypot(target.x - x, target.z - z) <= .46
    m.events.push({ ...beam, kind: 'beamFire', beamId: beam.id })
    impact(beam.side, true, landed, 3, beam)
    const contact = m.events.at(-1)
    contact.beamId = beam.id
    if (!landed && beam.aimed === false) contact.missedAim = true
    contact.travel = Math.hypot(x - beam.x, z - beam.z)
    if (beam.burst) contact.burst = beam.burst
    if (landed) {
      surfaceContact(beam.x, beam.z, target, contact)
      if (target.special !== undefined && (contact.kind !== 'guard' || contact.armorStop)) contact.y = .70
      contact.y += altitude(target,m.time)
      if (contact.kind === 'hit' && contact.travel >= 1.55) pair[beam.side].longHits++
      rangedImpulse(contact, dx, dz)
    } else Object.assign(contact, { x: beam.tx, z: beam.tz, y: beam.height })
  }
  for (let n = m.waves.length - 1; n >= 0; n--) {
    const wave = m.waves[n],
      q = pair[1 - wave.side]
    const r = Math.min(wave.reach, 0.38 + (m.time - wave.start) * 5.65)
    const arrived = Math.hypot(q.x - wave.x, q.z - wave.z) <= r + 0.37
    if (!arrived && r < wave.reach) continue
    impact(wave.side, true, arrived, 3, wave)
    const contact = surfaceContact(wave.x, wave.z, q, m.events.at(-1))
    rangedImpulse(contact, q.x - wave.x, q.z - wave.z)
    if (wave.burst) contact.burst = wave.burst
    contact.travel = Math.hypot(contact.x - wave.x, contact.z - wave.z)
    if (contact.kind === 'hit' && contact.travel >= 1.55) pair[wave.side].longHits++
    m.waves.splice(n, 1)
  }
  pair.forEach((p, i) => {
    const q = pair[1 - i],
      v = intents[i],
      target = intents[1 - i]
    if (v.fired) {
      p.hand = p.windingHand
      const flanking = (q.mode ?? q.build.mode) === 2 && target.aimError > GUARD_HALF_ANGLE
      const chance = trackingChance(p, q, v.aimError, flanking)
      const weapon = weaponKind(p.build.weapon ?? 0)
      // tickDrive sets combo when the first tap schedules a second tap.
      // Carry the first launch tick through either tool's flight to the hit.
      const burst = p.combo ? m.tick : p.firstTap || 0
      p.firstTap = p.combo ? m.tick : 0
      const accurate = (weapon === 3 && m.rules < STEEL_RULES) || aimed(p, chance)
      if (weapon === 2) {
        const flight = Math.max(0.16, (v.dist - 0.66) / 6.5)
        const lead = flight * (0.4 + p.s.aim * 0.55)
        const miss = accurate ? 0 : p.hand * 1.02
        const shot = {
          id: ++m.shotId,
          side: i,
          start: m.time,
          end: m.time + flight,
          x: p.x + v.ux * 0.59,
          z: p.z + v.uz * 0.59,
          tx: q.x + target.vx * lead - v.uz * miss,
          tz: q.z + target.vz * lead + v.ux * miss,
          height: (q.special !== undefined ? .70 : bodyImpactHeight(q.build, !!q.s.cornerBattery)) + altitude(q,m.time),
          aimed: accurate
        }
        m.shots.push(shot)
        if (burst) shot.burst = burst
        m.events.push({ kind: 'launch', side: i, weapon, shotId: shot.id, x: shot.x, z: shot.z })
      } else if (weapon === 3 && m.rules >= STEEL_RULES) {
        const x = p.x + v.ux * .53, z = p.z + v.uz * .53
        const delay = .2
        if (m.rules >= SHOW_RULES) p.bracedUntil = m.time + delay + .19
        const dx = q.x + target.vx * delay * p.s.aim - x, dz = q.z + target.vz * delay * p.s.aim - z
        const heading = Math.atan2(dx, dz) + (accurate ? 0 : p.hand * .35)
        const reach = p.s.tool.reach - .53
        const beam = { id: ++m.shotId, side: i, weapon, x, z, aimed: accurate, start: m.time, end: m.time + delay,
          tx: x + reach * Math.sin(heading), tz: z + reach * Math.cos(heading), height: (q.special !== undefined ? .70 : bodyImpactHeight(q.build, !!q.s.cornerBattery)) + altitude(q,m.time) }
        if (burst) beam.burst = burst
        m.beams.push(beam)
        m.events.push({ ...beam, kind: 'beam', beamId: beam.id })
      } else if (weapon === 3) {
        const wave = { side: i, weapon, x: p.x, z: p.z, reach: p.s.tool.reach, start: m.time }
        if (burst) wave.burst = burst
        m.waves.push(wave)
        m.events.push({ ...wave, kind: 'wave' })
      } else {
        const arc = meleeArc[Math.max(0, weapon)]
        const reach = p.s.tool.reach + (p.build.naturalAttack==='claws' ? .10 : .42)
        impact(i, accurate && v.aimError <= arc, v.dist <= reach, weapon)
        const blow = m.events.at(-1)
        if (burst) blow.burst = burst
        // Credit a sidestep only if the same swing would have connected
        // at the position the defender just vacated.
        if (blow.kind === 'miss') blow.outOfReach = v.dist > reach
        const from = q.dodgeFrom
        if (blow.kind === 'miss' && accurate && from && (m.tick - from.tick) * STEP < 0.65) {
          const x = from.x - p.x,
            z = from.z - p.z
          if (Math.hypot(x, z) <= reach && Math.abs(wrapAngle(Math.atan2(x, z) - v.heading)) <= arc) {
            blow.evaded = true
            q.evades++
          }
        }
        q.dodgeFrom = null
      }
    }
  })
  pair.forEach((p, i) => {
    const v = intents[i]
    rollWheels(p, v, STEP)
    if (m.rules >= SHOW_RULES && !i && walks(p.build.chassis)) {
      const dx=v.vx*STEP, dz=v.vz*STEP, turn=p.bodyHeading-p.prevBodyHeading
      p.prevStride=p.strideTravel ?? 0
      p.strideTravel=p.prevStride+Math.hypot(dx,dz,.30*turn)
    }
    p.energy = Math.max(0, p.energy - shieldCost[i])
    if (pending[i]) {
      p.hp = Math.max(0, p.hp - pending[i])
      p.hit = 1
      const kick = clamp((pending[i] * 0.15) / p.s.mass, 0.56, 3.55)
      p.pushX -= v.ux * kick
      p.pushZ -= v.uz * kick
      if (v.kickX !== undefined) {
        p.pushX += v.kickX * kick / pending[i]
        p.pushZ += v.kickZ * kick / pending[i]
      }
    }
    p.x += (v.vx + p.pushX) * STEP
    p.z += (v.vz + p.pushZ) * STEP
    p.pushX *= 0.87
    p.pushZ *= 0.87
  })
  const [a, b] = pair
  const contactGap = settleBots(pair, intents)
  if (m.rules >= SHOW_RULES && contactGap > .025 && (m.lastClash ?? -60) < m.tick - 17 &&
      altitude(b,m.time) < .35) {
    m.lastClash = m.tick
    m.events.push({kind:'clash', side:0, x:(a.x+b.x)/2, z:(a.z+b.z)/2, y:.42,
      heading:Math.atan2(b.x-a.x,b.z-a.z)})
  }
  for (const e of m.events) {
    if (e.kind === 'hit' && e.burst) {
      const bot = pair[e.side]
      if (bot.lastBurstHit === e.burst && (m.tick - bot.lastTapTick) * STEP <= 0.69) {
        e.doubleHit = true
        bot.doubleHits++
      }
      bot.lastBurstHit = e.burst
      bot.lastTapTick = m.tick
    }
    if (e.weapon < 2 && ['hit', 'guard', 'miss'].includes(e.kind)) {
      locateContact(pair[e.side], pair[1 - e.side], e)
      if(pair[e.side].build.naturalAttack==='claws') e.naturalAttack='claws'
    }
    if (e.weapon < 2 && (e.damage || e.armorStop) && pair[1-e.side].special !== undefined) {
      e.y = (e.kind === 'guard' && !e.armorStop ? guardImpactHeight : .70) + altitude(pair[1-e.side],m.time)
      pair[e.side].palmY = e.y
    }
    if (e.kind === 'hit' && e.travel > pair[1 - e.side].s.tool.reach + .2)
      pair[e.side].outsideReach += e.damage
    if (e.damage > 0) {
      const struck = pair[1 - e.side], attacker = pair[e.side]
      rememberImpact(struck, m.tick, e.damage, e.impulseBearing ?? e.heading)
      if (e.reply > 0)
        rememberImpact(attacker, m.tick, e.reply,
          Math.atan2(struck.prevX - attacker.prevX, struck.prevZ - attacker.prevZ))
    }
  }
  if (a.hp <= 0 || b.hp <= 0 || m.time >= TIME_LIMIT) {
    const balance = a.hp / a.s.hp - b.hp / b.s.hp
    const tied = Math.abs(balance) < 0.00001
    m.winner = tied ? 2 : balance > 0 ? 0 : 1
    if (tied && m.impactLimit && b.hp === b.s.hp) m.winner = 1
    if (m.winner < 2) {
      pair[m.winner].win = 1
      pair[1 - m.winner].defeated = true
    }
  }
}

// When two contacts arrive together the chassis visibly rocks away from
// the harder one. This animation record has no effect on the judge or drive.
function rememberImpact(bot, tick, points, bearing) {
  const hit = bot.lastImpact
  if (hit.tick === tick && hit.points >= points) return
  bot.lastImpact = { tick, points, bearing }
}
