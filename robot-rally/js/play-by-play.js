import { partGain, strikeForce } from './catalog.js'
import { readyHitsPerSecond } from './drive.js'
import { STEEL_RULES, CORNER_RULES, trackingChance } from './match.js'
import { boothLines, boothSpeaker } from './booth-lines.js'

// A lead is the difference in remaining shell percentages, as on the scoreboard.
function healthGap(match) {
  const [a, b] = match.robots
  return a.hp / a.s.hp - b.hp / b.s.hp
}

export const speakerFor = boothSpeaker

const topics = {
  pinch: 'Pinch', tailflip: 'Tail', glove: 'Glove', hammer: 'Hammer', corner: 'Corner', bash: 'Bash', bump: 'Ram', brush: 'Disc', pop: 'Rocket', laserHit: 'LaserHit',
  guard: 'Guard', counter: 'Counter', flank: 'Flank', evaded: 'Dodge', shortSwing: 'Short',
  combo: 'Combo', rest: 'Charge', bubble: 'Launch', beam: 'Beam', beamFire: 'Fire', dash: 'Dash', dodge: 'Step'
}

const contactTraits = {
  glove: ['Power', 'Quick'], hammer: ['Power', 'Quick'], laserHit: ['Aim','Reach'],
  pop: ['Aim','Reach','Power'], evaded: ['Speed'], corner: ['Battery']
}

// The second presenter heard a specific action. Only intervening events can
// answer it. A shot verdict must match the exact projectile that was called.
function responseTo(call, events, robots) {
  const side = call.side
  const fresh = events.filter((e) => e.seq > call.seq)
  if (call.kind === 'bubble' || call.kind === 'beam' || call.kind === 'beamFire') {
    const shot = call.kind === 'bubble'
    const result = fresh.find((e) => e.side === side && ['hit', 'miss', 'guard'].includes(e.kind) &&
      (call.projectile != null && (shot ? e.shotId : e.beamId) === call.projectile))
    if (result?.kind === 'guard') return 'replyShotGuard'
    if (result?.kind === 'miss') return shot ? 'replyShotMiss' : 'replyLaserMiss'
    if (result?.kind === 'hit') return shot ? 'replyShotHit' : 'replyLaserLands'
  } else if ((call.kind === 'rest' || call.kind === 'corner')) {
    if (fresh.some((e) => e.side !== side && e.kind === 'hit' && e.duringRefill)) return 'replyOpen'
    if (!robots[side].rest && fresh.some((e) => e.side === side && e.kind === 'ready')) return 'replyReady'
  } else if (call.kind === 'guard' || call.kind === 'counter') {
    const next = fresh.find((e) => e.side !== side && (e.kind === 'guard' || e.kind === 'hit'))
    if (next) return next.kind === 'guard' ? 'replyBlockedAgain' : 'replyPastGuard'
  } else if (call.kind === 'dash') {
    if (fresh.some((e) => e.side === side && e.kind === 'hit' && e.weapon < 2)) return 'replyIntoRange'
  } else if (call.kind === 'dodge') {
    if (fresh.some((e) => e.side !== side && e.evaded)) return 'replyStepClear'
  } else if (['glove', 'hammer', 'bash', 'bump', 'brush', 'pop', 'laserHit'].includes(call.kind)) {
    const next = fresh.find((e) => e.kind === 'hit')
    if (next) return next.side === side ? 'replyHitAgain' : 'replyReturned'
  }
  return 'reply' + topics[call.kind]
}

function ringsideNotes() {
  return { rechargeHits: 0, shortSwings: 0, dodgedMisses: 0, quickEvades: 0, shellSaved: 0, heaviest: 0 }
}

export class PlayByPlay {
  constructor(names, time = 0, bout = 0) {
    this.names = names
    this.used = new Map()
    this.next = time + 1.55
    this.takes = new Map()
    this.bout = bout
    this.seq = 0
    this.events = []
    this.scoreTime = time
    this.exchange = null
    this.notes = [ringsideNotes(), ringsideNotes()]
    this.peakDeficit = [0, 0]
    this.seenLeader = null
    this.lastLeadCall = null
    this.stableSince = time
    this.lastTick = null
  }

