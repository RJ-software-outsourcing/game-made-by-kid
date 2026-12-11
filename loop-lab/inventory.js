import { gear, bagName, spaceUsed } from './rules.mjs'
const kinds = Object.keys(gear)
function art(kind) {
  const el = document.createElement('span')
  el.className = 'tool-art'
  el.setAttribute('aria-hidden', 'true')
  el.style.setProperty('--art', (100 * kinds.indexOf(kind)) / (kinds.length - 1) + '%')
  return el
}
export function inventory(packs, tray, field, { drop, remove, select }) {
  let state,
    selected = null,
    drag = null,
    ghost = null,
    suppressClick = false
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
      const show = size > 0 && (target < 0 || target === bag)
      const shortage = Math.max(0, size + used - state.level.capacities[bag])
      section.classList.toggle('selected', show)
      well.classList.toggle('short', show && shortage > 0)
      well.classList.toggle('hot', target === bag)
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
        cell.classList.toggle('preview', show && !shortage && slot > used && slot <= used + size)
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
  function targetAt(x, y) {
    const mouth = packs.parentElement.querySelector('.bag-mouth').getBoundingClientRect()
    return [...packs.querySelectorAll('.well')].findIndex((el) => {
      const r = el.getBoundingClientRect()
      return (
        x >= r.left - 3 &&
        x <= r.right + 3 &&
        y >= Math.min(mouth.top - 13, r.top - 12) &&
        y <= r.bottom + 5
      )
    })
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
    const tile = e.target.closest('[data-item], [data-loose-id], button.packed.top')
    if (!tile || tile.disabled) return
    suppressClick = false
    const id = Number(tile.dataset.item ?? tile.dataset.looseId ?? tile.dataset.toolId)
    const well = tile.closest('.well'),
      from = well ? Number(well.dataset.bag) : null
    if (from === null) focusItem(id)
    drag = { pointer: e.pointerId, tile, id, from, x: e.clientX, y: e.clientY, target: -1 }
    tile.setPointerCapture?.(e.pointerId)
  }
  for (const host of [tray, packs, field]) host.addEventListener('pointerdown', start)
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
    const hot = targetAt(e.clientX, e.clientY)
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
      bag = targetAt(e.clientX, e.clientY)
    suppressClick = true
    if (bag >= 0) return deposit(bag, id, from)
    cancel()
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
  for (const host of [tray, packs, field]) {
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
  packs.addEventListener('click', (e) => {
    const well = e.target.closest('.pack-unit')?.querySelector('.well')
    if (!well || state.phase !== 'pack') return
    const bag = +well.dataset.bag
    if (selected !== null) deposit(bag)
    else if (e.target.closest('.packed.top')) remove(bag)
  })
  packs.addEventListener('keydown', (e) => {
    if (e.target.matches('.well') && ['Enter', ' '].includes(e.key) && selected !== null) {
      e.preventDefault()
      deposit(+e.target.dataset.bag)
    }
  })
  function render(next) {
    if (state?.level !== next.level) loose.clear()
    if (state !== next || next.phase !== 'pack') arrivals.clear()
    state = next
    const planning = state.phase === 'pack',
      occupied = new Set(state.stacks.flat()),
      used = new Set(state.used)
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
          ' / ' +
          cap +
          '</small></h2><span class="pack-top">' +
          (planning ? 'LOAD ↓' : 'DRAW ↑') +
          '</span>'
        const well = document.createElement('div')
        well.className = 'well'
        well.style.setProperty('--cap', cap)
        well.dataset.bag = b
        well.tabIndex = planning ? 0 : -1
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
      const lip = packs.parentElement.querySelector('.bag-mouth').getBoundingClientRect()
      const lift = Math.min(-12, lip.top - r.bottom - 4)
      const animation = block.animate(
        [
          {
            transform: 'translateY(' + lift + 'px) scale(.9) rotate(-3deg)',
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
