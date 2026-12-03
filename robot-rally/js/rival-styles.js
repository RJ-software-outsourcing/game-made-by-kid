// Chassis chooses the stat sheet. Each cup opponent has its own arena body.
const entries = [
  [
    ['jester', 'Iron Reaper'], ['rex', 'Copper Rex'], ['jester', 'Kiln Warden'],
    ['rex', 'Iron Fossil'], ['jester', 'Steel Revenant'], ['rex', 'Scrap Raptor']
  ], [
    ['manta', 'Night Manta'], ['wasp', 'Jet Hornet'], ['manta', 'Chrome Kite'],
    ['wasp', 'Ash Hornet'], ['wasp', 'Needle Wasp'], ['manta', 'Phantom Wing']
  ], [
    ['frog', 'Rift Mantis'], ['rex', 'Vault Raptor'], ['frog', 'Iron Locust'],
    ['rex', 'Thunder Rex'], ['frog', 'Razor Mantis'], ['rex', 'Jumping Fossil']
  ], [
    ['hydra', 'Furnace Hydra'], ['shrimp', 'Goldback Shrimp'], ['kraken', 'Boiler Kraken'],
    ['hydra', 'Cinder Hydra'], ['kraken', 'Abyss King'], ['scorpion', 'Solar Scorpion']
  ]
]
const finishes = ['#85412f','#415b62','#635366','#836245','#4d6153','#4e566c']
export function rivalStyle(stage, variant) {
  const [shape, name] = entries[stage][variant]
  const ability = shape === 'shrimp' ? 'tailflip' : stage === 1 ? 'flight' : stage === 2 ? 'jump' : stage === 3 ? 'lock' : null
  return { shape, name, ability, color: shape === 'shrimp' ? '#c39a42' : finishes[variant] }
}

// Ground predators carry forward-facing weapons on an articulated limb or jaw.
export const turnsToFire = shape => !['manta','wasp'].includes(shape)

export function altitude(bot, time) {
  if (bot.special === 'flight') return 1.23 + .09 * Math.sin(time * 3)
  if (bot.special === 'jump' && !bot.rest) {
    const phase = (time + bot.build.chassis * .31) % 3.9
    if (phase < .86) return .94 * Math.sin(Math.PI * phase / .86)
  }
  return 0
}

// A tail flick has a short gather, a backwards burst and a recovery.
// The same phase drives the translation and the six linked tail segments.
export function curlPhase(bot,time) {
  const age=time-(bot.flipAt ?? -10)
  if(age<0 || age>=.65 || bot.rest) return 0
  if(age<.14) return .28*age/.14
  if(age<.30) return .28+.72*(age-.14)/.16
  return (1-(age-.30)/.35)**2
}
