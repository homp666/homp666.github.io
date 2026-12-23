// Paint the portion of the active screen behind the demo stage in viewport coordinates.
export function pageBackdrop(element) {
  const canvas = element.querySelector('.glass-backdrop')
  const ctx = canvas.getContext('2d', { alpha: false })
  const range = document.createRange()
  return { element, render(width, height) {
    if (canvas.width !== width) canvas.width = width
    if (canvas.height !== height) canvas.height = height
    const view = element.getBoundingClientRect()
    const panel = document.querySelector('main > [role=tabpanel]:not([hidden])')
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
        const fade = ctx.createLinearGradient(0, r.top + r.height * .72, 0, r.bottom)
        fade.addColorStop(0, 'transparent')
        fade.addColorStop(1, base)
        ctx.fillStyle = fade
        ctx.fillRect(r.left, r.top, r.width, r.height)
      }
    }
    const art = panel.querySelector('.wallpaper')
    if (art) paintImage(art)
    const walker = document.createTreeWalker(panel, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT)
    while (walker.nextNode()) {
      const node = walker.currentNode
      if (node.nodeType === Node.TEXT_NODE) {
        if (!node.data.trim() || !visible(node.parentElement.getBoundingClientRect())) continue
        const style = getComputedStyle(node.parentElement)
        ctx.font = style.font
        ctx.textBaseline = 'middle'
        ctx.fillStyle = style.color
        for (const word of node.data.matchAll(/\S+/g)) {
          range.setStart(node, word.index)
          range.setEnd(node, word.index + word[0].length)
          const r = range.getBoundingClientRect()
          if (visible(r)) ctx.fillText(word[0], r.left, r.top + r.height / 2, r.width)
        }
      } else if (node.matches('img:not(.wallpaper)')) paintImage(node)
      else if (node.matches('.apple-button,svg')) {
        const r = node.getBoundingClientRect()
        if (!visible(r)) continue
        ctx.save()
        if (node.matches('svg')) {
          // Keep the oversized wordmark from washing out the tab labels.
          if (node.matches('.word')) ctx.globalAlpha = 0.22
          const box = node.viewBox.baseVal
          ctx.translate(r.left, r.top)
          ctx.scale(r.width / box.width, r.height / box.height)
          ctx.fillStyle = getComputedStyle(node).color
          for (const path of node.querySelectorAll('path')) ctx.fill(new Path2D(path.getAttribute('d')))
        } else {
          ctx.fillStyle = getComputedStyle(node).backgroundColor
          ctx.beginPath()
          ctx.roundRect(r.left, r.top, r.width, r.height, r.height / 2)
          ctx.fill()
        }
        ctx.restore()
      }
    }
    return canvas
  } }
}
