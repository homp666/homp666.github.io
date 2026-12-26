import { createLiquidTabs } from '../src/glass/index.js?v=112'
import { iconPaths } from './icons.js?v=112'
import { attachGlass, renderTabs, glyph } from './page.js?v=112'

const routes = ['home', 'apps', 'updates', 'github']
const captions = {
  en: ['Home', 'Apps', 'Updates', 'GitHub'],
  ru: ['Главная', 'Приложения', 'Обновления', 'GitHub']
}

export function mountDemo(stage, panels, show) {
  const host = stage.querySelector('.glass-mount')
  attachGlass(host, 'navigation')
  const footer = document.querySelector('.credits')
  if (footer) attachGlass(footer, 'footer')
  const detail = panels.length === 0
  let selected = detail ? 1 : panels.findIndex(p => !p.hidden)
  let tabs, layout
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
    const key = [lang, slot, height].join()
    if (layout === key || slot < 44) return
    layout = key
    tabs?.destroy()
    const measure = document.createElement('canvas').getContext('2d')
    measure.font = '600 14px ' + getComputedStyle(host).fontFamily
    const widest = Math.max(...labels.map(label => measure.measureText(label).width))
    const size = Math.min(height * .19, 14 * (slot - 7) / widest)
    host.style.setProperty('--caption', size + 'px')
    tabs = createLiquidTabs({
      host, labels, selected, tabWidth: slot, height, theme: 'dark',
      label: host.closest('nav').getAttribute('aria-label'), onSelect: activate,
      createRenderer: renderTabs, drawIcon: i => glyph(iconPaths[i], i === 3 ? 15 : 24)
    })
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
  init()
  new ResizeObserver(init).observe(host)
  document.addEventListener('languagechange', init)
  return { select(i) {
    if (selected === i) return
    tabs.select(i)
    activate(i)
  } }
}
