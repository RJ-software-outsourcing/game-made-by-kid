// Each row lists timer, wheels, battery, armor, sight, weapon and free tactic.
// The six entries in a heat use the six distinct chassis in catalog order.
export const rivalKits = [
  [
    [-1, -1, 0, -1, 1, 0, 0],
    [-1, 1, -1, -1, 0, 7, 3],
    [-1, -1, 0, -1, -1, 1, 0],
    [-1, -1, -1, 1, 0, 2, 2],
    [-1, -1, -1, 0, -1, 1, 3],
    [-1, -1, 1, 0, -1, 3, 2]
  ],
  [
    [-1, 1, 0, 1, -1, 0, 2],
    [-1, 1, -1, -1, 0, 9, 3],
    [1, -1, -1, -1, 0, 11, 2],
    [-1, 0, 0, 1, -1, 0, 2],
    [0, 1, -1, 0, 0, 2, 3],
    [-1, -1, 2, 0, 0, 1, 0]
  ],
  [
    [1, -1, 3, 1, -1, 0, 0],
    [1, 1, 1, -1, 2, 3, 3],
    [4, -1, 0, -1, 0, 4, 0],
    [0, 0, 2, 1, -1, 10, 2],
    [0, 1, 1, -1, 1, 0, 3],
    [-1, 2, 2, 0, 2, 6, 0]
  ],
  [
    [2, 1, 4, 0, -1, 10, 2],
    [3, 2, 1, 0, 0, 9, 3],
    [1, -1, 3, 1, 0, 11, 0],
    [2, 3, 0, 2, -1, 0, 2],
    [1, 1, -1, 3, 2, 3, 3],
    [2, 0, 1, 1, 0, 8, 0]
  ]
]

// The lighter launcher and faster timer give this opening kit a low Hit
// strength score. All six radar axes can now turn up as first-round goals.
export const copperRexOpening = [0, 1, -1, -1, 1, 2, 3]

export function newCupDraw(previous = 0) {
  const picks = new Uint8Array(4)
  globalThis.crypto.getRandomValues(picks)
  let draw = 1
  for (const [stage, roll] of picks.entries()) {
    const old = Math.floor((previous - 1) / 6 ** stage) % 6
    const pick = previous ? (old + 1 + roll % 5) % 6 : roll % 6
    draw += pick * 6 ** stage
  }
  return draw
}
