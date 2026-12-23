import { createLiquidTabs } from '../src/glass/index.js'
import { pageBackdrop } from './page.js?v=2'

const labels = ['Home', 'Apps', 'Updates', 'GitHub']
const icons = [
  'M11.47 3.841a.75.75 0 0 1 1.06 0l8.69 8.69a.75.75 0 1 0 1.06-1.061l-8.689-8.69a2.25 2.25 0 0 0-3.182 0l-8.69 8.69a.75.75 0 1 0 1.061 1.06l8.69-8.689Z M12 5.432 l8.159 8.159c.03.03.06.058.091.086v6.198c0 1.035-.84 1.875-1.875 1.875H15a.75.75 0 0 1-.75-.75v-4.5a.75.75 0 0 0-.75-.75h-3a.75.75 0 0 0-.75.75V21a.75.75 0 0 1-.75.75H5.625a1.875 1.875 0 0 1-1.875-1.875v-6.198a2.29 2.29 0 0 0 .091-.086L12 5.432Z',
  'M3 6a3 3 0 0 1 3-3h2.25a3 3 0 0 1 3 3v2.25a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V6Zm9.75 0a3 3 0 0 1 3-3H18a3 3 0 0 1 3 3v2.25a3 3 0 0 1-3 3h-2.25a3 3 0 0 1-3-3V6ZM3 15.75a3 3 0 0 1 3-3h2.25a3 3 0 0 1 3 3V18a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3v-2.25Zm9.75 0a3 3 0 0 1 3-3H18a3 3 0 0 1 3 3V18a3 3 0 0 1-3 3h-2.25a3 3 0 0 1-3-3v-2.25Z',
  `
  M9.6 5.8 Q10.25 5.8 10.44 6.65 C11.5 11.37 12.23 12.1 16.95 13.16
  Q18.55 14 16.95 14.84 C12.23 15.9 11.5 16.63 10.44 21.35
  Q9.6 23.05 8.76 21.35 C7.7 16.63 6.97 15.9 2.25 14.84
  Q.65 14 2.25 13.16 C6.97 12.1 7.7 11.37 8.76 6.65 Q8.95 5.8 9.6 5.8Z
  M17.9 1.65 C18.53 4.5 19.02 4.97 21.85 5.6 Q22.9 6.1 21.85 6.6
  C19.02 7.23 18.53 7.7 17.9 10.55 Q17.4 11.6 16.9 10.55
  C16.27 7.7 15.78 7.23 12.95 6.6 Q11.9 6.1 12.95 5.6
  C15.78 4.97 16.27 4.5 16.9 1.65 Q17.4 .6 17.9 1.65Z
  M19.8 15.6 Q20.3 18 22.6 18.4 Q23.4 18.8 22.6 19.2
  Q20.3 19.6 19.8 22 Q19.4 22.8 19 22 Q18.5 19.6 16.2 19.2
  Q15.4 18.8 16.2 18.4 Q18.5 18 19 15.6 Q19.4 14.8 19.8 15.6Z
`,
  document.querySelector('.profile-links a svg path').getAttribute('d')
].map(path => new Path2D(path))

function drawIcon(ctx, index, size) {
  const scale = size / (index === 3 ? 15 : 24)
  ctx.scale(scale, scale)
  ctx.fill(icons[index], 'evenodd')
}

export function mountDemo(stage, panels, show) {
  const host = stage.querySelector('.glass-mount')
  const backdrop = pageBackdrop(stage)
  let selected = 0
  const activate = index => {
    if (host.contains(document.activeElement)) document.activeElement.blur()
    selected = index
    show(panels[index])
  }
  let tabs
  let size
  function mount() {
    // Scale the original whole-pixel slots, keeping a minimum 44px touch target.
    const rect = host.getBoundingClientRect()
    const scale = Number(getComputedStyle(host).getPropertyValue('--bar-scale'))
    const height = Math.max(44, Math.round(rect.height / scale) * scale)
    const tabWidth = Math.floor((Math.round(rect.width / scale) - height / scale / 8) / labels.length) * scale
    const key = height + ':' + tabWidth + ':' + document.documentElement.dataset.theme
    if (!height || size === key) return
    size = key
    tabs?.destroy()
    try {
      tabs = createLiquidTabs({
        host, labels, drawIcon, backdrop, onSelect: activate,
        selected, height, tabWidth, resolution: 1.5, frost: 0.65,
        theme: 'dark', accentColor: document.documentElement.dataset.theme === 'midnight' ? '#9BE4C7' : '#A5D1FF'
      })
    } catch (error) {
      console.warn('Liquid Tabs requires WebGL2', error)
      const list = document.createElement('div')
      list.className = 'plain-tabs'
      list.setAttribute('role', 'tablist')
      function select(index) {
        Array.from(list.children).forEach((button, i) => button.setAttribute('aria-selected', i === index))
      }
      labels.forEach((label, index) => {
        const button = document.createElement('button')
        button.setAttribute('role', 'tab')
        button.textContent = label
        button.onclick = () => { select(index); activate(index) }
        list.append(button)
      })
      host.replaceChildren(list)
      select(selected)
      tabs = { select, refresh() {}, destroy: () => list.remove() }
    }
    host.querySelectorAll('[role=tab]').forEach((button, i) => {
      button.id = 'tab-' + panels[i].id
      button.setAttribute('aria-controls', panels[i].id)
      panels[i].setAttribute('aria-labelledby', button.id)
    })
  }
  mount()
  new ResizeObserver(mount).observe(host)
  let frame
  function refresh() {
    if (frame) return
    frame = requestAnimationFrame(() => {
      frame = 0
      tabs.refresh()
    })
  }
  window.addEventListener('scroll', refresh, { passive: true })
  document.addEventListener('load', refresh, true)
  document.addEventListener('themechange', () => {
    mount()
    refresh()
  })
  document.addEventListener('languagechange', refresh)
  document.documentElement.addEventListener('transitionend', refresh)
  return {
    refresh,
    select(index) {
      if (selected === index) return
      tabs.select(index)
      activate(index)
    }
  }
}
