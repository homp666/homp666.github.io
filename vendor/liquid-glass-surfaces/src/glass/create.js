import { defaults } from './defaults.js'
import { GlassEngine } from './motion.js?v=110'
import { createWebglRenderer } from './renderer.js?v=141'
import { clamp } from './springs.js'

/**
 * @param {import('./index.js').LiquidTabsOptions} options
 * @returns {import('./index.js').LiquidTabs}
 */
export function createLiquidTabs({ host, labels, backdrop, selected = 0, theme = 'light',
  height = 64, tabWidth = 80, resolution = 2, frost = 1, label = 'Tabs', autoSelectSpeed = 1, contourOpacity = 0,
  accentColor, drawIcon, onSelect, nativeSwitch, barOpacity = 1, createRenderer = createWebglRenderer } = {}) {
  if (!host || !labels?.length || (createRenderer === createWebglRenderer && (!backdrop?.element || typeof backdrop.render !== 'function')))
    throw new TypeError('host, labels and a backdrop renderer are required')
  if (![height, tabWidth, resolution].every(n => Number.isFinite(n) && n > 0) || tabWidth < height)
    throw new RangeError('Dimensions and resolution must be positive; tabWidth must be at least height')
  if (!Number.isInteger(selected) || selected < 0 || selected >= labels.length)
    throw new RangeError('selected must be a valid tab index')

  if (!(Number.isFinite(autoSelectSpeed) && autoSelectSpeed > 0)) throw new RangeError('Invalid autoSelectSpeed')
  if (!(contourOpacity >= 0 && contourOpacity <= 1 && Number.isFinite(contourOpacity))) throw new RangeError('Invalid contourOpacity')
  if (!(frost >= 0 && frost <= 1 && Number.isFinite(frost))) throw new RangeError('Invalid frost')
  if (accentColor !== undefined && (typeof accentColor !== 'string' || !/^#[0-9a-f]{6}$/i.test(accentColor)))
    throw new TypeError('accentColor must be a six-digit hex color')
  if (!(barOpacity >= 0 && barOpacity <= 1 && Number.isFinite(barOpacity))) throw new RangeError('Invalid barOpacity')
  const cfg = defaults(height, tabWidth, frost)
  const pad = cfg.geometry.barPadding, pillH = cfg.geometry.innerBarHeight
  const barW = labels.length * tabWidth + 2 * pad
  const wrap = document.createElement('div')
  wrap.className = 'liquid-tabs'
  wrap.setAttribute('role', 'tablist')
  wrap.setAttribute('aria-label', label)
  wrap.style.width = `${barW}px`
  wrap.style.height = `${height}px`
  wrap.style.padding = `${pad}px`
  wrap.style.fontSize = `${cfg.label.size}px`
  const buttons = labels.map(text => {
    const button = document.createElement('button')
    button.type = 'button'
    button.setAttribute('role', 'tab')
    button.textContent = text
    wrap.append(button)
    return button
  })
  host.append(wrap)
  // The panel sits behind the original labels and spring-driven lens.
  const backing = document.createElement('div')
  backing.className = 'bar-glass'
  backing.setAttribute('aria-hidden', 'true')
  wrap.prepend(backing)
  const panel = window.LiquidGlass?.glass(backing)
  if (panel) barOpacity = 0
  let renderer, themeReady = theme !== 'auto'
  let lastIndex
  const engine = new GlassEngine(cfg, {
    tabCount: labels.length, barW, onSelect, autoSelectSpeed,
    onFrame(s) {
      renderer.frame(s)
      if (s.index === lastIndex) return
      lastIndex = s.index
      buttons.forEach((b, i) => {
        b.setAttribute('aria-selected', String(i === s.index))
        b.tabIndex = i === s.index ? 0 : -1
      })
    },
  })
  try {
    renderer = createRenderer(cfg, { wrap, buttons, backing, resolution, contourOpacity, barOpacity, accentColor, drawIcon, onBackdropTheme(value) {
      if (theme !== 'auto') return
      engine.setTheme(value)
      if (!themeReady) engine.themeMix.snap(value === 'dark' ? 1 : 0)
      themeReady = true
    } })
  }
  catch (error) { panel?.destroy(); wrap.remove(); throw error }
  const geometry = { barW, barH: height, innerBarH: pillH, pillW: tabWidth, pillH,
    pad, innerW: labels.length * tabWidth, barR: height / 2, pillR: pillH / 2 }
  let disposed = false, refreshFrame = 0
  function refresh() {
    if (disposed) return
    panel?.refresh()
    renderer.layout?.(geometry, { refreshBackdrop: true })
    engine.env.onFrame(engine.frameState())
  }
  function scheduleRefresh() {
    cancelAnimationFrame(refreshFrame)
    refreshFrame = requestAnimationFrame(refresh)
  }
  renderer.setBackdrop?.(backdrop)
  engine.themeMix.snap(theme === 'dark' ? 1 : 0)
  try {
    engine.goTo(selected, { animate: false })
    refresh()
  } catch (error) {
    panel?.destroy()
    renderer.destroy()
    wrap.remove()
    throw error
  }
  engine.run()

  const events = new AbortController()
  const listen = (el, type, fn) => el.addEventListener(type, fn, { signal: events.signal })
  // Some mobile WebViews start text selection even when pointerdown is canceled.
  wrap.addEventListener('touchstart', event => {
    if (event.cancelable) event.preventDefault()
  }, { passive: false, signal: events.signal })
  const localX = e => {
    const r = (nativeSwitch || wrap).getBoundingClientRect()
    return (e.clientX - r.left) * barW / r.width - pad - engine.frameState().barShift
  }
  // The checkbox owns clicks, focus, drag thresholds and the committed value.
  // Mirror its gesture into the same spring engine without intercepting input.
  if (nativeSwitch) {
    const sync = () => engine.goTo(Number(nativeSwitch.checked))
    let active
    listen(nativeSwitch, 'pointerdown', e => {
      if (e.button !== 0 || !e.isPrimary) return
      active = e.pointerId
      engine.dragStart(localX(e))
    })
    listen(nativeSwitch, 'pointermove', e => {
      if (e.pointerId === active) engine.dragMove(localX(e))
    })
    const finish = e => {
      if (active !== e.pointerId) return
      active = null
      engine.cancelDrag()
      sync()
    }
    for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) listen(nativeSwitch, event, finish)
    listen(nativeSwitch, 'change', sync)
  }
  let pointer = null
  listen(wrap, 'pointerdown', e => {
    if (e.button !== 0 || pointer !== null) return
    e.preventDefault()
    const x = localX(e)
    const index = clamp(Math.floor(x / tabWidth), 0, labels.length - 1)
    pointer = e.pointerId
    if (e.isTrusted) wrap.setPointerCapture(e.pointerId)
    if (index !== engine.index) engine.select(index, { holdAt: x })
    else engine.dragStart(x)
  })
  listen(wrap, 'pointermove', e => {
    if (e.pointerId === pointer) engine.dragMove(localX(e))
  })
  listen(wrap, 'pointerup', e => {
    if (e.pointerId !== pointer) return
    pointer = null
    engine.dragEnd()
    engine.releasePress()
  })
  const cancel = () => { pointer = null; engine.cancelDrag(); engine.releasePress() }
  listen(wrap, 'pointercancel', cancel)
  listen(wrap, 'lostpointercapture', cancel)
  listen(window, 'blur', cancel)
  listen(wrap, 'click', e => {
    if (e.detail !== 0) return
    const i = buttons.indexOf(e.target)
    if (i >= 0) engine.select(i)
  })
  listen(wrap, 'keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.stopPropagation()
      return
    }
    const target = { ArrowLeft: engine.index - 1, ArrowRight: engine.index + 1,
      Home: 0, End: labels.length - 1 }[e.key]
    if (target === undefined) return
    e.preventDefault()
    e.stopPropagation()
    const i = clamp(target, 0, labels.length - 1)
    engine.select(i)
    buttons[i].focus()
  })
  const observer = new ResizeObserver(scheduleRefresh)
  if (backdrop) {
    observer.observe(wrap)
    observer.observe(backdrop.element)
    listen(window, 'resize', scheduleRefresh)
    document.fonts.ready.then(() => { if (!disposed) scheduleRefresh() })
  }

  return {
    select(index, { animate = true } = {}) {
      if (!Number.isInteger(index) || index < 0 || index >= labels.length)
        throw new RangeError('Invalid tab index')
      engine.goTo(index, { animate })
    },
    setTheme(value) {
      theme = value
      if (value === 'auto') refresh()
      else { themeReady = true; engine.setTheme(value) }
    },
    refresh,
    destroy() {
      if (disposed) return
      disposed = true
      events.abort()
      observer.disconnect()
      cancelAnimationFrame(refreshFrame)
      engine.destroy()
      panel?.destroy()
      renderer.destroy()
      wrap.remove()
    },
  }
}
