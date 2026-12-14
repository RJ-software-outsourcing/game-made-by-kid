import test from 'node:test'
import assert from 'node:assert/strict'
import {
  levels,
  routeFor,
  finishMishap,
  itinerary,
  gear,
  clues,
  prepare,
  pack,
  unpack,
  spaceUsed,
  launch,
  awaitJunction,
  drawRoute,
  encounter,
  startDiscard,
  releaseTool,
  clearStation,
  arrive,
} from '../rules.mjs'
import { patrolTraffic, seesDevil } from '../patrol.mjs'
import { makeTrack, rollPath } from '../track.mjs'
import {
  actionAt,
  approach,
  boardRide,
  legAngles,
  rampAnkle,
  gripPressure,
  throwTiming,
  burnerPorts,
  quenchTime,
  foamFlight,
  foamAim,
  durations,
  toolContact,
  hammerGrip,
  cellCycle,
  gateEnergy,
  shutdownFall,
  crashTiming,
  hammerHits,
  flightBypass,
} from '../motion.mjs'

// Both routes in a trial use exactly the same pre-run packing, even when the stations change order.
const packs = [
  [[1, 0]],
  [[0, 2, 3]],
  [
    [3, 2],
    [1, 0],
  ],
  [[2, 1], [0]],
  [
    [0, 5, 3],
    [4, 2, 1],
  ],
]
function solve(l) {
  const routes = (l.branches ?? [null]).map((_, i) => routeFor(l, i).stops.map((s) => s.kind))
  const ids = l.stock.map((_, i) => i).filter((i) => routes.flat().includes(l.stock[i]))
  // Deal every required card into a stack in its running order. Both possible
  // routes must be subsequences of the exposed tops of that exact deal.
  const bags = l.capacities.map(() => [])
  function search(left) {
    if (!left.length) {
      return routes.every((route) => {
        const top = bags.map((b) => [...b])
        return route.every((id) => {
          const b = top.find((b) => l.stock[b.at(-1)] === id)
          return b && l.stock[b.pop()] === id
        })
      })
    }
    for (const id of left)
      for (const [i, b] of bags.entries()) {
        if (b.reduce((n, j) => n + gear[l.stock[j]].size, gear[l.stock[id]].size) > l.capacities[i])
          continue
        b.push(id)
        if (search(left.filter((j) => j !== id))) return true
        b.pop()
      }
  }
  assert.ok(search(ids), l.name)
  return bags
}
test('five levels of nine distinct trials, preserving the original five save keys', () => {
  assert.equal(itinerary.length, 45)
  assert.equal(new Set(levels.map((l) => l.name)).size, 45)
  itinerary.forEach((index, i) => {
    assert.equal(levels[index].difficulty, Math.floor(i / 9) + 1)
    assert.equal(levels[index].trial, (i % 9) + 1)
    if (i % 9 === 0) assert.equal(index, i / 9)
  })
})
function loaded(i) {
  const s = prepare(i)
  ;(packs[i] ?? solve(levels[i])).forEach((ids, b) =>
    ids.forEach((id) => assert.equal(pack(s, id, b), 'packed')),
  )
  assert.ok(launch(s))
  return s
}
function pass(s) {
  const expected = s.stops[s.station].kind
  assert.equal(encounter(s), expected)
  const { id, bag } = s.active
  const before = spaceUsed(s, bag)
  assert.equal(s.stacks[bag].at(-1), id)
  startDiscard(s)
  assert.ok(releaseTool(s))
  assert.equal(releaseTool(s), false)
  assert.equal(spaceUsed(s, bag), before - gear[expected].size)
  clearStation(s)
}
for (const [i, l] of levels.entries())
  for (let choice = 0; choice < (l.branches?.length ?? 1); choice++) {
    test(
      l.name + ' · ' + (l.branches?.[choice].name ?? 'main') + ' returns home with the shared loadout',
      () => {
        const s = loaded(i),
          track = makeTrack(l, choice)
        for (let j = 0; j < s.stops.length; j++) {
          if (awaitJunction(s)) {
            assert.equal(s.choice, null)
            assert.ok(drawRoute(s, () => (choice + 0.5) / l.branches.length))
            assert.equal(s.choice, choice)
          }
          pass(s)
        }
        arrive(s)
        assert.equal(s.phase, 'won')
        assert.equal(new Set(s.used).size, s.stops.length)
        let last = 0
        for (const stop of track.stations) {
          const [a, b] = track.edges[stop.edge]
          assert.ok(
            stop.center - stop.half >= a - 0.01 && stop.center + stop.half <= b + 0.01,
            stop.edge + ' fits its machine',
          )
          assert.ok(stop.center - stop.half - approach > last)
          last = stop.center + stop.half + approach
        }
        assert.deepEqual(track.point(track.length), track.point(0))
        assert.ok(last < track.length)
        if (l.branches) {
          const other = makeTrack(l, 1 - choice)
          assert.equal(track.atNode.fork, other.atNode.fork)
          for (let d = 0; d <= track.atNode.fork; d += 0.2)
            assert.deepEqual(
              track
                .point(d)
                .slice(0, 2)
                .map((n) => Math.round(n * 1e6)),
              other
                .point(d)
                .slice(0, 2)
                .map((n) => Math.round(n * 1e6)),
            )
        }
      },
    )
  }
