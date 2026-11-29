// Each half names its own robot so a child can follow either colored health bar.
export const matchupPhrases = {
  BuildSpeed: ['has faster wheels.', 'moves more slowly.'],
  BuildPower: ['has the harder hit.', 'has a lighter hit.'],
  BuildBattery: ['has a big battery.', 'has a smaller pack and needs more stops.'],
  BuildArmor: ['has thicker armor.', 'takes more damage from the same punch.'],
  BuildAim: ['has a sharper sight.', 'has a harder time aiming.'],
  BuildQuick: ['gets ready to hit again sooner.', 'needs more time between hits.'],
  BuildReach: ['can shoot from far away.', 'needs to get closer to hit.'],
  Speed: ['is faster and got away!', 'was too slow to catch it.'],
  Power: ['hits harder!', 'landed a softer hit.'],
  Battery: ['has a bigger battery and kept fighting.', 'ran out and took a hit.'],
  Armor: ['has thick armor. It softened that hit!', 'has thinner armor.'],
  Aim: ['aims better and hit the mark!', 'missed the shot.'],
  Quick: ['gets ready fast and hit more often.', 'waits longer between hits.'],
  Reach: ['can hit from far away!', 'has to get closer.']
}
export const matchupTraits = Object.keys(matchupPhrases)
export function matchupWords(trait, side, names) {
  return matchupPhrases[trait].map((words, i) => names[i ? 1 - side : side] + ' ' + words)
}
