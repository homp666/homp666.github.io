import { mountDemo } from './vendor/cndy/website/glass-demo.js?v=3'
import { getSvgPath } from './vendor/cndy/src/index.js'
import { samplePage } from './backdrop.js?v=2'

const panels = [...document.querySelectorAll('main > [role="tabpanel"]')]
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
let current = panels.find(panel => !panel.hidden)
let entrance

function show(panel) {
  if (current === panel) return
  entrance?.cancel()
  current.hidden = true
  panel.hidden = false
  current = panel
  window.scrollTo({ top: 0, behavior: 'instant' })
  const frames = reduced.matches
    ? [{ opacity: .5 }, { opacity: 1 }]
    : [{ opacity: 0, transform: 'translateY(6px)' },
       { opacity: 1, transform: 'translateY(0)' }]
  entrance = panel.animate(frames, { duration: reduced.matches ? 100 : 230, easing: 'cubic-bezier(.18,.75,.23,1)' })
  nav.refresh()
  entrance.onfinish = nav.refresh
}

const nav = mountDemo(document.querySelector('.glass-stage'), panels, samplePage, show)
for (const button of document.querySelectorAll('main button[aria-controls]:not([aria-haspopup])')) {
  const index = panels.findIndex(panel => panel.id === button.getAttribute('aria-controls'))
  button.addEventListener('click', () => {
    nav.select(index)
    document.querySelectorAll('nav [role="tab"]')[index].focus({ preventScroll: true })
  })
}

const corners = new ResizeObserver(entries => {
  for (const { target, contentRect: { width, height } } of entries) {
    if (!width || !height) continue
    const d = getSvgPath({ width, height, cornerRadius: Math.min(width, height) * Number(target.dataset.corner) })
    target.style.clipPath = 'path("' + d + '")'
  }
})
document.querySelectorAll('[data-corner]').forEach(el => corners.observe(el))

const viewer = document.getElementById('viewer')
const full = viewer.querySelector('img')
viewer.querySelector('button').onclick = () => viewer.close()
viewer.addEventListener('click', event => {
  if (event.target === viewer) viewer.close()
})
full.onclick = () => {
  const zoom = viewer.classList.toggle('zoom')
  if (!zoom) viewer.scrollTo(0, 0)
}
viewer.addEventListener('close', () => viewer.classList.remove('zoom'))

// Spring-morphed App Store detail sheet (Emil Kowalski / Apple style)
const shade = document.querySelector('.app-shade')
const sheet = document.querySelector('.app-sheet')
const sheetInner = sheet.querySelector('.app-sheet-inner')
const sheetBody = sheet.querySelector('.app-sheet-body')
const backBtn = sheet.querySelector('.app-back')

const spring = (pull, drag) => ({ at: 0, to: 0, speed: 0, pull, drag })
const wide = spring(.0046, .135)
const tall = spring(.0038, .124)
const mix = (a, b, t) => a + (b - a) * t
const part = (t, from, to) => Math.max(0, Math.min(1, (t - from) / (to - from)))

function stepSpring(s) {
  s.speed += (s.to - s.at) * s.pull - s.speed * s.drag
  s.at += s.speed
}

let activeCard = null
let activeDetail = null
let originRect = null
let targetRect = null
let animating = false
let lastTime = 0

function computeTarget() {
  const w = Math.min(920, innerWidth - 28)
  const h = Math.min(innerHeight - 40, 680)
  return {
    left: (innerWidth - w) / 2,
    top: (innerHeight - h) / 2,
    width: w,
    height: h,
    radius: 28
  }
}

function drawSheet() {
  if (!originRect || !targetRect) return
  const wx = Math.max(0, wide.at)
  const ty = Math.max(0, tall.at)
  const l = mix(originRect.left, targetRect.left, wx)
  const t = mix(originRect.top, targetRect.top, ty)
  const w = mix(originRect.width, targetRect.width, wx)
  const h = mix(originRect.height, targetRect.height, ty)
  const r = mix(28, targetRect.radius, part(ty, 0, 1))

  sheet.style.left = `${l}px`
  sheet.style.top = `${t}px`
  sheet.style.width = `${w}px`
  sheet.style.height = `${h}px`
  sheet.style.borderRadius = `${r}px`

  const scale = Math.min(1, w / targetRect.width)
  sheetInner.style.width = `${targetRect.width}px`
  sheetInner.style.height = `${targetRect.height}px`
  sheetInner.style.transform = scale < 0.999 ? `scale(${scale.toFixed(4)})` : ''

  const come = wide.to === 1 ? part(ty, .18, .75) : part(ty, .52, .95)
  sheetInner.style.opacity = come
  sheetInner.style.filter = !reduced.matches && come < 1 ? `blur(${((1 - come) * 5).toFixed(2)}px)` : ''
  shade.style.opacity = (part(ty, 0, 1) * .54).toFixed(3)
}

