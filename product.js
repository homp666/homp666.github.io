import './corners.js'
import './winter.js'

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

const preview = document.querySelector('.detail-shot')
preview.addEventListener('click', () => {
  const img = preview.querySelector('img')
  full.src = img.src
  full.alt = img.alt
  full.width = img.naturalWidth || img.width
  full.height = img.naturalHeight || img.height
  viewer.setAttribute('aria-label', img.alt)
  viewer.showModal()
  viewer.scrollTo(0, 0)
})
