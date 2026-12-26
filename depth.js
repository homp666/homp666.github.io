const home = document.querySelector('#home')
const art = home.querySelector('.wallpaper')
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const touch = matchMedia('(any-pointer: coarse)')
const x = { pos: 0, speed: 0, target: 0 }
const y = { pos: 0, speed: 0, target: 0 }
let frame = 0, previous = 0, baseline, finger = null, returnTimer, touchedAt
const clamp = value => Math.max(-1, Math.min(1, value))

// Exact critically damped spring. Preserve velocity across input events and
// integrate in seconds so 60 Hz and 120 Hz displays have the same response.
function advance(axis, dt) {
  const rate = 13
  const offset = axis.pos - axis.target
  const v = axis.speed + rate * offset
  const decay = Math.exp(-rate * dt)
  axis.pos = axis.target + (offset + v * dt) * decay
  axis.speed = (axis.speed - rate * v * dt) * decay
  if (Math.abs(axis.pos - axis.target) > .015 || Math.abs(axis.speed) > .12) return true
  axis.pos = axis.target
  axis.speed = 0
  return false
}

function update(time) {
  const dt = Math.max(0, Math.min(.05, (time - previous) / 1000))
  previous = time
  const movingX = advance(x, dt)
  const movingY = advance(y, dt)
  art.style.translate = x.pos.toFixed(3) + 'px ' + y.pos.toFixed(3) + 'px'
  frame = movingX || movingY ? requestAnimationFrame(update) : 0
}

function move(a, b) {
  // Keep movement inside the wallpaper's 1.3% overscan on each side.
  x.target = -clamp(a) * Math.min(9, innerWidth * .011)
  y.target = -clamp(b) * Math.min(7, innerHeight * .011)
  if (!frame && Math.hypot(x.target - x.pos, y.target - y.pos) > .035) {
    previous = performance.now()
    frame = requestAnimationFrame(update)
  }
}

function pointer(e) {
  if (!e.isPrimary || document.querySelector('dialog[open]')) return
  if (e.pointerType === 'touch') {
    // Only follow gestures that started on the artwork, even with pointer capture.
    if (e.type === 'pointerdown') {
      if (e.target.closest('button, a, input, .apple-button, .liquid-tabs, .segments, [role="menuitem"]')) return
      clearTimeout(returnTimer)
      touchedAt = performance.now()
      finger = e.pointerId
    } else if (finger !== e.pointerId) return
  }
  move(2 * e.clientX / innerWidth - 1, 2 * e.clientY / innerHeight - 1)
}
function release(e) {
  if (finger !== e.pointerId) return
  // Let a short tap register even if it ends before the next frame.
  const delay = e.type === 'pointercancel' ? 0 : Math.max(0, 110 - (performance.now() - touchedAt))
  returnTimer = setTimeout(center, delay)
}
function center() {
  clearTimeout(returnTimer)
  finger = null
  baseline = null
  move(0, 0)
}
function tilt({ gamma, beta }) {
  if (finger !== null || !Number.isFinite(gamma) || !Number.isFinite(beta) || document.querySelector('dialog[open]')) return
  baseline ??= { gamma, beta }
  const dx = gamma - baseline.gamma
  const dy = beta - baseline.beta
  // Recalibrate when the sensor changes angle ranges.
  if (Math.abs(dx) > 90 || Math.abs(dy) > 180) return center()
  const angle = (screen.orientation?.angle ?? window.orientation ?? 0) * Math.PI / 180
  const c = Math.cos(angle), s = Math.sin(angle)
  move((dx*c + dy*s)/15, (dy*c - dx*s)/15)
}

let listeners
function sync() {
  listeners?.abort()
  clearTimeout(returnTimer)
  cancelAnimationFrame(frame)
  frame = 0
  finger = baseline = null
  for (const axis of [x, y]) axis.target = axis.speed = axis.pos = 0
  art.style.removeProperty('translate')
  if (home.hidden || document.hidden || reduced.matches) return
  listeners = new AbortController()
  const options = { passive: true, signal: listeners.signal }
  window.addEventListener('pointermove', pointer, options)
  window.addEventListener('pointerdown', pointer, options)
  window.addEventListener('pointerup', release, options)
  window.addEventListener('pointercancel', release, options)
  document.documentElement.addEventListener('pointerleave', e => {
    if (e.pointerType === 'mouse') center()
  }, options)
  window.addEventListener('blur', center, options)
  window.addEventListener('resize', center, options)
  // Listen only for readings the browser already allows. Touch works without them.
  if (touch.matches && window.DeviceOrientationEvent)
    window.addEventListener('deviceorientation', tilt, options)
}

document.addEventListener('screenchange', sync)
document.addEventListener('visibilitychange', sync)
reduced.addEventListener('change', sync)
touch.addEventListener('change', sync)
// Wait for the initial route to hide inactive panels.
queueMicrotask(sync)
