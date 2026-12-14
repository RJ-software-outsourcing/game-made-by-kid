import { gear, testBench } from './rules.mjs'

// Use the same art order and station definitions as the game and the test bench.
export const tools = Object.keys(gear)
export const lessons = {
  jet: 'Fly around the live rails, then cut thrust to land on the far bank.',
  hammer: 'Strike the seam twice. The cracked panels break away to either side.',
  board: 'Spread KIP’s weight across the water and surf the wake to the other side.',
  foam: 'Sweep foam over the grate to smother the flames, one jet at a time.',
  cell: 'Plug into the empty socket. The shutter lifts when the meter fills up.',
  boots: 'Clamp one foot to the steel track while the other steps into the crosswind.',
  striker: 'Tap the first domino. The last one sends the ball rolling into the pins.',
  spring: 'Compress the spring, then bounce over the spinning bar.',
  prism: 'Split a beam into three colours. The train pulls aside and the crossing light turns green.',
  frost: 'Cool the boiler to drop the steam pressure. The spring pulls the press back up.',
  chime: 'Match the crystals’ pitch. The vibrations break them down one by one.',
  fan: 'Blow on the wind wheel. It winds in the cable and pulls KIP’s trolley across.',
  magnet: 'Lift the iron blocks without touching them and sort them into the side bins.',
  seed: 'Grow a carrot in the planter. The hungry robot bunny hops off the track for a snack.',
  bubble: 'Blow a bubble around KIP. Bees slide around the outside as KIP floats past.',
}
export function demonstration(kind) {
  const level = testBench(kind, kind)
  level.demo = true
  level.startOffset = 0.64
  // Only the straight between home and the start of the bend is built.
  level.nodes = { home: [-3.6, 0], east: [4.92, 0], rear: [4.92, -6], west: [-7, -6], bend: [-7, 0] }
  level.stops[0].t = 0.5
  return level
}
