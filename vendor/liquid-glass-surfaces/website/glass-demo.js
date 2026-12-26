import { createLiquidTabs } from '../src/glass/index.js?v=2'
import { pageBackdrop } from './page.js?v=3'

const english = ['Home', 'Apps', 'Updates', 'GitHub']
const russian = ['Главная', 'Приложения', 'Обновления', 'GitHub']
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
  "M7.49933 0.25C3.49635 0.25 0.25 3.49593 0.25 7.50024C0.25 10.703 2.32715 13.4206 5.2081 14.3797C5.57084 14.446 5.70302 14.2222 5.70302 14.0299C5.70302 13.8576 5.69679 13.4019 5.69323 12.797C3.67661 13.235 3.25112 11.825 3.25112 11.825C2.92132 10.9874 2.44599 10.7644 2.44599 10.7644C1.78773 10.3149 2.49584 10.3238 2.49584 10.3238C3.22353 10.375 3.60629 11.0711 3.60629 11.0711C4.25298 12.1788 5.30335 11.8588 5.71638 11.6732C5.78225 11.205 5.96962 10.8854 6.17658 10.7043C4.56675 10.5209 2.87415 9.89918 2.87415 7.12104C2.87415 6.32925 3.15677 5.68257 3.62053 5.17563C3.54576 4.99226 3.29697 4.25521 3.69174 3.25691C3.69174 3.25691 4.30015 3.06196 5.68522 3.99973C6.26337 3.83906 6.8838 3.75895 7.50022 3.75583C8.1162 3.75895 8.73619 3.83906 9.31523 3.99973C10.6994 3.06196 11.3069 3.25691 11.3069 3.25691C11.7026 4.25521 11.4538 4.99226 11.3795 5.17563C11.8441 5.68257 12.1245 6.32925 12.1245 7.12104C12.1245 9.9063 10.4292 10.5192 8.81452 10.6985C9.07444 10.9224 9.30633 11.3648 9.30633 12.0413C9.30633 13.0102 9.29742 13.7922 9.29742 14.0299C9.29742 14.2239 9.42828 14.4496 9.79591 14.3788C12.6746 13.4179 14.75 10.7025 14.75 7.50024C14.75 3.49593 11.5036 0.25 7.49933 0.25Z"
].map(path => new Path2D(path))

function drawIcon(ctx, index, size) {
  const scale = size / (index === 3 ? 15 : 24)
  ctx.scale(scale, scale)
  ctx.fill(icons[index], 'evenodd')
}

export function mountDemo(stage, panels, show) {
  const host = stage.querySelector('.glass-mount')
  const backdrop = pageBackdrop(stage)
  const detail = !panels.length
  let selected = detail ? 1 : Math.max(0, panels.findIndex(panel => !panel.hidden))
  const activate = index => {
    if (host.contains(document.activeElement)) document.activeElement.blur()
    selected = index
    if (detail) location.href = ['./','./#apps','./#updates','./#github'][index]
    else show(panels[index])
  }
  let tabs
  let size
  function mount() {
    // Scale the original whole-pixel slots, keeping a minimum 44px touch target.
    const labels = document.documentElement.lang === 'ru' ? russian : english
    const rect = host.getBoundingClientRect()
    const scale = Number(getComputedStyle(host).getPropertyValue('--bar-scale'))
    const height = Math.max(44, Math.round(rect.height / scale) * scale)
    const tabWidth = Math.floor((Math.round(rect.width / scale) - height / scale / 8) / labels.length) * scale
    const key = height + ':' + tabWidth + ':' + document.documentElement.dataset.theme + labels[0]
    if (!height || size === key) return
    size = key
    tabs?.destroy()
    host.style.setProperty('--label-size', Math.min(height * .19, (tabWidth - 6) / (labels === russian ? 6.9 : 4.6)) + 'px')
    try {
      tabs = createLiquidTabs({
        host, labels, drawIcon, backdrop, onSelect: activate,
        label: stage.parentElement.getAttribute('aria-label'), selected, height, tabWidth, resolution: Math.min(1.5, 2 / devicePixelRatio), frost: 0.65,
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
      if (detail) {
        button.id = 'tab-' + ['home','apps','updates','github'][i]
        if (i === 1) {
          // The engine captures touch events on the wrapper, not the tab button.
          const wrap = button.parentElement
          let start
          wrap.addEventListener('pointerdown', e => { start = button.contains(e.target) ? e.clientX : null })
          wrap.addEventListener('pointerup', e => {
            if (start != null && Math.abs(start - e.clientX) < 6) location.href = './#apps'
            start = null
          })
          button.addEventListener('click', () => { location.href = './#apps' })
        }
        return
      }
      button.id = 'tab-' + panels[i].id
      button.setAttribute('aria-controls', panels[i].id)
      panels[i].setAttribute('aria-labelledby', button.id)
    })
  }
  mount()
  new ResizeObserver(() => requestAnimationFrame(mount)).observe(host)
  let frame
  function refresh() {
    if (frame) return
    frame = requestAnimationFrame(() => {
      frame = 0
      tabs.refresh()
    })
  }
  // Limit expensive backdrop uploads while scrolling. Gestures retain native frames.
  let last = 0, tail
  window.addEventListener('scroll', () => {
    const now = performance.now()
    if (now - last > 66) { last = now; refresh() }
    clearTimeout(tail)
    tail = setTimeout(refresh, 90)
  }, { passive: true })
  document.addEventListener('load', event => { if (event.target.matches?.('img')) refresh() }, true)
  document.addEventListener('themechange', () => {
    mount()
    refresh()
  })
  document.addEventListener('languagechange', mount)
  document.documentElement.addEventListener('transitionend', e => { if (e.target === document.documentElement) refresh() })
  return {
    refresh,
    select(index) {
      if (selected === index) return
      tabs.select(index)
      activate(index)
    }
  }
}