  opening() {
    this.introduceBuilds = true
    return { subject: this.names[0], kind: 'vs' + this.names[1] }
  }

  finish(match) {
    return match.winner === 2
      ? { subject: 'neutral', kind: 'tie' }
      : { subject: this.names[match.winner], kind: 'win' }
  }

  note(kind, side, time, priority, projectile) {
    const subject = this.names[side]
    if (time - (this.used.get(subject + '/' + kind) ?? -100) < 5) return
    if (this.play && this.play.until >= time && this.play.priority > priority) return
    this.play = { subject, kind, side, priority, time, until: time + 1.05, seq: this.seq, projectile }
  }

  observe(match) {
    const { time, robots } = match
    while (this.events.length && time - this.events[0].time > 8) this.events.shift()
    for (const e of match.events) {
      const i = e.side,
        defender = 1 - i
      this.events.push({
        seq: ++this.seq, time, side: i, kind: e.kind, weapon: e.weapon, evaded: e.evaded,
        damage: e.damage, clean: e.kind === 'hit' && !e.flanking && !e.doubleHit,
        saved: e.shellSaved, short: e.outOfReach, travel: e.travel, missedAim: e.missedAim,
        fired: e.kind === 'launch' || e.kind === 'beam' ||
          (e.weapon < 2 && ['hit', 'guard', 'miss'].includes(e.kind)),
        duringSwap: robots[defender].rest && robots[defender].swapping,
        shotId: e.shotId, beamId: e.beamId, duringRefill: robots[defender].rest
      })
      const note = this.notes[i],
        other = this.notes[defender]
      if (e.kind === 'hit' || e.kind === 'guard' || e.kind === 'miss') {
        if (e.outOfReach) note.shortSwings++
        if (e.evaded) {
          other.dodgedMisses++
          const mover = robots[defender],
            attacker = robots[i]
          if (
            mover.s.speed > attacker.s.speed &&
            (match.rules < STEEL_RULES
              ? mover.s.speed * mover.s.mass > attacker.s.speed * attacker.s.mass + 0.001
              : partGain('motor', mover.build.motor) > partGain('motor', attacker.build.motor))
          )
            other.quickEvades++
        }
        other.shellSaved += e.shellSaved || 0
        note.shellSaved += e.counterShellSaved || 0
        if (e.damage > 0) note.heaviest = Math.max(note.heaviest, e.damage)
        if (e.reply > 0) other.heaviest = Math.max(other.heaviest, e.reply)
      }
      if (e.kind === 'miss' && e.evaded) this.note('evaded', defender, time, 7)
      else if (e.kind === 'miss' && e.outOfReach) this.note('shortSwing', defender, time, 4)
      else if (e.kind === 'guard') this.note(e.reply ? 'counter' : 'guard', defender, time, 6)
      else if (e.kind === 'hit') {
        if (robots[defender].rest) note.rechargeHits++
        const tool = e.naturalAttack==='claws' ? 'pinch' :
          e.weapon < 0 || robots[i].build.weapon < 0 ? 'bash' : [e.cornerRules ? 'glove' : 'bump', e.cornerRules ? 'hammer' : 'brush', 'pop', match.rules < STEEL_RULES ? 'waveHit' : 'laserHit'][e.weapon]
        this.note(e.doubleHit ? 'combo' : e.flanking ? 'flank' : tool || 'bash', i, time, e.doubleHit || e.flanking ? 7 : 5)
      } else if (e.kind === 'tailflip') this.note('tailflip',i,time,6)
      else if (e.kind === 'launch') {
        this.note('bubble', i, time, 3, e.shotId)
      } else if (e.kind === 'beam' || e.kind === 'beamFire') this.note(e.kind, i, time, 3, e.beamId)
      else if (e.kind === 'wave') this.note('wave', i, time, 2)
      else if (e.kind === 'dash' || e.kind === 'dodge') {
        this.note(e.kind, i, time, 4)
      } else if (e.kind === 'charge') this.note(e.corner ? 'corner' : 'rest', i, time, 3)
    }
  }

