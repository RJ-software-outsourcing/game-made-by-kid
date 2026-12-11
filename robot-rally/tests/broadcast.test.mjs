import test from 'node:test'
import assert from 'node:assert/strict'
import { frames, rounds, starter } from '../js/catalog.js'
import { createMatch, roundSeed, step } from '../js/match.js'
import { PlayByPlay, speakerFor } from '../js/play-by-play.js'
import { lineFor } from '../js/announcer.js'

test('the booth follows named actions with a reply and calls only leads the scoreboard supports', () => {
  let wins = 0,
    losses = 0,
    replies = 0
  const reasons = new Set()
  for (const [chassis, frame] of frames.entries())
    for (const [stage, rival] of rounds.entries()) {
      const m = createMatch({ ...starter, mode: chassis % 4, chassis }, rival.build, roundSeed(stage))
      const names = [frame.name, rival.rival],
        desk = new PlayByPlay(names)
      assert.ok(lineFor(desk.opening()).words.includes(rival.rival))
      let previous = null,
        time = -100
      while (m.winner === null) {
        step(m)
        const cue = desk.nextCall(m)
        if (!cue) continue
        const side = names.indexOf(cue.subject),
          p = m.robots[side],
          q = m.robots[1 - side]
        const line = lineFor(cue),
          role = speakerFor(cue.kind)
        assert.ok(line)
        assert.ok(m.time - time >= 1.64)
        if (cue.replyTo) {
          assert.equal(role, 'analyst')
          assert.equal(speakerFor(previous.kind), 'caller')
          assert.equal(cue.replyTo, previous.topic || previous.kind)
          if (!cue.kind.startsWith('reason') && !/^reply(Home|Away)/.test(cue.kind)) assert.equal(cue.side, previous.side)
          reasons.add(cue.kind)
          replies++
        }
        previous = cue
        // Use the real voice length, as the live booth does.
        desk.next = Math.max(desk.next, m.time + line.duration + .53)
        time = m.time
        if (side < 0) {
          const [a, b] = m.robots
          assert.ok(Math.abs(a.hp / a.s.hp - b.hp / b.s.hp) <= 0.055)
          if (cue.kind === 'reasonFull') assert.ok(a.hp === a.s.hp && b.hp === b.s.hp)
          continue
        }
        if (line.id !== 'ringside') assert.ok(line.words.includes(cue.subject))
        const gap = p.hp / p.s.hp - q.hp / q.s.hp
        if (cue.kind.startsWith('reason')) {
          assert.ok(cue.kind === 'reasonClose' ? gap < 0 : gap > 0)
          if (cue.kind === 'reasonHits') assert.ok(p.hits >= 2 && p.hits > q.hits)
          if (cue.kind === 'reasonBlocks') assert.ok(p.blocks >= 2 && p.blocks > q.blocks)
          if (cue.kind === 'reasonFlank') assert.ok(p.flanks > 0)
          if (cue.kind === 'reasonRange') assert.ok(p.longHits > 0)
          if (cue.kind === 'reasonReach')
            assert.ok(p.longHits > 0 && p.s.tool.reach > q.s.tool.reach && desk.notes[1 - side].shortSwings >= 2)
          if (cue.kind === 'reasonMisses') assert.ok(q.misses >= 2 && q.misses > p.misses)
          if (cue.kind === 'reasonArmor')
            assert.ok(p.s.armor > q.s.armor && desk.notes[side].shellSaved >= p.s.hp * 0.03)
          if (cue.kind === 'reasonWheels')
            assert.ok(desk.notes[side].quickEvades > 0 && p.s.speed > q.s.speed)
        }
      }
      const result = desk.finish(m)
      assert.ok(lineFor(result))
      assert.equal(result.subject, m.winner === 2 ? 'neutral' : names[m.winner])
      if (m.winner === 0) wins++
      if (m.winner === 1) losses++
    }
  assert.ok(replies >= 24 && reasons.size >= 5)
  assert.ok(wins + losses > 0)
})

