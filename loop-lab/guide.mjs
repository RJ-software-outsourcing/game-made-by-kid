import { byJob } from './fieldwork.mjs'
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
  pump: 'Pump air into the flat tyre. The van levels out and drives away.',
  signal:
    'Raise the red STOP sign. Wait for the engine to brake at the stop line. Cross on green and walk over the bridge.',
  frost:
    'Freeze the red-hot boiler. The piston stops driving the gears, the press lifts and ice coats the boiler.',
  snips: 'Snip the ribbon between the posts. Both loose ends curl away from the lane.',
  fan: 'Aim the fan at the bottom row. The cards lose their support and flutter away.',
  magnet: 'Pull the iron pieces to the magnet. Swing outwards and let them scatter off the track.',
  carrot: 'Toss the carrot onto the grass. The rabbit hops over to nibble it.',
  umbrella: 'Open the umbrella overhead. Rain rolls off the rim while KIP walks underneath.',
  ...byJob((j) => j[5]),
}
export function demonstration(kind, trialTool) {
  const level = testBench(kind, trialTool ?? kind)
  level.pair = trialTool !== undefined
  level.demo = true
  level.startOffset = 0.64
  // Only the straight between home and the start of the bend is built.
  const half = kind === 'signal' ? 3.91 : 3.6
  level.nodes = {
    home: [-half, 0],
    east: [half + 1.32, 0],
    rear: [half + 1.32, -6],
    west: [-7, -6],
    bend: [-7, 0],
  }
  level.stops[0].t = 0.5
  return level
}