test('a mismatch tries one exposed tool before shutdown, without advancing', () => {
  const s = prepare(2)
  pack(s, 0, 0)
  pack(s, 1, 1)
  launch(s)
  assert.equal(encounter(s), undefined)
  assert.equal(s.phase, 'mishap')
  assert.deepEqual(s.stacks, [[0], [1]])
  assert.deepEqual(s.used, [])
  finishMishap(s)
  assert.equal(s.phase, 'mishap')
  startDiscard(s)
  assert.ok(releaseTool(s))
  finishMishap(s)
  assert.equal(s.phase, 'failed')
  assert.deepEqual(s.stacks, [[], [1]])
  assert.deepEqual(s.loadout, [[0], [1]])
  assert.equal(s.station, 0)
})
test('matching tool can be drawn from either side and takes two visible slots until released', () => {
  const s = prepare(2)
  pack(s, 2, 1)
  assert.equal(pack(s, 2, 0), 'unavailable')
  assert.equal(pack(s, 0, 1), 'full')
  assert.ok(launch(s))
  assert.equal(encounter(s), 'boots')
  assert.equal(s.active.bag, 1)
  assert.equal(spaceUsed(s, 1), 2)
  startDiscard(s)
  clearStation(s)
  assert.equal(s.station, 0)
  releaseTool(s)
  assert.equal(spaceUsed(s, 1), 0)
  assert.deepEqual(prepare(2, s.loadout).stacks, [[], [2]])
})
test('moving a top card between stacks is atomic when a compartment is full', () => {
  const s = prepare(3)
  pack(s, 2, 0)
  pack(s, 1, 0)
  pack(s, 0, 1)
  assert.equal(pack(s, 2, 1, 0), 'unavailable')
  assert.equal(pack(s, 1, 1, 0), 'full')
  assert.deepEqual(s.stacks, [[2, 1], [0]])
  unpack(s, 1)
  assert.equal(pack(s, 1, 1, 0), 'packed')
  assert.deepEqual(s.stacks, [[2], [1]])
  assert.equal(pack(s, 1, 0, 0), 'unavailable')
  launch(s)
  assert.equal(pack(s, 1, 0, 1), 'unavailable')
})
test('the switch draws once on arrival, even if the chosen path strands KIP', () => {
  const s = prepare(3)
  pack(s, 2, 0)
  pack(s, 1, 0)
  let draws = 0
  const canal = () => {
    draws++
    return 0.75
  }
  assert.equal(drawRoute(s, canal), false)
  launch(s)
  assert.equal(awaitJunction(s), false)
  assert.equal(drawRoute(s, canal), false)
  assert.equal(draws, 0)
  pass(s)
  assert.ok(awaitJunction(s))
  assert.equal(s.choice, null)
  assert.ok(drawRoute(s, canal))
  assert.equal(s.choice, 1)
  assert.equal(drawRoute(s, canal), false)
  assert.equal(draws, 1)
  assert.equal(encounter(s), undefined)
  assert.equal(s.phase, 'mishap')
  assert.equal(prepare(3, s.loadout).choice, null)
})
test('only the top item can be returned and partial runs can be retried', () => {
  const s = prepare()
  assert.equal(launch(s), false)
  pack(s, 1, 0)
  pack(s, 0, 0)
  assert.equal(unpack(s, 0), 0)
  launch(s)
  encounter(s)
  assert.equal(s.phase, 'mishap')
  assert.deepEqual(prepare(0, s.loadout).stacks, [[1]])
})
test('obstacle clues give a physical action without naming the matching tool', () => {
  for (const [kind, g] of Object.entries(gear)) {
    assert.ok(clues[kind].length > 35)
    assert.ok(!clues[kind].toLowerCase().includes(g.name.toLowerCase()))
  }
})
test('actions return smoothly to ground, float hull stays inside the lock and legs reach their targets', () => {
  for (const kind of Object.keys(gear)) {
    let prev = 0
    for (let j = 0; j <= 240; j++) {
      const p = j / 240,
        m = actionAt(kind, p)
      assert.ok(m.travel >= prev - 1e-8 && m.travel <= 1)
      prev = m.travel
      assert.ok(Number.isFinite(m.lift))
      if (p === 0 || p === 1) assert.equal(m.lift, 0)
      if (kind === 'board') {
        const x = (2 * m.travel - 1) * (1.58 + approach),
          ride = boardRide(x, 0, 1.58, p)
        assert.ok(Math.abs(ride.z) + 0.64 < 1.58)
        if (p > 0.36 && p < 0.69) assert.ok(Math.abs(x - ride.z) < 0.005)
      }
    }
  }
  for (const z of [-0.28, 0, 0.28]) {
    const { hip, knee } = legAngles(z, 0.15, 0.8)
    assert.ok(Math.abs(-0.88 * (0.438 * Math.sin(hip) + 0.432 * Math.sin(hip + knee)) - z) < 1e-5)
  }
})