test('a naked bash, a missed dodge and a recharge opening are attributed to the right robot', () => {
  const bots = [0, 1].map((side) => ({
    x: side * 2.6,
    z: 0,
    build: { weapon: -1, brain: -1 },
    rest: false,
    s: { hp: 100 },
    hp: 100,
    hits: 0,
    blocks: 0,
    misses: 0,
    flanks: 0
  }))
  const m = { robots: bots, events: [], time: 1, winner: null },
    desk = new PlayByPlay(['Teacup', 'Buckler'])
  m.events = [{ kind: 'hit', side: 0, weapon: -1, damage: 4 }]
  desk.nextCall(m)
  assert.equal(desk.play.kind, 'bash')
  m.time = 1.1
  m.events = [
    { kind: 'dodge', side: 0 },
    { kind: 'hit', side: 1, weapon: 2, damage: 4 }
  ]
  desk.nextCall(m)
  m.time = 1.2
  m.events = [{ kind: 'miss', side: 1, weapon: 2 }]
  desk.nextCall(m)
  assert.equal(desk.notes[0].dodgedMisses, 0)
  m.time = 1.3
  m.events = [
    { kind: 'dodge', side: 0 },
    { kind: 'miss', side: 1, weapon: 2, evaded: true }
  ]
  desk.nextCall(m)
  assert.equal(desk.notes[0].dodgedMisses, 1)
  m.time = 1.4
  m.robots[1].rest = true
  m.shots = [{ id: 7, side: 0 }]
  m.events = [
    { kind: 'launch', side: 0, weapon: 2, x: 0, z: 0 },
    { kind: 'hit', side: 0, weapon: 2, damage: 7, x: 2.4, z: 0, shotId: 7 }
  ]
  desk.nextCall(m)
  desk.nextCall(m)
  assert.equal(desk.notes[0].rechargeHits, 1)
})

test('custom names keep complete match captions and a complete offline voice fallback', () => {
  for (const name of ['Little Comet', '閃電', '<Moon>', '$&', 'toString', 'Buckler']) {
    const desk = new PlayByPlay([name, 'Buckler']),
      opening = lineFor(desk.opening())
    assert.ok(opening.words.includes(name))
    assert.ok(opening.words.includes('Buckler'))
    assert.equal(opening.id, 'yourBot')
    const analysis = lineFor({ subject: name, kind: 'reasonBlocks' })
    assert.ok(analysis.words.includes(name))
    assert.equal(analysis.speaker, 'analyst')
  }
  assert.deepEqual(new PlayByPlay(['Rivet', 'Buckler']).finish({ winner: 2 }), {
    subject: 'neutral',
    kind: 'tie'
  })
})

test('a confirmed exchange names both robots and keeps the actor in the correct role', async () => {
  const { duelRate, duelClips } = await import('../js/duel-recordings.js')
  const { duelKinds } = await import('../js/duel-calls.js')
  for (const frame of [...frames.map((f) => f.name), 'Little Bolt', '藍色']) {
    for (const { rival } of rounds)
      for (const side of [0, 1]) {
        const names = [frame, rival]
        for (const kind of duelKinds) {
          const call = lineFor({ kind, names, side, subject: names[side] })
          assert.ok(call.words.includes(frame) && call.words.includes(rival))
          assert.ok(Object.hasOwn(duelClips, call.id))
          assert.equal(call.custom, frame === 'Little Bolt' || frame === '藍色')
          assert.equal(call.speaker, kind.startsWith('reason') ? 'analyst' : 'caller')
          assert.ok(call.offset > 0 && call.duration * duelRate > 30000)
        }
      }
  }
  const shot = lineFor({ kind: 'waveHit', names: ['Knuckle', 'Whirl'], side: 0, subject: 'Knuckle' })
  assert.match(shot.words, /Knuckle catches Whirl|from Knuckle hits Whirl/)
})

test('the booth answers the exact shot it called, even when the other corner fires at the same time', () => {
  for (const [weapon, launch, key, landed, missed] of [
    [2, 'launch', 'shotId', 'replyShotHit', 'replyShotMiss'],
    [3, 'beam', 'beamId', 'replyLaserLands', 'replyLaserMiss']
  ]) {
    for (const [verdict, reply] of [['guard', 'replyShotGuard'], ['hit', landed], ['miss', missed]]) {
      const match = createMatch({ ...starter, weapon }, starter)
      const desk = new PlayByPlay(['Torch', 'Whirl'])
      match.time = 2
      match.events = [{ kind: launch, side: 0, [key]: 7, weapon }]
      const prompt = desk.nextCall(match)
      assert.equal(prompt.kind, weapon === 2 ? 'callLaunch' : 'callBeam')
      match.time = 2.15
      match.events = [
        { kind: 'hit', side: 1, [key]: 5, weapon },
        { kind: 'hit', side: 0, [key]: 6, weapon },
        { kind: verdict, side: 0, [key]: 7, weapon }
      ]
      assert.equal(desk.nextCall(match), null)
      match.time = 3.7
      match.events = []
      const answer = desk.nextCall(match)
      assert.equal(answer.kind, reply)
      assert.equal(answer.replyTo, prompt.topic)
      assert.equal(answer.side, prompt.side)
      assert.ok(lineFor(answer).duration > 0)
    }
  }
})

