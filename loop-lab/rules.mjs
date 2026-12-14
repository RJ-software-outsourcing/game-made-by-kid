import { buildTrials } from './trials.mjs'
// Every physical copy has its own inventory index. A large tool is still one stack entry.
export const gear = {
  jet: {
    name: 'Jet pack',
    size: 2,
    obstacle: 'Live gap',
    action: 'Banking around the live gap',
    span: 1.58,
  },
  hammer: {
    name: 'Hammer',
    size: 1,
    obstacle: 'Breakaway wall',
    action: 'Breaking the wall',
    span: 1.22,
  },
  board: {
    name: 'Float board',
    size: 2,
    obstacle: 'Water lock',
    action: 'Riding the current',
    span: 1.58,
  },
  foam: { name: 'Foam can', size: 1, obstacle: 'Burner', action: 'Cooling the burner', span: 1.13 },
  cell: {
    name: 'Power cell',
    size: 1,
    obstacle: 'Power gate',
    action: 'Charging the gate',
    span: 1.02,
  },
  boots: {
    name: 'Mag boots',
    size: 2,
    obstacle: 'Wind tunnel',
    action: 'Holding against the wind',
    span: 1.52,
  },
  striker: {
    name: 'Striker',
    size: 1,
    obstacle: 'Domino bowl',
    action: 'Bowling with dominoes',
    span: 1.48,
  },
  spring: {
    name: 'Pogo pad',
    size: 2,
    obstacle: 'Turnstile',
    action: 'Vaulting the sweep arm',
    span: 1.36,
  },
  prism: {
    name: 'Prism',
    size: 1,
    obstacle: 'Rail crossing',
    action: 'Lighting the train signal',
    span: 1.15,
  },
  frost: {
    name: 'Frost coil',
    size: 2,
    obstacle: 'Steam press',
    action: 'Cooling the boiler',
    span: 1.55,
  },
  chime: {
    name: 'Tuning fork',
    size: 1,
    obstacle: 'Crystal choir',
    action: 'Finding the resonant note',
    span: 1.25,
  },
  fan: {
    name: 'Turbo fan',
    size: 1,
    obstacle: 'Wind trolley',
    action: 'Winching the trolley across',
    span: 1.49,
  },
  magnet: {
    name: 'Flux magnet',
    size: 2,
    obstacle: 'Scrap pile',
    action: 'Sorting the scrap',
    span: 1.32,
  },
  seed: {
    name: 'Seed pod',
    size: 1,
    obstacle: 'Hungry bunny',
    action: 'Growing a carrot snack',
    span: 1.52,
  },
  bubble: {
    name: 'Bubble wand',
    size: 2,
    obstacle: 'Bee swarm',
    action: 'Shielding KIP from the swarm',
    span: 1.42,
  },
}
const S = (edge, kind, t = 0.5) => ({ edge, kind, t })
const originals = [
  {
    name: 'First Flight',
    lesson: 'Pack for the live gap, then the breakaway wall.',
    capacities: [3],
    stock: ['jet', 'hammer'],
    nodes: { home: [-4.4, 3.7], east: [7, 3.7], rear: [7, -3.7], west: [-7, -3.7], bend: [-7, 3.7] },
    path: ['home', 'east', 'rear', 'west', 'bend'],
    stops: [S('home', 'jet', 0.57), S('rear', 'hammer', 0.43)],
    rise: 'west',
  },
  {
    name: 'Tidal Locks',
    lesson: 'Three stations. Four slots. Leave one tool behind.',
    capacities: [4],
    stock: ['foam', 'jet', 'cell', 'board'],
    nodes: {
      home: [-4.9, 5.1],
      east: [8.2, 5.1],
      elbow: [8.2, 1.45],
      cut: [-1.8, 1.45],
      rear: [-1.8, -5.1],
      west: [-8.1, -5.1],
      bend: [-8.1, 5.1],
    },
    path: ['home', 'east', 'elbow', 'cut', 'rear', 'west', 'bend'],
    stops: [S('home', 'board'), S('elbow', 'cell'), S('west', 'foam', 0.52)],
    rise: 'cut',
  },
  {
    name: 'Magnet Works',
    lesson: 'KIP can take the top tool from either stack.',
    capacities: [3, 2],
    stock: ['cell', 'foam', 'boots', 'hammer'],
    nodes: {
      home: [-5, 4.9],
      east: [8.4, 4.9],
      rear: [8.4, -5.2],
      tooth: [2.6, -5.2],
      tip: [2.6, 0.75],
      lip: [-2.1, 0.75],
      inner: [-2.1, -5.2],
      west: [-8.5, -5.2],
      bend: [-8.5, 4.9],
    },
    path: ['home', 'east', 'rear', 'tooth', 'tip', 'lip', 'inner', 'west', 'bend'],
    stops: [S('home', 'boots'), S('east', 'cell'), S('tooth', 'hammer'), S('west', 'foam')],
    rise: 'inner',
  },
  {
    name: 'Switchyard',
    lesson: 'The switch picks a track. Keep both exits within reach.',
    capacities: [3, 2],
    stock: ['board', 'cell', 'jet', 'hammer'],
    nodes: {
      home: [-4.8, 5.1],
      east: [5.8, 5.1],
      fork: [8.0, 0.9],
      ridge: [7.5, -5.6],
      endR: [-1.4, -5.6],
      canal: [3.8, -0.15],
      endC: [-2.5, -0.15],
      merge: [-7.1, -2.1],
      bend: [-8.5, 5.1],
    },
    path: ['home', 'east', 'fork', '$', 'merge', 'bend'],
    stops: [S('home', 'cell'), null],
    branches: [
      { name: 'High ridge', via: ['ridge', 'endR'], stops: [S('ridge', 'jet')] },
      { name: 'Low canal', via: ['canal', 'endC'], stops: [S('canal', 'board')] },
    ],
    rise: 'east',
  },
  {
    name: 'Domino Relay',
    lesson: 'Two machines trade places at the switch. Save room for the way home.',
    capacities: [4, 4],
    stock: ['striker', 'foam', 'boots', 'jet', 'cell', 'hammer', 'board'],
    nodes: {
      home: [-6, 6],
      east: [9, 6],
      down: [9, 1],
      mid: [-3, 1],
      fork: [-3, -4],
      ridge: [-3, -5.35],
      spur: [-3, -11.7],
      belt: [-1.65, -4],
      fan: [6, -4],
      merge: [6, -11.7],
      far: [6, -15.2],
      west: [-9.5, -15.2],
      bend: [-9.5, 6],
    },
    path: ['home', 'east', 'down', 'mid', 'fork', '$', 'merge', 'far', 'west', 'bend'],
    stops: [S('home', 'jet'), S('down', 'foam'), null, S('far', 'cell'), S('west', 'striker', 0.68)],
    branches: [
      { name: 'Quarry line', via: ['ridge', 'spur'], stops: [S('ridge', 'hammer'), S('spur', 'boots')] },
      { name: 'Gale line', via: ['belt', 'fan'], stops: [S('belt', 'boots'), S('fan', 'hammer')] },
    ],
    rise: 'mid',
  },
]
export const levels = buildTrials(originals, gear, S)
export const itinerary = levels
  .map((_, i) => i)
  .sort((a, b) => levels[a].difficulty - levels[b].difficulty || levels[a].trial - levels[b].trial)
