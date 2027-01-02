import { createLiquidTabs } from '../src/glass/create.js?v=141'
import { iconPaths as paths } from './icons.js?v=112'
import { renderTabs, glyph } from './page.js?v=141'

const iconPaths = paths.map(path => new Path2D(path))

// Keep the original lens texture on Home. Scrolling content is composited
// behind the glass by the browser, without recapturing the page on scroll.
function scene(element) {
  const image = document.createElement('canvas')
  const ctx = image.getContext('2d', {alpha:false})
  const wallpaper = document.querySelector('.hero .wallpaper')
  return {element, render(width, height) {
    const rect = element.getBoundingClientRect()
    const ratio = Math.min(1.5, width / rect.width, height / rect.height)
    const w = Math.ceil(rect.width * ratio), h = Math.ceil(rect.height * ratio)
    if (image.width !== w || image.height !== h) {
      image.width = w
      image.height = h
    }
    ctx.setTransform(ratio,0,0,ratio,0,0)
    ctx.fillStyle = getComputedStyle(document.documentElement).backgroundColor
    ctx.fillRect(0,0,rect.width,rect.height)
    if (!wallpaper?.naturalWidth) return image
    const box = wallpaper.getBoundingClientRect()
    if (!box.width || box.top >= rect.bottom || box.bottom <= rect.top) return image
    const scale = Math.max(box.width / wallpaper.naturalWidth,box.height / wallpaper.naturalHeight)
    const dw = wallpaper.naturalWidth * scale, dh = wallpaper.naturalHeight * scale
    ctx.drawImage(wallpaper, box.left-rect.left+(box.width-dw)/2, box.top-rect.top+(box.height-dh)/2, dw, dh)
    ctx.fillStyle = 'rgba(4,6,18,.16)'
    ctx.fillRect(0,0,rect.width,rect.height)
    return image
  }}
}

export function glassOptions(stage) {
  const mobile = matchMedia('(pointer: coarse)').matches || innerWidth <= 760
  return {
    backdrop: scene(stage), theme: 'auto', barOpacity: .58,
    accentColor: document.documentElement.dataset.theme === 'sapphire' ? '#C4B5FD' : '#5DB0FF',
    resolution: Math.min(2, (mobile ? 1.5 : 2) / devicePixelRatio)
  }
}

const routes = ['home', 'apps', 'updates', 'github']
const captions = {
  en: ['Home', 'Software', 'Updates', 'GitHub'],
  ru: ['Главная', 'Software', 'Обновления', 'GitHub']
}

export function mountDemo(stage, panels, show) {
  const host = stage.querySelector('.glass-mount')
  const calm = matchMedia('(prefers-reduced-motion: reduce)')
  const detail = panels.length === 0
  let selected = detail ? 1 : panels.findIndex(p => !p.hidden)
  let tabs, layout, pending
  function activate(i) {
    selected = i
    if (detail) location.replace(i ? './#' + routes[i] : './')
    else show(panels[i])
  }

  function init() {
    const lang = document.documentElement.lang
    const labels = captions[lang] || captions.en
    const box = host.getBoundingClientRect()
    const height = Math.min(box.height, box.width / 4.125)
    const slot = (box.width - height / 8) / labels.length
    const sapphire = document.documentElement.dataset.theme === 'sapphire'
    const key = [lang, slot, height, calm.matches, sapphire].join()
    if (layout === key || slot < 44) return
    layout = key
    tabs?.destroy()
    const measure = document.createElement('canvas').getContext('2d')
    measure.font = '600 14px ' + getComputedStyle(host).fontFamily
    const widest = Math.max(...labels.map(label => measure.measureText(label).width))
    const size = Math.min(height * 12 / 64, 14 * (slot - Math.min(10, slot * .1)) / widest)
    host.style.setProperty('--caption', size + 'px')
    if (!calm.matches) try {
      tabs = createLiquidTabs({
        host, labels: labels.map(() => ''), selected, ...glassOptions(stage), tabWidth: slot, height,
        label: host.closest('nav').getAttribute('aria-label'),
        onSelect: activate,
        drawIcon(ctx, index, iconSize) {
          // Draw captions inside the refracted texture with room for the lens magnification.
          ctx.fillText(labels[index], iconSize / 2, iconSize + size / 2 - 2, slot * .76)
          ctx.translate(0, -1)
          const unit = iconSize / (index === 3 ? 15 : 24)
          ctx.scale(unit, unit)
          ctx.fill(iconPaths[index], 'evenodd')
        }
      })
    } catch (error) {
      console.warn('Using accessible navigation without WebGL2', error)
    }
    if (calm.matches || !host.querySelector('.liquid-tabs')) {
      tabs = createLiquidTabs({
        host, labels, selected, tabWidth: slot, height, theme: 'dark',
        label: host.closest('nav').getAttribute('aria-label'), onSelect: activate,
        createRenderer: renderTabs, drawIcon: i => glyph(paths[i], i === 3 ? 15 : 24)
      })
    }
    host.querySelectorAll('[role=tab]').forEach((el,i) => {
      el.id = 'tab-' + routes[i]
      el.setAttribute('aria-label', labels[i])
      if (!detail) {
        el.setAttribute('aria-controls', panels[i].id)
        panels[i].setAttribute('aria-labelledby', el.id)
      }
      if (i === 1 && el.closest('.liquid-tabs')) {
        // The engine only emits onSelect when the selected index changes.
        let down
        el.onpointerdown = e => { down = selected === 1 && (detail || document.body.classList.contains('store')) ? e.clientX : undefined }
        el.parentElement.onpointerup = e => {
          if (Math.abs(e.clientX - down) < 6) activate(1)
          down = undefined
        }
        el.parentElement.onpointercancel = () => { down = undefined }
        el.onclick = e => { if (!e.detail && (detail || document.body.classList.contains('store'))) activate(1) }
      }
    })
  }
  function refresh() {
    if (!pending) pending = requestAnimationFrame(() => { pending = 0; tabs?.refresh() })
  }
  init()
  new ResizeObserver(() => requestAnimationFrame(init)).observe(host)
  // Only Home has a wallpaper texture. Other screens share the same surface.
  const home = document.getElementById('home')
  let onHome = home && !home.hidden
  document.addEventListener('screenchange', () => {
    if (!home || onHome === !home.hidden) return
    onHome = !home.hidden
    refresh()
  })
  document.querySelector('.hero .wallpaper')?.addEventListener('load', refresh)
  calm.addEventListener('change', init)
  document.addEventListener('languagechange', init)
  document.addEventListener('themechange', init)
  document.documentElement.addEventListener('transitionend', e => {
    if (e.target === document.documentElement) refresh()
  })
  return { refresh, select(i, notify = true) {
    if (selected === i) return
    tabs.select(i)
    if (notify) activate(i)
    else selected = i
  } }
}
