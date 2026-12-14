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
test('the sweeper and pin tips stay under KIP throughout flight', () => {
  for (const k of ['spring', 'bubble'])
    for (let i = 0; i <= 500; i++) {
      const pose = actionAt(k, i / 500)
      const x = (pose.travel * 2 - 1) * (gear[k].span + approach)
      if (Math.abs(x) < (k === 'spring' ? 0.67 : 1.44))
        assert.ok(pose.lift > (k === 'spring' ? 0.96 : 0.53), k + ' ' + x)
    }
})