function tick(now) {
  for (; lastTime < now; lastTime += 4) {
    stepSpring(wide)
    stepSpring(tall)
  }
  drawSheet()
  const settled =
    Math.abs(wide.at - wide.to) < 0.002 && Math.abs(wide.speed) < 0.002 &&
    Math.abs(tall.at - tall.to) < 0.002 && Math.abs(tall.speed) < 0.002
  if (settled) {
    wide.at = wide.to; wide.speed = 0
    tall.at = tall.to; tall.speed = 0
    drawSheet()
    animating = false
    if (wide.to === 0) finishClose()
  } else {
    requestAnimationFrame(tick)
  }
}

function startAnim() {
  if (animating) return
  animating = true
  lastTime = performance.now()
  requestAnimationFrame(tick)
}

function finishClose() {
  sheet.hidden = true
  shade.style.pointerEvents = 'none'
  if (activeCard && activeDetail) {
    activeDetail.hidden = true
    activeCard.append(activeDetail)
    activeCard.focus({ preventScroll: true })
  }
  activeCard = null
  activeDetail = null
}

function openCard(card) {
  if (activeCard === card) return
  if (activeCard) finishClose()
  const detail = card.querySelector('.product-detail')
  if (!detail) return
  activeCard = card
  activeDetail = detail
  originRect = card.getBoundingClientRect()
  targetRect = computeTarget()

  detail.hidden = false
  sheetBody.append(detail)
  sheetInner.scrollTop = 0
  sheet.hidden = false
  shade.style.pointerEvents = 'auto'

  if (reduced.matches) {
    wide.at = wide.to = 1
    tall.at = tall.to = 1
    drawSheet()
  } else {
    wide.at = 0; wide.speed = 0; wide.to = 1
    tall.at = 0; tall.speed = 0; tall.to = 1
    drawSheet()
    startAnim()
  }
  backBtn.focus({ preventScroll: true })
}

function closeSheet() {
  if (!activeCard) return
  originRect = activeCard.getBoundingClientRect()
  if (reduced.matches) {
    finishClose()
    shade.style.opacity = '0'
  } else {
    wide.to = 0
    tall.to = 0
    startAnim()
  }
}

document.querySelectorAll('.product-card').forEach(card => {
  card.addEventListener('click', event => {
    if (event.target.closest('a')) return
    openCard(card)
  })
  card.addEventListener('keydown', event => {
    if (event.target !== card) return
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      openCard(card)
    }
  })
})

backBtn.addEventListener('click', closeSheet)
shade.addEventListener('click', closeSheet)
window.addEventListener('keydown', event => {
  if (event.key === 'Escape' && activeCard) closeSheet()
})
window.addEventListener('resize', () => {
  if (activeCard && wide.to === 1) {
    targetRect = computeTarget()
    drawSheet()
  }
})

// Wire "Project updates ›" inside details to close the sheet and switch to Updates
sheetBody.addEventListener('click', event => {
  const btn = event.target.closest('button[aria-controls="updates"]')
  if (!btn) return
  closeSheet()
  const idx = panels.findIndex(p => p.id === 'updates')
  if (idx !== -1) nav.select(idx)
})

// Live search filter in Apps tab
const searchInput = document.getElementById('apps-search-input')
const appCards = [...document.querySelectorAll('.apps-list .product-card')]
const emptyState = document.querySelector('.apps-empty')
function syncSearchPlaceholder() {
  if (!searchInput) return
  if (!searchInput.dataset.enPlaceholder) searchInput.dataset.enPlaceholder = searchInput.getAttribute('placeholder')
  searchInput.placeholder = document.documentElement.lang === 'ru'
    ? searchInput.dataset.ruPlaceholder
    : searchInput.dataset.enPlaceholder
}
document.addEventListener('languagechange', syncSearchPlaceholder)
syncSearchPlaceholder()
searchInput?.addEventListener('input', () => {
  const q = searchInput.value.trim().toLowerCase()
  let visible = 0
  for (const card of appCards) {
    const text = (card.dataset.search + ' ' + card.textContent).toLowerCase()
    const match = !q || text.includes(q)
    card.hidden = !match
    if (match) visible++
  }
  if (emptyState) emptyState.hidden = visible > 0
})
