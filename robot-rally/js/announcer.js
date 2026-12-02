import { broadcastLines, broadcastTracks } from './broadcast-lines.js'
import { fightPace } from './match.js'
import { PlayByPlay, speakerFor } from './play-by-play.js'
import { duelKey, duelKinds, duelWords } from './duel-calls.js'
import { boothLines } from './booth-lines.js'
import { matchupClips, matchupTracks } from './matchup-recordings.js'
import { matchupTraits, matchupWords } from './matchup-words.js'
import { boothClips, boothTrack } from './booth-recordings.js'
import { duelClips, duelTracks, duelRate } from './duel-recordings.js'

const presenters = {
  caller: { name: 'Daniel', role: 'Play-by-play', voices: /Daniel|Oliver|Arthur|Alex|Nathan|Aaron|Tom\b/i },
  analyst: {
    name: 'Samantha',
    role: 'Analysis',
    voices: /Samantha|Ava|Allison|Susan|Serena|Karen|Moira|Tessa/i
  }
}
const captionTime = (line) => Math.max(1.6, line.duration + 0.38)

function rosterName(name) {
  return Object.keys(broadcastLines).find(
    (id) => id !== 'yourBot' && id !== 'neutral' && id.toLowerCase() === name.toLowerCase()
  )
}

function pairTrack(names) {
  if (!names || names.length !== 2) return ''
  const known = duelKey(names[0], names[1])
  if (Object.hasOwn(duelClips, known)) return known
  const custom = duelKey('yourBot', names[1])
  return Object.hasOwn(duelClips, custom) ? custom : ''
}

// Unknown names keep their real spelling in captions. Each local backup is a
// complete line; the recording never splices a name onto a different voice.
export function lineFor(cue) {
  if (!cue) return null
  if (cue.question && boothClips[cue.question]) return lineFor({ kind: cue.question })
  const trait = /^reply(?:Home|Away)?((?:Build)?.+)$/.exec(cue.kind)?.[1]
  if (trait && matchupTraits.includes(trait) && cue.names && [0, 1].includes(cue.side)) {
    const forward = pairTrack(cue.names)
    const id = forward || duelKey(cue.names[1], cue.names[0])
    const recordedSide = forward ? cue.side : 1 - cue.side
    const take = matchupClips[id]?.[matchupTraits.indexOf(trait) * 2 + recordedSide]
    if (take) return {
      id: id + '-traits', offset: take[0], duration: take[1], custom: id.startsWith('yourbot-'),
      player: cue.names[0], words: matchupWords(trait, cue.side, cue.names).join(' '), speaker: 'analyst'
    }
  }
  if (Object.hasOwn(boothClips, cue.kind)) {
    const variant = cue.variant ?? 0
    const [offset, duration] = boothClips[cue.kind][variant]
    return {
      id: 'ringside', offset, duration, speaker: speakerFor(cue.kind),
      words: boothLines[cue.kind][variant]
    }
  }
  const index = duelKinds.indexOf(cue.kind)
  if (index >= 0 && (cue.side === 0 || cue.side === 1)) {
    const forward = pairTrack(cue.names)
    const id = forward || duelKey(cue.names[1],cue.names[0])
    const take = duelClips[id]?.[index * 2 + (forward ? cue.side : 1-cue.side)]
    if (take) {
      const [start, length, variant] = take
      return {
        id,
        offset: start / duelRate,
        duration: length / duelRate,
        custom: id.startsWith('yourbot-'),
        player: cue.names[0],
        words: duelWords(cue.kind, cue.side, cue.names, variant),
        speaker: speakerFor(cue.kind)
      }
    }
  }
  const name = String(cue.subject),
    subject = name === 'neutral' ? name : rosterName(name)
  let id = subject || 'yourBot'
  if (!Object.hasOwn(broadcastLines[id] || {}, cue.kind)) id = 'yourBot'
  const entry = broadcastLines[id]?.[cue.kind]
  if (!Array.isArray(entry)) return null
  const [offset, duration, recorded] = entry
  const custom = id === 'yourBot'
  const words = custom ? recorded.replace(/your bot/gi, () => name) : recorded
  return { id, offset, duration, custom, words, speaker: speakerFor(cue.kind) }
}

function localPresenter(speaker) {
  const synth = globalThis.speechSynthesis
  if (!synth || !globalThis.SpeechSynthesisUtterance) return null
  const voices = synth.getVoices().filter((v) => v.localService && /^en[-_]/i.test(v.lang))
  return (
    voices.find((v) => v.name.includes(presenters[speaker].name)) ||
    voices.find((v) => presenters[speaker].voices.test(v.name)) ||
    null
  )
}