test('every ringside take has its own offline recording and repeated bouts rotate takes', async () => {
  const { boothLines } = await import('../js/booth-lines.js')
  const { boothClips } = await import('../js/booth-recordings.js')
  assert.deepEqual(Object.keys(boothClips), Object.keys(boothLines))
  let end = 0
  for (const [kind, words] of Object.entries(boothLines)) {
    assert.equal(boothClips[kind].length, words.length)
    for (const [variant, sentence] of words.entries()) {
      const take = lineFor({ kind, variant })
      assert.equal(take.words, sentence)
      assert.ok(take.offset >= end && take.duration > .45)
      end = take.offset + take.duration
    }
  }
  const match = createMatch(starter, starter)
  match.time = 2
  match.events = [{ kind: 'hit', side: 0, weapon: 1, damage: 4 }]
  const takes = [0, 1].map((bout) => lineFor(new PlayByPlay(['Bolt', 'Whirl'], 0, bout).nextCall(match)))
  assert.notEqual(takes[0].words, takes[1].words)
  assert.notEqual(takes[0].offset, takes[1].offset)
})

test('an observed stat comparison answers a live call in a busy bout, for either corner', async () => {
  const { rivalBuild } = await import('../js/match.js')
  const knuckle = { chassis: 3, brain: 2, motor: 1, cell: 2, shell: 2, lens: 0, weapon: 3, mode: 2 }
  for (const flip of [false, true]) {
    const builds = [knuckle, rivalBuild(1,undefined,25)]
    if (flip) builds.reverse()
    const m = createMatch(...builds, roundSeed(1)), desk = new PlayByPlay(flip ? ['Whirl','Knuckle'] : ['Knuckle','Whirl'])
    let prior, explanations = 0
    while (m.winner === null) {
      step(m)
      const cue = desk.nextCall(m)
      if (!cue) continue
      const words = lineFor(cue)
      if (/^reply(Home|Away)/.test(cue.kind)) {
        assert.equal(speakerFor(prior.kind), 'caller')
        assert.equal(cue.replyTo, prior.topic || prior.kind)
        if (prior.kind === 'lead') assert.equal(cue.side, prior.side)
        assert.ok(desk.names.every(name => words.words.includes(name)))
        assert.equal(cue.kind.startsWith('replyHome'), cue.side === 0)
        assert.equal(words.speaker, 'analyst')
        assert.ok(words.duration > 1)
        explanations++
      }
      desk.next = Math.max(desk.next, m.time + words.duration + .53)
      prior = cue
    }
    assert.ok(explanations > 0)
  }
})

test('a stat difference alone cannot produce an explanation about a hit', () => {
  const m = createMatch(starter, rounds[2].build)
  const desk = new PlayByPlay(['Rivet','Whirl'])
  m.time = 8
  m.robots[0].hp *= .7
  for (const side of [0,1]) assert.equal(desk.compareStats(m,side),null)
})

test('both names are audible in recorded matchups and appear in the live caption', async () => {
  const { matchupTraits } = await import('../js/matchup-words.js')
  const { matchupTracks } = await import('../js/matchup-recordings.js')
  const { stat } = await import('node:fs/promises')
  for (const frame of frames) for (const { rival } of rounds) {
    const names = [frame.name, rival]
    let lastEnd = 0
    for (const trait of matchupTraits) for (const side of [0, 1]) {
      const kind = trait.startsWith('Build') ? 'reply' + trait : 'reply' + (side ? 'Away' : 'Home') + trait
      const call = lineFor({ kind, side, names, subject: names[side] })
      assert.ok(call.words.startsWith(names[side]) && call.words.includes(names[1 - side]))
      assert.equal(call.speaker, 'analyst')
      assert.ok(call.duration > 1 && call.offset >= lastEnd)
      lastEnd = call.offset + call.duration
      assert.ok((await stat(new URL(matchupTracks[call.id]))).size > 10000)
    }
  }
})
