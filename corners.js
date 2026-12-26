import { getSvgPath } from './vendor/liquid-glass-surfaces/src/index.js'

const corners = new ResizeObserver(entries => {
  for (const { target, contentRect: { width, height } } of entries) {
    if (!width || !height) continue
    const d = getSvgPath({ width, height, cornerRadius: Math.min(width, height) * Number(target.dataset.corner) })
    target.style.clipPath = 'path("' + d + '")'
  }
})
export function observeCorners(root) {
  root.querySelectorAll('[data-corner]').forEach(el => corners.observe(el))
}
observeCorners(document)