test('each burner goes out where the nozzle was aimed one flight time earlier', () => {
  for (const [i, port] of burnerPorts.entries()) {
    const aim = foamAim(quenchTime(i) - foamFlight / durations.foam)
    assert.ok(Math.hypot(aim.x - port.x, aim.z - port.z) < 0.00001)
    if (i > 0) assert.ok(quenchTime(i) > quenchTime(i - 1))
  }
})
test('the battery stays seated through the handoff and the striker reaches its contact point', () => {
  for (const p of [0.401, 0.43, 0.47, 0.499]) {
    const grip = toolContact('cell', p)
    assert.equal(grip.weight, 1)
    assert.equal(grip.y, grip.gripY * 0.54)
    assert.equal(grip.z, 0)
  }
  const strike = toolContact('striker', 0.165)
  const up = (0.66 - strike.gripY) * 0.72,
    forward = 0.25 * 0.72
  assert.ok(
    Math.hypot(
      strike.y + up * Math.cos(strike.pitch) - forward * Math.sin(strike.pitch),
      strike.z + up * Math.sin(strike.pitch) + forward * Math.cos(strike.pitch),
    ) < 0.004,
  )
})

test('ramp foot placement keeps contact through a steep approach and a rounded crest', () => {
  const track = makeTrack(levels[1])
  for (let d = track.rise[0]; d < track.rise[1]; d += 0.075) {
    const tilt = -Math.atan((track.heightAt(d) - track.heightAt(d - 0.22)) / 0.22)
    const ground = {
      heightAt: track.heightAt,
      distance: d,
      base: track.heightAt(d),
      forward: 1,
      sideways: 0,
      tilt,
    }
    for (const z of [-0.37, 0.04, 0.37]) {
      const ankle = rampAnkle(ground, 0, z, 0.025, 0)
      const pitch = tilt + ankle.pitch
      const height = ground.base + ankle.y * Math.cos(tilt) - z * Math.sin(tilt)
      const forward = d + ankle.y * Math.sin(tilt) + z * Math.cos(tilt)
      let contact = Infinity
      for (let sole = -0.113; sole < 0.236; sole += 0.012) {
        const at = forward + sole * Math.cos(pitch) - 0.1555 * Math.sin(pitch)
        const y = height - 0.1555 * Math.cos(pitch) - sole * Math.sin(pitch)
        contact = Math.min(contact, y - track.heightAt(at))
      }
      assert.ok(contact > -0.006 && contact < 0.012, 'ground contact at ' + d + ' / ' + z)
    }
  }
})

