import { parts, slots } from './catalog.js'

// Keep the original seven rows in their published order. The remaining
// sockets share rows so each robot's paint sheet stays small.
const tiles = {}
let extraCount = 0
for (const [row, { id }] of slots.entries()) {
  tiles[id] = parts[id].map((_, index) => {
    if (index < (id === 'weapon' ? 8 : 4)) return { row: row + Math.floor(index / 4), column: index % 4 }
    const extra = extraCount++
    return { row: 7 + Math.floor(extra / 4), column: extra % 4 }
  })
}
export const sheetRows = 7 + Math.ceil(extraCount / 4)
export const partTile = (id, index) => tiles[id]?.[index]
