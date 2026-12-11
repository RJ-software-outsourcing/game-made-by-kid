import { gear, bagName, spaceUsed } from './rules.mjs'
const kinds = Object.keys(gear)
function art(kind) {
  const el = document.createElement('span')
  el.className = 'tool-art'
  el.setAttribute('aria-hidden', 'true')
  el.style.setProperty('--art', (100 * kinds.indexOf(kind)) / (kinds.length - 1) + '%')
  return el
}
export function inventory(packs, tray, { drop, remove, select }) {
  let state,
    selected = null,
    drag = null,
    ghost = null,
    suppressClick = false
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
    for (const button of tray.children)
      button.setAttribute('aria-pressed', String(Number(button.dataset.item) === id))
    if (state) preview()
    if (id !== null) select(id)
  }
  function targetAt(x, y) {
    return [...packs.querySelectorAll('.well')].findIndex((el) => {
      const r = el.getBoundingClientRect()
      return x >= r.left - 3 && x <= r.right + 3 && y >= r.top - 12 && y <= r.bottom + 5
    })
  }
  function cancel() {
    drag = null
    ghost?.remove()
    ghost = null
    focusItem(null)
  }
  function deposit(bag) {
    const id = selected
    cancel()
    if (id !== null) drop(id, bag)
  }
  tray.addEventListener('pointerdown', (e) => {
    const tile = e.target.closest('.tool')
    if (!tile || tile.disabled || e.button > 0 || drag) return
    suppressClick = false
    focusItem(+tile.dataset.item)
    drag = { id: e.pointerId, tile, x: e.clientX, y: e.clientY, target: -1 }
    tile.setPointerCapture?.(e.pointerId)
  })
  window.addEventListener('pointermove', (e) => {
    if (!drag || drag.id !== e.pointerId) return
    if (!ghost && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 5) return
    if (!ghost) {
      ghost = drag.tile.cloneNode(true)
      ghost.classList.add('drag-ghost')
      ghost.removeAttribute('data-item')
      ghost.setAttribute('aria-hidden', 'true')
      document.body.append(ghost)
    }
    ghost.style.left = e.clientX + 'px'
    ghost.style.top = e.clientY + 'px'
    const hot = targetAt(e.clientX, e.clientY)
    if (hot !== drag.target) {
      drag.target = hot
      preview(hot)
    }
  })
  window.addEventListener('pointerup', (e) => {
    if (!drag || drag.id !== e.pointerId) return
    drag = null
    if (!ghost) return
    suppressClick = true
    const bag = targetAt(e.clientX, e.clientY)
    if (bag < 0) cancel()
    else deposit(bag)
  })
  window.addEventListener('pointercancel', (e) => {
    if (drag && drag.id === e.pointerId) cancel()
  })
  window.addEventListener('blur', cancel)
  tray.addEventListener('click', (e) => {
    const tile = e.target.closest('.tool')
    if (suppressClick && e.detail) {
      suppressClick = false
      return
    }
    if (tile && !tile.disabled) focusItem(+tile.dataset.item)
  })
  packs.addEventListener('click', (e) => {
    const well = e.target.closest('.well')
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
    state = next
    const planning = state.phase === 'pack',
      occupied = new Set(state.stacks.flat()),
      used = new Set(state.used)
    const shelf = state.level.stock.map((kind, id) => {
      const g = gear[kind],
        el = document.createElement('button')
      el.className = 'tool'
      el.dataset.item = id
      el.disabled = !planning || occupied.has(id)
      el.setAttribute('aria-pressed', String(id === selected))
      el.setAttribute('aria-label', g.name + ', ' + g.size + (g.size === 1 ? ' slot' : ' slots'))
      const text = document.createElement('span')
      text.innerHTML =
        '<b>' + g.name + '</b><small>' + g.size + (g.size === 1 ? ' slot' : ' slots') + '</small>'
      el.append(art(kind), text)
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
          '<h2>Pack ' +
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
          'Pack ' + bagName(b) + ' · ' + spaceUsed(state, b) + ' of ' + cap + ' slots',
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
  }
  return { render, cancel }
}
