// Adapted from website/glass-demo.ts for the portfolio's four screens.
import { createLiquidTabs } from '../src/glass/index.js?v=4'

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

// Radix GitHub mark, 15px viewBox (MIT).
const github = new Path2D('M7.49933 0.25C3.49635 0.25 0.25 3.49593 0.25 7.50024C0.25 10.703 2.32715 13.4206 5.2081 14.3797C5.57084 14.446 5.70302 14.2222 5.70302 14.0299C5.70302 13.8576 5.69679 13.4019 5.69323 12.797C3.67661 13.235 3.25112 11.825 3.25112 11.825C2.92132 10.9874 2.44599 10.7644 2.44599 10.7644C1.78773 10.3149 2.49584 10.3238 2.49584 10.3238C3.22353 10.375 3.60629 11.0711 3.60629 11.0711C4.25298 12.1788 5.30335 11.8588 5.71638 11.6732C5.78225 11.205 5.96962 10.8854 6.17658 10.7043C4.56675 10.5209 2.87415 9.89918 2.87415 7.12104C2.87415 6.32925 3.15677 5.68257 3.62053 5.17563C3.54576 4.99226 3.29697 4.25521 3.69174 3.25691C3.69174 3.25691 4.30015 3.06196 5.68522 3.99973C6.26337 3.83906 6.8838 3.75895 7.50022 3.75583C8.1162 3.75895 8.73619 3.83906 9.31523 3.99973C10.6994 3.06196 11.3069 3.25691 11.3069 3.25691C11.7026 4.25521 11.4538 4.99226 11.3795 5.17563C11.8441 5.68257 12.1245 6.32925 12.1245 7.12104C12.1245 9.9063 10.4292 10.5192 8.81452 10.6985C9.07444 10.9224 9.30633 11.3648 9.30633 12.0413C9.30633 13.0102 9.29742 13.7922 9.29742 14.0299C9.29742 14.2239 9.42828 14.4496 9.79591 14.3788C12.6746 13.4179 14.75 10.7025 14.75 7.50024C14.75 3.49593 11.5036 0.25 7.49933 0.25Z')

export function mountTabs(stage, panels, paint, activate) {
  const image = stage.querySelector('.glass-backdrop')
  const host = stage.querySelector('.glass-mount')
  const context = image.getContext('2d', { alpha: false })
  const forcedColors = matchMedia('(forced-colors: active)')
  let labels
  const paths = [home, apps, updates, github]
  let active = panels.findIndex(panel => !panel.hidden)
  let tabs
  let mountedWidth, mountedHeight, mountedLabels, mountedAccent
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
    row.setAttribute('aria-label', stage.closest('nav').getAttribute('aria-label'))
    labels.forEach((text, index) => {
      const button = document.createElement('button')
      button.type = 'button'
      button.textContent = text
      button.setAttribute('role', 'tab')
      button.setAttribute('aria-selected', String(active === index))
      button.tabIndex = active === index ? 0 : -1
      button.onclick = () => {
        for (const item of row.children) {
          item.setAttribute('aria-selected', String(item === button))
          item.tabIndex = item === button ? 0 : -1
        }
        commit(index)
      }
      button.onkeydown = event => {
        const last = labels.length - 1
        const next = { ArrowLeft: Math.max(0, index - 1), ArrowRight: Math.min(last, index + 1), Home: 0, End: last }[event.key]
        if (next === undefined) return
        event.preventDefault()
        row.children[next].focus({ preventScroll: true })
        row.children[next].click()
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
    labels = panels.map(panel => panel.getAttribute('aria-label'))
    // Upstream reserves height / 16 on each side and requires tabWidth >= height.
    const height = Math.min(host.clientHeight, width / (labels.length + 1 / 8))
    if (!width || !height) return
    const accentColor = getComputedStyle(document.documentElement).getPropertyValue('--link').trim() || '#E1E6ED'
    const signature = labels.join('|')
    const glass = { accentColor }
    if (forcedColors.matches) return fallback(glass)
    if (tabs && width === mountedWidth && height === mountedHeight && signature === mountedLabels) {
      if (mountedAccent !== accentColor) tabs.setAccent(accentColor)
      mountedAccent = accentColor
      return
    }
    const tabWidth = (width - height / 8) / labels.length
    pointer = null
    pending = active
    tabs?.destroy()
    host.replaceChildren()
    try {
      tabs = createLiquidTabs({
        host, labels, height, tabWidth, selected: active,
        theme: 'dark', label: stage.closest('nav').getAttribute('aria-label'),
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
      mountedLabels = signature
      mountedAccent = accentColor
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
  // Remount before paint on viewport changes, outside ResizeObserver delivery.
  window.addEventListener('resize', init, { passive: true })
  forcedColors.addEventListener('change', init)
  window.addEventListener('pagehide', event => {
    if (event.persisted) return
    window.removeEventListener('resize', init)
    forcedColors.removeEventListener('change', init)
    tabs?.destroy()
  })
  return { syncTheme: init, refresh() { tabs?.refresh() } }
}
