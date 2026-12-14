import { bridgeHeight } from './railway.mjs'
import { gear, routeFor } from './rules.mjs'
const mix = (a, b, t) => a + (b - a) * t
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])
const lerp = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t)]
export const deckY = 0.56
// Capsule along the fallen robot, from heels to helmet. On tight switchbacks
// let the roll travel diagonally so the helmet misses the return lane.
export function rollPath(occupied, [x, z, dx, dz], preferred) {
  const local = []
  for (const [rx, rz] of occupied) {
    const u = (rx - x) * dz - (rz - z) * dx,
      v = (rx - x) * dx + (rz - z) * dz
    if (Math.abs(u) < 7 && Math.abs(v) < 6) local.push([u, v])
  }
  let best,
    clearance = -1
  for (const shift of [0, 0.51, 1.09, 1.54, 1.96, 2.46])
    for (const steer of [0, -0.58])
      for (const range of [2.75, 2.32, 2.04]) {
        const sin = Math.sin(steer),
          cos = Math.cos(steer)
        if (range - 1.55 * sin > 3.36 || range < 1.85 + shift * 0.33) continue
        for (const sign of [preferred, -preferred]) {
          let gap = Infinity
          for (const [u, v] of local) {
            const across = sign * u - range,
              along = v + 0.295 - shift
            const p = Math.min(2.15, Math.max(0.14, -across * sin - along * cos))
            gap = Math.min(gap, (across + p * sin) ** 2 + (along + p * cos) ** 2)
          }
          if (gap > clearance) {
            best = { sign, range, shift, steer: steer * sign }
            clearance = gap
          }
          if (gap > 1.89 ** 2) return best
        }
      }
  return best
}
// Tabulate arc length once. The runner, surface castings, camera and gate triggers share this sampler.
export function makeTrack(level, choice = 0) {
  const spec = routeFor(level, choice),
    keys = spec.path,
    points = keys.map((k) => level.nodes[k]),
    n = points.length
  const turns = points.map((p, i) => {
    const a = points[(i + n - 1) % n],
      b = points[(i + 1) % n]
    const radius =
      i === 0 || keys[i] === 'fork' || keys[i] === 'merge'
        ? 0
        : Math.min(1.32, dist(p, a) * 0.25, dist(p, b) * 0.25)
    return { enter: lerp(p, a, radius / dist(p, a)), exit: lerp(p, b, radius / dist(p, b)) }
  })
  const samples = [{ p: turns[0].exit, d: 0 }],
    edges = {},
    atNode = { home: 0 }
  let length = 0
  function append(p) {
    const step = dist(samples.at(-1).p, p)
    if (step < 0.00001) return
    length += step
    samples.push({ p, d: length })
  }
  for (let i = 0; i < n; i++) {
    const next = (i + 1) % n,
      start = length
    append(turns[next].enter)
    edges[keys[i]] = [start, length]
    for (let j = 1; j <= 28; j++) {
      const t = j / 28
      append(lerp(lerp(turns[next].enter, points[next], t), lerp(points[next], turns[next].exit, t), t))
      if (j === 14 && next) atNode[keys[next]] = length
    }
  }
  function position(distance) {
    const d = ((distance % length) + length) % length
    let lo = 0,
      hi = samples.length - 1
    while (hi - lo > 1) {
      const m = (lo + hi) >> 1
      if (samples[m].d <= d) lo = m
      else hi = m
    }
    return lerp(samples[lo].p, samples[hi].p, (d - samples[lo].d) / (samples[hi].d - samples[lo].d))
  }
  function point(d) {
    const p = position(d),
      a = position(d - 0.025),
      b = position(d + 0.025),
      l = dist(a, b) || 1
    return [...p, (b[0] - a[0]) / l, (b[1] - a[1]) / l]
  }
  const rise = [...edges[level.rise]]
  if (level.branches && Math.abs(rise[1] - atNode.fork) < 0.01) rise[1] -= 1.7
  function heightAt(d) {
    const t = (d - rise[0]) / (rise[1] - rise[0])
    if (t <= 0 || t >= 1) return deckY
    const ramp = Math.min(1, t / 0.36, (1 - t) / 0.36)
    return deckY + Math.min(0.92, (rise[1] - rise[0]) * 0.138) * ramp * ramp * (3 - 2 * ramp)
  }
  const hubs = level.branches
    ? ['fork', 'merge'].map((key) => ({ at: atNode[key], center: level.nodes[key] }))
    : []
  function walkHeight(d) {
    let height = heightAt(d)
    for (const crossing of overpasses) {
      if (Math.abs(d - crossing.center) < crossing.half) height += bridgeHeight(d - crossing.center)
    }
    for (const hub of hubs) {
      if (Math.abs(d - hub.at) > 2.1) continue
      const radius = dist(position(d), hub.center)
      const u = Math.max(0, Math.min(1, (1.57 - radius) / 0.33))
      height = Math.max(height, deckY + 0.082 * u * u * (3 - 2 * u))
    }
    return height
  }
  const stations = spec.stops.map((s) => {
    const edge = edges[s.edge]
    return { ...s, center: mix(...edge, s.t), half: gear[s.kind].span }
  })
  const overpasses = stations.filter((s) => s.kind === 'signal')
  return { point, heightAt, walkHeight, length, stations, edges, atNode, samples, rise }
}
