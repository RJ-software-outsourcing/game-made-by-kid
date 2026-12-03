import { parts, driveSlots, slots, partFor, comparePart, partReading, weaponRange, framePercent } from './catalog.js'
import { icon } from './icons.js'
import { partArt } from './part-art.js'
import { rating, compareLine } from './radar.js'

const coins = (n) => icon('coin', 19) + '<b>' + n + '</b>'
export const wallet = (amount) =>
  '<span class="wallet-chip" aria-label="' + amount + ' coins">' + coins(amount) + '</span>'

export function inventory(build, activeSlot, purchasedOnly=false) {
  return (
    '<div class="loadout-list">' + (purchasedOnly ? '' : '<strong>On your bot</strong>') +
    driveSlots(build.chassis)
      .filter(s=>!purchasedOnly || build[s.id]>=0)
      .map(({ id, short, icon: glyph }) => {
        const fitted = build[id] >= 0,
          item = partFor(id, build[id], build.chassis)
        return (
          '<div class="gear-row"' +
          (id === activeSlot ? ' data-selected' : '') +
          '>' +
          icon(glyph, 17) +
          '<span><small>' +
          short +
          '</small><b>' +
          (fitted ? item.name : 'Empty') +
          '</b></span>' +
          (fitted
            ? '<button data-sell="' +
              id + '" data-fitted="' + build[id] +
              '" aria-label="Sell ' +
              item.name +
              ' for ' +
              item.price +
              ' coins">Sell ' +
              coins(item.price) +
              '</button>'
            : '<i>—</i>') +
          '</div>'
        )
      })
      .join('') +
    '</div>'
  )
}
export function partShelf(build, shelf, choice, bank, canSpeak, paintId) {
  const id = shelf.id,
    fitted = build[id],
    item = partFor(id,choice,build.chassis)
  const categories = driveSlots(build.chassis)
    .map(
      (s) =>
        '<button data-slot="' +
        s.id +
        '" aria-pressed="' +
        (s.id === id) +
        '">' +
        icon(s.icon, 21) +
        s.short +
        '</button>'
    )
    .join('')
  const range = id === 'weapon' ? weaponRange(choice) : null
  const ranges = range ? '<div class="weapon-ranges" role="group" aria-label="Weapon range">' +
    [['close','Close range','Heavy hits'],['long','Long range','Reach flying bots']].map(([key,title,hint]) =>
      `<button data-range="${key}" aria-pressed="${key === range}"><b>${title}</b><small>${hint}</small></button>`).join('') + '</div>' : ''
  const deltaLabel = (delta) => delta < 0 ? '−' + Math.abs(delta) : '+' + delta
  const cards = parts[id].map((_, i) => ({ p:partFor(id,i,build.chassis), i })).filter(({i}) => !range || weaponRange(i) === range).sort((a, b) => a.p.price - b.p.price)
    .map(
      ({ p, i }) =>
        '<button class="kit-card" data-change="' + (i === fitted ? 'same' : comparePart(id,i,fitted,build.chassis).delta < 0 ? 'down' : 'up') + '" data-choice="' +
        i +
        '" aria-pressed="' +
        (i === choice) +
        '" aria-label="' +
        partReading(id, i, fitted,build.chassis).slice(0, 2).join(' ') +
        (fitted === i ? ' Equipped.' : '') +
        '">' +
        (fitted === i ? '<i class="fitted-mark" aria-label="Equipped">' + icon('check', 15) + '</i>' : '') +
        partArt(id, i, build.chassis, paintId) +
        '<b>' +
        p.name +
        '</b><small>' + (i === fitted ? '+0' : deltaLabel(comparePart(id, i, fitted, build.chassis).delta)) + '</small><span>' +
        coins(p.price) +
        '</span></button>'
    )
    .join('')
  const net = item.price - partFor(id, fitted).price
  const reason = choice === fitted ? 'Equipped' : bank < net ? 'Need ' + (net - bank) + ' more coins' : ''
  const buyLabel = fitted < 0 ? 'Buy ' + coins(item.price) :
    net > 0 ? 'Swap for ' + coins(net) : 'Swap · get ' + coins(-net)
  const { stat, from, to, delta } = comparePart(id, choice, fitted, build.chassis)
  const installed = choice === fitted
  const change = deltaLabel(delta)
  const forecast = installed ? 'Already equipped' : from + ' → ' + to
  return (
    '<div class="shelf-head"><h2 id="bay-title" tabindex="-1">Pick parts</h2>' +
    wallet(bank) +
    '</div><div class="shelf-tabs">' +
    categories +
    '</div>' +
    (fitted >= 0 ? '<div class="fitted-sale"><span>On your bot <b>' + partFor(id,fitted,build.chassis).name +
      '</b></span><button data-sell="' + id + '" data-fitted="' + fitted + '">Sell · +' +
      coins(partFor(id,fitted).price) + '</button></div>' : '') +
    '<div class="shelf-items">' + ranges + '<div class="kit-select">' +
    cards +
    '</div></div><article class="shop-detail"><div class="kit-title"><h3>' +
    item.name +
    '</h3>' +
    (canSpeak
      ? '<button class="speak-part" data-act="hear" aria-label="Read this part aloud">' +
        icon('sound', 23) +
        '</button>'
      : '') +
    '</div>' +
    '<div class="stat-ticket" data-change="' + (installed ? 'same' : delta < 0 ? 'down' : 'up') + '"><strong>' +
    change +
    ' ' +
    stat +
    '</strong><span>' +
    forecast +
    '</span></div><p>' +
    item.description +
    '</p></article>' +
    '<div class="kit-actions"><button data-act="try-part" class="kit-test">' +
    icon('flag', 20) +
    (installed ? ' Test without' : ' Test drive') + '</button><button data-act="fit" class="kit-equip" ' +
    (reason ? 'disabled' : '') +
    '>' +
    (reason || buyLabel) +
    '</button></div>'
  )
}
export function previewStats(before, after, rival, name, compare, activeSlot) {
  const mine = rating(after), theirs = rating(rival)
  const trying = slots.some(({ id }) => before[id] !== after[id])
  const helps = ['Hit again sooner', 'Move faster', 'Fight longer before a swap', 'Take bigger hits', 'Miss less', 'Hit harder']
  const rows = slots.map(({ id, stat, icon: glyph }, i) => {
    const value = Math.round(mine[i] * 100), other = Math.round(theirs[i] * 100)
    const percent = framePercent(id,after.chassis) - 100
    const body = percent ? ' · Body ' + (percent > 0 ? '+' : '−') + Math.abs(percent) + '%' : ''
    return `<div class="ability-row">${icon(glyph, 19)}<div><b>${stat}</b><small>${helps[i]}${body}</small>
      <div class="ability-track"><i style="width:${value}%"></i></div>
      ${compare ? `<div class="ability-track rival"><i style="width:${other}%"></i></div>` : ''}</div>
      <span>${value}${compare ? `<small>${other}</small>` : ''}</span></div>`
  }).join('')
  return `<div class="ability-board"><h3>${trying ? 'Trying a part' : 'Your fighter'}</h3>
    ${compare ? `<p class="ability-key">You <span>${name}</span></p>` : ''}${rows}
    <button class="soft" data-act="rival-radar" aria-pressed="${compare}">${icon('scan', 18)}${compare ? 'Just my bot' : 'Compare rival'}</button>
    ${compare ? `<p class="ability-clue">${compareLine(after, rival, name)}</p>` : ''}
    </div>${inventory(before, activeSlot)}`
}
