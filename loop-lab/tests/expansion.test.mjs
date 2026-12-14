import { tools, lessons, demonstration } from '../guide.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  gear,
  levels,
  prepare,
  pack,
  launch,
  encounter,
  startDiscard,
  releaseTool,
  clearStation,
  testBench,
} from '../rules.mjs'
import { cast, outtake } from '../outtakes.mjs'
import { gestures, castPose, durations, actionAt, approach } from '../motion.mjs'
import { makeTrack } from '../track.mjs'

test('all 225 bench pairings use the exposed card exactly once, with a distinct caption for each miss', () => {
  assert.deepEqual(cast, Object.keys(gear))
  const captions = new Set()
  for (const machine of cast)
    for (const tool of cast) {
      const trial = testBench(machine, tool)
      const state = prepare(0, undefined, trial)
      assert.equal(pack(state, 0, 0), 'packed')
      assert.ok(launch(state))
      encounter(state)
      const gag = outtake(tool, machine)
      if (machine === tool) {
        assert.equal(gag, null)
        assert.equal(state.phase, 'cross')
      } else {
        assert.equal(state.phase, 'mishap')
        assert.ok(gag.beat)
        assert.ok(gag.caption.length > 6)
        captions.add(gag.caption)
        assert.equal(state.failed.kind, machine)
      }
      assert.equal(state.active.kind, tool)
      assert.equal(releaseTool(state), false)
      startDiscard(state)
      assert.equal(releaseTool(state), true)
      assert.equal(releaseTool(state), false)
      clearStation(state)
      assert.equal(state.phase, machine === tool ? 'run' : 'failed')
      assert.equal(state.station, Number(machine === tool))
      assert.equal(state.active, null)
      assert.deepEqual(state.stacks, [[]])
      assert.deepEqual(state.loadout, [[0]])
      assert.deepEqual(state.used, [0])
    }
  assert.equal(captions.size, 210)
})
test('one missing card causes shutdown without a phantom attempt', () => {
  const s = prepare()
  pack(s, 0, 0)
  launch(s)
  encounter(s)
  startDiscard(s)
  releaseTool(s)
  clearStation(s)
  encounter(s)
  assert.equal(s.phase, 'failed')
  assert.equal(s.mistake, undefined)
  assert.deepEqual(s.used, [0])
})
test('all tools are needed on several courses and every wrist pose has finite coordinates', () => {
  for (const k of cast) {
    const appearances = levels.filter((l) =>
      [...l.stops, ...(l.branches ?? []).flatMap((b) => b.stops)].some((s) => s?.kind === k),
    )
    assert.ok(appearances.length >= 4, k)
    assert.ok(durations[k] > 1)
    if (gestures[k])
      for (let i = 0; i <= 100; i++)
        assert.ok(Object.values(castPose(k, i / 100)).every(Number.isFinite))
  }
})
test('the deck, approaches and exit signals clear the switch bezels on both routes', () => {
  for (const l of levels.filter((l) => l.branches))
    for (const i of [0, 1]) {
      const t = makeTrack(l, i)
      for (const k of ['fork', 'merge']) {
        const d = t.atNode[k]
        assert.equal(t.heightAt(d), 0.56)
        for (const s of t.stations)
          assert.ok(Math.abs(d - s.center) - s.half > 1.66, l.name + ' ' + k + ' ' + s.kind)
        const exits = t.stations.find((s) => s.center > t.atNode.fork)
        assert.ok(exits.center - exits.half - t.atNode.fork > 2.11, l.name)
      }
    }
})
test('KIP clears the rotating sweeper and floats through the swarm', () => {
  for (let i = 0; i <= 500; i++) {
    for (const k of ['spring', 'bubble']) {
      const pose = actionAt(k, i / 500)
      const x = (pose.travel * 2 - 1) * (gear[k].span + approach)
      if (k === 'spring' && Math.abs(x) < 0.67) assert.ok(pose.lift > 0.96)
      if (k === 'bubble' && Math.abs(x) < 0.86) assert.ok(pose.lift > 0.32 && pose.lift < 0.54)
    }
  }
})
test('the winch carries KIP without sliding on the trolley deck', () => {
  const run = gear.fan.span + approach
  for (let i = 290; i <= 731; i++) {
    const pose = actionAt('fan', i / 1000)
    assert.ok(Math.abs((pose.travel * 2 - 1) * run - pose.cart) < 0.00001)
    assert.equal(pose.lift, 0.091)
    assert.ok(Math.abs(pose.cart) + 0.558 < gear.fan.span)
  }
})
test('each guide row plays one real match, centred on its own straight with room for takeoff and landing', () => {
  assert.deepEqual(Object.keys(lessons), tools)
  for (const k of tools) {
    const l = demonstration(k)
    assert.ok(l.demo && l.bench && lessons[k].length > 20)
    const track = makeTrack(l)
    const [stop] = track.stations
    assert.equal(track.stations.length, 1)
    assert.ok(Math.abs(track.point(stop.center)[0]) < 1e-6)
    assert.ok(l.startOffset >= 0.5)
    assert.ok(stop.center - stop.half - approach - l.startOffset > 0.6)
    assert.ok(stop.center + stop.half + approach + 0.85 < track.edges.home[1])
    const s = prepare(0, [[0]], l)
    assert.ok(launch(s))
    assert.equal(encounter(s), k)
    assert.equal(s.phase, 'cross')
  }
})
