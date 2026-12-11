import test from 'node:test'
import assert from 'node:assert/strict'
import { fieldInput } from '../field-input.js'

test('pinching preserves the midpoint and lifting one finger never opens a station clue', () => {
  const previous = globalThis.window
  const win = new EventTarget(),
    canvas = new EventTarget()
  globalThis.window = win
  try {
    const taps = [],
      zooms = [],
      turns = []
    const input = fieldInput(canvas, {
      tap: (p) => taps.push(p),
      inspect: (...args) => zooms.push(args),
      orbit: (...args) => turns.push(args),
    })
    function send(type, pointerId, clientX, clientY) {
      const e = Object.assign(new Event(type), { pointerId, clientX, clientY, button: 0 })
      ;(type === 'pointerdown' ? canvas : win).dispatchEvent(e)
    }
    send('pointerdown', 1, 100, 120)
    send('pointerdown', 2, 160, 120)
    send('pointermove', 2, 220, 120)
    assert.deepEqual(zooms, [[0.5, { x: 130, y: 120 }, { x: 160, y: 120 }]])
    send('pointerup', 2, 220, 120)
    send('pointermove', 1, 109, 119)
    assert.deepEqual(turns, [[9, -1]])
    send('pointerup', 1, 109, 119)
    assert.equal(input.active(), false)
    assert.deepEqual(taps, [])
    send('pointerdown', 3, 140, 110)
    send('pointercancel', 3, 140, 110)
    send('pointerup', 3, 140, 110)
    assert.deepEqual(taps, [])
    send('pointerdown', 4, 140, 110)
    send('pointerup', 4, 140, 110)
    assert.deepEqual(taps, [{ x: 140, y: 110 }])
  } finally {
    if (previous === undefined) delete globalThis.window
    else globalThis.window = previous
  }
})
