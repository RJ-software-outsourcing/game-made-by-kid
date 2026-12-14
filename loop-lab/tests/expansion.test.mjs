import { driveTrain, railPoint, bridgeHeight, circuit, trainSpeed } from '../railway.mjs'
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
import {
  batContact,
  batImpact,
  gestures,
  pumpStroke,
  castPose,
  durations,
  actionAt,
  approach,
} from '../motion.mjs'
import { makeTrack } from '../track.mjs'

test('all 676 bench pairings use the exposed card exactly once, with a distinct caption for each miss', () => {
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
  assert.equal(captions.size, 650)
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
test('test bench frames the machine even when the tool does not match', () => {
  for (const machine of tools)
    for (const tool of tools) {
      const l = demonstration(machine, tool)
      assert.ok(l.demo && l.bench && l.pair)
      assert.equal(l.stops[0].kind, machine)
      assert.deepEqual(l.stock, [tool])
      const play = prepare(0, [[0]], l)
      assert.ok(launch(play))
      encounter(play)
      assert.equal(play.phase, tool === machine ? 'cross' : 'mishap')
    }
})
test('the pitch touches the bat barrel at the instant of contact', () => {
  const [x, y, z] = batContact(),
    pose = castPose('bat', batImpact)
  const d = (actionAt('bat', batImpact).travel * 2 - 1) * (gear.bat.span + approach)
  const direction = [
    Math.sin(pose.yaw) * Math.sin(pose.pitch),
    Math.cos(pose.pitch),
    Math.cos(pose.yaw) * Math.sin(pose.pitch),
  ]
  const diff = [x - pose.x, y - pose.y, z - d - pose.z]
  const along = diff.reduce((s, v, i) => s + v * direction[i], 0)
  assert.ok(along > 0.719 && along < 0.961)
  const distance = Math.hypot(...diff.map((v, i) => v - direction[i] * along))
  assert.ok(Math.abs(distance - 0.276) < 0.001)
  assert.ok(
    castPose('bat', batImpact - 0.05).yaw < pose.yaw && castPose('bat', batImpact + 0.05).yaw > pose.yaw,
  )
})
test('the plunger rim stays over the shallow grate through both compression strokes', () => {
  for (let i = 0; i <= 60; i++) {
    const pose = castPose('drain', 0.174 + i * 0.004)
    assert.ok(Math.abs(pose.y + 0.998 * pose.compression * Math.cos(pose.pitch) - 0.046) < 0.011)
    assert.ok(Math.abs(-1.69 + pose.z + 0.998 * pose.compression * Math.sin(pose.pitch) + 0.89) < 0.025)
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
test('the seven hands-on solutions keep KIP grounded and the pump delivers three full strokes', () => {
  for (const k of ['signal', 'pump', 'fan', 'snips', 'carrot', 'umbrella', 'frost']) {
    let last = 0
    for (let i = 0; i <= 500; i++) {
      const pose = actionAt(k, i / 500)
      assert.equal(pose.lift, 0)
      assert.ok(pose.travel >= last - 1e-12)
      last = pose.travel
    }
    assert.equal(last, 1)
  }
  for (let i = 0; i < 3; i++) {
    const p = 0.137 + i * 0.113
    assert.ok(pumpStroke(p) < 1e-6)
    assert.ok(Math.abs(pumpStroke(p + 0.0565) - 1) < 1e-6)
  }
})
test('the train runs one way, clears the crossing before KIP steps on it, then resumes', () => {
  for (const dt of [1 / 60, 1 / 30, 0.11])
    for (let i = 0; i < 120; i++) {
      const train = { d: (i * circuit) / 120, v: trainSpeed, stop: null }
      let stopped = false
      for (let t = 0; t < durations.signal; t += dt) {
        const p = t / durations.signal,
          prev = train.d
        const green = driveTrain(train, dt, p)
        assert.ok(train.d >= prev && train.d - prev <= trainSpeed * dt + 1e-6)
        const z = (actionAt('signal', p).travel * 2 - 1) * (gear.signal.span + approach)
        const pt = railPoint(train.d)
        if (green) {
          stopped = true
          assert.ok(pt.x > 1.8 && pt.x < 1.9 && pt.z < -1.19)
          assert.equal(train.v, 0)
        }
        if (Math.abs(z + 1.28) < 0.76)
          assert.ok(green, 'train still moving at ' + p + ' / ' + i + ' / ' + dt)
      }
      assert.ok(stopped)
      assert.equal(train.v, trainSpeed)
    }
})
test('rails close smoothly and the return track clears the bridge', () => {
  let prev = railPoint(0)
  for (let i = 1; i <= 1200; i++) {
    const pt = railPoint((circuit * i) / 1200)
    assert.ok(Math.hypot(pt.x - prev.x, pt.y - prev.y, pt.z - prev.z) < 0.011)
    if (Math.abs(pt.x) < 1.09 && pt.z > 0) assert.ok(bridgeHeight(pt.z) - 0.128 > pt.y + 0.77)
    prev = pt
  }
  assert.deepEqual(prev, railPoint(0))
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
