import test from 'node:test'
import assert from 'node:assert/strict'
import {
  levels,
  gear,
  prepare,
  routeFor,
  pack,
  unpack,
  launch,
  encounter,
  clearStation,
  arrive,
  spaceUsed,
} from '../rules.mjs'
import { makeTrack } from '../track.mjs'
import { actionAt, approach, legAngles } from '../motion.mjs'

for (const [index, level] of levels.entries())
  for (let route = 0; route < (level.branches?.length ?? 1); route++) {
    test(
      level.name +
        ' / ' +
        (level.branches?.[route].name ?? 'main') +
        ' has a legal loadout and a continuous route home',
      () => {
        const s = prepare(index, route),
          t = makeTrack(level, route)
        const free = new Set(level.stock.keys())
        for (const stop of s.stops.slice().reverse()) {
          const id = [...free].find((i) => level.stock[i] === stop.kind)
          assert.notEqual(id, undefined)
          free.delete(id)
          assert.equal(pack(s, id, stop.bag), 'packed')
        }
        assert.ok(launch(s))
        const initial = s.loadout.map((a) => a.slice())
        let last = 0
        for (const stop of t.stations) {
          assert.ok(stop.center - stop.half - approach > last, 'actions do not overlap')
          const [a, b] = t.edges[stop.edge]
          assert.ok(
            stop.center - stop.half >= a - 0.01 && stop.center + stop.half <= b + 0.01,
            'obstacle lies on straight deck',
          )
          last = stop.center + stop.half + approach
          assert.equal(encounter(s), stop.kind)
          assert.equal(encounter(s), undefined)
          arrive(s)
          assert.equal(s.phase, 'cross')
          clearStation(s)
        }
        assert.ok(last < t.length)
        assert.equal(s.phase, 'run')
        arrive(s)
        assert.equal(s.phase, 'won')
        assert.deepEqual(t.point(0), t.point(t.length))
        assert.deepEqual(s.loadout, initial)
        assert.ok(s.stacks.every((a) => !a.length))
        assert.equal(new Set(s.used).size, s.stops.length)
        for (let d = 0.1; d < t.length; d += 0.2) {
          const [x, z, dx, dz] = t.point(d),
            [px, pz] = t.point(d - 0.1)
          assert.ok(Math.abs(Math.hypot(dx, dz) - 1) < 0.001)
          assert.ok(Math.hypot(x - px, z - pz) <= 0.101)
          assert.ok(Math.abs(t.heightAt(d) - t.heightAt(d - 0.1)) < 0.3)
        }
      },
    )
  }
test('two-slot tools consume capacity atomically, each physical copy belongs to one pack', () => {
  const s = prepare(2)
  assert.equal(pack(s, 2, 1), 'packed')
  assert.equal(spaceUsed(s, 1), 2)
  assert.equal(pack(s, 2, 0), 'unavailable')
  assert.equal(pack(s, 0, 1), 'full')
  assert.deepEqual(s.stacks, [[], [2]])
  assert.equal(unpack(s, 1), 2)
  assert.equal(pack(s, 2, 0), 'packed')
  assert.equal(pack(s, 3, 0), 'packed')
  assert.equal(spaceUsed(s, 0), 3)
})
test('a station only draws from its signed pack and retries restore the original arrangement', () => {
  const s = prepare(2)
  pack(s, 2, 1)
  launch(s)
  encounter(s)
  assert.equal(s.failed.got, undefined)
  assert.deepEqual(s.stacks[1], [2])
  const retry = prepare(2, 0, s.loadout)
  unpack(retry, 1)
  pack(retry, 3, 0)
  launch(retry)
  encounter(retry)
  assert.deepEqual(retry.used, [3])
  assert.equal(retry.failed.got, 'rope')
})
test('the final switch changes the required pack for the domino relay', () => {
  assert.equal(routeFor(levels[4], 0).stops.at(-1).bag, 1)
  assert.equal(routeFor(levels[4], 1).stops.at(-1).bag, 0)
})
test('animation clips travel forwards, start and finish grounded, and resolve to the walking pose', () => {
  for (const kind of Object.keys(gear)) {
    let prev = 0
    for (let i = 0; i <= 240; i++) {
      const m = actionAt(kind, i / 240)
      assert.ok(m.travel >= prev - 1e-8 && m.travel <= 1)
      prev = m.travel
      assert.ok(Number.isFinite(m.lift))
      if (i === 0 || i === 240) {
        assert.equal(m.w, 0)
        assert.equal(m.lift, 0)
        assert.equal(m.crouch, 0)
      }
    }
    assert.equal(prev, 1)
  }
  for (const z of [-0.28, 0, 0.28]) {
    const { hip, knee } = legAngles(z, 0.15, 0.8)
    assert.ok(Math.abs(-0.88 * (0.438 * Math.sin(hip) + 0.432 * Math.sin(hip + knee)) - z) < 0.00001)
    assert.ok(
      Math.abs(0.8 - 0.88 * (0.438 * Math.cos(hip) + 0.432 * Math.cos(hip + knee)) - 0.15) < 0.00001,
    )
  }
})
