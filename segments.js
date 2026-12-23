import { createLiquidTabs } from './vendor/liquid-glass-surfaces/src/glass/index.js'
import { pageBackdrop } from './vendor/liquid-glass-surfaces/website/page.js?v=2'

// The same surface and gesture handling as the main navigation. Radios keep
// form submission, cancellation and the non-WebGL fallback in sync.
export function attachSegment(track) {
  const inputs = [...track.querySelectorAll('input')]
  const legend = track.closest('fieldset').querySelector('legend')
  const stage = document.createElement('div')
  stage.className = 'lens-stage'
  stage.innerHTML = '<canvas hidden class="glass-backdrop"></canvas>'
  track.append(stage)
  const page = pageBackdrop(stage)
  const backdrop = {
    element: stage,
    render(w, h) {
      const image = page.render(w, h)
      const ctx = image.getContext('2d')
      ctx.save()
      ctx.resetTransform()
      ctx.fillStyle = matchMedia('(prefers-reduced-transparency: reduce)').matches ? '#0f1c28' : 'rgba(6, 13, 24, .78)'
      ctx.fillRect(0, 0, w, h)
      ctx.restore()
      return image
    }
  }
  let tabs, width, selected
  const simple = matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active)')
  function sync() {
    const next = inputs.findIndex(input => input.checked)
    const size = simple.matches ? 0 : track.clientWidth
    if (size !== width) {
      tabs?.destroy()
      tabs = null
      width = size
      track.classList.remove('enhanced')
      if (!width) return
      selected = next
      const height = track.clientHeight
      try {
        tabs = createLiquidTabs({
          host: stage, label: legend.textContent, selected, height,
          labels: inputs.map(input => input.nextElementSibling.textContent),
          tabWidth: (width - height / 8) / inputs.length,
          backdrop, resolution: 1.5, frost: .65, theme: 'dark', accentColor: '#9BE4C7',
          onSelect(index) {
            selected = index
            inputs[index].click()
          }
        })
        track.classList.add('enhanced')
      } catch (error) { console.warn('Settings glass unavailable', error); return }
    }
    if (!tabs) return
    stage.querySelector('[role=tablist]').setAttribute('aria-label', legend.textContent)
    if (selected !== next) {
      selected = next
      tabs.select(next, {animate: false})
    }
  }
  new ResizeObserver(sync).observe(track)
  simple.addEventListener('change', sync)
  return sync
}
