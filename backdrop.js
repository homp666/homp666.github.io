// The renderer needs pixels, not a CSS backdrop-filter. Mirror only the strip
// crossing the stage, in screen coordinates, without capturing the tab bar itself.
function paintImage(ctx, image, rect, surface) {
  ctx.save()
  const style = getComputedStyle(image)
  const { x, y, width, height } = rect
  const cover = Math.max(width / image.naturalWidth, height / image.naturalHeight)
  const w = image.naturalWidth * cover, h = image.naturalHeight * cover
  ctx.beginPath()
  ctx.roundRect(x, y, width, height, image.matches('.avatar') ? width / 2 : parseFloat(style.borderRadius))
  ctx.clip()
  ctx.filter = style.filter
  ctx.drawImage(image, x + (width - w)/2, y + (height - h)/2, w, h)
  if (image.matches('.wallpaper')) {
    ctx.filter = 'none'
    const fade = ctx.createLinearGradient(0, y, 0, y + height)
    fade.addColorStop(0, surface)
    fade.addColorStop(.27, 'transparent')
    fade.addColorStop(.74, 'transparent')
    fade.addColorStop(1, surface)
    ctx.fillStyle = fade
    ctx.fillRect(x, y, width, height)
  }
  ctx.restore()
}

const range = document.createRange()
function paintText(ctx, node, region) {
  const style = getComputedStyle(node.parentElement)
  ctx.font = [style.fontWeight, style.fontSize, style.fontFamily].join(' ')
  ctx.fillStyle = style.color
  ctx.textBaseline = 'middle'
  for (const word of node.data.matchAll(/\S+/g)) {
    range.setStart(node, word.index)
    range.setEnd(node, word.index + word[0].length)
    const r = range.getBoundingClientRect()
    if (r.bottom > region.top && r.top < region.bottom && r.width)
      ctx.fillText(word[0], r.left, r.top + r.height / 2, r.width)
  }
}

export function samplePage(ctx, region, screen) {
  const surface = getComputedStyle(document.documentElement).backgroundColor
  ctx.fillStyle = surface
  ctx.fillRect(region.x, region.y, region.width, region.height)
  const intersects = r => r.width && r.bottom > region.top && r.top < region.bottom &&
    r.right > region.left && r.left < region.right
  const art = screen.querySelector('.wallpaper')
  if (art?.naturalWidth && intersects(art.getBoundingClientRect()))
    paintImage(ctx, art, art.getBoundingClientRect(), surface)
  ctx.globalAlpha = .65
  for (const item of screen.querySelectorAll('img:not(.wallpaper),.word,.apple-button,h2,h3,p,li,a,button,span,dt,dd,time,small')) {
    const r = item.getBoundingClientRect()
    if (!intersects(r)) continue
    if (item instanceof HTMLImageElement) {
      if (item.naturalWidth) paintImage(ctx, item, r, surface)
    } else if (item.matches('.word')) {
      ctx.save()
      const m = item.getScreenCTM()
      ctx.transform(m.a, m.b, m.c, m.d, m.e, m.f)
      ctx.fillStyle = getComputedStyle(item).color
      for (const path of item.children) ctx.fill(new Path2D(path.getAttribute('d')), 'evenodd')
      ctx.restore()
    } else {
      if (item.matches('.apple-button')) {
        ctx.fillStyle = getComputedStyle(item).backgroundColor
        ctx.beginPath()
        ctx.roundRect(r.x, r.y, r.width, r.height, r.height / 2)
        ctx.fill()
      }
      for (const node of item.childNodes) {
        if (node.nodeType === Node.TEXT_NODE && node.data.trim()) paintText(ctx, node, region)
      }
    }
  }
  // Match the page's scroll-edge fade, retaining detail for refraction.
  ctx.globalAlpha = 1
  const mobile = region.top + region.height / 2 > innerHeight / 2
  const edge = ctx.createLinearGradient(0, mobile ? innerHeight : 0, 0, mobile ? region.top + region.height / 3 : region.bottom - region.height / 3)
  edge.addColorStop(0, surface)
  edge.addColorStop(1, 'transparent')
  ctx.fillStyle = edge
  ctx.fillRect(region.x, region.y, region.width, region.height)
}