export const clues = {
  spring: 'The bar sweeps across the floor. Store energy in a short crouch and vault over it.',
  prism: 'The tram stops for a three-colour signal. Split white light to fill all three lenses.',
  frost: 'The hot boiler drives the stamp. Cool the steam into water so the springs can pull it up.',
  chime: 'These crystals hum at the same pitch. Match that note and they will crumble together.',
  fan: 'A cable connects the trolley to the wind wheel. Make a steady breeze to reel it in.',
  magnet:
    'The rusty cubes are all iron. Pull them up without touching them and sort them into the bins.',
  seed: 'The rabbit is hungry. Grow a carrot in the little planter beside the lane.',
  bubble: 'The bees can fly around a flat shield. Wrap KIP on every side in a thin film of air.',
  jet: 'Blue current crackles across the bottom of the trench. Keep clear of the live rails and reach the far bank.',
  hammer:
    'The ceramic panels meet at a weak seam. Strike the marked face until the panels break and the lane opens.',
  board: 'The water is too deep to wade. Spread KIP’s weight over the surface and ride the current.',
  foam: 'The burner is still feeding the flames. Blanket the hot grate until the fire dies down.',
  cell: 'The shutter motor has gone dark. Restore power at the small receiver beside the gate.',
  boots: 'The fans push sideways. KIP needs a firm grip on the metal floor with every step.',
  striker: 'The last tile can launch the bowling ball. Tap the first tile to start a chain reaction.',
}
export function routeFor(level, choice = 0) {
  const branch = level.branches?.[choice]
  return {
    path: level.path.flatMap((k) => (k === '$' ? branch.via : [k])),
    stops: level.stops.flatMap((stop) => (stop ? [stop] : branch.stops)),
  }
}
export const bagName = (i) => (i === 0 ? 'A' : 'B')
export function testBench(machine, tool) {
  return {
    bench: true,
    name: gear[machine].obstacle,
    lesson: 'One tool. One machine. See what happens.',
    nodes: {
      home: [-2.91, 2.13],
      east: [4.1, 2.13],
      rear: [4.1, -2.13],
      west: [-5.17, -2.13],
      bend: [-5.17, 2.13],
    },
    path: ['home', 'east', 'rear', 'west', 'bend'],
    rise: 'rear',
    stops: [S('home', machine, 0.55)],
    stock: [tool],
    capacities: [gear[tool].size],
  }
}
export function prepare(index = 0, packs, level = levels[index]) {
  const stacks = packs ? packs.map((s) => s.slice()) : level.capacities.map(() => [])
  return {
    index,
    level,
    choice: null,
    stops: routeFor(level).stops,
    stacks,
    loadout: stacks.map((s) => s.slice()),
    phase: 'pack',
    station: 0,
    used: [],
    active: null,
    failed: null,
  }
}
export function spaceUsed(state, bag) {
  return state.stacks[bag].reduce((n, id) => n + gear[state.level.stock[id]].size, 0)
}
export function pack(state, id, bag, from = null) {
  const tool = gear[state.level.stock[id]]
  if (state.phase !== 'pack' || !tool || !state.stacks[bag]) return 'unavailable'
  if (from === null) {
    if (state.stacks.some((s) => s.includes(id))) return 'unavailable'
  } else if (from === bag || state.stacks[from]?.at(-1) !== id) return 'unavailable'
  if (spaceUsed(state, bag) + tool.size > state.level.capacities[bag]) return 'full'
  if (from !== null) state.stacks[from].pop()
  state.stacks[bag].push(id)
  return 'packed'
}
export function unpack(state, bag) {
  if (state.phase === 'pack') return state.stacks[bag]?.pop()
}
export function launch(state) {
  if (state.phase !== 'pack' || !state.stacks.some((s) => s.length)) return false
  state.loadout = state.stacks.map((s) => s.slice())
  state.phase = 'run'
  return true
}
// If identical tools are exposed, prefer the removal that preserves the most possible continuations.
function available(stacks, stock, kind) {
  return stacks.map((s, i) => (stock[s.at(-1)] === kind ? i : -1)).filter((i) => i !== -1)
}
function withoutTop(stacks, bag) {
  return stacks.map((s, i) => (i === bag ? s.slice(0, -1) : s))
}
function canFinish(stacks, stock, stops) {
  if (!stops.length) return true
  return available(stacks, stock, stops[0].kind).some((b) =>
    canFinish(withoutTop(stacks, b), stock, stops.slice(1)),
  )
}
export function awaitJunction(state) {
  if (
    state.phase !== 'run' ||
    !state.level.branches ||
    state.choice !== null ||
    state.station !== state.level.stops.indexOf(null)
  )
    return false
  state.phase = 'junction'
  return true
}
export function drawRoute(state, random = Math.random) {
  if (state.phase !== 'junction') return false
  const choice = Math.floor(random() * state.level.branches.length)
  state.choice = choice
  state.stops = routeFor(state.level, choice).stops
  state.phase = 'run'
  return true
}
export function encounter(state) {
  if (state.phase !== 'run' || state.station >= state.stops.length) return
  const stop = state.stops[state.station],
    matches = available(state.stacks, state.level.stock, stop.kind)
  if (!matches.length) {
    state.failed = stop
    const bag = state.stacks.findIndex((stack) => stack.length)
    if (bag < 0) state.phase = 'failed'
    else {
      const id = state.stacks[bag].at(-1)
      state.active = { kind: state.level.stock[id], bag, id, released: false }
      state.mistake = state.active.kind
      state.phase = 'mishap'
    }
    return
  }
  let bag = matches[0]
  if (matches.length > 1) {
    const routes =
      state.level.branches && state.choice === null
        ? state.level.branches.map((_, i) => routeFor(state.level, i).stops)
        : [state.stops]
    let best = -1
    for (const b of matches) {
      const next = withoutTop(state.stacks, b),
        score = routes.filter((r) =>
          canFinish(next, state.level.stock, r.slice(state.station + 1)),
        ).length
      if (score > best) {
        bag = b
        best = score
      }
    }
  }
  state.active = { kind: stop.kind, id: state.stacks[bag].at(-1), bag, released: false }
  state.phase = 'cross'
  return stop.kind
}
export function startDiscard(state) {
  if (state.phase === 'cross' || state.phase === 'mishap') state.phase = 'discard'
}
export function releaseTool(state) {
  if (state.phase !== 'discard' || state.active.released) return false
  const { bag, id } = state.active
  if (state.stacks[bag].at(-1) !== id) return false
  state.stacks[bag].pop()
  state.used.push(id)
  state.active.released = true
  return true
}
export function finishMishap(state) {
  if (state.phase !== 'discard' || !state.mistake || !state.active.released) return
  state.active = null
  state.phase = 'failed'
}
export function clearStation(state) {
  if (state.mistake) return finishMishap(state)
  if (state.phase === 'discard' && state.active.released) {
    state.active = null
    state.station++
    state.phase = 'run'
  }
}
export function arrive(state) {
  if (state.phase === 'run' && state.station === state.stops.length) state.phase = 'won'
}
