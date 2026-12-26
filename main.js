import { mountDemo } from './vendor/liquid-glass-surfaces/website/glass-demo.js?v=114'
import { renderTabs, glyph } from './vendor/liquid-glass-surfaces/website/page.js?v=114'
import './corners.js'
import './winter.js?v=110'
import './depth.js?v=114'


const panels = [...document.querySelectorAll('main > [role="tabpanel"]')]
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const compact = matchMedia('(pointer: coarse), (max-width: 760px)')
let current = panels.find(panel => '#' + panel.id === location.hash) || panels[0]
panels.forEach(panel => { panel.hidden = panel !== current })
let transition, revision = 0
const positions = new WeakMap()

function show(panel) {
  const ticket = ++revision
  transition?.skipTransition()
  if (current === panel) return
  const swap = () => {
    if (ticket !== revision) return
    positions.set(current, window.scrollY)
    current.hidden = true
    panel.hidden = false
    current = panel
    history.replaceState(null, '', location.pathname + location.search + (panel.id === 'home' ? '' : '#' + panel.id))
    window.scrollTo({ top: positions.get(panel) || 0, behavior: 'instant' })
    document.dispatchEvent(new Event('screenchange'))
  }
  // Avoid full-page snapshot textures on touch devices.
  if (document.startViewTransition && !reduced.matches && !compact.matches) {
    transition = document.startViewTransition(swap)
  } else {
    swap()
    if (!reduced.matches) panel.animate({opacity:[.4,1]}, {duration:165})
  }
}
const nav = mountDemo(document.querySelector('.glass-stage'), panels, show)
for (const button of document.querySelectorAll('main button[aria-controls]:not([aria-haspopup])')) {
  const index = panels.findIndex(panel => panel.id === button.getAttribute('aria-controls'))
  if (index < 0) continue
  button.addEventListener('click', () => {
    nav.select(index)
    document.querySelectorAll('nav [role="tab"]')[index].focus({ preventScroll: true })
  })
}

function followLink() {
  const index = panels.findIndex(panel => panel.id === location.hash.slice(1))
  nav.select(index < 0 ? 0 : index)
}
window.addEventListener('hashchange', followLink)
followLink()


import { createLiquidTabs } from './vendor/liquid-glass-surfaces/src/glass/index.js?v=113'
const filters = document.querySelector('.filters')
const buttons = [...filters.children]
const lens = document.querySelector('.filter-lens')
// Keep the lens visible while the WebGL capsule settles after a drag.
let releaseTimer
lens.addEventListener('pointerdown', () => {
  clearTimeout(releaseTimer)
  lens.classList.add('holding')
})
function releaseLens() {
  clearTimeout(releaseTimer)
  releaseTimer = setTimeout(() => lens.classList.remove('holding'), 210)
}
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) lens.addEventListener(type, releaseLens)
window.addEventListener('blur', releaseLens)
let filterTabs, filterSize, activeFilter = 0
function filterBy(index) {
  activeFilter = index
  buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)))
  const filter = buttons[index].dataset.filter
  document.querySelectorAll('.release').forEach(row => {
    row.hidden = filter !== 'all' && row.dataset.section !== filter
  })
}
buttons.forEach((button, i) => button.onclick = () => filterBy(i))
const symbols = [
  'M4 5h16M4 12h16M4 19h16',
  'M3 3h6v6H3zM15 3h6v6h-6zM3 15h6v6H3zM15 15h6v6h-6z',
  'M2 12a10 10 0 1 0 20 0a10 10 0 1 0-20 0M2 12h20M12 2C6 7 6 17 12 22C18 17 18 7 12 2'
]
const glyphs = symbols.map(path => new Path2D(path))
buttons.forEach((el, i) => {
  const paint = i === 1 ? 'fill="white"' : 'fill="none" stroke="white" stroke-width="2.25" stroke-linecap="round"'
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path ' + paint + ' d="' + symbols[i] + '"/></svg>'
  el.style.setProperty('--symbol', 'url("data:image/svg+xml,' + encodeURIComponent(svg) + '")')
})
const background = document.createElement('canvas')
background.width = 0
function mountFilter() {
  const width = filters.clientWidth
  // Reuse the filter context across tab switches. Hidden panels report zero width.
  if (!width) return
  const touch = compact.matches
  const key = [width, document.documentElement.lang, reduced.matches, touch].join()
  if (key === filterSize) return
  filterSize = key
  filterTabs?.destroy()
  filterTabs = null
  filters.inert = false
  buttons.forEach(el => { el.title = el.textContent })
  if (reduced.matches) return
  const height = filters.clientHeight
  try {
    filterTabs = createLiquidTabs({
      host: lens, selected: activeFilter, theme: 'dark', label: filters.ariaLabel || filters.getAttribute('aria-label'),
      labels: buttons.map(() => ''), height, tabWidth: (width - height / 8) / buttons.length,
      frost: .65, resolution: Math.min(1.5, 2 / devicePixelRatio), accentColor: '#0AC4F4',
      ...(touch ? {createRenderer: renderTabs, drawIcon: i => glyph(symbols[i])} : {
        drawIcon(ctx, i, size) {
          ctx.translate(0, 1)
          ctx.scale(size / 24, size / 24)
          ctx.lineWidth = 2.25
          ctx.lineCap = ctx.lineJoin = 'round'
          if (i === 1) ctx.fill(glyphs[i])
          else ctx.stroke(glyphs[i])
        },
        backdrop: {element: lens, render(w,h) {
          if (background.width === w && background.height === h) return background
          background.width = w
          background.height = h
          const ctx = background.getContext('2d')
          ctx.fillStyle = getComputedStyle(filters).backgroundColor
          ctx.fillRect(0,0,w,h)
          return background
        }}
      }),
      onSelect: filterBy
    })
    lens.querySelectorAll('button').forEach((el,i) => {
      el.title = buttons[i].textContent
      el.setAttribute('aria-label', el.title)
    })
    filters.inert = true
  } catch { /* The native buttons are the fallback. */ }
}
new ResizeObserver(() => requestAnimationFrame(mountFilter)).observe(filters)
document.addEventListener('languagechange', mountFilter)
reduced.addEventListener('change', mountFilter)
compact.addEventListener('change', mountFilter)
