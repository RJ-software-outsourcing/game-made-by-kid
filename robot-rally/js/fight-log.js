import { clockLeft } from './match.js'

export function fightLine(event, names) {
  const who = names[event.side],
    target = names[1 - event.side]
  switch (event.kind) {
    case 'win':
      return who + ' wins!'
    case 'tie':
      return 'The bout ends in a tie.'
    case 'hit':
      if(event.naturalAttack==='claws') return who+' pinches '+target+' with its little claw!'
      if (event.doubleHit) return who + ' lands two quick hits on ' + target + '!'
      if (event.flanking) return who + ' hits the open side of ' + target + '.'
      if (event.weapon === 2) return who + ' hits ' + target + ' with a rocket.'
      if (event.weapon === 3) return who + ' hits ' + target + (event.beamId ? ' with a laser.' : ' with a wave.')
      if (event.cornerRules && event.weapon === 1) return who + ' lands a hammer hit on ' + target + '.'
      if (event.cornerRules && event.weapon === 0) return who + ' punches ' + target + '.'
      if (event.weapon === 1) return who + ' sweeps ' + target + '.'
      return who + ' bumps ' + target + '.'
    case 'guard':
      if(event.naturalAttack==='claws') return target+' blocks '+who+'’s claw!'
      return target + ' blocks ' + who + (event.reply ? ' and hits back!' : '.')
    case 'miss':
      if(event.naturalAttack==='claws') return who+' snaps its claw. It misses '+target+'!'
      if (event.evaded) return target + ' dodges ' + who + (event.weapon === 2 ? '’s rocket!' : '’s swing!')
      if (event.outOfReach) return who + ' swings. ' + target + ' is out of reach.'
      if (event.weapon === 2) return who + '’s rocket misses ' + target + '.'
      if (event.weapon === 3) return who + (event.beamId ? '’s laser misses ' : '’s wave stops short of ') + target + '.'
      return who + ' misses ' + target + '.'
    case 'tailflip':
      return who + ' curls its tail and darts back!'
    case 'dodge':
      return who + ' dodges sideways.'
    case 'swap':
      return who + ' reached the pit for a new battery. Shield down!'
    case 'charge':
      if (event.corner) return who + ' is out of power. Back to the pit!'
      return who + ' starts a refill.'
    case 'ready':
      return who + ' has power again.'
    case 'dash':
      return who + ' dashes in.'
    default:
      return ''
  }
}
export class FightLog {
  constructor(root) {
    this.root = root
  }
  reset(names, rules) {
    this.rules = rules
    this.names = names
    this.lastKey = ''
    this.root.replaceChildren()
  }
  finish(winner, time) {
    this.add({ kind: winner < 2 ? 'win' : 'tie', side: winner < 2 ? winner : 0 }, time)
  }
  add(event, time, history) {
    const line = fightLine(event, this.names)
    if (!line) return
    const key = event.side + line
    if (key === this.lastKey && time - this.lastTime < 0.5) return
    this.lastKey = key
    this.lastTime = time
    const entry = {
      line,
      left: clockLeft(time, this.rules),
      side: event.kind === 'guard' || event.evaded ? 1 - event.side : event.side
    }
    if (history) {
      history.push(entry)
      if (history.length > 3) history.shift()
    } else this.append(entry)
  }
  append({ line, left, side }) {
    const row = document.createElement('li'),
      stamp = document.createElement('time')
    stamp.textContent = left + 's'
    stamp.setAttribute('aria-label', left + ' seconds left')
    row.append(stamp, document.createTextNode(line))
    row.dataset.side = side
    this.root.append(row)
    while (this.root.children.length > 3) this.root.firstElementChild.remove()
  }
}
