// Physics from released matches (rules 9–11). Indices are saved part IDs.
const motors = [[1.28,10],[1.65,13],[2.75,14],[1.58,22],[2.55,21]]
const shells = [[68,0,.91],[82,.01,.93],[92,.12,1],[112,.23,1.24],[108,.22,.96]]
const cells = [[21,3.45],[32,4.6],[37,8.1],[65,5.4],[74,8.7]]
const cores = [[.85,1.12],[1,1],[1.24,1.2],[1.06,.65],[1.32,.84]]
const lenses = [[.52,70],[.67,92],[.79,118],[.91,78],[.96,110]]
const tools = [[1.48,.73,.92,1.14],[1.52,1.12,1,1],[1.91,.84,.92,.83],[3.75,.78,1.22,1.14],[2.55,1.04,1.5,1.29]]
export function legacyStats(build) {
  const [speed, force] = motors[build.motor + 1]
  const [hp, armor, mass] = shells[build.shell + 1]
  const [capacity, regen] = cells[build.cell + 1]
  const [tempo, draw] = cores[build.brain + 1]
  const [aim, field] = lenses[build.lens + 1]
  const [reach, power, drain, delay] = tools[build.weapon + 1]
  return { speed: speed / mass, force, hp, armor, mass, regen, capacity, tempo, draw, aim, field,
    tool: { reach, power, drain, delay } }
}

// The steel cup used a trickle-charged cell and the first four weapon IDs.
const steelWeapon = [
  { reach: 1.52, drain: 1, delay: 1 },
  { reach: 1.91, drain: .92, delay: .83 },
  { reach: 3.75, drain: 1.22, delay: 1.14 },
  { reach: 3.25, drain: 1.5, delay: 1.29 }
]
export function steelStats(build, current) {
  const originalPrice = [10,18,26,32][build.weapon] ?? 0
  const bodyBonus = build.chassis === 0 ? 8 : build.chassis === 1 ? -8 : 0
  const tool = { ...current.tool, ...steelWeapon[build.weapon], power: .74 + (originalPrice + bodyBonus) * .014 }
  return { ...current, cornerBattery: false, capacity: cells[build.cell + 1][0], tool }
}