  analysis(match, gap, leader) {
    if (leader === null) {
      const full = match.robots.every((r) => r.hp === r.s.hp)
      const kind = full ? 'reasonFull' : 'reasonEven'
      if (match.time - (this.used.get('neutral/' + kind) ?? -100) >= 14) return { subject: 'neutral', kind }
      return null
    }
    if (match.time - this.stableSince < 0.36) return null
    const behind = 1 - leader
    const side = this.names[leader],
      p = match.robots[leader],
      q = match.robots[behind]
    const mine = this.notes[leader],
      theirs = this.notes[behind]
    let kind
    if (this.lastLeadCall !== null && this.lastLeadCall !== leader) kind = 'reasonComeback'
    this.lastLeadCall = leader
    if (!kind && this.peakDeficit[behind] - Math.abs(gap) > 0.11) {
      this.peakDeficit[behind] = Math.abs(gap)
      return { subject: this.names[behind], kind: 'reasonClose' }
    }
    if (!kind) {
      // Prefer a new, directly evidenced explanation to repeating a general
      // comparison. The shield, side and range cues describe actual contacts.
      const candidates = [
        ['reasonReach', p.longHits > 0 && theirs.shortSwings >= 2 && p.s.tool.reach > q.s.tool.reach],
        ['reasonRecharge', mine.rechargeHits > 0],
        ['reasonWheels', mine.quickEvades > 0],
        ['reasonArmor', mine.shellSaved >= p.s.hp * 0.03 && p.s.armor > q.s.armor],
        ['reasonFlank', p.flanks > 0],
        ['reasonRange', p.longHits > 0],
        ['reasonDodge', mine.dodgedMisses > 0],
        ['reasonBlocks', p.blocks >= 2 && p.blocks > q.blocks],
        ['reasonMisses', q.misses >= 2 && q.misses > p.misses],
        ['reasonHits', p.hits >= 2 && p.hits > q.hits],
        ['reasonFirst', p.hits === 1 && q.damage === 0],
        ['reasonForce', theirs.heaviest > 0 && mine.heaviest > theirs.heaviest + 0.8],
        ['reasonLead', true]
      ]
      let oldest = Infinity
      for (const [candidate, verified] of candidates) {
        const last = this.used.get(side + '/' + candidate) ?? -100
        if (verified && last < oldest) {
          kind = candidate
          oldest = last
        }
      }
    }
    return { subject: side, kind }
  }

  compareStats(match, leader, traits) {
    if (leader === null || !(match.rules >= CORNER_RULES)) return null
    const p = match.robots[leader], q = match.robots[1 - leader]
    const mine = this.events.filter(e => e.side === leader)
    const theirs = this.events.filter(e => e.side !== leader)
    const cleanHit = plays => Math.max(0, ...plays.filter(e => e.clean).map(e => e.damage || 0))
    const myHit = cleanHit(mine), theirHit = cleanHit(theirs)
    const power = bot => bot.s.tool.power * strikeForce(bot.build, bot.s)
    const shots = mine.filter(e => e.fired), otherShots = theirs.filter(e => e.fired)
    const span = shots.length > 1 && shots.at(-1).time - shots[0].time
    const otherSpan = otherShots.length > 1 && otherShots.at(-1).time - otherShots[0].time
    const evidence = [
      ['Speed', p.s.speed > q.s.speed * 1.05 && theirs.some(e => e.evaded)],
      ['Power', myHit > theirHit * 1.1 && theirHit > 0 && power(p) > power(q) * 1.08],
      ['Battery', p.s.capacity > q.s.capacity * 1.05 && mine.some(e => e.clean && e.duringSwap)],
      ['Armor', p.s.armor > q.s.armor + .025 && theirs.some(e => e.saved >= 1 && (e.kind === 'hit' || e.kind === 'guard'))],
      ['Aim', p.s.aim > q.s.aim && trackingChance(p,q) > trackingChance(q,p) + .04 &&
        theirs.some(e => e.missedAim && !e.evaded) && mine.some(e => e.clean && e.weapon >= 2)],
      ['Quick', p.s.tempo > q.s.tempo && readyHitsPerSecond(p.build,p.s) > readyHitsPerSecond(q.build,q.s) * 1.05 &&
        otherSpan > 0 && shots.length > otherShots.length && span/(shots.length-1) < otherSpan/(otherShots.length-1) &&
        mine.some(e => e.clean)],
      ['Reach', p.s.tool.reach > q.s.tool.reach && theirs.some(e => e.short) && mine.some(e => e.travel >= 1.55 && e.clean)]
    ]
    const side = leader === 0 ? 'Home' : 'Away'
    const choices = evidence.filter(([name, observed]) => observed && (!traits || traits.includes(name))).map(([name]) => 'reply' + side + name)
    choices.sort((a, b) => (this.used.get(a) ?? -100) - (this.used.get(b) ?? -100))
    return choices.find(kind => match.time - (this.used.get(kind) ?? -100) > 16) || null
  }

