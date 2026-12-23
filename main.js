import { mountDemo } from './vendor/liquid-glass-surfaces/website/glass-demo.js?v=3'
import { getSvgPath } from './vendor/liquid-glass-surfaces/src/index.js'

import { setupRain } from './rain.js'

const panels = [...document.querySelectorAll('main > [role="tabpanel"]')]
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
let current = panels.find(panel => !panel.hidden)
let entrance
const positions = new WeakMap()

function show(panel) {
  if (current === panel) return
  entrance?.cancel()
  positions.set(current, window.scrollY)
  current.hidden = true
  panel.hidden = false
  current = panel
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
  if (index < 0 || button.closest('.product-detail')) continue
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
  document.querySelector('main').inert = false
  document.querySelector('nav').inert = false
  shade.style.pointerEvents = 'none'
  if (activeCard && activeDetail) {
    activeDetail.hidden = true
    activeCard.append(activeDetail)
    activeCard.querySelector('.details').focus({ preventScroll: true })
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
  document.querySelector('main').inert = true
  document.querySelector('nav').inert = true
  sheet.setAttribute('aria-label', detail.querySelector('h2').textContent)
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
})

backBtn.addEventListener('click', closeSheet)
shade.addEventListener('click', closeSheet)
window.addEventListener('keydown', event => {
  if (event.key === 'Escape' && activeCard && !viewer.open) closeSheet()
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
  finishClose()
  shade.style.opacity = '0'
  const idx = panels.findIndex(p => p.id === 'updates')
  if (idx !== -1) {
    positions.delete(panels[idx])
    document.querySelector('.filters button').click()
    nav.select(idx)
    document.querySelector('#tab-updates').focus({ preventScroll: true })
  }
})

setupRain(reduced)

sheetBody.addEventListener('click', event => {
  const preview = event.target.closest('.detail-shot')
  if (!preview) return
  const img = preview.querySelector('img')
  full.src = img.src
  full.alt = img.alt
  full.width = img.naturalWidth || img.width
  full.height = img.naturalHeight || img.height
  viewer.setAttribute('aria-label', img.alt)
  viewer.showModal()
  viewer.scrollTo(0, 0)
})

function choose(group, action) {
  const buttons = document.querySelectorAll(group + ' button')
  for (const button of buttons) button.addEventListener('click', () => {
    for (const item of buttons) item.setAttribute('aria-pressed', String(item === button))
    action(button)
    nav.refresh()
  })
}
choose('.filters', button => {
  const filter = button.dataset.filter
  for (const release of document.querySelectorAll('.release')) {
    release.hidden = filter !== 'all' && release.dataset.section !== filter
  }
})
choose('.tool-picker', button => {
  for (const note of document.querySelectorAll('.tool-notes > div')) {
    note.hidden = note.id !== button.getAttribute('aria-controls')
  }
})

const command = document.querySelector('.clone code')
const status = document.querySelector('.repo [role=status]')
let feedbackTimer
document.querySelector('.clone button').onclick = async () => {
  const ru = document.documentElement.lang === 'ru'
  try {
    await navigator.clipboard.writeText(command.textContent)
    status.textContent = ru ? 'Скопировано' : 'Command copied'
  } catch {
    const range = document.createRange()
    range.selectNodeContents(command)
    const selection = window.getSelection()
    selection.removeAllRanges()
    selection.addRange(range)
    status.textContent = ru ? 'Скопируйте выделенную команду' : 'Copy the selected command'
  }
  clearTimeout(feedbackTimer)
  feedbackTimer = setTimeout(() => { status.textContent = '' }, 3000)
}
