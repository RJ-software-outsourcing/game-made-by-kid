// Every physical copy has its own inventory index. A large tool is still one stack entry.
export const gear = {
  jet: { name: 'Jet pack', size: 2, obstacle: 'Air gap', action: 'Boosting over the gap', span: 1.58 },
  rope: { name: 'Grapple', size: 1, obstacle: 'Climb wall', action: 'Climbing the wall', span: 1.22 },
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
    obstacle: 'Domino relay',
    action: 'Starting the chain',
    span: 1.48,
  },
}
const S = (edge, kind, bag = 0, t = 0.5) => ({ edge, kind, bag, t })
export const levels = [
  {
    name: 'First Flight',
    lesson: 'Pack for the air gap, then the wall.',
    capacities: [3],
    stock: ['jet', 'rope'],
    pads: [
      [-0.8, 0.35],
      [2.8, -0.65],
    ],
    nodes: { home: [-4.4, 3.7], east: [7, 3.7], rear: [7, -3.7], west: [-7, -3.7], bend: [-7, 3.7] },
    path: ['home', 'east', 'rear', 'west', 'bend'],
    stops: [S('home', 'jet', 0, 0.57), S('rear', 'rope', 0, 0.43)],
    rise: 'west',
  },
  {
    name: 'Tidal Locks',
    lesson: 'Pick three tools. The float board needs two slots.',
    capacities: [4],
    stock: ['foam', 'jet', 'cell', 'board'],
    pads: [
      [1.5, -0.3],
      [4.6, -1.1],
      [2.2, -2.7],
      [5.1, -3.5],
    ],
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
    stops: [S('home', 'board'), S('elbow', 'cell'), S('west', 'foam', 0, 0.52)],
    rise: 'cut',
  },
  {
    name: 'Magnet Works',
    lesson: 'Each station draws from the pack on its sign.',
    capacities: [3, 2],
    stock: ['cell', 'foam', 'boots', 'rope'],
    pads: [
      [-5.4, 0.5],
      [-5.2, -2.6],
      [0.1, -2],
      [5.6, 0.2],
    ],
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
    stops: [S('home', 'boots'), S('east', 'cell', 1), S('tooth', 'rope'), S('west', 'foam', 1)],
    rise: 'inner',
  },
  {
    name: 'Switchyard',
    lesson: 'Set the switch. The ridge uses A and the canal uses B.',
    capacities: [3, 3],
    stock: ['board', 'rope', 'cell', 'jet'],
    pads: [
      [-3, 2.3],
      [0.2, 2.75],
      [2.4, -3.4],
      [-1.7, -3.25],
    ],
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
    stops: [S('home', 'rope'), null, S('merge', 'cell', 1)],
    branches: [
      { name: 'High ridge', via: ['ridge', 'endR'], stop: S('ridge', 'jet') },
      { name: 'Low canal', via: ['canal', 'endC'], stop: S('canal', 'board', 1) },
    ],
    rise: 'east',
  },
  {
    name: 'Domino Relay',
    lesson: 'Two power gates, one fork, and a domino finish.',
    capacities: [4, 4],
    stock: ['cell', 'rope', 'striker', 'foam', 'cell', 'boots', 'jet'],
    pads: [
      [-5.4, 2.5],
      [-0.2, 3.8],
      [3.2, 4.1],
      [-5.65, -0.65],
      [2.0, -0.76],
      [-6.2, -3.5],
      [-4.7, -6.2],
    ],
    nodes: {
      home: [-6, 6.4],
      east: [8.5, 6.4],
      down: [8.5, 1.25],
      mid: [-2.8, 1.25],
      fork: [-2.8, -2.9],
      ridge: [-2.8, -6.2],
      spur: [1.8, -6.2],
      belt: [0.25, -2.9],
      fan: [5.9, -2.9],
      merge: [5.9, -5.8],
      far: [5.9, -9.7],
      west: [-9.4, -9.7],
      bend: [-9.4, 6.4],
    },
    path: ['home', 'east', 'down', 'mid', 'fork', '$', 'merge', 'far', 'west', 'bend'],
    stops: [
      S('home', 'jet'),
      S('east', 'cell', 1),
      S('down', 'foam'),
      null,
      S('far', 'cell', 1),
      S('west', 'striker', 1, 0.68),
    ],
    branches: [
      { name: 'Cliff line', via: ['ridge', 'spur'], stop: S('ridge', 'rope') },
      { name: 'Gale line', via: ['belt', 'fan'], stop: S('belt', 'boots', 1), bags: { 5: 0 } },
    ],
    rise: 'mid',
  },
]
export function routeFor(level, choice = 0) {
  const branch = level.branches?.[choice]
  return {
    path: level.path.flatMap((k) => (k === '$' ? branch.via : [k])),
    stops: level.stops.map((base, i) => {
      const stop = base ?? branch.stop
      return { ...stop, bag: branch?.bags?.[i] ?? stop.bag }
    }),
  }
}
export const bagName = (i) => (i === 0 ? 'A' : 'B')
export function prepare(index = 0, choice = 0, packs) {
  const level = levels[index],
    stacks = packs ? packs.map((s) => s.slice()) : level.capacities.map(() => [])
  return {
    index,
    choice,
    level,
    stops: routeFor(level, choice).stops,
    stacks,
    loadout: stacks.map((s) => s.slice()),
    phase: 'pack',
    station: 0,
    used: [],
    failed: null,
  }
}
export function spaceUsed(state, bag) {
  return state.stacks[bag].reduce((n, id) => n + gear[state.level.stock[id]].size, 0)
}
export function pack(state, id, bag) {
  const tool = gear[state.level.stock[id]]
  if (state.phase !== 'pack' || !tool || !state.stacks[bag] || state.stacks.some((s) => s.includes(id)))
    return 'unavailable'
  if (spaceUsed(state, bag) + tool.size > state.level.capacities[bag]) return 'full'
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
export function encounter(state) {
  if (state.phase !== 'run' || state.station >= state.stops.length) return
  const stop = state.stops[state.station],
    id = state.stacks[stop.bag].pop(),
    got = state.level.stock[id]
  if (id !== undefined) state.used.push(id)
  if (got !== stop.kind) {
    state.phase = 'failed'
    state.failed = { ...stop, got }
    return
  }
  state.phase = 'cross'
  return got
}
export function clearStation(state) {
  if (state.phase === 'cross') {
    state.station++
    state.phase = 'run'
  }
}
export function arrive(state) {
  if (state.phase === 'run' && state.station === state.stops.length) state.phase = 'won'
}
