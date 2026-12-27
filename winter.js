// snow-fx · MIT. Only load the canvas renderer when the effect is visible.
const root = document.documentElement
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const holder = document.createElement('div')
holder.className = 'winter-sky'
holder.setAttribute('aria-hidden', 'true')
document.body.append(holder)
let loading, small
function sync() {
  const disabled = root.dataset.holiday !== 'on' || reduced.matches
  const inactive = disabled || document.hidden || document.getElementById('home').hidden
  // Avoid resizing the canvas to zero and back on each tab switch.
  holder.style.visibility = inactive ? 'hidden' : 'visible'
  if (inactive) {
    // Keep the particle atlas between tabs. Release it when snow is disabled.
    if (window.Snow?.running) {
      if (disabled) window.Snow.destroy()
      else window.Snow.pause()
    }
    return
  }
  if (!window.Snow) {
    loading ??= import('./vendor/snow-fx/snow.js').then(sync)
    return
  }
  const mobile = innerWidth < 720 || matchMedia('(pointer: coarse)').matches
  if (!window.Snow.running || small !== mobile) {
    small = mobile
    window.Snow.start({
      bounds: holder, behindContent: false, zIndex: 0, maxDpr: mobile ? 1 : 1.25, targetFps: mobile ? 24 : 30,
      maxFlakes: mobile ? 38 : 120, intensity: .86,
      speed: [26, 94], wind: -9, sway: {amount: [6, 26], speed: [.3, 1.1]},
      gusts: {strength: 32, interval: [5, 14]}, mouseWind: {enabled: false},
      opacity: [.45, .94], colour: '#f4faff',
      kinds: [
        {type: 'dot', weight: 9, size: [1.5, 4], soft: .32},
        {type: 'dot', weight: 1, size: [4, 7], speed: [72, 125], opacity: [.32, .68], soft: .08}
      ]
    })
  }
  window.Snow.resume()
}
new MutationObserver(sync).observe(root, {attributes:true, attributeFilter:['data-holiday']})
reduced.addEventListener('change', sync)
window.addEventListener('resize', sync, {passive:true})
// Let main.js hide inactive panels before importing the renderer.
queueMicrotask(sync)
document.addEventListener('visibilitychange', sync)
document.addEventListener('screenchange', sync)
