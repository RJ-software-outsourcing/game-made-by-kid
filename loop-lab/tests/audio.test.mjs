import test from 'node:test'
import assert from 'node:assert/strict'
import { soundscape } from '../audio.js'
import { gear } from '../rules.mjs'

test('audio waits for input, schedules all tools and KIP voices, and respects mute', () => {
  const callbacks = {},
    storage = new Map(),
    notes = []
  const parameter = {
    setValueAtTime(value, time) {
      assert.ok(Number.isFinite(value + time))
    },
    exponentialRampToValueAtTime(value, time) {
      assert.ok(value > 0 && Number.isFinite(value + time))
    },
    linearRampToValueAtTime(value, time) {
      assert.ok(Number.isFinite(value + time))
    },
    setTargetAtTime() {},
  }
  const node = () => ({
    gain: parameter,
    frequency: parameter,
    connect(next) {
      return next
    },
    start(t) {
      notes.push(t)
    },
    stop(t) {
      assert.ok(t > notes.at(-1))
    },
  })
  class Audio {
    sampleRate = 44100
    currentTime = 1
    state = 'running'
    createBuffer() {
      return { getChannelData: () => new Float32Array(this.sampleRate) }
    }
    createGain = node
    createBufferSource = node
    createOscillator = node
    createBiquadFilter = node
  }
  globalThis.document = {
    addEventListener: (type, fn) => {
      callbacks[type] = fn
    },
  }
  globalThis.window = { AudioContext: Audio }
  globalThis.localStorage = { setItem: (k, v) => storage.set(k, v), getItem: (k) => storage.get(k) }
  try {
    const fx = soundscape()
    fx.voice('hello')
    assert.equal(notes.length, 0)
    callbacks.pointerdown()
    for (const kind of Object.keys(gear)) {
      const before = notes.length
      fx.use(kind, 0, 1)
      assert.ok(notes.length > before)
    }
    for (const line of ['hello', 'curious', 'surprise', 'panic', 'proud', 'sleepy']) {
      const before = notes.length
      fx.voice(line)
      assert.ok(notes.length >= before + 4)
    }
    for (const event of ['hammer', 'bat', 'back', 'floor']) {
      const before = notes.length
      fx.thump(event)
      assert.ok(notes.length >= before + 2)
    }
    const count = notes.length
    fx.toggle()
    fx.step(1)
    fx.thump('floor')
    fx.use('cell', 0, 1)
    fx.voice('panic')
    assert.equal(notes.length, count)
    assert.equal(soundscape().muted, true)
    fx.toggle()
    assert.ok(notes.length > count)
  } finally {
    delete globalThis.document
    delete globalThis.window
    delete globalThis.localStorage
  }
})
