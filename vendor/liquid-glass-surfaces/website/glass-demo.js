// Adapted from website/glass-demo.ts for the portfolio's four screens.
import { createLiquidTabs } from '../src/glass/index.js'

// The author's demo overrides the library defaults for its light wallpaper.
const demoGlass = { accentColor: '#ffa056', frost: 0.65, resolution: 1.5 }
const nightGlass = { accentColor: '#0A84FF' }

// Home and Playground use the demo's 24px Heroicons (MIT).
const home = new Path2D('M11.47 3.841a.75.75 0 0 1 1.06 0l8.69 8.69a.75.75 0 1 0 1.06-1.061l-8.689-8.69a2.25 2.25 0 0 0-3.182 0l-8.69 8.69a.75.75 0 1 0 1.061 1.06l8.69-8.689Z M12 5.432 l8.159 8.159c.03.03.06.058.091.086v6.198c0 1.035-.84 1.875-1.875 1.875H15a.75.75 0 0 1-.75-.75v-4.5a.75.75 0 0 0-.75-.75h-3a.75.75 0 0 0-.75.75V21a.75.75 0 0 1-.75.75H5.625a1.875 1.875 0 0 1-1.875-1.875v-6.198a2.29 2.29 0 0 0 .091-.086L12 5.432Z')
const playground = new Path2D('M3 6a3 3 0 0 1 3-3h2.25a3 3 0 0 1 3 3v2.25a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V6Zm9.75 0a3 3 0 0 1 3-3H18a3 3 0 0 1 3 3v2.25a3 3 0 0 1-3 3h-2.25a3 3 0 0 1-3-3V6ZM3 15.75a3 3 0 0 1 3-3h2.25a3 3 0 0 1 3 3V18a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3v-2.25Zm9.75 0a3 3 0 0 1 3-3H18a3 3 0 0 1 3 3V18a3 3 0 0 1-3 3h-2.25a3 3 0 0 1-3-3v-2.25Z')

export function mountTabs(stage, panels, paint, activate) {
  const image = stage.querySelector('.glass-backdrop')
  const host = stage.querySelector('.glass-mount')
  const context = image.getContext('2d', { alpha: false })
  const forcedColors = matchMedia('(forced-colors: active)')
  const labels = panels.map(panel => panel.getAttribute('aria-label'))
  const paths = [home, playground, ...panels.slice(2).map(panel =>
    new Path2D(panel.querySelector('svg path').getAttribute('d'))
  )]
  let active = panels.findIndex(panel => !panel.hidden)
  let tabs
  let mountedWidth, mountedHeight, mountedGlass
  let pointer
  let pending = active

  function commit(index) {
    active = pending = index
    activate(panels[index])
  }

  // The engine previews another slot on press and resolves a drag on release.
  // Commit only the final choice. Keyboard selections arrive without a pointer.
  host.addEventListener('pointerdown', event => {
    if (tabs && event.button === 0 && pointer == null) pointer = event.pointerId
  }, true)
  host.addEventListener('pointerup', event => {
    if (event.pointerId !== pointer) return
    pointer = null
    commit(pending)
  })
  function cancel() {
    if (pointer == null) return
    pointer = null
    pending = active
    tabs.select(active)
  }
  host.addEventListener('pointercancel', cancel)
  host.addEventListener('lostpointercapture', cancel)
  window.addEventListener('blur', cancel)

  function fallback(glass) {
    tabs?.destroy()
    tabs = undefined
    pointer = null
    pending = active
    const row = document.createElement('div')
    row.className = 'plain-tabs'
    row.style.setProperty('--glass-accent', glass.accentColor)
    row.setAttribute('role', 'tablist')
    labels.forEach((text, index) => {
      const button = document.createElement('button')
      button.type = 'button'
      button.textContent = text
      button.setAttribute('role', 'tab')
      button.setAttribute('aria-selected', String(active === index))
      button.onclick = () => {
        for (const item of row.children) item.setAttribute('aria-selected', String(item === button))
        commit(index)
      }
      row.append(button)
    })
    host.replaceChildren(row)
    connectPanels()
  }
  function connectPanels() {
    host.querySelectorAll('[role="tab"]').forEach((tab, index) => {
      tab.setAttribute('aria-controls', panels[index].id)
    })
  }
  function init() {
    const width = host.clientWidth
    // Upstream reserves height / 16 on each side and requires tabWidth >= height.
    const height = Math.min(host.clientHeight, width / (labels.length + 1 / 8))
    if (!width || !height) return
    const glass = document.documentElement.dataset.theme === 'light' ? demoGlass : nightGlass
    if (forcedColors.matches) return fallback(glass)
    if (tabs && width === mountedWidth && height === mountedHeight && glass === mountedGlass) return
    const tabWidth = (width - height / 8) / labels.length
    pointer = null
    pending = active
    tabs?.destroy()
    host.replaceChildren()
    try {
      tabs = createLiquidTabs({
        host, labels, height, tabWidth, selected: active,
        theme: 'dark',
        ...glass,
        drawIcon(ctx, index, size) {
          if (index === 3) {
            // The Radix GitHub mark has a 15px viewBox.
            ctx.translate(size / 16, size / 16)
            ctx.scale(size * .875 / 15, size * .875 / 15)
          } else {
            ctx.scale(size / 24, size / 24)
          }
          ctx.fill(paths[index], 'evenodd')
        },
        onSelect(index) {
          if (pointer == null) commit(index)
          else pending = index
        },
        backdrop: {
          element: stage,
          render(width, height) {
            if (image.width !== width) image.width = width
            if (image.height !== height) image.height = height
            const rect = stage.getBoundingClientRect()
            const sx = width / rect.width, sy = height / rect.height
            context.setTransform(sx, 0, 0, sy, -rect.left * sx, -rect.top * sy)
            paint(context, rect)
            return image
          },
        },
      })
      mountedWidth = width
      mountedHeight = height
      mountedGlass = glass
      connectPanels()
      host.querySelector('canvas').addEventListener('webglcontextlost', event => {
        if (host.contains(event.target)) fallback(glass)
      }, { once: true })
    } catch (error) {
      console.warn('Liquid Tabs unavailable', error)
      fallback(glass)
    }
  }
  init()
  const observer = new ResizeObserver(init)
  observer.observe(host)
  forcedColors.addEventListener('change', init)
  window.addEventListener('pagehide', event => {
    if (event.persisted) return
    observer.disconnect()
    forcedColors.removeEventListener('change', init)
    tabs?.destroy()
  })
  return { syncTheme: init, refresh() { tabs?.refresh() } }
}
