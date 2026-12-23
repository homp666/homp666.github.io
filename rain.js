// Refract a small, cached copy of the current wallpaper inside each drop.
export function setupRain(reduced) {
  const root = document.documentElement
  const canvas = document.querySelector('.rain')
  const image = document.querySelector('.wallpaper')
  const hero = image.parentElement
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const scene = document.createElement('canvas')
  const backdrop = scene.getContext('2d')
  let visible = false, frame, last, drops, width, height

  const bead = new Path2D()
  bead.moveTo(0, -1)
  bead.bezierCurveTo(.88, -1, 1.38, .95, 0, 1)
  bead.bezierCurveTo(-1.38, .95, -.88, -1, 0, -1)
  const rim = ctx.createRadialGradient(0, -.08, .15, 0, 0, 1)
  rim.addColorStop(0, '#ffffff08')
  rim.addColorStop(.75, '#03092044')
  rim.addColorStop(.92, '#00051c99')
  rim.addColorStop(1, '#dceeff77')

  function seed(initial) {
    const r = 1 + Math.pow(Math.random(), 4) * 10
    return {
      x: Math.random() * width, y: initial ? Math.random() * height : -r,
      r, speed: 0, phase: Math.random() * 6, life: 3 + Math.random() * 15
    }
  }
  function paint({ x, y, r, speed }) {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(r, r + speed * .045)
    ctx.clip(bead)
    ctx.save()
    ctx.rotate(Math.PI)
    const radius = r * 4
    ctx.drawImage(scene, x - radius, y - radius, radius * 2, radius * 2, -1, -1, 2, 2)
    ctx.restore()
    ctx.fillStyle = rim
    ctx.fillRect(-1, -1, 2, 2)
    ctx.fillStyle = '#ffffffaa'
    ctx.beginPath()
    ctx.ellipse(-.27, -.57, .21, .08, -.63, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }
  function render(now) {
    if (!reduced.matches) frame = requestAnimationFrame(render)
    if (last && now - last < 40) return
    const dt = last ? Math.min(.08, (now - last) / 1000) : 0
    last = now
    ctx.clearRect(0, 0, width, height)
    for (const d of drops) {
      d.life -= dt
      const target = Math.max(0, d.r - 5) ** 2 * (3 + 2 * Math.sin(d.phase + now * .003))
      d.speed += (target - d.speed) * dt * 4
      d.y += d.speed * dt
      d.x += Math.sin(d.y * .04 + d.phase) * d.speed * dt * .09
      if (d.y > height + 20 || d.life < 0) Object.assign(d, seed(d.r < 6))
      ctx.globalAlpha = Math.min(1, d.r / 4, d.life)
      paint(d)
    }
  }
  function sync() {
    cancelAnimationFrame(frame)
    canvas.hidden = true
    if (!visible || document.hidden || root.dataset.weather !== 'rain' ||
        !image.complete || !image.naturalWidth || !hero.offsetWidth) return
    const scale = Math.min(1, 1440 / hero.clientWidth, 1100 / hero.clientHeight)
    width = canvas.width = scene.width = Math.round(hero.clientWidth * scale)
    height = canvas.height = scene.height = Math.round(hero.clientHeight * scale)
    const cover = Math.max(width / image.naturalWidth, height / image.naturalHeight)
    const w = image.naturalWidth * cover, h = image.naturalHeight * cover
    backdrop.drawImage(image, (width - w) / 2, (height - h) / 2, w, h)
    drops = Array.from({ length: Math.round(width * height / 3500) + 32 }, () => seed(true))
    canvas.hidden = false
    last = 0
    render(performance.now())
  }
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync() }).observe(hero)
  new ResizeObserver(sync).observe(hero)
  new MutationObserver(sync).observe(root, { attributes: true, attributeFilter: ['data-weather'] })
  document.addEventListener('visibilitychange', sync)
  image.addEventListener('load', sync)
  reduced.addEventListener('change', sync)
}