  nextCall(match) {
    // Some views sample the same fixed step more than once.
    if (this.lastTick === match.time) return null
    this.lastTick = match.time
    this.observe(match)
    const time = match.time,
      gap = healthGap(match)
    const leader = gap > 0.055 ? 0 : gap < -0.055 ? 1 : null
    const gapSign = Math.sign(gap)
    if (this.gapSign && gapSign && this.gapSign !== gapSign) this.peakDeficit.fill(0)
    if (gapSign) this.gapSign = gapSign
    for (let i = 0; i < 2; i++) this.peakDeficit[i] = Math.max(this.peakDeficit[i], i ? gap : -gap)
    if (leader !== this.seenLeader) {
      this.seenLeader = leader
      this.stableSince = time
    }
    if (leader !== null) {
      if (this.lastClearLeader != null && leader !== this.lastClearLeader) this.leadChanged = time
      this.lastClearLeader = leader
    }
    if (time < this.next || match.winner !== null) return null
    if (this.introduceBuilds && match.rules >= CORNER_RULES) {
      this.introduceBuilds = false
      const measures = [
        ['Speed', p => p.s.speed], ['Power', p => p.s.tool.power * strikeForce(p.build,p.s)],
        ['Armor', p => p.s.hp / (1 - p.s.armor)], ['Battery', p => p.s.capacity / p.pushCost],
        ['Aim', p => p.s.aim], ['Quick', p => readyHitsPerSecond(p.build,p.s)],
        ['Reach', p => p.s.tool.reach]
      ]
      let best = .14, cue = null
      for (const [trait, measure] of measures) {
        const [a,b] = match.robots.map(measure)
        const difference = Math.abs(Math.log(a / b))
        const side = a > b ? 0 : 1
        if (difference <= best) continue
        // A low-drain weapon can last longer even with the smaller pack.
        // Only describe the physical part when both comparisons agree.
        if (trait === 'Battery' && match.robots[side].s.capacity <= match.robots[1-side].s.capacity) continue
        if (trait === 'Armor' && match.robots[side].s.armor <= match.robots[1-side].s.armor) continue
        best = difference
        cue = { kind: 'replyBuild' + trait, names: this.names, subject: this.names[side], side }
      }
      if (cue) { this.next = time + 2.8; return cue }
    }
    if (this.scoreFollow) {
      // The named lead was true when Daniel called it. Samantha describes
      // contacts already witnessed on that play, even if the bars cross again.
      const stat = this.scoreStat
      this.scoreStat = null
      const analysis = stat
        ? this.take(stat, { subject: this.names[this.scoreSide], kind: 'lead', side: this.scoreSide })
        : this.analysis(match, gap, leader)
      if (stat) this.used.set(stat, time)
      this.scoreFollow = false
      if (analysis) {
        this.used.set(analysis.subject + '/' + analysis.kind, time)
        this.next = time + 2.8
        return { ...analysis, side: this.names.indexOf(analysis.subject), names: this.names, replyTo: 'lead' }
      }
    }
    if (this.exchange) {
      const previous = this.exchange
      this.exchange = null
      const kind = responseTo(previous, this.events, match.robots)
      this.next = time + 2.7
      if (['replyHitAgain', 'replyReturned'].includes(kind) && leader !== null &&
          this.leadChanged >= previous.time && time - this.leadChanged < 2.5 &&
          time - (this.used.get('comeback') ?? -100) > 8) {
        this.used.set('comeback', time)
        return { kind: 'reasonComeback', subject: this.names[leader], side: leader, names: this.names,
          replyTo: previous.kind }
      }
      // Answer a named contact with something both robots actually showed.
      // A useful comparison is still true when the health bars are level.
      const earnedVerdict = kind !== 'reply' + topics[previous.kind]
      const traits = contactTraits[previous.kind]
      if (!earnedVerdict && traits && time - (this.lastTraitReply ?? -100) >= 6) {
        const side = previous.kind === 'corner' ? 1 - previous.side : previous.side
        const stat = this.compareStats(match, side, traits)
        if (stat) {
          this.used.set(stat, time)
          this.lastTraitReply = time
          return this.take(stat, { ...previous, side, subject: this.names[side] }, { replyTo: previous.kind })
        }
      }
      return this.take(kind, previous, { replyTo: previous.kind })
    }
    // Give an observed match-up a turn even in a busy exchange, after the
    // previous analyst has finished. Check the lead again before the reply.
    if ((leader === null || time - this.stableSince >= .28 || Math.abs(gap) > .12) &&
        time - this.scoreTime >= (this.scoreTime === 0 ? 3.6 : 7)) {
      // The trailing bot can still have the faster wheels or the tougher
      // armor. Ask about that observed play even while its health bar is lower.
      const first = leader ?? (gap >= 0 ? 0 : 1)
      for (const side of [first, 1 - first]) {
        const stat = this.compareStats(match, side)
        if (stat) return this.callLead(time, side, stat)
      }
    }
    if (this.play?.until >= time) {
      const play = this.play
      this.play = null
      this.used.set(play.subject + '/' + play.kind, time)
      if (match.rules < STEEL_RULES) {
        this.next = time + 3.1
        return { kind: play.kind, subject: play.subject, names: this.names, side: play.side }
      }
      this.exchange = play
      this.next = time + 1.65
      // Work a named call into the conversation when the archival take
      // describes the current tool. New equipment always uses the new names.
      const knownCall = ['guard', 'counter', 'flank', 'evaded', 'shortSwing', 'dash', 'combo',
        'dodge', 'bump', 'bash', 'rest'].includes(play.kind)
      const kind = 'call' + topics[play.kind]
      const voiced = this.take(kind, play)
      if (knownCall && voiced.variant === 1)
        return { kind: play.kind, subject: play.subject, names: this.names, side: play.side }
      return voiced
    }
    // A lull leaves room to look at the scoreboard. Avoid cutting into an
    // exchange to recite a score; the finish is announced separately.
    if (time - this.scoreTime < 9 || leader === null || time - this.stableSince < .6) return null
    return this.callLead(time, leader)
  }

  callLead(time, leader, stat = null) {
    this.scoreStat = stat
    this.scoreSide = leader
    this.scoreTime = time
    this.scoreFollow = true
    this.next = time + 1.65
    return { kind: 'lead', question: stat?.replace(/^reply(?:Home|Away)/, 'ask'), subject: this.names[leader], side: leader, names: this.names }
  }

  take(kind, play, extra) {
    const take = this.takes.get(kind) ?? (this.bout + play.side)
    this.takes.set(kind, take + 1)
    const variant = take % boothLines[kind].length
    return { kind, variant, topic: play.kind, subject: play.subject, side: play.side, names: this.names, ...extra }
  }
}
