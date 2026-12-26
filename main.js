import { mountDemo } from './vendor/liquid-glass-surfaces/website/glass-demo.js?v=101'
import './corners.js'
import './winter.js?v=101'


const panels = [...document.querySelectorAll('main > [role="tabpanel"]')]
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
let current = panels.find(panel => '#' + panel.id === location.hash) || panels[0]
panels.forEach(panel => { panel.hidden = panel !== current })
let entrance
const positions = new WeakMap()

function show(panel) {
  if (current === panel) return
  entrance?.cancel()
  positions.set(current, window.scrollY)
  current.hidden = true
  panel.hidden = false
  current = panel
  history.replaceState(null, '', location.pathname + location.search + (panel.id === 'home' ? '' : '#' + panel.id))
  window.scrollTo({ top: positions.get(panel) || 0, behavior: 'instant' })
  const frames = reduced.matches
    ? [{ opacity: .5 }, { opacity: 1 }]
    : [{ opacity: 0, transform: 'translateY(6px)' },
       { opacity: 1, transform: 'translateY(0)' }]
  entrance = panel.animate(frames, { duration: reduced.matches ? 100 : 230, easing: 'cubic-bezier(.18,.75,.23,1)' })
  nav.refresh()
  entrance.onfinish = nav.refresh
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


import { createLiquidTabs } from './vendor/liquid-glass-surfaces/src/glass/index.js?v=2'
const filters = document.querySelector('.filters')
const buttons = [...filters.children]
const lens = document.querySelector('.filter-lens')
let filterTabs, filterSize, activeFilter = 0
function filterBy(index) {
  activeFilter = index
  buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)))
  const filter = buttons[index].dataset.filter
  document.querySelectorAll('.release').forEach(row => {
    row.hidden = filter !== 'all' && row.dataset.section !== filter
  })
  nav.refresh()
}
buttons.forEach((button, i) => button.onclick = () => filterBy(i))
const background = document.createElement('canvas')
function mountFilter() {
  const width = filters.clientWidth
  const key = [width, document.documentElement.lang, document.documentElement.dataset.theme, reduced.matches].join()
  if (key === filterSize) return
  filterSize = key
  filterTabs?.destroy()
  filterTabs = null
  filters.classList.remove('enhanced')
  if (!width || reduced.matches) return
  const height = filters.clientHeight
  try {
    filterTabs = createLiquidTabs({
      host: lens, selected: activeFilter, theme: 'dark', label: filters.ariaLabel || filters.getAttribute('aria-label'),
      labels: buttons.map(b => b.textContent), height, tabWidth: (width - height / 8) / buttons.length,
      frost: .65, resolution: Math.min(1.5, 2 / devicePixelRatio), accentColor: '#ffffff',
      backdrop: {element: lens, render(w,h) {
        background.width = w
        background.height = h
        const ctx = background.getContext('2d')
        ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--surface')
        ctx.fillRect(0,0,w,h)
        return background
      }},
      onSelect: filterBy
    })
    filters.classList.add('enhanced')
  } catch { /* The native buttons are the fallback. */ }
}
new ResizeObserver(() => requestAnimationFrame(mountFilter)).observe(filters)
for (const type of ['languagechange','themechange']) document.addEventListener(type, mountFilter)
reduced.addEventListener('change', mountFilter)