test('the drawing hand passes the grip to the working hand and opens when the tool is released', () => {
  const draw = (hand, pickup) => gripPressure('cell', 'draw', hand, 1, pickup, 0, 0)
  assert.ok(draw(1, 0.4) > 0.9 && draw(0, 0.4) < 0.25)
  assert.ok(draw(0, 0.84) > 0.9 && draw(1, 0.84) < 0.25)
  const discard = (t) => gripPressure('cell', 'discard', 0, 1, 1, 1, t)
  assert.ok(discard(throwTiming.release - 0.04) > 0.9)
  assert.ok(discard(throwTiming.release + 0.04) < 0.05)
  assert.ok(gripPressure('cell', 'cell', 0, 1, 1, 0.45, 0) < 0.25)
  assert.ok(gripPressure('cell', 'cell', 0, 1, 1, 0.79, 0) > 0.9)
})

test('KIP plants both blows on the wall before stepping through the opening', () => {
  const { headY, y, faceZ, scale } = hammerGrip
  const up = (headY - y) * scale,
    front = faceZ * scale
  const stance = actionAt('hammer', 0.2).travel
  for (const p of hammerHits) {
    const grip = toolContact('hammer', p)
    assert.equal(grip.weight, 1)
    assert.ok(
      Math.hypot(
        grip.y + up * Math.cos(grip.pitch) - front * Math.sin(grip.pitch),
        grip.z + up * Math.sin(grip.pitch) + front * Math.cos(grip.pitch),
      ) < 1e-6,
    )
  }
  for (let step = 20; step <= 61; step++) {
    const pose = actionAt('hammer', step / 100)
    assert.equal(pose.lift, 0)
    assert.ok(Math.abs(pose.travel - stance) < 1e-8)
  }
  assert.ok(actionAt('hammer', 0.75).travel > stance)
})

test('the jet route steers around the conductors and rejoins both banks smoothly', () => {
  for (const level of levels) {
    for (let choice = 0; choice < (level.branches?.length ?? 1); choice++) {
      const track = makeTrack(level, choice)
      for (const stop of track.stations.filter((s) => s.kind === 'jet')) {
        const [cx, cz, tx, tz] = track.point(stop.center)
        const reach = stop.half + approach
        for (let step = 0; step <= 200; step++) {
          const u = step / 200,
            distance = stop.center + (2 * u - 1) * reach
          const [x, z, dx, dz] = track.point(distance)
          const { side, heading, bank } = flightBypass(u, stop.half)
          const px = x - dz * side - cx,
            pz = z + dx * side - cz
          if (Math.abs(px * tx + pz * tz) <= 0.82) assert.ok(-px * tz + pz * tx > 1.72, level.name)
          if (step === 0 || step === 200) assert.ok(Math.hypot(side, heading, bank) < 1e-8)
          if (step > 0 && step < 200) {
            const slope =
              (flightBypass(u + 0.0001, stop.half).side - flightBypass(u - 0.0001, stop.half).side) /
              (0.0004 * reach)
            assert.ok(Math.abs(Math.atan(slope) + heading) < 0.002)
          }
        }
      }
    }
  }
})

