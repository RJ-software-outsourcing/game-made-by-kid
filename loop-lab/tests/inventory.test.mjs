import assert from 'node:assert/strict'
import test from 'node:test'
import { packingTargetAt } from '../inventory.js'

function region(left, top, right, bottom) {
  return { getBoundingClientRect: () => ({ left, top, right, bottom }) }
}

test('a single stack accepts its lip and catches misses over the slots', () => {
  const bag = region(10, 400, 150, 605)
  const mouth = region(23, 417, 137, 438)
  const hit = (x, y) => packingTargetAt(bag, [mouth], x, y)
  assert.equal(hit(80, 432), mouth)
  assert.equal(hit(80, 438), bag)
  assert.equal(hit(80, 550), bag)
  assert.equal(hit(18, 430), bag)
  assert.equal(hit(192, 550), null)
})

test('each half of a shared opening leads to exactly one stack', () => {
  const bag = region(14, 500, 204, 724)
  const left = region(27, 517, 109, 538)
  const right = region(109, 517, 191, 538)
  const hit = (x, y) => packingTargetAt(bag, [left, right], x, y)
  assert.equal(hit(70, 532), left)
  assert.equal(hit(109, 532), right)
  assert.equal(hit(160, 532), right)
  assert.equal(hit(160, 622), bag)
})
