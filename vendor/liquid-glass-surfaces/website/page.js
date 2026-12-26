// Paint the portion of the active screen behind the demo stage in viewport coordinates.
export function pageBackdrop(element) {
  const canvas = element.querySelector('.glass-backdrop')
  const ctx = canvas.getContext('2d', { alpha: false })
  return { element, render(width, height) {
    if (canvas.width !== width) canvas.width = width
    if (canvas.height !== height) canvas.height = height
    const view = element.getBoundingClientRect()
    const panel = document.querySelector('main > [role=tabpanel]:not([hidden])') || document.querySelector('main')
    const base = getComputedStyle(document.documentElement).backgroundColor
    ctx.setTransform(width / view.width, 0, 0, height / view.height, 0, 0)
    ctx.translate(-view.left, -view.top)
    ctx.fillStyle = base
    ctx.fillRect(view.left, view.top, view.width, view.height)
    const visible = r => r.height && r.bottom > view.top && r.top < view.bottom &&
      r.right > view.left && r.left < view.right
    function paintImage(img) {
      const r = img.getBoundingClientRect()
      if (!img.naturalWidth || !visible(r)) return
      const k = Math.max(r.width / img.naturalWidth, r.height / img.naturalHeight)
      const w = k * img.naturalWidth, h = k * img.naturalHeight
      ctx.save()
      ctx.beginPath()
      const box = img.closest('[data-corner]')?.getBoundingClientRect() || r
      ctx.roundRect(box.left, box.top, box.width, box.height, parseFloat(getComputedStyle(img).borderRadius) || 0)
      ctx.clip()
      ctx.filter = getComputedStyle(img).filter
      ctx.drawImage(img, r.left + (r.width - w) / 2, r.top + (r.height - h) / 2, w, h)
      ctx.restore()
      if (img.matches('.wallpaper')) {
        const fade = ctx.createLinearGradient(0, r.top + r.height * .51, 0, r.bottom)
        fade.addColorStop(0, 'transparent')
        fade.addColorStop(1, base)
        ctx.fillStyle = fade
        ctx.fillRect(r.left, r.top, r.width, r.height)
      }
    }
    const art = panel.querySelector('.wallpaper')
    if (art) paintImage(art)
    // Blend only large surfaces through the lens. Drawing every word with DOM
    // ranges made scroll expensive and doubled the visible labels in WebKit.
    if (!art) {
      ctx.save()
      ctx.globalAlpha = .23
      for (const image of panel.querySelectorAll('img')) paintImage(image)
      ctx.restore()
    }
    return canvas
  } }
}
