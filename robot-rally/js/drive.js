// The pit test and the match use the same battery and actuator. Steering,
// shields and the opponent's movement are handled by the match.
const profiles = [
  { energy: 11, windup: 0.3, cooldown: 1.14 },
  { energy: 8, windup: 0.2, cooldown: 1.1 },
  { energy: 8, windup: 0.35, cooldown: 1.1 },
  { energy: 9, windup: 0.2, cooldown: 1.46 }
]

export const energyPerPush = (build, s, mode = build.mode) => (profiles[mode] ?? profiles[0]).energy * s.draw * (s.tool?.drain ?? 1)

// A full battery and a target in reach show how often this tool can act.
export function readyHitsPerSecond(build, s) {
  const drive = (profiles[build.mode] ?? profiles[0])
  const recovery = drive.cooldown * s.tool.delay
  return build.mode === 3
    ? (2 * s.tempo) / (drive.windup * 2 + .19 + recovery)
    : s.tempo / (drive.windup + recovery)
}

export function driveState(build, s, originalRefill = false, mode = build.mode) {
  const pushCost = energyPerPush(build, s, mode)
  const reserve = Math.min(s.capacity * .73, 22 * s.draw)
  return {
    build,
    mode,
    s,
    energy: s.capacity,
    pushCost,
    readyEnergy: originalRefill ? reserve : Math.max(reserve, pushCost),
    charge: 0,
    cooldown: 0,
    rest: false,
    rests: 0,
    combo: false,
    attack: 0
  }
}

export const swapSeconds = .85
export const cornerX = 2.8

export function pitPhase(bot, match) {
  if (!bot.s.cornerBattery || match.winner !== null) return ''
  if (bot.rest) return bot.swapping ? 'swap' : 'empty'
  return match.time - (bot.readyAt ?? -Infinity) < .68 ? 'ready' : ''
}
export const swapProgress = bot => Math.min(1, (bot.swapTime || 0) / (bot.s.swapSeconds ?? swapSeconds))

export function checkBattery(p) {
  if (p.s.cornerBattery && p.charge > 0) return false
  if (p.rest) {
    if (p.s.cornerBattery ? p.energy >= p.s.capacity : p.energy >= p.readyEnergy) p.rest = false
    return false
  }
  if (p.energy >= p.pushCost) return false
  p.rest = true
  if (p.s.cornerBattery) {
    p.energy = 0
    p.swapTime = 0
    p.combo = false
  }
  p.rests++
  return true
}

export function tickDrive(p, seconds, canStart) {
  p.attack = Math.max(0, p.attack - seconds * 2.8)
  if (!p.s.cornerBattery) p.energy = Math.min(p.s.capacity, p.energy + seconds * p.s.regen * (p.rest ? 1.38 : 1))
  else if (p.rest && (p.pitX === undefined || p.swapping)) {
    const duration = p.s.swapSeconds ?? swapSeconds
    p.swapTime = Math.min(duration, p.swapTime + seconds)
    if (p.swapTime >= duration) p.energy = p.s.capacity
  }
  p.cooldown = Math.max(0, p.cooldown - seconds)
  const drive = (profiles[p.mode] ?? profiles[0])
  if (p.charge > 0) {
    p.charge = Math.max(0, p.charge - seconds)
    if (p.charge > 0) return false
    p.attack = 1
    const second = p.mode === 3 && !p.combo && p.energy >= p.pushCost
    p.cooldown = (second ? 0.19 : drive.cooldown * (p.s.tool?.delay ?? 1)) / p.s.tempo
    p.combo = second
    return true
  }
  if (canStart) {
    p.energy -= p.pushCost
    p.charge = drive.windup / p.s.tempo
    p.windupDuration = p.charge
  }
  return false
}
