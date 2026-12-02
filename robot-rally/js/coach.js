import { slots, partFor, modes, frames, parts, partGain, ability, strikeForce } from './catalog.js'
import { endurancePercent } from './endurance.js'

export function attemptSummary(match, stage, draw = 0) {
  const [own, rival] = match.robots
  return { stage, ...(draw ? { draw } : {}), rules: match.rules, build: { ...own.build }, own: endurancePercent(own), rival: endurancePercent(rival) }
}
export function compareAttempts(before, after, name) {
  if (!before || before.stage !== after.stage || before.draw !== after.draw || before.rules !== after.rules) return ''
  const changed = slots.filter((s) => before.build[s.id] !== after.build[s.id])
  const changedStyle = before.build.mode !== after.build.mode, changedBody = before.build.chassis !== after.build.chassis
  if (!changed.length && !changedStyle && !changedBody && before.own === after.own && before.rival === after.rival)
    return 'Same parts, same result. Try changing one part.'
  const lead =
    changedStyle ? 'With ' + modes[after.build.mode].name + ', ' :
    changedBody ? 'With ' + frames[after.build.chassis].name + ', ' :
    changed.length === 1 ? 'With ' + partFor(changed[0].id, after.build[changed[0].id]).name + ', ' : ''
  if (before.rival !== after.rival)
    return lead + name + ' finished with ' + after.rival + '% health. Last time it had ' + before.rival + '%.'
  if (before.own !== after.own)
    return lead + 'your bot finished with ' + after.own + '% health. Last time it had ' + before.own + '%.'
  return 'Both bots had the same health left as last time.'
}
export function coachingTip(match, round) {
  const [own, rival] = match.robots
  if (match.winner === 0) {
    if (own.flanks > 0)
      return 'You got past the shield for ' + own.flanks + (own.flanks === 1 ? ' side hit!' : ' side hits!')
    if (own.blocks > 0) return 'Your shield caught ' + own.blocks + (own.blocks === 1 ? ' hit.' : ' hits.')
    if (own.longHits > 0)
      return 'You landed ' + own.longHits + (own.longHits === 1 ? ' hit' : ' hits') + ' from far away.'
    return (
      'Your ' +
      partFor('weapon', own.build.weapon).name +
      ' landed ' +
      own.hits +
      (own.hits === 1 ? ' hit.' : ' hits.')
    )
  }
  const name = round.rival
  if (rival.blocks >= 2) return name + ' blocked ' + rival.blocks + ' of your hits.'
  if (rival.evades >= 2) return name + ' dodged ' + rival.evades + ' of your attacks.'
  if (rival.flanks >= 2) return name + ' hit your open side ' + rival.flanks + ' times.'
  if (rival.longHits) return name + ' landed ' + rival.longHits + (rival.longHits === 1 ? ' hit' : ' hits') + ' from far away.'
  if (own.rests >= 3 && rival.rests < own.rests)
    return name + ' took fewer battery breaks. Your bot needed ' + own.rests + '.'
  if (own.misses > own.hits && rival.hits)
    return name + ' landed ' + rival.hits + (rival.hits === 1 ? ' hit.' : ' hits.') +
      ' Your bot missed ' + own.misses + (own.misses === 1 ? ' attack.' : ' attacks.')
  if (match.winner === 2) return 'Both bots finished with the same health.'
  if (rival.hits > own.hits) return name + ' landed more hits. ' + rival.hits + ' to your ' + own.hits + '.'
  return name + ' kept ' + endurancePercent(rival) + '% of its health.'
}

