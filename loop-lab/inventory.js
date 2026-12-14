import { gear, bagName, spaceUsed } from './rules.mjs'
const kinds = Object.keys(gear)
export function art(kind) {
  const el = document.createElement('span')
  el.className = 'tool-art'
  el.setAttribute('aria-hidden', 'true')
  el.style.setProperty('--art', (100 * kinds.indexOf(kind)) / (kinds.length - 1) + '%')
  return el
}
// The opening buttons also serve tap and keyboard users. The bag body catches missed drops.
export function packingTargetAt(backpack, openings, x, y) {
  const contains = (el) => {
    const r = el.getBoundingClientRect()
    return x >= r.left && x < r.right && y >= r.top && y < r.bottom
  }
  if (!contains(backpack)) return null
  for (const entry of openings) if (contains(entry)) return entry
  return backpack
}
export function inventory(packs, tray, field, { drop, remove, select, aimForOpening }) {
  let state,
    selected = null,
    drag = null,
    ghost = null,
    suppressClick = false
  const backpack = packs.parentElement
  const mouth = backpack.querySelector('.bag-mouth')
  const loose = new Map()
  const arrivals = new Map()
  function toolCard(id) {
    const kind = state.level.stock[id],
      g = gear[kind],
      el = document.createElement('button')
    el.className = 'tool'
    el.setAttribute('aria-label', g.name + ', ' + g.size + (g.size === 1 ? ' slot' : ' slots'))
    const label = document.createElement('span')
    label.innerHTML =
      '<b>' + g.name + '</b><small>' + g.size + (g.size === 1 ? ' slot' : ' slots') + '</small>'
    el.append(art(kind), label)
    return el
  }
  function arrangeLoose() {
    field.replaceChildren()
    if (state.phase !== 'pack') return
    for (const [id, point] of loose) {
      const tile = toolCard(id)
      tile.classList.add('loose-card')
      tile.dataset.looseId = id
      tile.setAttribute('aria-pressed', String(selected === id))
      tile.style.setProperty('--x', point.x * 100 + '%')
      tile.style.setProperty('--y', point.y * 100 + '%')
      field.append(tile)
    }
  }
  function preview(target = -1) {
    const size = selected === null ? 0 : gear[state.level.stock[selected]].size
    for (const [bag, section] of [...packs.children].entries()) {
      const well = section.querySelector('.well'),
        used = spaceUsed(state, bag)
      const entry = mouth.children[bag]
      const show = size > 0 && (target === bag || (!ghost && target < 0))
      const returning = drag?.from === bag
      entry.classList.toggle('aim', size > 0)
      entry.classList.toggle('hot', target === bag)
      const shortage = returning ? 0 : Math.max(0, size + used - state.level.capacities[bag])
      section.classList.toggle('selected', show)
      well.classList.toggle('short', show && shortage > 0)
      entry.classList.toggle('full', shortage > 0)
      section.querySelector('.pack-top').textContent = show
        ? shortage
          ? shortage + ' SHORT'
          : size === 1
            ? '1 SLOT'
            : size + ' SLOTS'
        : state.phase === 'pack'
          ? 'LOAD ↓'
          : 'DRAW ↑'
      for (const cell of well.querySelectorAll('.cell')) {
        const slot = Number(cell.dataset.slot)
        cell.classList.toggle(
          'preview',
          show && !returning && !shortage && slot > used && slot <= used + size,
        )
      }
    }
  }
  function focusItem(id) {
    selected = id
    for (const button of [...tray.querySelectorAll('[data-item]'), ...field.children])
      button.setAttribute(
        'aria-pressed',
        String(Number(button.dataset.item ?? button.dataset.looseId) === id),
      )
    if (state) preview()
    if (id !== null) select(id)
  }
  function cancel() {
    drag?.tile.classList.remove('drag-origin')
    drag = null
    ghost?.remove()
    ghost = null
    focusItem(null)
  }
  function deposit(bag, id = selected, from = null) {
    cancel()
    if (id === null || from === bag) return
    const position = loose.get(id)
    loose.delete(id)
    arrivals.set(id, performance.now())
    if (drop(id, bag, from) !== 'packed') {
      arrivals.delete(id)
      if (position) loose.set(id, position)
    }
  }
  function start(e) {
    if (state?.phase !== 'pack' || e.button > 0 || drag) return
    suppressClick = false
    const tile = e.target.closest('[data-item], [data-loose-id], button.packed.top')
    if (!tile || tile.disabled) return
    const id = Number(tile.dataset.item ?? tile.dataset.looseId ?? tile.dataset.toolId)
    const well = tile.closest('.well'),
      from = well ? Number(well.dataset.bag) : null
    if (from === null) focusItem(id)
    drag = { pointer: e.pointerId, tile, id, from, x: e.clientX, y: e.clientY, target: -1 }
    tile.setPointerCapture?.(e.pointerId)
  }
  for (const host of [tray, backpack, field]) host.addEventListener('pointerdown', start)
  window.addEventListener('pointermove', (e) => {
    if (!drag || drag.pointer !== e.pointerId) return
    if (!ghost && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 5) return
    if (!ghost) {
      ghost = toolCard(drag.id)
      ghost.classList.add('drag-ghost')
      ghost.setAttribute('aria-hidden', 'true')
      ghost.tabIndex = -1
      document.body.append(ghost)
      drag.tile.classList.add('drag-origin')
      focusItem(drag.id)
    }
    ghost.style.left = e.clientX + 'px'
    ghost.style.top = e.clientY + 'px'
    const target = packingTargetAt(backpack, mouth.children, e.clientX, e.clientY)
    const hot = Number(target?.dataset.opening ?? -1)
    if (drag.target !== hot) {
      drag.target = hot
      preview(hot)
    }
  })
  window.addEventListener('pointerup', (e) => {
    if (!drag || drag.pointer !== e.pointerId) return
    if (!ghost) {
      drag = null
      return
    }
    const { id, from } = drag,
      target = packingTargetAt(backpack, mouth.children, e.clientX, e.clientY)
    suppressClick = true
    if (target && target !== backpack) return deposit(Number(target.dataset.opening), id, from)
    cancel()
    if (target === backpack) {
      aimForOpening()
      return
    }
    const rect = field.getBoundingClientRect()
    const clamp = (n) => Math.max(0, Math.min(1, n))
    loose.delete(id)
    loose.set(id, {
      x: clamp((e.clientX - rect.left) / Math.max(1, rect.width)),
      y: clamp((e.clientY - rect.top) / Math.max(1, rect.height)),
    })
    arrivals.delete(id)
    if (from !== null) remove(from)
    else render(state)
  })
  window.addEventListener('pointercancel', (e) => {
    if (drag?.pointer === e.pointerId) cancel()
  })
  window.addEventListener('blur', cancel)
  for (const host of [tray, backpack, field]) {
    host.addEventListener(
      'click',
      (e) => {
        if (suppressClick && e.detail) {
          suppressClick = false
          e.stopImmediatePropagation()
        }
      },
      true,
    )
  }
  for (const host of [tray, field])
    host.addEventListener('click', (e) => {
      const tile = e.target.closest('.tool')
      if (tile && !tile.disabled) focusItem(Number(tile.dataset.item ?? tile.dataset.looseId))
    })
  mouth.addEventListener('click', (e) => {
    const entry = e.target.closest('[data-opening]')
    if (entry && selected !== null && state.phase === 'pack') deposit(Number(entry.dataset.opening))
  })
  packs.addEventListener('click', (e) => {
    if (state.phase !== 'pack') return
    const top = e.target.closest('button.packed.top')
    if (selected !== null) aimForOpening()
    else if (top) remove(Number(top.closest('.well').dataset.bag))
  })
  function render(next) {
    if (state?.level !== next.level) loose.clear()
    if (state !== next || next.phase !== 'pack') arrivals.clear()
    state = next
    const planning = state.phase === 'pack',
      occupied = new Set(state.stacks.flat()),
      used = new Set(state.used)
    backpack.dataset.stacks = state.stacks.length
    if (mouth.childElementCount !== state.stacks.length) {
      mouth.replaceChildren(
        ...state.stacks.map((_, b) => {
          const entry = document.createElement('button')
          entry.type = 'button'
          entry.className = 'mouth-target'
          entry.dataset.opening = b
          entry.setAttribute('aria-label', 'Load through the opening of stack ' + bagName(b))
          return entry
        }),
      )
    }
    for (const entry of mouth.children) entry.disabled = !planning
    arrangeLoose()
    const shelf = state.level.stock.map((_, id) => {
      const el = toolCard(id)
      el.dataset.item = id
      el.hidden = loose.has(id)
      el.disabled = !planning || occupied.has(id)
      el.setAttribute('aria-pressed', String(id === selected))
      return el
    })
    tray.replaceChildren(...shelf)
    tray.hidden = !planning
    if (!planning) {
      const line = document.createElement('span')
      line.className = 'run-meter'
      line.textContent = used.size + ' tool' + (used.size === 1 ? '' : 's') + ' used'
      tray.replaceChildren(line)
      tray.hidden = false
    }
    packs.replaceChildren(
      ...state.stacks.map((stack, b) => {
        const cap = state.level.capacities[b],
          el = document.createElement('section')
        el.className = 'pack-unit'
        el.innerHTML =
          '<h2>Stack ' +
          bagName(b) +
          '<small>' +
          spaceUsed(state, b) +
          '/' +
          cap +
          '</small></h2><span class="pack-top">' +
          (planning ? 'LOAD ↓' : 'DRAW ↑') +
          '</span>'
        const well = document.createElement('div')
        well.className = 'well'
        well.style.setProperty('--cap', cap)
        well.dataset.bag = b
        well.setAttribute('role', 'group')
        well.setAttribute(
          'aria-label',
          'Stack ' + bagName(b) + ' · ' + spaceUsed(state, b) + ' of ' + cap + ' slots',
        )
        for (let j = 1; j <= cap; j++) {
          const cell = document.createElement('div')
          cell.className = 'cell'
          cell.style.gridRow = j
          cell.dataset.slot = cap - j + 1
          well.append(cell)
        }
        let end = cap + 1
        for (const [ix, id] of stack.entries()) {
          const kind = state.level.stock[id],
            g = gear[kind],
            top = ix === stack.length - 1
          const block = document.createElement(planning && top ? 'button' : 'div')
          block.className = 'packed' + (top ? ' top' : '') + (state.active?.id === id ? ' in-use' : '')
          block.dataset.size = g.size
          block.dataset.kind = kind
          block.dataset.toolId = id
          block.style.gridRow = end - g.size + ' / ' + end
          end -= g.size
          block.innerHTML =
            '<span class="item-name">' + g.name + '</span><small class="size">×' + g.size + '</small>'
          block.prepend(art(kind))
          block.setAttribute(
            'aria-label',
            g.name +
              ', ' +
              g.size +
              (g.size === 1 ? ' slot' : ' slots') +
              (top && planning ? '. Remove top tool' : ''),
          )
          well.append(block)
        }
        well.classList.toggle('failed-top', state.phase === 'failed')
        el.append(well)
        return el
      }),
    )
    for (const [id, started] of arrivals) {
      const elapsed = performance.now() - started
      const block = packs.querySelector('[data-tool-id="' + id + '"]')
      if (!block || elapsed > 470) {
        arrivals.delete(id)
        continue
      }
      if (!block.animate || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) continue
      const r = block.getBoundingClientRect()
      const entry = mouth.children[Number(block.closest('.well').dataset.bag)].getBoundingClientRect()
      const lift = Math.min(-12, entry.bottom - 4 - r.bottom)
      const dx = entry.left + entry.width / 2 - (r.left + r.width / 2)
      const animation = block.animate(
        [
          {
            transform: 'translate(' + dx + 'px,' + lift + 'px) scale(.9)',
            opacity: 0.8,
            easing: 'cubic-bezier(.45,0,.85,.45)',
          },
          { transform: 'translateY(0) scale(1.035,.96)', opacity: 1, offset: 0.74 },
          { transform: 'translateY(-3px) scale(.99,1.02)', offset: 0.88 },
          { transform: 'none' },
        ],
        470,
      )
      animation.currentTime = elapsed
    }
  }
  return { render, cancel }
}
