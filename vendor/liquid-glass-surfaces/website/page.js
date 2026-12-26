// Adapt the demo's cover crop to the visible page and its responsive wallpaper.
export function scene(element) {
  const image = element.querySelector('.glass-backdrop')
  const context = image.getContext('2d', { alpha: false })
  return { element, render(width, height) {
    const rect = element.getBoundingClientRect()
    const ratio = Math.min(2, width / rect.width, height / rect.height)
    const w = Math.ceil(rect.width * ratio), h = Math.ceil(rect.height * ratio)
    if (image.width !== w || image.height !== h) {
      image.width = w
      image.height = h
    }
    const base = getComputedStyle(document.documentElement).backgroundColor
    context.setTransform(ratio,0,0,ratio,0,0)
    context.fillStyle = base
    context.fillRect(0,0,rect.width,rect.height)
    const panel = document.querySelector('main > [role=tabpanel]:not([hidden])') || document.querySelector('main')
    for (const art of panel.querySelectorAll('img')) {
      if (!art.naturalWidth) continue
      const box = art.getBoundingClientRect()
      if (!box.width || box.bottom <= rect.top || box.top >= rect.bottom ||
          box.left >= rect.right || box.right <= rect.left) continue
      const scale = Math.max(box.width / art.naturalWidth, box.height / art.naturalHeight)
      const dw = art.naturalWidth * scale, dh = art.naturalHeight * scale
      const x = box.left - rect.left, y = box.top - rect.top
      context.save()
      context.beginPath()
      context.roundRect(x,y,box.width,box.height,parseFloat(getComputedStyle(art).borderRadius) || 0)
      context.clip()
      context.drawImage(art,x+(box.width-dw)/2,y+(box.height-dh)/2,dw,dh)
      if (art.classList.contains('wallpaper')) {
        const mask = context.createLinearGradient(0,y,0,y+box.height)
        const rgb = document.documentElement.dataset.theme === 'midnight' ? '16,32,35' : '21,29,41'
        for (const [position,alpha] of [[.45,0],[.6,.067],[.78,.467],[.93,.867],[1,1]]) {
          mask.addColorStop(position, 'rgba(' + rgb + ',' + alpha + ')')
        }
        context.fillStyle = mask
        context.fillRect(x,y,box.width,box.height)
      }
      context.restore()
    }
    return image
  } }
}
