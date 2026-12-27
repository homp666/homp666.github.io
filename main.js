import { mountDemo, glassOptions } from './vendor/liquid-glass-surfaces/website/glass-demo.js?v=137'
import { renderTabs, glyph } from './vendor/liquid-glass-surfaces/website/page.js?v=128'
import './corners.js?v=116'
import './winter.js?v=140'
import './depth.js?v=138'


const panels = [...document.querySelectorAll('main > [role="tabpanel"]')]
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const rootURL = location.pathname + location.search
const apps = document.getElementById('apps')
const productLinks = new Set([...apps.querySelectorAll('a.details')].map(a => a.pathname))
const products = new Map()
const positions = new WeakMap()
let current = panels.find(panel => '#' + panel.id === location.hash) || panels[0]
let product, revision = 0
panels.forEach(panel => { panel.hidden = panel !== current })
history.scrollRestoration = 'manual'

// Keep the artwork centred without letting a swipe move Home. Other screens
// retain their own normal scrolling and saved positions.
const home = document.getElementById('home')
const safariEdges = CSS.supports('-webkit-touch-callout', 'none')
function centerHome() {
  if (!safariEdges || home.hidden || window.visualViewport?.scale > 1) return
  const inset = parseFloat(getComputedStyle(home).paddingTop)
  if (Math.abs(scrollY - inset) > .5) scrollTo({top: inset, behavior: 'instant'})
}
if (safariEdges) {
  centerHome()
  window.addEventListener('pageshow', centerHome)
  window.addEventListener('resize', centerHome)
  window.addEventListener('scroll', centerHome, {passive: true})
  home.addEventListener('touchmove', e => {
    if (e.touches.length !== 1 || !e.cancelable || window.visualViewport?.scale > 1) return
    const list = e.target.closest('.tool-items')
    if (!list || list.scrollHeight <= list.clientHeight) e.preventDefault()
  }, {passive: false})
  home.addEventListener('wheel', e => {
    if (!e.ctrlKey && !e.target.closest('.tool-items')) e.preventDefault()
  }, {passive: false})
}

function render(panel, detail = null) {
  if (current === panel && product === detail) return
  const from = product?.container || current
  const moveFocus = from.contains(document.activeElement)
  positions.set(from, window.scrollY)
  from.hidden = true
  if (product) {
    product.container.querySelector('dialog[open]')?.close()
    document.body.classList.remove('store', product.kind)
    product.container.remove()
  }
  product = detail
  current = panel
  if (product) {
    document.body.classList.add('store', product.kind)
    document.body.append(product.container)
  }
  const to = product?.container || current
  to.hidden = false
  document.title = product?.title || siteTitle[document.documentElement.lang]
  if (to === home && safariEdges) centerHome()
  else window.scrollTo({top:positions.get(to) || 0, behavior:'instant'})
  document.dispatchEvent(new Event('screenchange'))
  if (!reduced.matches) to.animate({opacity:[.55,1]}, {duration:145})
  if (moveFocus) document.getElementById('tab-'+panel.id).focus({preventScroll:true})
}
const siteTitle = document.querySelector('title').dataset
document.addEventListener('languagechange', () => {
  if (product) document.title = product.title
})
const nav = mountDemo(document.querySelector('.glass-stage'), panels, panel => {
  if (product && panel === apps && history.state?.fromApps) {
    history.back()
    return
  }
  go(panel)
})
function go(panel, restoring = false) {
  revision++
  if (!restoring) history.replaceState(null, '', rootURL + (panel.id === 'home' ? '' : '#' + panel.id))
  nav.select(panels.indexOf(panel), false)
  render(panel)
}

