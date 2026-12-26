import { createLiquidTabs } from '../src/glass/index.js'
import { iconPaths } from './icons.js'
import { scene } from './page.js?v=102'

const routes = ['home', 'apps', 'updates', 'github']
const captions = {
  en: ['Home', 'Apps', 'Updates', 'GitHub'],
  ru: ['Главная', 'Приложения', 'Обновления', 'GitHub']
}

export function mountDemo(stage, panels, show) {
  const host = stage.querySelector('.glass-mount')
  const backdrop = scene(stage)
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
    const height = Math.min(parseFloat(getComputedStyle(host).height), host.getBoundingClientRect().width / 4.125)
    const slot = (host.getBoundingClientRect().width - height / 8) / labels.length
    if (layout === lang + slot || slot < 44) return
    layout = lang + slot
    tabs?.destroy()
    host.style.setProperty('--caption', Math.min(height * 12 / 64, (slot - 5) / (lang === 'ru' ? 6.85 : 5)) + 'px')
    try {
      tabs = createLiquidTabs({
        host, labels, selected, backdrop, tabWidth: slot, height,
        label: host.closest('nav').getAttribute('aria-label'),
        theme: 'auto', accentColor: '#0A84FF',
        onSelect: activate,
        drawIcon(ctx, index, size) {
          const unit = size / (index === 3 ? 15 : 24)
          ctx.scale(unit, unit)
          ctx.fill(iconPaths[index], 'evenodd')
        }
      })
    } catch (error) {
      console.warn('Using accessible navigation without WebGL2', error)
      const bar = document.createElement('div')
      bar.className = 'basic-nav'
      bar.setAttribute('role','tablist')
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
    const now = performance.now()
    if (now - last > 64) { last = now; refresh() }
    clearTimeout(timer)
    timer = setTimeout(refresh, 90)
  }, {passive:true})
  document.addEventListener('load', e => { if (e.target instanceof HTMLImageElement) refresh() }, true)
  document.addEventListener('languagechange', init)
  document.addEventListener('themechange', refresh)
  document.documentElement.addEventListener('transitionend', e => {
    if (e.target === document.documentElement) refresh()
  })
  return { refresh, select(i) {
    if (selected === i) return
    tabs.select(i)
    activate(i)
  } }
}