export class Announcer {
  constructor(audio, caption) {
    this.audio = audio
    this.caption = caption
    this.words = caption.querySelector('span')
    const copy = document.createElement('div')
    this.label = document.createElement('small')
    this.label.className = 'booth-host'
    copy.append(this.label, this.words)
    this.meter = document.createElement('canvas')
    this.meter.width = 32
    this.meter.height = 38
    this.meter.setAttribute('aria-hidden', 'true')
    this.meter.className = 'booth-meter'
    caption.replaceChildren(this.meter, copy)
    this.brush = this.meter.getContext('2d')
    this.bouts = 0
    this.tracks = new Map()
    this.serial = 0
  }

  track(subject) {
    const ctx = this.audio.context
    const url = subject === 'ringside' ? boothTrack : Object.hasOwn(broadcastTracks, subject) ? broadcastTracks[subject] : matchupTracks[subject] ?? duelTracks[subject]
    if (!ctx || typeof url !== 'string') return Promise.resolve(null)
    if (!this.tracks.has(subject)) {
      const promise = fetch(url)
        .then((response) => {
          if (!response.ok) throw Error('Commentary unavailable')
          return response.arrayBuffer()
        })
        .then((bytes) => (this.tracks.get(subject) === promise && this.audio.context === ctx
          ? this.audio.decodeRecording(bytes) : null))
        .catch(() => {
          if (this.tracks.get(subject) === promise) this.tracks.delete(subject)
          return null
        })
      this.tracks.set(subject, promise)
    }
    return this.tracks.get(subject)
  }

  warmOpening(player, rival) {
    if (this.audio.muted || !this.audio.context) return
    const line = lineFor({ subject: player, kind: 'vs' + rival })
    if (!line) return
    if (this.openingTrack && this.openingTrack !== line.id) this.tracks.delete(this.openingTrack)
    this.openingTrack = line.id
    this.track(line.id)
    this.track('ringside')
  }

  reset(enabled, names, time = 0, { archetype } = {}) {
    this.stop()
    this.active = enabled
    const player = String(names?.[0] || archetype || 'Your bot').trim() || 'Your bot'
    this.desk = enabled ? new PlayByPlay([player, names[1]], time, this.bouts++) : null
    this.reconstructing = false
    this.resultDelay = 1.05
    const playerTrack = enabled && rosterName(player)
    const subjects = enabled ? [playerTrack || 'yourBot', names[1], 'neutral', 'ringside'] : []
    const pair = enabled && pairTrack([player, names[1]])
    if (pair) subjects.push(pair, pair + '-traits')
    if (enabled && !broadcastLines[playerTrack]?.['vs' + names[1]] && !subjects.includes('yourBot'))
      subjects.push('yourBot')
    for (const id of this.tracks.keys()) if (!subjects.includes(id)) this.tracks.delete(id)
    if (enabled) {
      if (!this.audio.muted) for (const id of subjects) this.track(id)
      if (!playerTrack) globalThis.speechSynthesis?.getVoices()
    }
  }

  paint(speaker, level) {
    if (!this.brush || (this.face === speaker && this.level === level)) return
    this.face = speaker
    this.level = level
    const ctx = this.brush
    const color = speaker === 'caller' ? '#ffa65b' : '#7edff4'
    ctx.clearRect(0, 0, 32, 38)
    for (let row = 0; row < 7; row++) {
      ctx.fillStyle = row <= level ? color : '#37444c'
      ctx.fillRect(3, 31 - row * 4.5, 26, 2.5)
    }
  }

