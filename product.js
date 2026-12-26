import { mountDemo } from './vendor/liquid-glass-surfaces/website/glass-demo.js?v=105'
import './corners.js'
import './winter.js?v=102'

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
viewer.addEventListener('close', () => {
  viewer.classList.remove('zoom')
  viewer.scrollTo(0, 0)
})

const previews = [...document.querySelectorAll('.detail-shot')]
for (const preview of previews) preview.addEventListener('click', () => {
  const img = preview.querySelector('img')
  full.src = img.src
  full.alt = img.alt
  full.width = img.naturalWidth || img.width
  full.height = img.naturalHeight || img.height
  viewer.setAttribute('aria-label', img.alt)
  viewer.showModal()
  viewer.scrollTo(0, 0)
})

const rail = document.querySelector('.store-preview')
const arrows = document.querySelector('.gallery-controls')
if (arrows) {
  const [previous, next] = arrows.children
  function update() {
    previous.disabled = rail.scrollLeft <= 1
    next.disabled = rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 1
  }
  function move(direction) {
    const step = previews[1].offsetLeft - previews[0].offsetLeft
    rail.scrollBy({left: step * direction, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'})
  }
  previous.onclick = () => move(-1)
  next.onclick = () => move(1)
  rail.addEventListener('scroll', update, {passive: true})
  new ResizeObserver(update).observe(rail)
}

mountDemo(document.querySelector('.glass-stage'), [])

const share = document.querySelector('.share')
const label = share.querySelector('span')
label.setAttribute('aria-live', 'polite')
let reset
share.onclick = async () => {
  const url = location.href
  if (navigator.share) {
    try {
      await navigator.share({title: document.title, url})
      return
    } catch (error) {
      if (error.name === 'AbortError') return
    }
  }
  const ru = document.documentElement.lang === 'ru'
  try {
    await navigator.clipboard.writeText(url)
    label.textContent = ru ? 'Ссылка скопирована' : 'Link copied'
    clearTimeout(reset)
    reset = setTimeout(() => { label.textContent = ru ? 'Поделиться' : 'Share' }, 1800)
  } catch {
    window.prompt(ru ? 'Скопируйте ссылку' : 'Copy link', url)
  }
}
