import { batImpact } from './motion.mjs'
import { byJob } from './fieldwork.mjs'
// KIP speaks in short, pitched syllables. Each tuple is a three-point
// pitch contour in Hz with a duration in seconds. No downloaded samples.
const calls = {
  hello: [
    [480, 770, 712, 0.126],
    [725, 1010, 925, 0.18],
  ],
  curious: [
    [614, 477, 563, 0.14],
    [520, 734, 1180, 0.27],
  ],
  surprise: [
    [422, 1270, 1352, 0.14],
    [1325, 1195, 843, 0.16],
  ],
  panic: [
    [976, 1400, 650, 0.093],
    [805, 1260, 547, 0.089],
    [718, 1115, 585, 0.13],
    [617, 785, 270, 0.29],
  ],
  proud: [
    [537, 620, 529, 0.115],
    [655, 882, 795, 0.125],
    [799, 1105, 1225, 0.225],
  ],
  sleepy: [
    [397, 518, 368, 0.178],
    [374, 232, 116, 0.38],
  ],
}
// Start, end, length, noise filter, accent time. Tuned separately for each material.
const cues = {
  ...byJob((j, k) =>
    ({
      screw: [299, 160, 0.19, 1714],
      water: [805, 467, 0.68, 2853],
      key: [1250, 903, 0.105, 1437],
      broom: [174, 102, 0.31, 2360],
      crank: [361, 177, 0.221, 550],
      drain: [126, 524, 0.214, 837],
      clock: [1753, 1669, 0.189, 0],
      torch: [328, 1733, 0.154, 0],
      bat: [234, 89, 0.117, 424],
      tape: [753, 544, 0.165, 4104],
      pin: [471, 71, 0.109, 514],
    })[k].concat(k === 'pin' ? 0.274 : 0.187),
  ),
  jet: [95, 311, 0.72, 368, 0.12],
  hammer: [138, 55, 0.147, 1750, 0.33],
  board: [712, 388, 0.21, 2424, 0.26],
  foam: [306, 165, 0.35, 3877, 0.105],
  cell: [248, 803, 0.87, 0, 0.27],
  boots: [212, 82, 0.13, 456, 0.19],
  striker: [822, 468, 0.12, 2112, 0.16],
  pump: [173, 895, 0.289, 0, 0.19],
  signal: [724, 1326, 0.4, 0, 0.19],
  frost: [1683, 933, 0.379, 5200, 0.17],
  snips: [1046, 1044, 0.76, 0, 0.178],
  fan: [95, 540, 0.66, 829, 0.148],
  magnet: [176, 366, 0.45, 720, 0.19],
  carrot: [281, 545, 0.103, 942, 0.17],
  umbrella: [480, 993, 0.164, 0, 0.175],
}
export function soundscape() {
  let context,
    bus,
    noise,
    muted = false
  try {
    muted = localStorage.getItem('loop-lab-muted') === 'yes'
  } catch {}
  function unlock() {
    if (muted) return
    try {
      if (!context) {
        const Audio = window.AudioContext || window.webkitAudioContext
        if (!Audio) return
        context = new Audio()
        bus = context.createGain()
        bus.gain.value = 0.49
        bus.connect(context.destination)
        noise = context.createBuffer(1, context.sampleRate, context.sampleRate)
        const a = noise.getChannelData(0)
        for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1
      }
      if (context.state !== 'running') context.resume().catch(() => {})
    } catch {
      muted = true
    }
  }
  for (const type of ['pointerdown', 'keydown', 'touchend'])
    document.addEventListener(type, unlock, { capture: true, passive: true })
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) context?.suspend().catch(() => {})
    else if (!muted && context) unlock()
  })
  function toggle() {
    muted = !muted
    try {
      localStorage.setItem('loop-lab-muted', muted ? 'yes' : 'no')
    } catch {}
    if (!muted) unlock()
    if (bus) bus.gain.setTargetAtTime(muted ? 0 : 0.49, context.currentTime, 0.009)
    if (!muted) voice('hello')
  }
  function play(freq, duration, delay, to, type, volume, mid, filterHz) {
    if (muted || !bus || document.hidden) return
    const t = context.currentTime + delay,
      g = context.createGain()
    const node = filterHz ? context.createBufferSource() : context.createOscillator()
    if (filterHz) {
      node.buffer = noise
      const filter = context.createBiquadFilter()
      filter.type = 'bandpass'
      filter.frequency.setValueAtTime(filterHz, t)
      filter.frequency.exponentialRampToValueAtTime(filterHz * 0.59, t + duration)
      node.connect(filter).connect(g)
    } else {
      node.type = type
      node.frequency.setValueAtTime(freq, t)
      if (mid) node.frequency.exponentialRampToValueAtTime(mid, t + duration * 0.49)
      node.frequency.exponentialRampToValueAtTime(to, t + duration)
      node.connect(g)
    }
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(volume, t + Math.min(0.014, duration * 0.2))
    if (mid) g.gain.linearRampToValueAtTime(volume * 0.68, t + duration * 0.74)
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration)
    g.connect(bus)
    node.start(t)
    node.stop(t + duration + 0.01)
  }
  function tone(freq, duration = 0.12, delay = 0, to = freq * 0.84, type = 'sine', volume = 0.072) {
    play(freq, duration, delay, to, type, volume)
  }
  function voice(name) {
    const transpose = 0.97 + Math.random() * 0.066
    let delay = 0
    for (const [a, b, c, d] of calls[name]) {
      play(a * transpose, d, delay, c * transpose, 'sine', 0.089, b * transpose)
      play(a * 1.99, d * 0.92, delay + 0.009, c * 2.01, 'triangle', 0.017, b * 2.01)
      delay += d + 0.018
    }
  }
  function machineSound(kind, prev, p) {
    const crossed = (beat) => prev < beat && p >= beat
    if (kind === 'clock')
      for (let j = 0; j < 6; j++)
        if (crossed(0.138 + j * 0.034)) {
          tone(1483 + (j % 2) * 366, 0.217, 0, 1465, 'sine', 0.057)
          tone(2304, 0.069, 0.021, 1948, 'triangle', 0.048)
        }
    if (['key', 'screw', 'crank', 'tape'].includes(kind))
      for (let j = 0; j < 7; j++)
        if (crossed(0.192 + j * 0.039)) {
          play(0, 0.072, 0, 0, '', 0.086, 0, kind === 'tape' ? 3673 : 1183)
          tone(458 + j * 53, 0.064, 0.016, 197, 'triangle', 0.047)
        }
    if (kind === 'broom' || kind === 'water' || kind === 'drain') {
      for (let i = 0; i < 6; i++)
        if (crossed(0.16 + i * 0.049)) {
          play(0, 0.25, 0, 0, '', 0.109, 0, kind === 'broom' ? 1864 : 912)
          if (kind !== 'broom') tone(539 - 53 * i, 0.101, 0.051, 705, 'sine', 0.047)
        }
    }
    if (kind === 'bat' && crossed(0.27)) play(0, 0.19, 0, 0, '', 0.08, 0, 1333)
    if (kind === 'bat' && crossed(batImpact)) {
      play(0, 0.051, 0, 0, '', 0.52, 0, 2510)
      tone(970, 0.107, 0.001, 466, 'triangle', 0.18)
      tone(285, 0.078, 0, 157, 'sine', 0.19)
      tone(1500, 0.47, 0.086, 682, 'sine', 0.042)
    }
    if (kind === 'magnet')
      for (let i = 0; i < 6; i++)
        if (crossed(0.599 + i * 0.016)) tone(427 + i * 115, 0.162, 0, 292, 'triangle', 0.045)
    if (kind === 'torch' && crossed(0.23))
      for (let i = 0; i < 4; i++) play(1660, 0.14, i * 0.083, 1132, 'sine', 0.04, 2354)
    if (kind === 'striker') {
      if (crossed(0.55)) play(0, 0.64, 0, 0, '', 0.17, 0, 362)
      for (let i = 0; i < 3; i++)
        if (crossed(i ? 0.661 + i * 0.006 : 0.615)) {
          tone(830 - i * 101, 0.128, 0, 291, 'triangle', 0.082)
          play(0, 0.106, 0.009, 0, '', 0.167, 0, 1765)
        }
    }
    if (kind === 'pump') {
      for (let i = 0; i < 3; i++)
        if (crossed(0.139 + 0.113 * i)) {
          play(0, 0.241, 0, 0, '', 0.153, 0, 1340 + i * 410)
          tone(207 + i * 30, 0.148, 0.064, 382 + i * 52, 'sine', 0.047)
        }
      if (crossed(0.53)) for (const delay of [0, 0.127]) tone(487, 0.099, delay, 501, 'triangle', 0.083)
    }
    if (kind === 'snips' && crossed(0.311)) {
      play(0, 0.09, 0, 0, '', 0.22, 0, 5800)
      tone(3102, 0.073, 0.036, 1033, 'triangle', 0.085)
      play(0, 0.205, 0.117, 0, '', 0.077, 0, 1611)
    }
    if (kind === 'signal' && crossed(0.779)) {
      for (const f of [671, 845]) play(f, 0.413, 0, f - 0.112 * f, 'sine', 0.061, f * 1.092)
      play(0, 0.582, 0.028, 0, '', 0.136, 0, 1558)
    }
    if (kind === 'signal' && crossed(0.139)) {
      for (const d of [0, 0.167]) {
        tone(924, 0.35, d, 916, 'sine', 0.068)
        tone(1879, 0.26, d, 1860, 'sine', 0.026)
      }
    }
    if (kind === 'frost') {
      if (crossed(0.225)) play(0, 0.81, 0, 0, '', 0.213, 0, 3528)
      if (crossed(0.482)) tone(198, 0.19, 0, 92, 'triangle', 0.13)
    }
    if (kind === 'fan') {
      if (crossed(0.112)) play(0, 1.441, 0, 0, '', 0.129, 0, 1463)
      for (let i = 0; i < 13; i++)
        if (crossed(0.218 + i * 0.031)) {
          play(0, 0.089, 0, 0, '', 0.087, 0, 2410 + 840 * Math.sin(i))
          if (i > 7) tone(347, 0.041, 0.031, 125, 'triangle', 0.038)
        }
    }
    if (kind === 'carrot') {
      for (const hop of [0.321, 0.46]) if (crossed(hop)) play(473, 0.236, 0, 669, 'sine', 0.062, 1130)
      for (const bite of [0.689, 0.761, 0.833, 0.905])
        if (crossed(bite)) play(0, 0.135, 0, 0, '', 0.14, 0, 3182)
    }
    if (kind === 'umbrella') {
      if (crossed(0.17)) {
        play(0, 0.18, 0, 0, '', 0.232, 0, 987)
        tone(416, 0.126, 0.036, 181, 'triangle', 0.123)
      }
      for (let i = 0; i < 18; i++)
        if (crossed(0.213 + i * 0.032)) {
          play(0, 0.384, 0, 0, '', 0.057, 0, 3843 + 367 * Math.sin(i * 2.1))
          tone(707 + 134 * Math.cos(i), 0.058, 0.018, 420, 'sine', 0.027)
        }
      if (crossed(0.914)) play(0, 0.16, 0, 0, '', 0.105, 0, 1904)
    }
  }
  function use(kind, prev, p, correct = true) {
    if (correct) machineSound(kind, prev, p)
    const [a, b, d, filter, at] = cues[kind]
    if ((!correct || !['snips', 'signal', 'pump', 'umbrella'].includes(kind)) && prev < at && p >= at) {
      tone(a, d, 0, b, filter ? 'triangle' : 'sine', 0.087)
      if (filter) play(0, d + 0.08, 0, 0, '', 0.159, 0, filter)
    }
    if (['frost', 'magnet', 'cell', 'boots'].includes(kind))
      for (let i = 1; i <= 4; i++) {
        const beat = at + i * (kind === 'boots' ? 0.158 : 0.072)
        if (prev < beat && p >= beat)
          tone(a * (1 + i * 0.125), 0.12, 0, b * (1 + i * 0.15), 'sine', 0.05)
      }
    if (prev < 0.791 && p >= 0.791 && ['jet', 'board'].includes(kind))
      play(0, 0.248, 0, 0, '', 0.24, 0, kind === 'board' ? 2100 : 350)
  }
  function thump(kind) {
    const heavy = kind === 'back' || kind === 'floor'
    const frequency = heavy ? 137 : ['jet', 'hammer', 'board'].includes(kind) ? 209 : 339
    tone(frequency, heavy ? 0.21 : 0.094, 0, heavy ? 48 : 96, 'triangle', heavy ? 0.22 : 0.095)
    play(0, 0.073, 0, 0, '', heavy ? 0.16 : 0.084, 0, heavy ? 940 : 2150)
    if (!heavy) {
      tone(frequency * 1.34, 0.058, 0.157, frequency, 'sine', 0.044)
      play(0, 0.26, 0.14, 0, '', 0.037, 0, 1420)
    }
  }
  function step(n) {
    tone(n % 2 ? 188 : 224, 0.064, 0, 72, 'triangle', 0.046)
    play(0, 0.045, 0, 0, '', 0.061, 0, 1360)
  }
  return {
    tone,
    voice,
    use,
    toggle,
    step,
    thump,
    get muted() {
      return muted
    },
  }
}
