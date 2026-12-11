import {
  levels,
  gear,
  bagName,
  prepare,
  pack,
  unpack,
  launch,
  encounter,
  clearStation,
  arrive,
  spaceUsed,
} from './rules.mjs'
import { makeTrack } from './track.mjs'
import { actionAt, approach, durations, smooth } from './motion.mjs'
import { createView } from './view.js'

const $ = (id) => document.getElementById(id)
const shapes = {
  camera: '<path d="M3 7h4l2-3h6l2 3h4v13H3Z"/><circle cx="12" cy="13" r="3.5"/>',
  map: '<path d="m3 5 6-2 6 2 6-2v16l-6 2-6-2-6 2V5Zm6-2v16m6-14v16"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.8 9a2.3 2.3 0 0 1 4.5.5c0 1.7-2.3 1.9-2.3 3.7m0 3h.01"/>',
  chevron: '<path d="m6 9 6 6 6-6"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  volume: '<path d="M3 9h4l5-4v14l-5-4H3Zm13 0a4 4 0 0 1 0 6m3-9a8 8 0 0 1 0 12"/>',
  mute: '<path d="M3 9h4l5-4v14l-5-4H3Zm14 1 5 5m0-5-5 5"/>',
  play: '<path fill="currentColor" stroke="none" d="m6 3 15 9-15 9Z"/>',
  stop: '<rect x="5" y="5" width="14" height="14" rx="2"/>',
  reset: '<path d="M4 11a8 8 0 1 1 2 7M4 4v7h7"/>',
  flag: '<path d="M5 21V4m0 1c5-4 9 3 15-1v10c-6 4-10-3-15 1"/>',
}
const icon = (key) =>
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  shapes[key] +
  '</svg>'
for (const el of document.querySelectorAll('[data-icon]')) el.innerHTML = icon(el.dataset.icon)
for (const [id, key] of [
  ['help', 'help'],
  ['close-sheet', 'close'],
  ['close-bag', 'close'],
])
  $(id).innerHTML = icon(key)
let saved = {}
try {
  saved = JSON.parse(localStorage.getItem('loop-lab-trials-v2')) || {}
} catch {}
const complete = new Set(
  (Array.isArray(saved.completed) ? saved.completed : []).filter((i) => levels[i]),
)
let state = prepare(),
  track = makeTrack(state.level),
  view,
  time = 0,
  distance = 0,
  p = 0,
  elapsed = 0,
  velocity = 0,
  last = 0,
  activeBag = -1,
  mute = true,
  context,
  ready = false
let frameTotal = 0,
  frameCount = 0
