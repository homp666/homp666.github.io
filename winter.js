// magic-snowflakes 7.1.0, Denis Seleznev (MIT), https://github.com/hcodes/snowflakes
const root = document.documentElement
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const holder = document.createElement('div')
holder.className = 'winter-sky'
holder.setAttribute('aria-hidden', 'true')
document.body.append(holder)
let load, flakes, small, loadingV2

function sync() {
  const mobile = innerWidth < 720
  holder.hidden = reduced.matches
  if (reduced.matches || root.dataset.weather !== 'snow1') {
    flakes?.destroy()
    flakes = null
    if (reduced.matches) {
      window.Snow?.destroy()
      return
    }
    if (!window.Snow) {
      loadingV2 ??= import('./vendor/snow-fx/snow.js').then(sync)
      return
    }
    if (window.Snow.running && small === mobile) return
    small = mobile
    window.Snow.start({
      bounds: holder, behindContent: false, zIndex: 0, maxDpr: 1.5,
      maxFlakes: mobile ? 128 : 420, intensity: .86,
      speed: [26, 94], wind: -9, sway: {amount: [6, 26], speed: [.3, 1.1]},
      gusts: {strength: 32, interval: [5, 14]}, mouseWind: {enabled: false},
      opacity: [.45, .94], colour: '#f4faff',
      kinds: [
        {type: 'dot', weight: 9, size: [2.5, 7], soft: .32},
        {type: 'dot', weight: 1, size: [7, 14], speed: [72, 125], opacity: [.32, .68], soft: .08}
      ]
    })
    return
  }
  if (window.Snow?.running) window.Snow.destroy()
  if (!window.Snowflakes) {
    if (!load) {
      load = document.createElement('script')
      load.src = './vendor/snowflakes/snowflakes.min.js'
      load.onload = sync
      document.head.append(load)
    }
    return
  }
  if (!flakes || small !== mobile) {
    flakes?.destroy()
    small = mobile
    flakes = new window.Snowflakes({
      container: holder, count: mobile ? 46 : 106, minSize: 4, maxSize: mobile ? 15 : 20,
      minOpacity: .18, maxOpacity: .82, color: '#f1faff', speed: .62, wind: true, zIndex: 0
    })
    // Distribute the first fall over the viewport without shortening later falls.
    for (const animation of holder.getAnimations({ subtree: true })) {
      if (!animation.effect.target.classList.contains('snowflake')) continue
      const { delay, duration } = animation.effect.getTiming()
      animation.currentTime = delay + Math.random() * duration
    }
  }
  if (document.hidden || reduced.matches) flakes.stop()
  else flakes.start()
}
new MutationObserver(sync).observe(root, { attributes: true, attributeFilter: ['data-weather'] })
document.addEventListener('visibilitychange', sync)
reduced.addEventListener('change', sync)
window.addEventListener('resize', sync)
sync()

// Hang each bulb on the same parabola as its wire. Leave room for the floating tabs.
const strand = document.querySelector('.garland')
if (strand) {
  const palette = ['#ffe2a1', '#ff8279', '#a5eaff', '#ffdc91', '#82f1ce']
  function drawLights() {
    const width = strand.clientWidth
    if (!width) return
    const height = strand.clientHeight
    const middle = document.querySelector('nav').getBoundingClientRect().top > innerHeight / 2
    const length = middle ? width / 2 : (width - document.querySelector('.glass-mount').offsetWidth) / 2 - 14
    if (length < 65) { strand.replaceChildren(); return }
    let wire = '', bulbs = ''
    const spans = Math.max(1, Math.round(length / 340))
    const span = length / spans
    const count = Math.max(3, Math.round(span / 38))
    for (const side of [0, width - length]) {
      for (let i = 0; i < spans; i++) {
        const x = side + span * i
        const dip = Math.min(height - 28, span * .19)
        wire += 'M' + x + ' -3 q' + span / 2 + ' ' + 2 * dip + ' ' + span + ' 0 '
        for (let j = 0; j < count; j++) {
          const t = (j + .5) / count
          const px = x + t * span
          const py = 4 * dip * t * (1 - t) - 3
          const n = i * count + j + (side ? 2 : 0)
          bulbs += '<g transform="translate(' + px + ' ' + py + ') rotate(' + (Math.sin(n * 7) * 12) + ')">' +
            '<path d="M-2 -1h4v6h-4z" fill="#263332"/>' +
            '<ellipse cx="0" cy="9" rx="3.2" ry="5.8" fill="currentColor" style="color:' + palette[n % palette.length] + ';animation-delay:-' + n * .73 + 's"/>' +
            '<ellipse cy="8" rx="1.4" ry="3.6" fill="#fff" opacity=".8"/></g>'
        }
      }
    }
    strand.innerHTML = '<svg width="100%" height="100%"><path d="' + wire + '" fill="none" stroke="#132021" stroke-width="1.8"/>' + bulbs + '</svg>'
  }
  new ResizeObserver(drawLights).observe(strand)
  window.addEventListener('resize', drawLights)
}
