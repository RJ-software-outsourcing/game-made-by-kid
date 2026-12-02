// Chassis chooses the stat sheet. Each cup opponent has its own arena body.
const entries = [
  [
    ['jester', 'Tin Harlequin'], ['rex', 'Copper Rex'], ['jester', 'Sawtooth Jester'],
    ['rex', 'Iron Fossil'], ['jester', 'Jack-in-the-Box'], ['rex', 'Scrap Raptor']
  ], [
    ['manta', 'Night Manta'], ['wasp', 'Jet Hornet'], ['manta', 'Chrome Kite'],
    ['wasp', 'Boiler Bee'], ['wasp', 'Needle Wasp'], ['manta', 'Phantom Wing']
  ], [
    ['frog', 'Piston Toad'], ['rex', 'Vault Raptor'], ['frog', 'Iron Bullfrog'],
    ['rex', 'Thunder Rex'], ['frog', 'Spring Hopper'], ['rex', 'Jumping Fossil']
  ], [
    ['hydra', 'Furnace Hydra'], ['scorpion', 'Royal Stinger'], ['kraken', 'Boiler Kraken'],
    ['hydra', 'Crown Hydra'], ['kraken', 'Abyss King'], ['scorpion', 'Solar Scorpion']
  ]
]
const finishes = ['#b94c34','#347e91','#9164af','#aa6f2e','#438d68','#495ebe']
export function rivalStyle(stage, variant) {
  const [shape, name] = entries[stage][variant]
  const ability = stage === 1 ? 'flight' : stage === 2 ? 'jump' : null
  return { shape, name, ability, color: finishes[variant] }
}

export function altitude(bot, time) {
  if (bot.special === 'flight') return 1.23 + .09 * Math.sin(time * 3)
  if (bot.special === 'jump' && !bot.rest) {
    const phase = (time + bot.build.chassis * .31) % 3.9
    if (phase < .86) return .94 * Math.sin(Math.PI * phase / .86)
  }
  return 0
}