// Rank observed differences by health points. A large rating alone cannot
// explain a win when that part never affected a hit.
export function cornerLesson(match, ownName, rivalName) {
  const [own, rival] = match.robots
  const hits = count => count + (count === 1 ? ' hit' : ' hits')
  const choices = []
  function add(weight, stat, why, next) {
    if (weight > 0) choices.push({ weight, stat, why, next })
  }
  const ownBlow = own.cleanDamage / (own.cleanHits || 1)
  const rivalBlow = rival.cleanDamage / (rival.cleanHits || 1)
  const stronger = rival.s.tool.power * strikeForce(rival.build,rival.s) > own.s.tool.power * strikeForce(own.build,own.s)
  if (stronger && own.cleanHits && rival.cleanHits)
    add((rivalBlow - ownBlow) * rival.cleanHits, 'shell',
      rivalName + ' hit harder. A hit took about ' + Math.round(rivalBlow) + ' health. ' + ownName + ' took off ' + Math.round(ownBlow) + '.',
      'Try thicker armor to take less damage from each hit.')
  if (rival.openHits)
    add(rival.openDamage, 'cell', rivalName + ' landed ' + hits(rival.openHits) + ' while ' + ownName + ' needed a new battery.',
      'Try a bigger battery so you can stay and fight longer.')
  if (rival.s.tool.reach > own.s.tool.reach)
    add(rival.outsideReach, 'motor', rivalName + ' hit from far away. ' + ownName + ' had to get closer.',
      'Try faster wheels to catch up before the next shot.')
  if (rival.s.armor > own.s.armor)
    add(rival.savedByShell - own.savedByShell, 'weapon', rivalName + ' had thicker armor. It saved about ' + Math.round(rival.savedByShell) + ' health.',
      'Try a harder hit to get through that armor.')
  add(rival.flankBonus, 'motor', rivalName + ' got past ' + ownName + '’s shield and landed ' + hits(rival.flanks) + ' from the side.',
    'Try faster wheels to move out of the way.')
  add(rival.savedByGuard - own.savedByGuard, 'motor', rivalName + ' blocked ' + hits(rival.blocks) + ' from ' + ownName + '.',
    'Try faster wheels and circle to hit the open side.')
  if (rival.s.speed > own.s.speed && rival.evades > 0)
    add(rival.evades * Math.max(8, ownBlow), 'motor', rivalName + ' was faster and dodged ' + hits(rival.evades) + '.',
      'Try faster wheels to keep up.')
  if (rival.cleanHits > own.cleanHits && own.misses > rival.misses && rival.s.aim > own.s.aim)
    add((own.misses - rival.misses) * Math.max(6,ownBlow * .5), 'lens',
      rivalName + ' aimed better. ' + ownName + ' missed ' + hits(own.misses) + '.', 'Try a better sight to land more hits.')
  const fallback = rival.hits > own.hits
    ? { stat: 'brain', why: rivalName + ' landed ' + hits(rival.hits) + '. ' + ownName + ' landed ' + own.hits + '.',
        next: 'Try a quicker timer to get another turn to hit.' }
    : { stat: 'weapon', why: match.winner === 2 ? 'Both bots finished with the same health.' :
        rivalName + ' kept ' + endurancePercent(rival) + '% of its health. ' + ownName + ' kept ' + endurancePercent(own) + '%.',
        next: 'Try a stronger weapon to take off more health with each hit.' }
  const best = choices.sort((a, b) => b.weight - a.weight)[0] ?? fallback
  const canBoost = id => parts[id].some((_, i) => partGain(id, i) > partGain(id, own.build[id]))
  if (canBoost(best.stat)) return best
  const alternatives = [
    ['cell', 'Try a bigger battery to get more turns before each stop.'],
    ['shell', 'Try thicker armor to stay in the fight longer.'],
    ['brain', 'Try a quicker timer for another turn to hit.'],
    ['weapon', 'Try a stronger weapon to take off more health with each hit.']
  ]
  const next = alternatives.find(([id]) => canBoost(id))
  return next ? { ...best, stat: next[0], next: next[1] } : best
}

export function roundDebrief(match,names) {
  if (match.winner === 2) return ''
  const win = match.winner, lose = 1 - win
  const a = match.robots[win], b = match.robots[lose]
  const mean = p => p.cleanDamage / (p.cleanHits || 1)
  const evidence = [
    ['weapon', (mean(a)-mean(b))*Math.min(a.cleanHits,b.cleanHits), 'Each clear hit took about ' + Math.round(mean(a)) + ' health.'],
    ['cell', a.openDamage, 'It landed ' + a.openHits + ' hits while the other bot needed a battery.'],
    ['shell', a.savedByShell-b.savedByShell, 'Its armor saved about ' + Math.round(a.savedByShell) + ' health.'],
    ['lens', (b.misses-a.misses)*6, names[lose] + ' missed ' + b.misses + ' times.'],
    ['brain', (a.hits-b.hits)*6, 'It landed ' + a.hits + ' hits to ' + b.hits + '.'],
    ['motor', a.evades*9, 'It got out of the way ' + a.evades + ' times.']
  ].filter(([id,weight]) => weight > 0 && ability(a.build,id) >= ability(b.build,id) + 5 &&
    (id !== 'motor' || a.s.speed > b.s.speed) && (id !== 'cell' || a.rests < b.rests)).sort((x,y) => y[1]-x[1])
  const top = evidence[0]
  let line
  if (top) {
    const id = top[0], stat = slots.find(s => s.id === id).stat
    line = stat + ': ' + names[win] + ' had ' + ability(a.build,id) + '. ' + names[lose] + ' had ' + ability(b.build,id) + '. ' + top[2].replace(/^It /,names[win]+' ')
  } else {
    const lesson = cornerLesson({...match, robots:[b,a], winner:1},names[lose],names[win])
    line = lesson.why
    const gap = slots.map(s => ({ slot:s, points:ability(a.build,s.id)-ability(b.build,s.id) }))
      .sort((x,y) => y.points-x.points)[0]
    if (gap.points >= 5) line += ' ' + gap.slot.stat + ' was ' + ability(a.build,gap.slot.id) +
      ' for ' + names[win] + ' and ' + ability(b.build,gap.slot.id) + ' for ' + names[lose] + '.'
  }
  if (a.planDamage >= 1) line += ' The fight plan added ' + Math.round(a.planDamage) + ' damage.'
  return line
}