// Keep one tab bar and one WebGL context while visiting product documents.
// Only the main content and image viewer are imported from our static pages.
async function loadProduct(path) {
  const [response, module] = await Promise.all([fetch(path), import('./product.js?v=137')])
  if (!response.ok) throw new Error(response.status)
  const doc = new DOMParser().parseFromString(await response.text(), 'text/html')
  const container = document.createElement('div')
  const page = doc.querySelector('main.store-page')
  const viewer = doc.getElementById('viewer')
  if (!page || !viewer) throw new Error('Missing product markup')
  container.append(page,viewer)
  container.hidden = true
  document.body.append(container)
  container.dispatchEvent(new Event('productready',{bubbles:true}))
  module.bindProduct(container)
  container.remove()
  return {container,title:doc.title,kind:doc.body.classList.contains('flow') ? 'flow' : 'hompcord'}
}
async function openProduct(path, restoring = false) {
  const ticket = ++revision
  if (!products.has(path)) products.set(path,loadProduct(path))
  try {
    const next = await products.get(path)
    if (ticket !== revision) return
    if (!restoring && location.pathname !== path)
      history.pushState({fromApps:current === apps && !product}, '', path)
    nav.select(panels.indexOf(apps), false)
    render(apps,next)
    const heading = next.container.querySelector('h1')
    heading.tabIndex = -1
    heading.focus({preventScroll:true})
  } catch {
    products.delete(path)
    if (ticket === revision) location.assign(path)
  }
}
document.addEventListener('click', event => {
  if (event.defaultPrevented || event.button || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return
  const link = event.target.closest('a[href]')
  if (!link || link.target || link.origin !== location.origin) return
  if (productLinks.has(link.pathname)) {
    event.preventDefault()
    openProduct(link.pathname)
  } else if (product && link.matches('.back-apps')) {
    event.preventDefault()
    if (history.state?.fromApps) history.back()
    else go(apps)
  }
})
for (const button of document.querySelectorAll('main button[aria-controls]:not([aria-haspopup])')) {
  const panel = panels.find(p => p.id === button.getAttribute('aria-controls'))
  if (!panel) continue
  button.onclick = () => {
    go(panel)
    document.getElementById('tab-'+panel.id).focus({preventScroll:true})
  }
}
function restore() {
  if (productLinks.has(location.pathname)) return openProduct(location.pathname, true)
  go(panels.find(p => location.hash === '#' + p.id) || panels[0], true)
}
window.addEventListener('popstate',restore)
document.addEventListener('navigate', event => {
  const path = new URL(event.detail,location.href).pathname
  if (productLinks.has(path)) openProduct(path)
  else go(panels.find(p => p.id === event.detail) || panels[0])
})

import { createLiquidTabs } from './vendor/liquid-glass-surfaces/src/glass/create.js?v=130'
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
}
buttons.forEach((button, i) => button.onclick = () => filterBy(i))
const symbols = [
  'M4 5h16M4 12h16M4 19h16',
  'M3 3h6v6H3zM15 3h6v6h-6zM3 15h6v6H3zM15 15h6v6h-6z',
  'M2 12a10 10 0 1 0 20 0a10 10 0 1 0-20 0M2 12h20M12 2C6 7 6 17 12 22C18 17 18 7 12 2'
]
buttons.forEach((el, i) => {
  const paint = i === 1 ? 'fill="white"' : 'fill="none" stroke="white" stroke-width="2.25" stroke-linecap="round"'
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path ' + paint + ' d="' + symbols[i] + '"/></svg>'
  el.style.setProperty('--symbol', 'url("data:image/svg+xml,' + encodeURIComponent(svg) + '")')
})
function mountFilter() {
  const width = filters.clientWidth
  // Reuse the filter context across tab switches. Hidden panels report zero width.
  if (!width) return
  const key = [width, document.documentElement.lang, document.documentElement.dataset.theme, reduced.matches].join()
  if (key === filterSize) return
  filterSize = key
  filterTabs?.destroy()
  filterTabs = null
  filters.inert = false
  buttons.forEach(el => { el.title = el.textContent })
  if (reduced.matches) return
  const height = filters.clientHeight
  try {
    const options = {
      host: lens, selected: activeFilter, label: filters.getAttribute('aria-label'),
      labels: buttons.map(() => ''), height, tabWidth: (width - height / 8) / buttons.length,
      onSelect: filterBy
    }
    try {
      filterTabs = createLiquidTabs({
        ...options, ...glassOptions(lens),
        drawIcon(ctx, i, size) {
          ctx.translate(0, height / 64)
          ctx.scale(size / 24, size / 24)
          ctx.lineWidth = 2.25
          ctx.lineCap = 'round'
          const path = new Path2D(symbols[i])
          if (i === 1) ctx.fill(path)
          else ctx.stroke(path)
        }
      })
    } catch {
      filterTabs = createLiquidTabs({
        ...options, theme: 'dark', createRenderer: renderTabs, drawIcon: i => glyph(symbols[i])
      })
    }
    lens.querySelectorAll('button').forEach((el,i) => {
      el.title = buttons[i].textContent
      el.setAttribute('aria-label', el.title)
    })
    filters.inert = true
  } catch { /* The native buttons are the fallback. */ }
}
// Compile the filter shaders while idle, before the first Updates transition.
// The real track needs a layout box even when its panel is display:none.
const track = filters.parentElement
function prepareFilter() {
  if (filters.clientWidth || reduced.matches) return mountFilter()
  const marker = document.createComment('filters')
  track.replaceWith(marker)
  track.classList.add('preparing')
  document.body.append(track)
  try { mountFilter() }
  finally {
    marker.replaceWith(track)
    track.classList.remove('preparing')
  }
}
let scheduled = false
function scheduleFilter() {
  if (scheduled) return
  scheduled = true
  const run = () => {
    scheduled = false
    prepareFilter()
  }
  if ('requestIdleCallback' in window) requestIdleCallback(run, {timeout: 1200})
  else setTimeout(run, 250)
}
new ResizeObserver(entries => {
  if (entries[0].contentRect.width) scheduleFilter()
}).observe(filters)
document.addEventListener('languagechange', scheduleFilter)
reduced.addEventListener('change', scheduleFilter)
document.addEventListener('themechange', scheduleFilter)
requestAnimationFrame(() => requestAnimationFrame(scheduleFilter))