test('charging fills the gauge before the shutter lifts and KIP clears it', () => {
  assert.equal(gateEnergy(0), 0)
  assert.equal(gateEnergy(cellCycle.seat), 0)
  assert.equal(gateEnergy(cellCycle.open), 1)
  assert.ok(cellCycle.open > cellCycle.full && cellCycle.clear > cellCycle.open)
  assert.ok((cellCycle.full - cellCycle.seat) * durations.cell > 1.5)
  const stance = actionAt('cell', cellCycle.seat).travel
  for (let i = 0; i <= 100; i++) {
    const p = cellCycle.seat + ((cellCycle.full - cellCycle.seat) * i) / 100
    assert.ok(Math.abs(gateEnergy(p) - i / 100) < 1e-6)
    assert.equal(Math.abs(actionAt('cell', p).travel - stance) < 0.00001, true)
  }
  assert.ok(actionAt('cell', cellCycle.clear).travel < 0.3)
})
test('shutdown lands on the pack, rolls off the edge, bounces and comes to rest', () => {
  const { back, lip, floor, rest } = crashTiming
  assert.ok(shutdownFall(0.56).buckle > 0.8)
  assert.ok(shutdownFall(0.56).angle > -0.4)
  assert.ok(shutdownFall(back).angle < -1.45)
  assert.ok(shutdownFall(back).spin < 0.1)
  assert.equal(shutdownFall(back).bounce, 0)
  assert.ok(shutdownFall(back + 0.11).bounce > 0.08)
  assert.equal(shutdownFall(lip).drop, 0)
  assert.ok(shutdownFall(lip).side > 1.117)
  assert.ok(Math.abs(shutdownFall((lip + floor) / 2).drop - 0.25) < 1e-6)
  assert.equal(shutdownFall(floor).drop, 1)
  assert.equal(shutdownFall(floor).bounce, 0)
  assert.ok(shutdownFall(floor + 0.14).bounce > 0.11)
  assert.ok(shutdownFall(rest).spin > Math.PI * 2)
  assert.ok(shutdownFall(rest).side > 2.1)
  assert.equal(shutdownFall(rest).bounce, 0)
  assert.deepEqual(shutdownFall(rest), shutdownFall(8))
})
test('all shutdown poses have clear space on the floor beside every branch', () => {
  const { skid } = shutdownFall(crashTiming.rest)
  for (const level of levels) {
    const routes = level.branches ? [makeTrack(level), makeTrack(level, 1)] : [makeTrack(level)]
    const occupied = []
    for (const route of routes)
      for (let d = 0; d < route.length; d += 0.4) occupied.push(route.point(d).slice(0, 2))
    for (const route of routes)
      for (const stop of route.stations)
        for (const preferred of [-1, 1]) {
          const p = route.point(stop.center - stop.half - approach)
          const [x, z, dx, dz] = p
          const { sign, shift, range, steer } = rollPath(occupied, p, preferred)
          for (const body of [0.14, 0.8, 1.52, 2.15]) {
            const along = skid + shift - body * Math.cos(steer),
              across = sign * range - body * Math.sin(steer)
            const rx = x + along * dx + across * dz,
              rz = z + along * dz - across * dx
            assert.ok(
              occupied.every(([a, b]) => (rx - a) ** 2 + (rz - b) ** 2 > 1.8 ** 2),
              level.name + ' / ' + stop.kind,
            )
          }
        }
  }
})
test('patrols approach on all four sides and pursuit only starts with a visible target ahead', () => {
  const car = { visible: true, x: 0, z: 0, dx: 1, dz: 0 }
  assert.ok(seesDevil(car, { visible: true, x: 5, z: 1 }))
  for (const [x, z, visible] of [
    [-2, 0, true],
    [0, 2, true],
    [8, 0, true],
    [2, 0, false],
  ])
    assert.equal(seesDevil(car, { x, z, visible }), false)
  let seed = 51
  const random = () => {
    seed = (1664525 * seed + 1013904223) >>> 0
    return seed / 2 ** 32
  }
  const nodes = { a: [-7, -5], b: [7, 5] },
    motion = patrolTraffic(nodes, random),
    sides = new Set()
  let chasing = false,
    starts = 0,
    stops = 0,
    best = Infinity
  for (let i = 0; i < 12000; i++) {
    const s = motion(i / 30),
      p = s.patrol,
      d = s.devil
    if (s.chasing && !chasing) {
      assert.ok(seesDevil(p, d))
      starts++
    }
    if (!s.chasing && chasing) stops++
    if (s.chasing) best = Math.min(best, Math.hypot(p.x - d.x, p.z - d.z))
    chasing = s.chasing
    for (const vehicle of [p, d])
      if (vehicle.visible) {
        assert.ok(Math.abs(vehicle.x) > 8.8 || Math.abs(vehicle.z) > 6.8)
        assert.ok(Math.abs(Math.hypot(vehicle.dx, vehicle.dz) - 1) < 1e-6)
      }
    if (p.visible && Math.abs(p.x) < 7) sides.add(p.z > 0 ? 'front' : 'rear')
    if (p.visible && Math.abs(p.z) < 5) sides.add(p.x > 0 ? 'right' : 'left')
  }
  assert.equal(sides.size, 4)
  assert.ok(starts >= 3 && stops >= 3 && best < 3.2)
})
