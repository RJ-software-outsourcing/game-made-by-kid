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
  jet: [95, 311, 0.72, 368, 0.12],
  hammer: [138, 55, 0.147, 1750, 0.33],
  board: [712, 388, 0.21, 2424, 0.26],
  foam: [306, 165, 0.35, 3877, 0.105],
  cell: [248, 803, 0.87, 0, 0.27],
  boots: [212, 82, 0.13, 456, 0.19],
  striker: [822, 468, 0.12, 2112, 0.16],
  spring: [173, 895, 0.289, 0, 0.19],
  prism: [724, 1326, 0.4, 0, 0.19],
  frost: [1683, 933, 0.379, 5200, 0.17],
  chime: [1046, 1044, 0.76, 0, 0.178],
  fan: [95, 540, 0.66, 829, 0.148],
  magnet: [176, 366, 0.45, 720, 0.19],
  seed: [281, 545, 0.103, 942, 0.17],
  bubble: [480, 993, 0.164, 0, 0.175],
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
    if (kind === 'striker') {
      if (crossed(0.537)) play(0, 0.64, 0, 0, '', 0.17, 0, 362)
      for (let i = 0; i < 3; i++)
        if (crossed(0.588 + i * 0.039)) {
          tone(830 - i * 101, 0.128, 0, 291, 'triangle', 0.082)
          play(0, 0.106, 0.009, 0, '', 0.167, 0, 1765)
        }
    }
    if (kind === 'prism' && crossed(0.565)) {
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
      for (let i = 0; i < 9; i++)
        if (crossed(0.319 + i * 0.043)) {
          tone(212 + (4 - Math.abs(i - 4)) * 38, 0.086, 0, 121, 'triangle', 0.048)
          play(0, 0.073, 0, 0, '', 0.076, 0, 1765)
        }
      if (crossed(0.731)) tone(178, 0.17, 0, 63, 'triangle', 0.106)
    }
    if (kind === 'seed') {
      for (const hop of [0.321, 0.46]) if (crossed(hop)) play(473, 0.236, 0, 669, 'sine', 0.062, 1130)
      for (const bite of [0.683, 0.766, 0.849])
        if (crossed(bite)) play(0, 0.135, 0, 0, '', 0.14, 0, 3182)
    }
    if (kind === 'bubble') {
      for (let i = 0; i < 4; i++)
        if (crossed(0.25 + i * 0.132)) play(177 + 15 * i, 0.47, 0, 146, 'sawtooth', 0.012, 292 + i * 11)
      if (crossed(0.889)) tone(1080, 0.083, 0, 181, 'sine', 0.123)
    }
  }
  function use(kind, prev, p, correct = true) {
    if (correct) machineSound(kind, prev, p)
    const [a, b, d, filter, at] = cues[kind]
    if (prev < at && p >= at) {
      tone(a, d, 0, b, filter ? 'triangle' : 'sine', 0.087)
      if (filter) play(0, d + 0.08, 0, 0, '', 0.159, 0, filter)
    }
    if (['seed', 'prism', 'frost', 'chime', 'bubble', 'magnet', 'cell', 'boots'].includes(kind))
      for (let i = 1; i <= 4; i++) {
        const beat = at + i * (kind === 'boots' ? 0.158 : 0.072)
        if (prev < beat && p >= beat)
          tone(a * (1 + i * 0.125), kind === 'chime' ? 0.4 : 0.12, 0, b * (1 + i * 0.15), 'sine', 0.05)
      }
    if (prev < 0.791 && p >= 0.791 && ['jet', 'spring', 'bubble', 'board'].includes(kind))
      play(0, 0.248, 0, 0, '', 0.24, 0, kind === 'board' ? 2100 : 350)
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
    get muted() {
      return muted
    },
  }
}
