// Accent enamel and its companion ceramic coat, in sRGB.
export const paints = [
  ['ferrari', 'Ferrari Red', '#e21e28', '#8c151e'],
  ['night', 'Steel Blue', '#566f84', '#302f36'],
  ['steel', 'Bolt Gold', '#d4a544', '#48484b'],
  ['teal', 'Oxide Teal', '#328984', '#454e54'],
  ['blue', 'Cobalt', '#456aba', '#505765'],
  ['plum', 'Titanium Violet', '#836594', '#473f51'],
  ['berry', 'Iron Red', '#a4444b', '#55434c'],
  ['leaf', 'Army Green', '#788457', '#404840'],
  ['sun', 'Hot Orange', '#f07839', '#613e35']
]
const coats = Object.fromEntries(paints.map((p) => [p[2], p[3]]))
Object.assign(coats, {
  '#eca044': '#5c4738',
  '#71b9d5': '#434f68',
  '#cb6571': '#5b3c48',
  '#efb546': '#5e4c3c'
})
export function coatFor(color) {
  return coats[color.toLowerCase()] || '#515762'
}

export const paintById = (id) => paints.find((paint) => paint[0] === id)
