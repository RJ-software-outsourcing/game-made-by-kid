import { inventory } from './inventory.js'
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
  clues,
  awaitJunction,
  drawRoute,
  startDiscard,
  releaseTool,
} from './rules.mjs'
import { makeTrack } from './track.mjs'
import {
  actionAt,
  approach,
  durations,
  smooth,
  throwTiming,
  pickupSeconds,
  cellCycle,
  hammerHits,
} from './motion.mjs'
import { createView } from './view.js'

const $ = (id) => document.getElementById(id)
const shapes = {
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
])
  $(id).innerHTML = icon(key)
let saved = {}
try {
  saved = JSON.parse(localStorage.getItem('loop-lab-trials-v2')) || {}
} catch {}
const complete = new Set(
  (Array.isArray(saved.completed) ? saved.completed : []).filter((i) => levels[i]),
)
const clearedRoutes = new Set()
for (const [i, l] of levels.entries())
  for (const [j] of (l.branches ?? []).entries()) {
    const key = i + '/' + j
    if (Array.isArray(saved.routes) && saved.routes.includes(key)) clearedRoutes.add(key)
  }
function routeCount(i) {
  return levels[i].branches?.filter((_, j) => clearedRoutes.has(i + '/' + j)).length ?? 0
}
let state = prepare(),
  track = makeTrack(state.level),
  view,
  time = 0,
  distance = 0,
  p = 0,
  elapsed = 0,
  velocity = 0,
  departure = 0,
  switchTime = 0,
  phaseTime = 0,
  lastPhase,
  nextFrameAt = 0,
  pickup = 1,
  last = 0,
  discardTime = 0,
  mute = true,
  context,
  graphicsPaused = false,
  ready = false
let frameTotal = 0,
  frameCount = 0
