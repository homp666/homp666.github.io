const art = document.querySelector('.hero .wallpaper')
const home = document.querySelector('#home')
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
let tx = 0, ty = 0, x = 0, y = 0, frame, previous
const clamp = n => Math.max(-1, Math.min(1, n))
function update(time) {
  const k = 1 - Math.exp(-Math.min(50,time - (previous || time - 16)) / 155)
  previous = time
  x += (tx - x) * k
  y += (ty - y) * k
  art.style.setProperty('--dx', x.toFixed(2) + 'px')
  art.style.setProperty('--dy', y.toFixed(2) + 'px')
  frame = Math.hypot(tx - x, ty - y) > .08 ? requestAnimationFrame(update) : 0
}
function move(a,b) {
  if (home.hidden || reduced.matches || document.querySelector('dialog[open]')) return
  tx = -clamp(a) * Math.min(7,innerWidth * .01)
  ty = -clamp(b) * Math.min(5,innerHeight * .01)
  if (!frame) frame = requestAnimationFrame(update)
}
home.addEventListener('pointermove', e => {
  if (e.pointerType === 'mouse') move(e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1)
}, { passive: true })
home.addEventListener('pointerleave', () => move(0,0))
let zero
function tilt(e) {
  if (e.gamma == null || e.beta == null || home.hidden) return
  zero ??= [e.gamma, e.beta]
  move((e.gamma-zero[0])/15, (e.beta-zero[1])/15)
}
const sensor = window.DeviceOrientationEvent
let granted = sensor && !sensor.requestPermission && matchMedia('(pointer: coarse)').matches
function sync() {
  zero = null
  cancelAnimationFrame(frame)
  frame = tx = ty = x = y = previous = 0
  art.style.removeProperty('--dx')
  art.style.removeProperty('--dy')
  window.removeEventListener('deviceorientation', tilt)
  if (granted && !home.hidden && !document.hidden && !reduced.matches)
    window.addEventListener('deviceorientation', tilt, { passive:true })
}
document.addEventListener('screenchange',sync)
document.addEventListener('visibilitychange',sync)
reduced.addEventListener('change',sync)
sync()
if (sensor?.requestPermission && !reduced.matches) {
  const button = document.createElement('button')
  button.type = 'button'
  button.className = 'motion-opt'
  function label() {
    const ru = document.documentElement.lang === 'ru'
    button.textContent = granted ? (ru ? 'Отключить наклон' : 'Disable tilt') : (ru ? 'Включить наклон обоев' : 'Enable wallpaper tilt')
  }
  button.onclick = async () => {
    try { granted = !granted && (await sensor.requestPermission()) === 'granted' }
    catch { granted = false }
    sync()
    label()
  }
  label()
  document.addEventListener('languagechange',label)
  document.querySelector('#preferences form')?.append(button)
}
