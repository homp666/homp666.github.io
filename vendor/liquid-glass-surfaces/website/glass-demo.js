import { createLiquidTabs } from '../src/glass/index.js?v=110'
import { iconPaths } from './icons.js'
import { scene } from './page.js?v=110'

const routes = ['home', 'apps', 'updates', 'github']
const captions = {
  en: ['Home', 'Apps', 'Updates', 'GitHub'],
  ru: ['Главная', 'Приложения', 'Обновления', 'GitHub']
}

export function mountDemo(stage, panels, show) {
  const host = stage.querySelector('.glass-mount')
  const backdrop = scene(stage)
  const calm = matchMedia('(prefers-reduced-motion: reduce)')
  const detail = panels.length === 0
  let selected = detail ? 1 : panels.findIndex(p => !p.hidden)
  let tabs, layout, pending
  function activate(i) {
    selected = i
    if (detail) location.assign(i ? './#' + routes[i] : './')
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
        host, labels: labels.map(() => ''), selected, backdrop, tabWidth: slot, height,
        label: host.closest('nav').getAttribute('aria-label'),
        theme: 'auto', accentColor: sapphire ? '#C4B5FD' : '#5DB0FF',
        resolution: Math.min(2, (matchMedia('(pointer: coarse)').matches || innerWidth <= 760 ? 1.75 : 2.25) / devicePixelRatio),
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
      const bar = document.createElement('div')
      bar.className = 'basic-nav'
      bar.setAttribute('role','tablist')
      bar.setAttribute('aria-label', host.closest('nav').getAttribute('aria-label'))
      for (const [i, name] of labels.entries()) {
        const item = document.createElement('button')
        item.setAttribute('role','tab')
        item.textContent = name
        item.onclick = () => { tabs.select(i); activate(i) }
        bar.append(item)
      }
      host.replaceChildren(bar)
      tabs = { refresh() {}, destroy: () => bar.remove(), select(i) {
        Array.from(bar.children, (el,n) => el.setAttribute('aria-selected', String(i === n)))
      } }
      tabs.select(selected)
    }
    host.querySelectorAll('[role=tab]').forEach((el,i) => {
      el.id = 'tab-' + routes[i]
      el.setAttribute('aria-label', labels[i])
      if (!detail) {
        el.setAttribute('aria-controls', panels[i].id)
        panels[i].setAttribute('aria-labelledby', el.id)
      } else if (i === 1 && el.closest('.liquid-tabs')) {
        // The engine only emits onSelect when the selected index changes.
        let down
        el.onpointerdown = e => { down = e.clientX }
        el.parentElement.onpointerup = e => {
          if (Math.abs(e.clientX - down) < 6) activate(1)
          down = undefined
        }
        el.parentElement.onpointercancel = () => { down = undefined }
        el.onclick = e => { if (!e.detail) activate(1) }
      }
    })
  }
  function refresh() {
    if (!pending) pending = requestAnimationFrame(() => { pending = 0; tabs?.refresh() })
  }
  init()
  new ResizeObserver(() => requestAnimationFrame(init)).observe(host)
  let timer, last = 0
  window.addEventListener('scroll', () => {
    // Updates has no images and its flat background stays identical during scrolling.
    if (!detail && selected === 2) return
    const now = performance.now()
    if (now - last > 64) { last = now; refresh() }
    clearTimeout(timer)
    timer = setTimeout(refresh, 90)
  }, {passive:true})
  document.addEventListener('load', e => { if (e.target instanceof HTMLImageElement) refresh() }, true)
  calm.addEventListener('change', init)
  document.addEventListener('languagechange', init)
  document.addEventListener('themechange', init)
  document.documentElement.addEventListener('transitionend', e => {
    if (e.target === document.documentElement) refresh()
  })
  return { refresh, select(i) {
    if (selected === i) return
    tabs.select(i)
    activate(i)
  } }
}
