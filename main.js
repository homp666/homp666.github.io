import { mountDemo } from './vendor/liquid-glass-surfaces/website/glass-demo.js?v=4'
import './corners.js'
import './winter.js'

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
setupRain(reduced)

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
