// snow-fx · MIT. Only load the canvas renderer when the effect is visible.
const root = document.documentElement
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const holder = document.createElement('div')
holder.className = 'winter-sky'
holder.setAttribute('aria-hidden', 'true')
document.body.append(holder)
let loading, small
function sync() {
  holder.hidden = root.dataset.holiday !== 'on' || reduced.matches || document.hidden || !document.querySelector('#home:not([hidden])')
  if (holder.hidden) {
    if (window.Snow?.running) window.Snow.destroy()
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
      bounds: holder, behindContent: false, zIndex: 0, maxDpr: mobile ? 1 : 1.5, targetFps: mobile ? 24 : 40,
      maxFlakes: mobile ? 46 : 195, intensity: .86,
      speed: [26, 94], wind: -9, sway: {amount: [6, 26], speed: [.3, 1.1]},
      gusts: {strength: 32, interval: [5, 14]}, mouseWind: {enabled: false},
      opacity: [.45, .94], colour: '#f4faff',
      kinds: [
        {type: 'dot', weight: 9, size: [1.5, 4], soft: .32},
        {type: 'dot', weight: 1, size: [4, 7], speed: [72, 125], opacity: [.32, .68], soft: .08}
      ]
    })
  }
}
new MutationObserver(sync).observe(root, {attributes:true, attributeFilter:['data-holiday']})
reduced.addEventListener('change', sync)
window.addEventListener('resize', sync, {passive:true})
sync()
document.addEventListener('visibilitychange', sync)
document.addEventListener('screenchange', sync)
