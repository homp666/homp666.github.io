import { mountDemo } from './vendor/cndy/website/glass-demo.js?v=2'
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
    : [{ opacity: .18, transform: 'translateY(7px)', filter: 'blur(3px)' },
       { opacity: 1, transform: 'translateY(0)', filter: 'blur(0)' }]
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
const preview = document.querySelector('.preview-open')
preview.addEventListener('click', () => {
  full.src = preview.querySelector('img').src
  viewer.showModal()
})
viewer.querySelector('button').onclick = () => viewer.close()
viewer.addEventListener('click', event => {
  if (event.target === viewer) viewer.close()
})
full.onclick = () => {
  const zoom = viewer.classList.toggle('zoom')
  if (!zoom) viewer.scrollTo(0, 0)
}
viewer.addEventListener('close', () => viewer.classList.remove('zoom'))