function persist() {
  try {
    localStorage.setItem('loop-lab-trials-v2', JSON.stringify({ completed: [...complete] }))
  } catch {}
}
function soundButton() {
  const el = $('sound')
  el.innerHTML = icon(mute ? 'mute' : 'volume')
  el.setAttribute('aria-pressed', String(!mute))
  el.title = mute ? 'Enable sound' : 'Mute sound'
  el.setAttribute('aria-label', el.title)
}
function tone(freq, duration = 0.12, delay = 0, to = freq * 0.84, type = 'sine') {
  if (mute || !context) return
  const t = context.currentTime + delay,
    o = context.createOscillator(),
    gain = context.createGain()
  o.type = type
  o.frequency.setValueAtTime(freq, t)
  o.frequency.exponentialRampToValueAtTime(to, t + duration)
  gain.gain.setValueAtTime(0.0001, t)
  gain.gain.exponentialRampToValueAtTime(0.044, t + 0.012)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + duration)
  o.connect(gain).connect(context.destination)
  o.start(t)
  o.stop(t + duration + 0.02)
}
$('sound').onclick = async () => {
  mute = !mute
  if (!mute) {
    try {
      context ??= new (window.AudioContext || window.webkitAudioContext)()
      await context.resume()
    } catch {
      mute = true
    }
  }
  soundButton()
  tone(640)
}
soundButton()
function note(title, text) {
  $('headline').textContent = title
  $('hint').textContent = text
}
function setCamera(follow) {
  const b = $('camera')
  b.innerHTML = icon(follow ? 'map' : 'camera')
  b.title = follow ? 'Show full course' : 'Follow KIP'
  b.setAttribute('aria-label', b.title)
  b.setAttribute('aria-pressed', String(follow))
}
function closeBag() {
  activeBag = -1
  $('bag-pop').hidden = true
}
function showBag(i, x, y) {
  activeBag = i
  const el = $('bag-pop')
  el.hidden = false
  $('bag-title').textContent =
    'Pack ' + bagName(i) + ' · ' + spaceUsed(state, i) + '/' + state.level.capacities[i]
  const ids = state.stacks[i].slice().reverse()
  $('contents').replaceChildren(
    ...(ids.length
      ? ids.map((id, j) => {
          const li = document.createElement('li')
          li.textContent = gear[state.level.stock[id]].name
          const info = document.createElement('span')
          info.textContent = (j === 0 ? 'TOP · ' : '') + gear[state.level.stock[id]].size + ' SL'
          li.append(info)
          return li
        })
      : [Object.assign(document.createElement('li'), { textContent: 'Empty pack' })]),
  )
  $('remove').disabled = !ids.length
  el.style.left = Math.max(5, Math.min(innerWidth - el.offsetWidth - 5, x - el.offsetWidth / 2)) + 'px'
  el.style.top = Math.max(45, Math.min(innerHeight - el.offsetHeight - 10, y + 20)) + 'px'
}
$('close-bag').onclick = closeBag
$('remove').onclick = () => {
  const i = activeBag,
    id = unpack(state, i)
  closeBag()
  if (id !== undefined) {
    view.clearSelection()
    sync()
    tone(350)
    note('Tool returned', gear[state.level.stock[id]].name + ' is back on the ground.')
  }
}
function sync() {
  const { phase, level, station } = state,
    planning = phase === 'pack',
    active = phase === 'run' || phase === 'cross',
    stop = state.stops[station]
  $('game').className = active ? 'running' : phase
  $('number').textContent = 'COURSE ' + String(state.index + 1).padStart(2, '0') + ' / 05'
  $('title').textContent = level.name
  $('choose').disabled = active
  $('run').disabled = !ready || (planning && !state.stacks.some((s) => s.length))
  $('run-label').textContent =
    phase === 'won'
      ? state.index === levels.length - 1
        ? 'Courses'
        : 'Next course'
      : phase === 'failed'
        ? 'Repack'
        : active
          ? 'Stop run'
          : 'Run course'
  $('run-icon').innerHTML = icon(
    phase === 'won' ? 'flag' : phase === 'failed' ? 'reset' : active ? 'stop' : 'play',
  )
  if (planning)
    note('Load KIP', state.index === 0 ? 'Drag tools onto the pack. Last in, first out.' : level.lesson)
  if (phase === 'run')
    note(
      stop ? 'Station ' + (station + 1) + ' of ' + state.stops.length : 'Heading home',
      stop
        ? gear[stop.kind].obstacle +
            (level.capacities.length === 2 ? ' · Pack ' + bagName(stop.bag) : '')
        : 'All stations clear. Return to the start gate.',
    )
  if (phase === 'cross')
    note(
      gear[stop.kind].action,
      'Station ' + (station + 1) + ' of ' + state.stops.length + ' · Pack ' + bagName(stop.bag),
    )
  if (phase === 'failed') {
    const f = state.failed
    note(
      'Stopped at ' + gear[f.kind].obstacle,
      'Pack ' +
        bagName(f.bag) +
        (f.got ? ' gave ' + gear[f.got].name.toLowerCase() : ' was empty') +
        '. KIP needs ' +
        gear[f.kind].name.toLowerCase() +
        '.',
    )
  }
  if (phase === 'won')
    note('Home safe!', level.name + ' complete · ' + state.stops.length + ' stations cleared.')
  view?.setState(state)
}
function restart(index, choice = 0, packs) {
  const rebuild = !view || index !== state.index || choice !== state.choice
  closeBag()
  state = prepare(index, choice, packs)
  track = makeTrack(state.level, choice)
  distance = elapsed = p = velocity = 0
  view.clearSelection()
  if (rebuild) view.newCourse(state)
  else view.resetView()
  sync()
}
function drop(id, i) {
  const result = pack(state, id, i),
    g = gear[state.level.stock[id]]
  if (result === 'full') {
    const left = state.level.capacities[i] - spaceUsed(state, i)
    note('Pack ' + bagName(i) + ' has ' + left + ' free', g.name + ' needs ' + g.size + ' slots.')
    tone(210)
    return false
  }
  if (result !== 'packed') return false
  closeBag()
  sync()
  tone(520 + spaceUsed(state, i) * 65)
  note(
    'Packed ' + g.name.toLowerCase(),
    'Pack ' + bagName(i) + ' will use it first. Tap the pack to check its stack.',
  )
  return true
}
function openSheet(type) {
  closeBag()
  view?.clearSelection()
  const chooser = type === 'levels'
  $('sheet-kicker').textContent = chooser ? 'FIELD TRIALS' : 'FIELD GUIDE'
  $('sheet-title').textContent = chooser ? 'Choose a course' : 'How to play'
  const body = $('sheet-body')
  body.replaceChildren()
  if (chooser)
    for (const [i, l] of levels.entries()) {
      const b = document.createElement('button')
      b.className = 'level-option' + (i === state.index ? ' active' : '')
      b.innerHTML =
        '<b>' +
        String(i + 1).padStart(2, '0') +
        '</b><strong>' +
        l.name +
        '</strong><small>' +
        (complete.has(i)
          ? 'Cleared ✓'
          : l.capacities.length + ' pack' + (l.capacities.length > 1 ? 's' : '')) +
        '</small>'
      b.onclick = () => {
        $('sheet').close()
        restart(i)
      }
      body.append(b)
    }
  else {
    const relevant = [...new Set(state.level.stock)]
    body.innerHTML =
      '<p>' +
      state.level.lesson +
      '</p><ul><li>Follow the numbered stations back to Home.</li><li>Drag a ground tool onto KIP’s pack or its tag. You can also tap a tool, then tap a pack.</li><li>Each mark beside a tool is one slot. The last tool in each pack comes out first. Tap a pack to see its stack or take the top tool out.</li>' +
      (state.level.branches
        ? '<li>Tap the green switch on the track to choose the other path before you run.</li>'
        : '') +
      '<li>Drag empty ground to turn the camera.</li></ul><div class="legend">' +
      relevant
        .map(
          (k) =>
            '<span><b>' +
            gear[k].name +
            '</b>' +
            gear[k].obstacle +
            ' · ' +
            gear[k].size +
            ' slot' +
            (gear[k].size > 1 ? 's' : '') +
            '</span>',
        )
        .join('') +
      '</div>'
  }
  $('sheet').showModal()
}
$('close-sheet').onclick = () => $('sheet').close()
$('sheet').onclick = (e) => {
  if (e.target === $('sheet')) {
    const r = $('sheet').getBoundingClientRect()
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
      $('sheet').close()
  }
}
$('choose').onclick = () => openSheet('levels')
$('help').onclick = () => openSheet('guide')
$('camera').onclick = () => {
  closeBag()
  view?.toggleCamera()
}
$('run').onclick = () => {
  closeBag()
  if (state.phase === 'won') {
    if (state.index === levels.length - 1) openSheet('levels')
    else restart(state.index + 1)
    return
  }
  if (state.phase !== 'pack') {
    restart(state.index, state.choice, state.loadout)
    return
  }
  if (launch(state)) {
    view.onLaunch()
    tone(410)
    tone(620, 0.16, 0.12)
    sync()
  }
}
function tick(dt) {
  time += dt
  const stop = track.stations[state.station]
  if (state.phase === 'run') {
    const end = stop ? stop.center - stop.half - approach : track.length
    const cruise = 3.12,
      remaining = end - distance
    const desired = (stop ? 1.1 : 0.65) + (cruise - (stop ? 1.1 : 0.65)) * smooth(0, 1.75, remaining)
    velocity += (desired - velocity) * (1 - Math.exp(-dt * 8))
    distance = Math.min(end, distance + velocity * dt)
    if (distance < end) return
    if (stop) {
      const id = encounter(state)
      p = elapsed = 0
      if (!id) tone(185, 0.27)
      else if (id === 'jet') {
        tone(160, 0.34, 0.12, 650, 'triangle')
      } else if (id === 'board') {
        tone(390, 0.18, 0.35, 210)
      } else tone(id === 'rope' ? 710 : 480, 0.12, 0.2)
    } else {
      arrive(state)
      complete.add(state.index)
      persist()
      tone(570)
      tone(760, 0.14, 0.12)
      tone(960, 0.23, 0.27)
      view.resetView()
    }
    sync()
  } else if (state.phase === 'cross') {
    const prev = p
    elapsed += dt
    p = Math.min(1, elapsed / durations[stop.kind])
    const half = stop.half + approach
    distance = stop.center - half + 2 * half * actionAt(stop.kind, p).travel
    if (stop.kind === 'striker')
      for (let j = 0; j < 8; j++) {
        const at = 0.18 + j * 0.045
        if (prev < at && p >= at) tone(245 + j * 45, 0.045, 0, 200 + j * 40, 'triangle')
      }
    if (p === 1) {
      clearStation(state)
      velocity = 1.32
      tone(790, 0.07)
      sync()
    }
  }
}
function animate(now) {
  requestAnimationFrame(animate)
  if (document.hidden || $('sheet').open) {
    last = 0
    return
  }
  const raw = last ? (now - last) / 1000 : 1 / 60
  last = now
  const dt = Math.min(0.1, raw)
  tick(dt)
  view.draw({ distance, p, time, dt })
  if (raw < 0.15) {
    frameTotal += raw
    frameCount++
  }
  if (frameCount >= 100) {
    view.adapt((frameTotal * 1000) / frameCount)
    frameTotal = frameCount = 0
  }
}
try {
  view = createView({
    wrap: $('world'),
    pins: $('pins'),
    leaders: $('leaders'),
    callbacks: {
      drop,
      bag: showBag,
      dismiss: closeBag,
      camera: setCamera,
      cancel: () => sync(),
      select(id) {
        closeBag()
        const g = gear[state.level.stock[id]]
        note(
          g.name + ' · ' + g.size + ' slot' + (g.size > 1 ? 's' : ''),
          'Clears ' + g.obstacle.toLowerCase() + '. Drop on a pack.',
        )
      },
      branch() {
        restart(state.index, 1 - state.choice, state.stacks)
        note('Route set', state.level.branches[state.choice].name + ' · Check the station signs.')
      },
    },
  })
  view.newCourse(state)
  ready = true
  sync()
  $('loading').hidden = true
  requestAnimationFrame(animate)
} catch (error) {
  $('run').disabled = true
  $('camera').disabled = true
  $('choose').disabled = true
  $('loading').textContent =
    'The 3D field could not start. Open this file in a browser with WebGL enabled.'
  console.error('Loop Lab', error)
}
