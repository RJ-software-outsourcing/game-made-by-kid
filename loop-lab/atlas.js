import { levels, itinerary, gear } from './rules.mjs'
import { makeTrack } from './track.mjs'

// Draw the actual sampled routes, including the alternate track. No extra WebGL contexts.
function miniature(level) {
  const canvas = document.createElement('canvas')
  canvas.width = 420
  canvas.height = 184
  canvas.setAttribute('aria-hidden', 'true')
  const c = canvas.getContext('2d')
  const points = Object.values(level.nodes),
    xs = points.map((p) => p[0]),
    zs = points.map((p) => p[1])
  const w = Math.max(...xs) - Math.min(...xs),
    h = Math.max(...zs) - Math.min(...zs)
  const size = Math.min(337 / w, 139 / h)
  const tracks = (level.branches ?? [null]).map((_, i) => makeTrack(level, i))
  c.translate(210 - size * (Math.min(...xs) + w / 2), 92 - size * (Math.min(...zs) + h / 2))
  c.lineJoin = c.lineCap = 'round'
  function dot([x, y], radius, color) {
    c.fillStyle = color
    c.beginPath()
    c.arc(x * size, y * size, radius, 0, Math.PI * 2)
    c.fill()
  }
  for (const width of [13, 7]) {
    tracks.forEach((track, i) => {
      c.lineWidth = width
      c.strokeStyle = width === 13 ? '#d4dad2' : i ? '#659b98' : '#556360'
      c.beginPath()
      for (let j = 0; j <= 240; j++) {
        const d = i
          ? track.atNode.fork + ((track.atNode.merge - track.atNode.fork) * j) / 240
          : (track.length * j) / 240
        const [x, y] = track.point(d)
        c.lineTo(x * size, y * size)
      }
      c.stroke()
    })
  }
  for (const t of tracks)
    for (const s of t.stations) {
      dot(t.point(s.center), 8.9, '#fffffc')
      dot(t.point(s.center), 5.8, '#db732a')
    }
  if (level.branches) dot(level.nodes.fork, 9, '#e6a324')
  dot(level.nodes.home, 10, '#fff')
  dot(level.nodes.home, 7, '#197e64')
  return canvas
}
const lastPair = { machine: 'boots', tool: 'foam' }
function picker(form, key, selected, label, step) {
  const wrap = document.createElement('div')
  wrap.className = 'pair-slot'
  const name = document.createElement('label')
  name.textContent = label
  const el = document.createElement('select')
  el.setAttribute('aria-label', label)
  for (const [kind, item] of Object.entries(gear).sort((a, b) => a[1][key].localeCompare(b[1][key]))) {
    const option = document.createElement('option')
    option.value = kind
    option.textContent = item[key]
    option.selected = kind === selected
    el.append(option)
  }
  name.append(el)
  if (step) {
    for (const d of [-1, 1]) {
      const arrow = document.createElement('button')
      const action = (d < 0 ? 'Previous ' : 'Next ') + label.toLowerCase()
      arrow.setAttribute('aria-label', action)
      arrow.title = action
      arrow.textContent = d < 0 ? '‹' : '›'
      arrow.onclick = () => {
        el.selectedIndex = (el.selectedIndex + d + el.length) % el.length
        step()
      }
      if (d > 0) wrap.append(name)
      wrap.append(arrow)
    }
    el.onchange = step
  } else wrap.append(name)
  form.append(wrap)
  return el
}
export function pairControls(form, play) {
  const change = () => {
    lastPair.machine = machine.value
    lastPair.tool = tool.value
    play(machine.value, tool.value)
  }
  const machine = picker(form, 'obstacle', lastPair.machine, 'Machine', change)
  const tool = picker(form, 'name', lastPair.tool, 'Tool', change)
  return (m = machine.value, k = tool.value) => {
    machine.value = m
    tool.value = k
    change()
  }
}
export function atlas(body, state, complete, routeCount, select, tone, openTools, tryPair) {
  const tabs = document.createElement('div'),
    grid = document.createElement('div'),
    caption = document.createElement('p')
  tabs.className = 'difficulty'
  grid.className = 'trials'
  caption.className = 'difficulty-info'
  tabs.setAttribute('role', 'group')
  tabs.setAttribute('aria-label', 'Difficulty')
  const bench = document.createElement('details')
  bench.className = 'bench'
  bench.innerHTML = '<summary>Test bench <span>Try any tool on any machine</span></summary>'
  const form = document.createElement('div')
  const machine = picker(form, 'obstacle', lastPair.machine, 'Machine')
  const tool = picker(form, 'name', lastPair.tool, 'Tool')
  const run = document.createElement('button')
  run.textContent = 'Try pair'
  run.onclick = () => tryPair(machine.value, tool.value)
  form.append(run)
  bench.append(form)
  bench.open = !!state.level.bench
  const guide = document.createElement('button')
  guide.className = 'guide-link'
  guide.innerHTML =
    '<strong>Tool guide</strong><span>See all the matches and watch KIP use each tool</span><b aria-hidden="true">›</b>'
  guide.onclick = openTools
  body.append(tabs, caption, grid, guide, bench)
  bench.ontoggle = () => {
    if (bench.open) run.scrollIntoView?.({ block: 'nearest' })
  }
  const topics = [
    'Reverse the order',
    'Find the spare tool',
    'Balance two stacks',
    'Prepare for both exits',
    'Solve both orders',
  ]
  for (let d = 1; d <= 5; d++) {
    const tab = document.createElement('button')
    tab.textContent = 'Level ' + d
    tab.onclick = () => {
      show(d)
      tone(510, 0.088, 0, 664)
    }
    tabs.append(tab)
  }
  function show(d) {
    Array.from(tabs.children).forEach((b, i) => b.setAttribute('aria-pressed', String(d === i + 1)))
    const courses = itinerary.filter((i) => levels[i].difficulty === d)
    caption.textContent =
      topics[d - 1] +
      '  ·  ' +
      courses.filter((i) => complete.has(i)).length +
      ' of ' +
      courses.length +
      ' cleared'
    grid.replaceChildren()
    for (const i of courses) {
      const l = levels[i],
        b = document.createElement('button')
      b.className = 'level-option' + (i === state.index && !state.level.bench ? ' active' : '')
      if (i === state.index && !state.level.bench) b.setAttribute('aria-current', 'true')
      b.dataset.index = i
      const status = l.branches ? routeCount(i) + ' / 2 routes' : l.stops.length + ' stops'
      b.innerHTML =
        '<b>' +
        String(l.trial).padStart(2, '0') +
        '</b><strong>' +
        l.name +
        '</strong><small>' +
        status +
        ' · ' +
        l.capacities.join(' + ') +
        ' slots</small>' +
        (complete.has(i) ? '<em aria-label="Cleared">✓</em>' : '')
      b.prepend(miniature(l))
      b.onclick = () => select(i)
      grid.append(b)
    }
  }
  show(levels[state.index].difficulty)
}
