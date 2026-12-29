// iPhone switch from toggle.html. The native checkbox remains the form value.
const numbers = { off:24, on:24, pressed:36, force:380, soft:.8, glass:1, stretch:.15, wide:1.5 }
const calm = matchMedia('(prefers-reduced-motion: reduce)')
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v))
const rubber = (d, max) => max * d / (Math.abs(d) + max * 1.4)

function spring(x, force, soft) {
  const s = { x, to: x, speed: 0 }
  s.tune = (force, soft) => { s.force = force; s.brake = 2 * soft * Math.sqrt(force) }
  s.tune(force, soft)
  s.step = dt => {
    let { x, to, speed, force, brake } = s
    speed += (to - x) * force * dt
    x += speed * dt
    speed -= speed * brake * dt
    s.x = x; s.speed = speed
  }
  return s
}

function makeBall(el, x, { off, on, pressed, force, soft, glass, stretch, wide }) {
  const go    = spring(x, force, soft)
  const size  = spring(x > .5 ? on : off, 700, soft)
  const clear = spring(0, 500, 1)
  const wave  = spring(0, 330, .34)
  const b = { el, go, size, clear, wave, all: [go, size, clear, wave], held: false, start: 0, way: 0 }

  b.press = () => {
    size.to = pressed
    clear.to = glass
  }

  b.step = dt => {
    if (!b.held && Math.abs(go.to - go.x) < .3) {
      size.to = go.to > .5 ? on : off
      clear.to = 0
    }
    wave.to = stretch * Math.min(1.2, Math.abs(go.speed) * b.way / 230)
    for (const s of b.all) s.step(dt)
  }

  b.paint = () => {
    const e = wave.x
    const w = size.x * wide * (1 + e)
    const h = size.x / (1 + e)
    const v = { '--w': w + 'px', '--h': h + 'px', '--at': b.start + go.x * b.way + 'px', '--on': clamp(go.x), '--clear': clamp(clear.x) }
    for (const k in v) el.style.setProperty(k, v[k])
  }
  return b
}

export function bindSwitch(input) {
  const el = input.parentElement
  const b = makeBall(el, Number(input.checked), numbers)
  b.way = 24
  b.start = 20
  let finger, frame, last, swiped

  function tick(now) {
    const dt = Math.min(.05, (now - last) / 1000)
    last = now
    for (let i = 0; i < 4; i++) b.step(dt / 4)
    if (calm.matches) {
      b.size.to = numbers.on
      b.clear.to = b.wave.to = 0
    }
    const resting = calm.matches || b.all.every(s => Math.abs(s.to - s.x) + Math.abs(s.speed) / 60 < .002)
    if (resting) for (const s of b.all) { s.x = s.to; s.speed = 0 }
    b.paint()
    frame = resting ? 0 : requestAnimationFrame(tick)
  }
  function wake() {
    if (frame) return
    last = performance.now()
    frame = requestAnimationFrame(tick)
  }
  function sync() {
    if (finger) return
    b.go.to = Number(input.checked)
    wake()
  }
  input.addEventListener('pointerdown', e => {
    if (e.button || !e.isPrimary || finger) return
    input.setPointerCapture(e.pointerId)
    swiped = false
    finger = { id:e.pointerId, x:e.clientX, from:b.go.x }
    b.held = true
    b.press()
    wake()
  })
  function move(e) {
    if (finger?.id !== e.pointerId) return
    const d = e.clientX - finger.x
    if (!swiped && Math.abs(d) <= 3) return
    swiped = true
    b.go.tune(2400, 1)
    const v = finger.from + d / b.way
    b.go.to = clamp(v) + rubber(v - clamp(v), .16)
    wake()
  }
  function release(e) {
    if (!finger || (e.pointerId != null && finger.id !== e.pointerId)) return
    if (e.type === 'pointerup') move(e)
    finger = null
    b.held = false
    b.go.tune(numbers.force, numbers.soft)
    if (e.type === 'pointerup' && swiped && (b.go.to > .5) !== input.checked) {
      input.checked = !input.checked
      input.dispatchEvent(new Event('change', {bubbles:true}))
    }
    sync()
  }
  input.addEventListener('pointermove', move)
  for (const type of ['pointerup','pointercancel','lostpointercapture']) input.addEventListener(type, release)
  input.closest('dialog').addEventListener('close', release)
  input.addEventListener('click', e => {
    if (swiped && e.detail) e.preventDefault()
    swiped = false
  })
  input.addEventListener('change', sync)
  input.addEventListener('sync', sync)
  b.paint()
}