function persist() {
  try {
    localStorage.setItem(
      'loop-lab-trials-v2',
      JSON.stringify({ completed: [...complete], routes: [...clearedRoutes] }),
    )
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
const bags = inventory($('compartments'), $('inventory'), $('loose-tools'), {
  drop,
  aimForOpening() {
    note('Aim for the opening', 'Release the tool at the open lip above its stack.')
  },
  remove(b) {
    if (unpack(state, b) !== undefined) {
      sync()
      tone(350)
    }
  },
  select(id) {
    const g = gear[state.level.stock[id]]
    note(g.name, g.size + ' slot' + (g.size === 1 ? '' : 's') + ' · Aim for the bag opening.')
  },
})
function sync() {
  const { phase, level, station } = state,
    planning = phase === 'pack',
    active = ['run', 'cross', 'discard', 'junction'].includes(phase),
    stop = state.stops[station]
  $('game').className = active ? 'running ' + phase : phase
  $('number').textContent = String(state.index + 1).padStart(2, '0') + ' / 05'
  $('title').textContent = level.name
  $('choose').disabled = active || graphicsPaused
  $('run').disabled = !ready || graphicsPaused || (planning && !state.stacks.some((s) => s.length))
  $('run-label').textContent =
    phase === 'won'
      ? 'Replay course'
      : phase === 'failed'
        ? 'Repack'
        : active
          ? 'Stop run'
          : 'Run course'
  $('run-icon').innerHTML = icon(
    phase === 'won' || phase === 'failed' ? 'reset' : active ? 'stop' : 'play',
  )
  $('next').hidden = phase !== 'won'
  $('next').textContent = state.index === levels.length - 1 ? 'Courses' : 'Next course'
  if (phase === 'junction') note('Track switch', 'Watch for the green exit.')
  if (planning)
    note(
      'Load KIP',
      state.index === 0
        ? 'Drop tools into the open bag. The last one in comes out first.'
        : level.lesson,
    )
  if (phase === 'run')
    note(
      stop ? 'Station ' + (station + 1) + ' of ' + state.stops.length : 'Heading home',
      stop ? gear[stop.kind].obstacle : 'All stations clear.',
    )
  if (
    phase === 'run' &&
    level.branches &&
    state.choice === null &&
    station === level.stops.indexOf(null)
  )
    note('Approaching the switch', 'Either track can open.')
  if (phase === 'cross')
    note(
      pickup < 1 ? 'Taking ' + gear[stop.kind].name.toLowerCase() : gear[stop.kind].action,
      'From stack ' + bagName(state.active.bag),
    )
  if (phase === 'discard')
    note(
      'Discarding ' + gear[state.active.kind].name.toLowerCase(),
      'Stack ' + bagName(state.active.bag),
    )
  if (phase === 'failed') note('KIP offline', 'No matching tool on top. Tap the station for a clue.')
  if (phase === 'won')
    note(
      'Home safe!',
      level.branches
        ? level.branches[state.choice].name +
            ' · ' +
            routeCount(state.index) +
            ' of ' +
            level.branches.length +
            ' routes cleared.'
        : level.name + ' complete · ' + state.stops.length + ' stations cleared.',
    )
  bags.render(state)
  view?.setState(state)
}
function restart(index, packs) {
  bags.cancel()
  frameCount = frameTotal = 0
  state = prepare(index, packs)
  track = makeTrack(state.level)
  distance = elapsed = p = velocity = discardTime = departure = 0
  pickup = 1
  switchTime = 0
  view.newCourse(state)
  sync()
}
function drop(id, i, from) {
  const result = pack(state, id, i, from),
    g = gear[state.level.stock[id]]
  if (result === 'full') {
    note(
      'Stack ' + bagName(i) + ' is too full',
      g.name +
        ' needs ' +
        g.size +
        ' slots. ' +
        (state.level.capacities[i] - spaceUsed(state, i)) +
        ' free.',
    )
    tone(210)
    return result
  }
  if (result === 'packed') {
    sync()
    tone(500 + spaceUsed(state, i) * 55)
    note('Packed ' + g.name.toLowerCase(), 'Drag the top tool out to rearrange it.')
  }
  return result
}
function switchTrack() {
  if (!drawRoute(state)) return
  track = view.setRoute(state.choice)
  distance = track.atNode.fork
  sync()
  note(state.level.branches[state.choice].name, 'Green exit open.')
  tone(730)
}
function stationHint(kind) {
  $('sheet-kicker').textContent = 'STATION CLUE'
  $('sheet-title').textContent = gear[kind].obstacle
  const para = document.createElement('p')
  para.textContent = clues[kind]
  $('sheet-body').replaceChildren(para)
  $('sheet').showModal()
}
function openSheet(type) {
  bags.cancel()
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
        (routeCount(i)
          ? routeCount(i) + ' / ' + l.branches.length + ' routes ✓'
          : complete.has(i)
            ? 'Cleared ✓'
            : l.capacities.length + ' stack' + (l.capacities.length > 1 ? 's' : '')) +
        '</small>'
      b.onclick = () => {
        $('sheet').close()
        restart(i)
      }
      body.append(b)
    }
  else {
    body.innerHTML =
      '<ul><li>Tap a station to inspect it. Follow the numbered stations home.</li><li>Release a tool at the bag opening above its stack, or tap the tool and then that opening. Each tool fills one or two slots.</li><li>Each compartment is a stack. Drag its top card onto the field or to the opening above another stack. Tap the top card to return it to the tray. KIP can use either top tool.</li><li>Pack for both exits. When KIP reaches the amber switch, it randomly opens one track. Follow the green light.</li><li>Drag the field to orbit. Pinch or scroll to zoom in. Move two fingers together or Shift-drag to pan. Fit course restores the wide view.</li></ul>'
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
$('next').onclick = () => {
  if (state.index === levels.length - 1) openSheet('levels')
  else restart(state.index + 1)
}
$('run').onclick = () => {
  bags.cancel()
  if (state.phase === 'won') {
    restart(state.index, state.loadout)
    note(
      'Ready for another run',
      state.level.branches
        ? 'The switch draws again on arrival. Keep this loadout or change the tools.'
        : 'Your last loadout is ready. Change it or run again.',
    )
    return
  }
  if (state.phase !== 'pack') {
    restart(state.index, state.loadout)
    return
  }
  if (launch(state)) {
    tone(410)
    tone(620, 0.16, 0.12)
    sync()
  }
}
function tick(dt) {
  time += dt
  const stop = track.stations[state.station]
  if (state.phase === 'run') {
    departure = Math.min(1, departure + dt / 0.64)
    if (departure < 0.7) return
    const atFork =
      state.level.branches && state.choice === null && state.station === state.level.stops.indexOf(null)
    const end = atFork ? track.atNode.fork : stop ? stop.center - stop.half - approach : track.length
    const cruise = 3.12,
      remaining = end - distance
    const desired = (stop ? 1.1 : 0.65) + (cruise - (stop ? 1.1 : 0.65)) * smooth(0, 1.75, remaining)
    velocity += (desired - velocity) * (1 - Math.exp(-dt * 8))
    distance = Math.min(end, distance + velocity * dt)
    if (distance < end) return
    if (atFork) {
      switchTime = 0
      awaitJunction(state)
      velocity = 0
      sync()
      return
    }
    if (stop) {
      const id = encounter(state)
      p = 0
      elapsed = -(pickupSeconds[id] ?? 0)
      pickup = elapsed < 0 ? 0 : 1
      if (!id) tone(185, 0.27)
      else if (id === 'jet') {
        tone(160, 0.34, 0.12, 650, 'triangle')
      } else if (id === 'board') {
        tone(390, 0.18, 0.35, 210)
      } else tone(480, 0.12, 0.2)
    } else {
      arrive(state)
      complete.add(state.index)
      if (state.choice !== null) clearedRoutes.add(state.index + '/' + state.choice)
      persist()
      tone(570)
      tone(760, 0.14, 0.12)
      tone(960, 0.23, 0.27)
    }
    sync()
  } else if (state.phase === 'junction') {
    switchTime += dt
    if (switchTime >= 1.05) switchTrack()
  } else if (state.phase === 'cross') {
    const prev = p
    elapsed += dt
    if (pickup < 1) {
      pickup = Math.min(1, 1 + elapsed / pickupSeconds[stop.kind])
      if (pickup < 1) return
      sync()
    }
    p = Math.min(1, elapsed / durations[stop.kind])
    const half = stop.half + approach
    distance = stop.center - half + 2 * half * actionAt(stop.kind, p).travel
    if (stop.kind === 'hammer')
      for (const [i, hit] of hammerHits.entries()) {
        if (prev < hit && p >= hit) {
          tone(i ? 147 : 210, i ? 0.16 : 0.09, 0, 56, 'triangle')
          tone(990, 0.045, 0.012, 295)
        }
      }
    if (stop.kind === 'cell' && prev < cellCycle.full && p >= cellCycle.full) {
      tone(540, 0.13, 0, 710)
      tone(810, 0.19, 0.12, 840)
    }
    if (stop.kind === 'striker')
      for (let j = 0; j < 8; j++) {
        const at = 0.16 + j * 0.045
        if (prev < at && p >= at) tone(245 + j * 45, 0.045, 0, 200 + j * 40, 'triangle')
      }
    if (p === 1) {
      startDiscard(state)
      discardTime = 0
      view.beginDiscard(stop.kind)
      sync()
    }
  } else if (state.phase === 'discard') {
    discardTime += dt
    if (discardTime >= throwTiming.release && releaseTool(state)) {
      tone(340, 0.08)
      sync()
    }
    if (discardTime >= throwTiming.settled) {
      clearStation(state)
      velocity = 1.18
      tone(790, 0.07)
      sync()
    }
  }
}
function animate(now) {
  requestAnimationFrame(animate)
  if (graphicsPaused || document.hidden || $('sheet').open) {
    last = nextFrameAt = 0
    return
  }
  if (state.phase !== lastPhase) {
    lastPhase = state.phase
    phaseTime = 0
    nextFrameAt = now
  }
  const resting = (state.phase === 'won' || state.phase === 'failed') && phaseTime > 4.5
  const fps = view.inspecting() ? 30 : resting ? 10 : state.phase === 'pack' ? 15 : 30
  const interval = 1000 / fps
  if (now + 0.5 < nextFrameAt) return
  // Keep a cadence on both 60 Hz and ProMotion displays, even between refresh boundaries.
  nextFrameAt += Math.max(1, Math.floor((now + 0.5 - nextFrameAt) / interval) + 1) * interval
  const raw = last ? (now - last) / 1000 : 1 / fps
  last = now
  const dt = Math.min(0.12, raw)
  phaseTime += dt
  tick(dt)
  view.draw({ distance, p, time, dt, discardTime, departure, pickup })
  if (fps === 30) {
    frameTotal += Math.min(raw, 0.15)
    frameCount++
    if (frameCount >= 90) {
      view.adapt((frameTotal * 1000) / frameCount)
      frameTotal = frameCount = 0
    }
  }
}
try {
  view = createView({
    wrap: $('world'),
    pins: $('pins'),
    leaders: $('leaders'),
    callbacks: {
      hint: stationHint,
      patrolAlert() {
        tone(440, 0.16, 0, 690, 'sine')
        tone(650, 0.18, 0.16, 410, 'sine')
      },
      graphics(restored) {
        graphicsPaused = !restored
        last = frameCount = frameTotal = 0
        $('loading').textContent = 'Restoring the 3D field…'
        $('loading').hidden = restored
        sync()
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
  $('choose').disabled = true
  $('loading').textContent =
    'The 3D field could not start. Open this file in a browser with WebGL enabled.'
  console.error('Loop Lab', error)
}