  animate(line, buffer = null) {
    this.paint(line.speaker, 2)
    if (!buffer || globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    const started = performance.now()
    const channel = buffer.getChannelData(0)
    this.meterTimer = setInterval(() => {
      const sample = Math.floor((line.offset + (performance.now() - started) / 1000) * buffer.sampleRate)
      let energy = 0
      for (let k = 0; k < 72; k++) energy += (channel[sample + k * 5] || 0) ** 2
      this.paint(line.speaker, Math.min(6, Math.round(7 * Math.sqrt(energy))))
    }, 90)
  }

  releaseVoice() {
    clearInterval(this.meterTimer)
    this.paint(this.face || 'caller', 0)
    this.audio.narration(false)
  }

  clearVoiceWait() {
    clearTimeout(this.voiceWaitTimer)
    if (this.voicesReady) {
      globalThis.speechSynthesis?.removeEventListener('voiceschanged', this.voicesReady)
      this.voicesReady = null
    }
  }

  stop() {
    this.serial++
    this.clearVoiceWait()
    clearTimeout(this.hideTimer)
    clearTimeout(this.speechTimer)
    this.caption.hidden = true
    if (this.utterance) {
      this.utterance.onstart = this.utterance.onerror = this.utterance.onend = null
      this.utterance = null
      globalThis.speechSynthesis.cancel()
    }
    if (this.source) {
      this.source.onended = null
      this.source.stop()
      this.source.disconnect()
      this.source = null
    }
    this.releaseVoice()
  }

  canSpeak(serial) {
    return (
      serial === this.serial &&
      this.active &&
      !this.audio.muted &&
      !document.hidden &&
      this.audio.context?.state === 'running'
    )
  }

  recording(line, serial, requested) {
    this.track(line.id).then((buffer) => {
      if (!buffer || !this.canSpeak(serial) || performance.now() - requested > 1050) return
      const source = this.audio.context.createBufferSource()
      source.buffer = buffer
      source.connect(this.audio.mix)
      this.audio.narration(true)
      this.source = source
      this.animate(line, buffer)
      source.onended = () => {
        source.disconnect()
        if (this.source === source) {
          this.source = null
          this.releaseVoice()
        }
      }
      source.start(0, line.offset, line.duration)
    })
  }

  personalized(line, voice, serial, fallback) {
    const synth = globalThis.speechSynthesis
    const utterance = new SpeechSynthesisUtterance(line.words)
    utterance.voice = voice
    utterance.lang = voice.lang
    utterance.rate = line.speaker === 'analyst' ? 1.02 : 1.08
    utterance.volume = 0.82
    this.utterance = utterance
    let started = false
    const recover = () => {
      if (this.utterance !== utterance) return
      this.utterance = null
      utterance.onstart = utterance.onend = utterance.onerror = null
      clearTimeout(this.speechTimer)
      synth.cancel()
      this.releaseVoice()
      if (!started && this.canSpeak(serial)) fallback()
    }
    utterance.onstart = () => {
      if (!this.canSpeak(serial)) return recover()
      clearTimeout(this.speechTimer)
      started = true
      this.audio.narration(true)
      this.animate(line)
    }
    utterance.onerror = recover
    utterance.onend = () => {
      if (this.utterance !== utterance) return
      clearTimeout(this.speechTimer)
      this.utterance = null
      this.releaseVoice()
    }
    this.speechTimer = setTimeout(recover, 480)
    try {
      synth.speak(utterance)
    } catch {
      recover()
    }
  }

  customVoice(line, serial, record) {
    const synth = globalThis.speechSynthesis
    if (!synth || !globalThis.SpeechSynthesisUtterance) return record()
    const attempt = () => {
      const voice = localPresenter(line.speaker)
      if (!voice || !this.canSpeak(serial)) return false
      this.clearVoiceWait()
      this.personalized(line, voice, serial, record)
      return true
    }
    if (attempt()) return
    // WebKit may report an empty voice list on the very first tap, then deliver
    // voiceschanged once the device's local speech catalog has opened.
    if (synth.getVoices().length && this.canSpeak(serial)) return record()
    this.voicesReady = attempt
    synth.addEventListener('voiceschanged', attempt)
    this.voiceWaitTimer = setTimeout(() => {
      this.clearVoiceWait()
      if (serial === this.serial && !attempt()) record()
    }, 360)
  }

  speak(cue) {
    if (!this.active || !cue) return 0
    const line = lineFor(cue)
    if (!line) return 0
    this.stop()
    const serial = this.serial,
      person = presenters[line.speaker]
    this.words.textContent = line.words
    this.label.textContent = person.name + ' · ' + (line.id === 'ringside' && !cue.replyTo ? cue.subject : person.role)
    this.caption.hidden = false
    this.caption.dataset.subject = cue.subject
    this.caption.dataset.kind = cue.kind
    this.caption.dataset.speaker = line.speaker
    this.caption.dataset.voice = person.name
    this.paint(line.speaker, 0)
    const visible = captionTime(line)
    this.hideTimer = setTimeout(() => {
      this.caption.hidden = true
    }, visible * 1000)
    if (!this.audio.muted) {
      const now = performance.now()
      const record = () => this.recording(line, serial, now)
      if (line.custom && /\p{Script=Latin}/u.test(line.player || cue.subject))
        this.customVoice(line, serial, record)
      else record()
    }
    return visible
  }

  opening() {
    if (this.desk) this.speak(this.desk.opening())
  }

  update(match, silent = false) {
    if (!this.active || !this.desk) return
    if (this.reconstructing && !silent) {
      // The player did not hear the question while restoring a saved bout.
      this.desk.exchange = this.desk.play = null
      this.desk.scoreFollow = false
      this.desk.next = match.time
    }
    this.reconstructing = silent
    const cue = this.desk.nextCall(match)
    if (!cue) return
    const line = silent && lineFor(cue)
    const duration = silent ? (line ? captionTime(line) : 0) : this.speak(cue)
    if (duration) this.desk.next = Math.max(this.desk.next, match.time + (duration + 0.15) * fightPace(match.rules))
  }

  finish(match) {
    if (this.active && this.desk) this.resultDelay = Math.max(1.05, this.speak(this.desk.finish(match)))
  }
}
