// Adapted from website/glass-demo.ts for the portfolio's four screens.
import { createLiquidTabs } from '../src/glass/index.js'

// The author's demo overrides the library defaults for its light wallpaper.
const demoGlass = { accentColor: '#ffa056', frost: 0.65, resolution: 1.5 }
const nightGlass = { accentColor: '#0A84FF' }

// Home uses the demo's 24px Heroicon (MIT).
const home = new Path2D('M11.47 3.841a.75.75 0 0 1 1.06 0l8.69 8.69a.75.75 0 1 0 1.06-1.061l-8.689-8.69a2.25 2.25 0 0 0-3.182 0l-8.69 8.69a.75.75 0 1 0 1.061 1.06l8.69-8.689Z M12 5.432 l8.159 8.159c.03.03.06.058.091.086v6.198c0 1.035-.84 1.875-1.875 1.875H15a.75.75 0 0 1-.75-.75v-4.5a.75.75 0 0 0-.75-.75h-3a.75.75 0 0 0-.75.75V21a.75.75 0 0 1-.75.75H5.625a1.875 1.875 0 0 1-1.875-1.875v-6.198a2.29 2.29 0 0 0 .091-.086L12 5.432Z')
// Filled 24px symbols for the app grid and update sparkles.
const apps = new Path2D(`
  M4.75 2.25h3.85q2.5 0 2.5 2.5V8.6q0 2.5-2.5 2.5H4.75q-2.5 0-2.5-2.5V4.75q0-2.5 2.5-2.5Z
  M15.4 2.25h3.85q2.5 0 2.5 2.5V8.6q0 2.5-2.5 2.5H15.4q-2.5 0-2.5-2.5V4.75q0-2.5 2.5-2.5Z
  M4.75 12.9h3.85q2.5 0 2.5 2.5v3.85q0 2.5-2.5 2.5H4.75q-2.5 0-2.5-2.5V15.4q0-2.5 2.5-2.5Z
  M15.4 12.9h3.85q2.5 0 2.5 2.5v3.85q0 2.5-2.5 2.5H15.4q-2.5 0-2.5-2.5V15.4q0-2.5 2.5-2.5Z
`)
const updates = new Path2D(`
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
`)

export function mountTabs(stage, panels, paint, activate) {
  const image = stage.querySelector('.glass-backdrop')
  const host = stage.querySelector('.glass-mount')
  const context = image.getContext('2d', { alpha: false })
  const forcedColors = matchMedia('(forced-colors: active)')
  const labels = panels.map(panel => panel.getAttribute('aria-label'))
  const github = new Path2D(document.querySelector('.github-mark path').getAttribute('d'))
  const paths = [home, apps, updates, github]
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
