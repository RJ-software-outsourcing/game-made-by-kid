// A pinch can become a one-finger orbit again without triggering a station clue.
export function fieldInput(canvas, { orbit, inspect, tap }) {
  const touches = new Map()
  let moved = false
  const point = (e) => ({ x: e.clientX, y: e.clientY })
  const midpoint = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })
  const span = (a, b) => Math.max(6, Math.hypot(a.x - b.x, a.y - b.y))

  canvas.addEventListener('pointerdown', (e) => {
    if (e.button > 0 || touches.size >= 2) return
    touches.set(e.pointerId, point(e))
    moved = touches.size === 2
    canvas.setPointerCapture?.(e.pointerId)
  })
  window.addEventListener('pointermove', (e) => {
    const prev = touches.get(e.pointerId)
    if (!prev) return
    const next = point(e)
    if (touches.size === 2) {
      const other = [...touches.values()].find((p) => p !== prev)
      inspect(span(prev, other) / span(next, other), midpoint(prev, other), midpoint(next, other))
    } else {
      const dx = next.x - prev.x,
        dy = next.y - prev.y
      if (!moved && Math.hypot(dx, dy) < 4) return
      moved = true
      if (e.shiftKey) inspect(1, prev, next)
      else orbit(dx, dy)
    }
    touches.set(e.pointerId, next)
  })
  window.addEventListener('pointerup', (e) => {
    if (!touches.delete(e.pointerId)) return
    if (!moved) tap(point(e))
    moved = touches.size > 0
  })
  function cancel(e) {
    if (touches.delete(e.pointerId)) moved = touches.size > 0
  }
  canvas.addEventListener('lostpointercapture', cancel)
  window.addEventListener('pointercancel', cancel)
  window.addEventListener('blur', () => touches.clear())
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault()
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? canvas.clientHeight : 1
      inspect(Math.exp(Math.max(-2, Math.min(2, e.deltaY * unit * 0.0015))), point(e), point(e))
    },
    { passive: false },
  )
  return { active: () => touches.size > 0, reset: () => touches.clear() }
}
