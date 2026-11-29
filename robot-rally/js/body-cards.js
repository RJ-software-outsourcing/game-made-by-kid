import { factoryView } from './factory-plates.js'
import { PerspectiveCamera } from '../vendor/three.module.js'
import { slots, frames } from './catalog.js'
import { framePortrait } from './model-outline.js'
import { createRobot } from './robot.js'

// Stock bodies use the illustrated factory lineup. Once parts are fitted,
// capture the six live rigs so a player can compare the same kit on each body.
export class BodyCards {
  constructor() {
    this.camera = new PerspectiveCamera(27, 1.28, 0.05, 30)
    this.pictures = []
    this.sets = new Map()
    this.pending = null
    this.active = null
  }
  open(build, paint, host) {
    this.host = host
    const fitted = build && slots.some(({ id }) => build[id] >= 0)
    this.active = fitted ? { build, paint } : null
    this.pending = null
    if (!this.active) {
      if (build) {
        for (const mount of host.querySelectorAll('.body-art.live-body')) {
          mount.replaceChildren()
          mount.classList.remove('live-body')
        }
      }
      return
    }
    const key = paint + slots.map((s) => build[s.id]).join(':')
    let pictures = this.sets.get(key)
    if (pictures) this.sets.delete(key)
    else {
      pictures = []
      // Two fitted looks let a child compare paints without rebuilding
      // twelve rigs. Their small RGBA portraits take at most 2.35 MiB.
      if (this.sets.size >= 2) this.release(this.sets.keys().next().value)
    }
    this.sets.set(key, pictures)
    this.pictures = pictures
    for (let i = 0; i < frames.length; i++) this.attach(i)
    if (pictures.length < frames.length) this.pending = this.active
  }
  release(key) {
    for (const canvas of this.sets.get(key)) {
      // The previous lighting can stay visible until its replacement arrives.
      if (canvas && !canvas.isConnected) canvas.width = canvas.height = 1
    }
    this.sets.delete(key)
  }
  lightingChanged() {
    for (const key of this.sets.keys()) this.release(key)
    this.pictures = []
    if (this.active) this.open(this.active.build, this.active.paint, this.host)
  }
  attach(i) {
    const canvas = this.pictures[i]
    const mount = this.host?.querySelector('[data-frame="' + i + '"] .body-art')
    if (mount && canvas && mount.firstElementChild !== canvas) {
      mount.replaceChildren(canvas)
      mount.classList.add('live-body')
    }
  }
  renderNext(view) {
    if (!this.pending) return
    const i = frames.findIndex((_, i) => !this.pictures[i])
    if (i < 0) {
      this.pending = null
      return
    }
    const { build, paint } = this.pending
    const model = createRobot({ ...build, chassis: i }, paint, true)
    const canvas = document.createElement('canvas')
    canvas.width = 256
    canvas.height = 200
    const visible = view.enemy.group.visible
    try {
      model.setFinishMaterial(view.workshopFinish)
      model.update({ time: 1.25 })
      view.scout.add(model.group)
      view.enemy.group.visible = false
      factoryView(this.camera,i,frames[i].center)
      framePortrait(model, this.camera, canvas.width, canvas.height)
      view.snapshotScout(this.camera, canvas)
      this.pictures[i] = canvas
      this.attach(i)
    } finally {
      model.dispose()
      view.enemy.group.visible = visible
    }
    if (i === frames.length - 1) this.pending = null
    else view.invalidate()
  }
}