// Desktop links double as a disclosure on small screens.
const tools = document.querySelector('.tools-toggle')
const links = document.getElementById('home-tools')
// Mount the refractive surface only while the mobile button is in use.
const compactTools = matchMedia('(max-width: 760px), (pointer: coarse) and (max-width: 1100px), (horizontal-viewport-segments: 2)')
const menuHost = document.createElement('div')
menuHost.className = 'lore-host'
tools.before(menuHost)
let removeMenu, pendingMenu
function syncTools() {
  setTools(false)
  if (compactTools.matches && !home.hidden) {
    if (removeMenu || pendingMenu) return
    pendingMenu = import('./vendor/lore-glass/glass.js?v=136').then(({mountMenu}) => {
      if (compactTools.matches && !home.hidden && tools.getAttribute('aria-expanded') !== 'true')
        removeMenu = mountMenu(menuHost, tools, links)
    }).catch(() => { /* The native disclosure still works offline. */ })
      .finally(() => { pendingMenu = null })
  } else {
    removeMenu?.()
    removeMenu = null
  }
}
compactTools.addEventListener('change', syncTools)
document.addEventListener('screenchange', syncTools)
syncTools()
// Blur only the patch of the wallpaper beneath the menu. The browser's
// backdrop filter alone can miss the transformed wallpaper on mobile.
const art = document.querySelector('.hero .wallpaper')
const frost = links.querySelector('.menu-frost')
function positionFrost() {
  if (!compactTools.matches || tools.getAttribute('aria-expanded') !== 'true' || !art.naturalWidth) return
  const image = art.getBoundingClientRect()
  const footer = links.offsetParent.getBoundingClientRect()
  const scale = Math.max(image.width / art.naturalWidth, image.height / art.naturalHeight)
  const width = art.naturalWidth * scale
  const height = art.naturalHeight * scale
  const x = image.left + (image.width - width) / 2 - footer.left - links.offsetLeft
  const y = image.top + (image.height - height) / 2 - footer.top - links.offsetTop
  frost.style.backgroundImage = 'url("' + art.currentSrc + '")'
  frost.style.backgroundSize = width + 'px ' + height + 'px'
  frost.style.backgroundPosition = x + 'px ' + y + 'px'
}
art.addEventListener('load', positionFrost)
const frostSize = new ResizeObserver(positionFrost)
frostSize.observe(art)
frostSize.observe(links)
function setTools(open) {
  if (tools.getAttribute('aria-expanded') === String(open)) return
  tools.setAttribute('aria-expanded', String(open))
  if (open) positionFrost()
}
tools.onclick = () => setTools(tools.getAttribute('aria-expanded') !== 'true')
document.addEventListener('pointerdown', e => {
  if (!tools.contains(e.target) && !links.contains(e.target)) setTools(false)
})
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && tools.getAttribute('aria-expanded') === 'true') {
    setTools(false)
    tools.focus()
  }
})
links.addEventListener('click', e => {
  if (e.target.closest('button,a')) setTools(false)
})
document.addEventListener('focusin', e => {
  if (!links.contains(e.target) && e.target !== tools) setTools(false)
})
