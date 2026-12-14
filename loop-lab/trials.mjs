// Keep the first five indices stable for existing medals. Navigation follows the atlas.
export function buildTrials(originals, gear, stop) {
  const courses = originals.map((l, i) => ({ ...l, difficulty: i + 1, trial: 1 }))
  // Coordinates run clockwise from the start. A station index refers to its outgoing straight.
  const circuits = [
    [
      [-4, 4],
      [5, 4],
      [8, 0],
      [5, -4],
      [-5, -4],
      [-8, 0],
      [-7, 4],
    ],
    [
      [-4, 5],
      [7, 5],
      [7, -5],
      [-1, -5],
      [-1, -0.2],
      [-7, -0.2],
      [-7, 5],
    ],
    [
      [-5, 4],
      [8, 4],
      [8, -1],
      [2, -5],
      [-8, -5],
      [-8, 4],
    ],
    [
      [-3, 5],
      [4, 5],
      [8, 1],
      [8, -4],
      [-8, -4],
      [-8, 1],
      [-6, 5],
    ],
    [
      [-4, 4],
      [6, 4],
      [6, -4],
      [-7, -4],
      [-7, 4],
    ],
    [
      [-5, 5],
      [8, 5],
      [8, -5],
      [1, -5],
      [1, -0.4],
      [-8, -0.4],
      [-8, 5],
    ],
    [
      [-5, 5],
      [8, 5],
      [8, -1],
      [3, -5],
      [-5, -5],
      [-8, 0],
      [-8, 5],
    ],
    [
      [-5, 5],
      [7, 5],
      [7, 0],
      [2, 0],
      [2, -5],
      [-8, -5],
      [-8, 5],
    ],
    [
      [-5, 4],
      [8, 4],
      [6, -5],
      [-8, -5],
      [-8, 4],
    ],
    [
      [-4, 5],
      [8, 5],
      [8, -5],
      [0, -5],
      [-3, -1],
      [-8, -1],
      [-8, 5],
    ],
    [
      [-5, 6],
      [9, 6],
      [9, -5],
      [2, -5],
      [2, 1.56],
      [-3, 1.56],
      [-3, -6],
      [-9, -6],
      [-9, 6],
    ],
    [
      [-5, 6],
      [9, 6],
      [9, 0],
      [1, 0],
      [1, -6],
      [-9, -6],
      [-9, 6],
    ],
    [
      [-5, 5],
      [6, 5],
      [9, -2],
      [6, -6],
      [-5, -6],
      [-9, -2],
      [-9, 5],
    ],
    [
      [-6, 6],
      [9, 6],
      [9, -6],
      [2, -6],
      [2, -0.5],
      [-3, -0.5],
      [-3, -6],
      [-9, -6],
      [-9, 6],
    ],
    [
      [-5, 6],
      [9, 6],
      [9, -6],
      [-9, -6],
      [-9, 0],
      [-2, 0],
      [-2, 2.8],
      [-9, 2.8],
      [-9, 6],
    ],
  ]
  // Seat the three ports nearly square to each switch. Tangential tracks
  // used to overlap one another for several metres outside the bezel.
  function seatPorts(nodes) {
    const [x, y] = nodes.fork,
      [left] = nodes.merge
    return {
      ...nodes,
      east: [x, nodes.east[1]],
      ridge: [x, nodes.ridge[1]],
      endR: [left, nodes.endR[1]],
      merge: [left, y],
      bend: [left, nodes.bend[1]],
      canal: [nodes.canal[0], y],
      endC: [nodes.endC[0], y],
    }
  }
  courses[3].nodes = seatPorts(courses[3].nodes)
  const count = [0, 1, 1, 1, 1, 1]
  function add(difficulty, name, base, sizes, stock) {
    courses.push({
      ...base,
      name,
      capacities: sizes,
      stock: stock.split(' '),
      difficulty,
      trial: ++count[difficulty],
    })
  }
  function loop(name, route, edges, rise, stock) {
    const points = circuits.shift(),
      path = points.map((_, i) => (i ? 'p' + i : 'home'))
    const kinds = route.split(' '),
      difficulty = kinds.length - 1
    const slots = kinds.reduce((n, k) => n + gear[k].size, 0)
    add(
      difficulty,
      name,
      {
        nodes: Object.fromEntries(points.map((p, i) => [path[i], p])),
        path,
        rise: path[rise],
        stops: kinds.map((k, i) => stop(path[edges[i]], k)),
        lesson: originals[difficulty - 1].lesson,
      },
      difficulty === 3 ? [3, slots - 3] : [slots],
      stock,
    )
    if (difficulty === 1) courses.at(-1).lesson = 'Two stops. Pack the last one first.'
    if (difficulty === 2) courses.at(-1).lesson = 'Three stops. One tool stays behind.'
  }
  loop('Bunny Express', 'carrot signal', [0, 3], 1, 'carrot signal')
  loop('Grand Opening', 'snips pump', [1, 4], 0, 'pump snips')
  loop('Hot Deck', 'frost fan', [0, 3], 4, 'frost fan')
  loop('Rainy Day', 'foam umbrella', [0, 3], 1, 'umbrella foam')
  loop('Tin Tide', 'magnet board', [1, 2], 3, 'magnet board')
  loop('Roadside Rescue', 'pump foam carrot', [0, 1, 4], 2, 'carrot snips pump foam')
  loop('Ribbon Bay', 'signal board snips', [0, 3, 5], 1, 'signal snips fan board')
  loop('Deep Freeze', 'fan frost cell', [0, 4, 5], 3, 'magnet cell fan frost')
  loop('Cloud Nine', 'umbrella hammer striker', [0, 1, 2], 3, 'hammer umbrella jet striker')
  loop('Junkyard Jive', 'striker magnet signal', [0, 1, 2], 5, 'frost signal magnet striker')
  loop('Snow Patrol', 'boots carrot frost snips', [0, 1, 3, 7], 5, 'frost boots snips carrot')
  loop('Pit Stop', 'cell pump fan hammer', [0, 2, 4, 5], 3, 'pump hammer cell fan')
  loop('Air Mail', 'umbrella striker jet carrot', [0, 1, 3, 5], 4, 'jet umbrella carrot striker')
  loop('Glow Forge', 'signal magnet foam boots', [0, 1, 5, 7], 3, 'foam boots magnet signal')
  loop('Riverside Fair', 'snips board fan pump', [0, 1, 2, 4], 3, 'board pump fan snips')

  // Two exits have different requirements. One tool is a spare for the unopened exit.
  // The ports remain square even when a branch fans out, drops into a
  // dogleg or takes the long way round. Leave a straight lead at both hubs.
  const yards = [
    { x: 8, y: 0, z: -7, left: -8, canal: [4, 1.66], endC: [-3, 1.66], lift: 1.5 },
    { x: 8, y: 1, z: -7, left: -8, canal: [4, -1.62], endC: [-3, -1.62], lift: 0 },
    { x: 9, y: 0, z: -7, left: -9, canal: [4, 1], endC: [-3, -1], lift: 2 },
    { x: 9, y: -1, z: -8, left: -9, canal: [4, -1], endC: [-4, -1], lift: -1.5 },
    { x: 9, y: 0, z: -6, left: -9, canal: [4, 2], endC: [-4, 2], lift: 2.14 },
  ]
  function split(name, first, high, low, stock, suffix) {
    const l = originals[3],
      { x, y, z, left, canal, endC, lift } = yards.shift()
    const nodes = {
      home: [-5, 6],
      east: [x, 6],
      fork: [x, y],
      ridge: [x + lift, z],
      endR: [left - lift, z],
      canal,
      endC,
      merge: [left, y],
      bend: [left, 6],
    }
    if (suffix) {
      nodes.bend[1] = nodes.east[1] = nodes.home[1] = 8
    }
    const paths = [
      ['ridge', 'endR'],
      ['canal', 'endC'],
    ]
    if (lift) {
      nodes.near = [x, y - 2.26]
      nodes.far = [left, y - 2.26]
      paths[0] = ['near', 'ridge', 'endR', 'far']
    }
    if (canal[1] !== y) {
      nodes.exit = [x - 2.1, y]
      nodes.entry = [left + 2.1, y]
      paths[1] = ['exit', 'canal', 'endC', 'entry']
    }
    const stops = [stop('home', first), null]
    if (suffix) {
      stops.push(stop('merge', suffix, 0.56))
      stock += ' ' + suffix
    }
    const sizes = [
      gear[first].size + gear[high].size + (suffix ? gear[suffix].size : 0),
      gear[low].size + (suffix ? gear[suffix].size : 0),
    ]
    add(
      4,
      name,
      {
        ...l,
        nodes,
        stops,
        branches: [high, low].map((k, i) => ({
          ...l.branches[i],
          via: paths[i],
          name: gear[k].obstacle + ' line',
          stops: [stop(i ? 'canal' : 'ridge', k)],
        })),
      },
      sizes,
      stock,
    )
  }
  split('Orchard Express', 'fan', 'carrot', 'frost', 'carrot frost boots fan')
  split('Signal Junction', 'signal', 'magnet', 'umbrella', 'cell umbrella signal magnet')
  split('Fork in the Fog', 'snips', 'pump', 'board', 'board foam snips pump')
  split('Fire & Ice', 'striker', 'foam', 'frost', 'frost fan striker foam cell', 'cell')
  split('Parcel Post', 'hammer', 'jet', 'signal', 'signal carrot hammer boots jet', 'carrot')

  // Both branches require the same pair, in opposite order. Both must be exposed at the switch.
  function relay(name, sequence, stock, widths, beltZ, riseX, offset) {
    const l = originals[4],
      [a, b, c, d, e, f] = sequence.split(' ')
    const nodes = {
      ...l.nodes,
      mid: [riseX, 1],
      fork: [riseX, beltZ],
      ridge: [riseX, beltZ - 1.35],
      belt: [riseX + 1.35, beltZ],
      fan: [7, beltZ],
      spur: [riseX, -12.8],
      merge: [7, -12.8],
      far: [7 + Math.max(-0.6, offset), -16],
      west: [-10, -16],
      bend: [-10, 6],
    }
    const sets = [
      [c, d],
      [d, c],
    ]
    // The long return has room to fold back through the open side of the yard.
    const path = [...l.path]
    if (offset !== 0) {
      const side = offset > 0 ? -13.4 : -6.66
      const turn = offset === -3 ? -7.7 : offset === 2 ? -6.1 : -9
      nodes.knee = [-10, turn]
      nodes.step = [side, turn]
      nodes.tail = [side, 1.7]
      nodes.base = [-10, 1.7]
      path.splice(path.indexOf('bend'), 0, 'knee', 'step', 'tail', 'base')
    }
    if (offset === 0 || offset === -3) {
      nodes.east = [12, 6]
      nodes.down = [12, 1]
      nodes.fan = [5, beltZ]
      nodes.merge = [5, -12.8]
      nodes.far = [5, -16]
    }
    if (offset === 2 || offset === -2) {
      nodes.out = [7, -15.4]
      nodes.corner = [12, -15.4]
      nodes.loft = [12, -18.5]
      nodes.far = [7, -18.5]
      nodes.west = [-10, -18.5]
      path.splice(path.indexOf('far'), 0, 'out', 'corner', 'loft')
    }
    add(
      5,
      name,
      {
        ...l,
        nodes,
        path,
        stops: [
          stop('home', a, 0.48),
          stop('down', b, 0.47),
          null,
          stop('far', e, 0.58),
          stop('west', f, 0.57),
        ],
        branches: l.branches.map((r, j) => ({
          ...r,
          name: gear[sets[j][0]].obstacle + ' line',
          stops: r.via.map((key, i) => stop(key, sets[j][i], i ? 0.474 : 0.515)),
        })),
      },
      widths,
      stock,
    )
  }
  relay(
    'Aurora Circuit',
    'frost fan snips umbrella signal hammer',
    'umbrella hammer jet frost snips signal fan',
    [4, 4],
    -4,
    -3,
    -2,
  )
  relay(
    'Salvage Run',
    'magnet striker carrot boots foam cell',
    'cell boots striker carrot pump magnet foam',
    [4, 4],
    -3.8,
    -4,
    1,
  )
  relay(
    'Cloud Atlas',
    'board snips jet fan striker signal',
    'signal jet magnet board fan snips striker',
    [4, 4],
    -4.5,
    -2.6,
    -3,
  )
  relay(
    'Mint Condition',
    'pump hammer frost carrot cell fan',
    'fan frost cell pump boots hammer carrot',
    [4, 4],
    -3.5,
    -4.6,
    0,
  )
  relay(
    'Grand Finale',
    'umbrella signal magnet snips jet striker',
    'jet striker magnet umbrella snips board signal',
    [4, 5],
    -4.2,
    -3.9,
    2,
  )
  // Append without invalidating earlier medal IDs. Each set starts with two
  // familiar objects and grows to a two-order relay with one unused tool.
  circuits.push(
    [
      [-5, 4],
      [6, 4],
      [8, -3],
      [-4, -5],
      [-8, 0],
      [-8, 4],
    ],
    [
      [-4, 5],
      [8, 5],
      [6, -4],
      [-7, -4],
      [-7, 5],
    ],
    [
      [-4, 4],
      [5, 4],
      [9, -1],
      [4, -5],
      [-8, -5],
      [-8, 4],
    ],
    [
      [-5, 5],
      [7, 5],
      [7, -2],
      [1, -6],
      [-8, -6],
      [-8, 5],
    ],
    [
      [-4, 5],
      [7, 5],
      [8, -5],
      [-6, -5],
      [-8, 0],
      [-8, 5],
    ],
    [
      [-5, 5],
      [7, 5],
      [7, -5],
      [-1, -5],
      [-1, 0],
      [-8, 0],
      [-8, 5],
    ],
    [
      [-5, 5],
      [8, 5],
      [8, -5],
      [-1, -5],
      [-9, 0],
      [-9, 5],
    ],
    [
      [-4, 6],
      [7, 6],
      [9, -2],
      [4, -6],
      [-8, -6],
      [-8, 6],
    ],
    [
      [-5, 6],
      [8, 6],
      [8, -5],
      [1, -5],
      [1, 0],
      [-8, 0],
      [-8, 6],
    ],
  )
  loop('Sunrise Garden', 'key water', [0, 2], 1, 'key water')
  loop('Fix and Sweep', 'screw broom', [0, 2], 1, 'broom screw')
  loop('Party Time', 'clock pin', [0, 3], 4, 'clock pin')
  loop('Night Shift', 'torch crank glove', [0, 1, 3], 4, 'glove torch fan crank')
  loop('Water Works', 'tape drain screw', [0, 1, 2], 3, 'tape screw water drain')
  loop('Picnic Patch', 'water clock broom', [0, 1, 4], 2, 'clock carrot broom water')
  loop('Cave Rescue', 'key torch drain crank', [0, 1, 2, 3], 4, 'torch key crank drain')
  loop('Ballpark', 'screw glove pin tape', [0, 1, 3, 4], 2, 'pin screw tape glove')
  loop('Morning Rounds', 'clock water key broom', [0, 1, 2, 4], 3, 'key clock broom water')
  yards.push(
    { x: 9, y: 0, z: -7, left: -8, canal: [4, 0], endC: [-4, 0], lift: 0 },
    { x: 8, y: 1, z: -7, left: -9, canal: [4, -1], endC: [-3, -1], lift: 1.6 },
    { x: 9, y: 0, z: -6, left: -9, canal: [4, 1.8], endC: [-4, 1.8], lift: -1.7 },
  )
  split('Double Header', 'glove', 'crank', 'pin', 'pin glove screw boots crank', 'screw')
  split('Spring Cleaning', 'tape', 'drain', 'broom', 'drain tape water key broom', 'water')
  split('Midnight Chime', 'torch', 'clock', 'key', 'clock pin magnet key torch', 'pin')
  relay(
    'Overtime',
    'crank glove drain tape key jet',
    'key glove drain foam jet crank tape',
    [4, 4],
    -4.25,
    -3.8,
    1,
  )
  relay(
    'Lantern Parade',
    'water pin torch clock broom cell',
    'broom pin water boots clock cell torch',
    [4, 4],
    -3.92,
    -3.5,
    -2,
  )
  relay(
    'Closing Ceremony',
    'screw tape crank glove hammer drain',
    'glove hammer screw board drain tape crank',
    [4, 3],
    -4.13,
    -4.1,
    -3,
  )
  return courses
}
