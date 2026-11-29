export const walks = (c) => c === 0 || c === 3 || c === 4
export const legHeight = (c) => (c === 4 ? 0.96 : c === 3 ? 0.696 : 0.73)
export const hipWidth = (c) => (c === 4 ? 0.21 : c === 3 ? 0.248 : 0.223)
export const shinFraction = (c) => (c === 4 ? 0.69 : 0.53)
const kneeOffset = (c) => (c === 4 ? 0.285 : 0.104)

export function kneePoint(c, s) {
  return [s * (c === 4 ? 0.145 : c === 3 ? 0.14 : 0.125), -legHeight(c) * (1 - shinFraction(c)), kneeOffset(c)]
}

// Contact patches use the same wheel stations and boot soles as the live rigs.
const road = {
  1: { axle: [0.495, 0.389], rear: -0.45, wheelScale: 1.46 },
  2: { axle: [0.444, 0.286], rear: -0.29, wheelScale: 0.94 },
  5: { axle: [0.451, 0.305], rear: -0.48, wheelScale: 0.82 }
}
export function soleOffset(chassis, sign) {
  return [
    sign * (chassis === 4 ? 0.08 : chassis === 3 ? 0.075 : 0.026),
    -legHeight(chassis) * shinFraction(chassis) + 0.016,
    -kneePoint(chassis, sign)[2] + 0.046 + (chassis === 4 ? sign * 0.145 : 0)
  ]
}
const patches = Array.from({ length: 6 }, (_, chassis) => {
  if (road[chassis]) return road[chassis]
  const knee = kneePoint(chassis, 1),
    sole = soleOffset(chassis, 1)
  return { axle: [hipWidth(chassis) + knee[0] + sole[0], knee[2] + sole[2]], wheelScale: 1 }
})
export const footprint = (chassis) => patches[chassis]

// The Strider plants its near and far feet at different fore-aft stations.
export const contacts = patches.map(({ axle, rear }, chassis) =>
  [-1, 1].flatMap((side) =>
    (rear === undefined ? [kneePoint(chassis, side)[2] + soleOffset(chassis, side)[2]] : [axle[1], rear]).map((z) => [
      side * axle[0],
      z
    ])
  )
)
