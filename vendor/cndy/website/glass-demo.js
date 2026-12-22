// Adapted from CNDY1390's website/glass-demo.ts. Sample the page instead of demo art.
import { createLiquidTabs } from '../src/glass/index.js'
import { icons } from './icons.js'

export function mountDemo(stage, panels, render, open) {
  const host = stage.querySelector('.glass-mount')
  const image = stage.querySelector('.glass-backdrop')
  const ctx = image.getContext('2d', { alpha: false })
  const forced = matchMedia('(forced-colors: active)')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let selected = panels.findIndex(panel => !panel.hidden)
  let tabs, signature, frame, pending, pointer

  function commit(index) {
    selected = index
    open(panels[index])
  }

  // Upstream previews on press. Resolve a swipe once, at the final slot.
  host.addEventListener('pointerdown', e => {
    if (!e.target.closest('.liquid-tabs') || pointer != null || e.button !== 0) return
    pointer = e.pointerId
    pending = selected
  }, true)
  host.addEventListener('pointerup', e => {
    if (e.pointerId !== pointer) return
    pointer = null
    commit(pending)
  })
  function cancel() {
    if (pointer == null) return
    pointer = null
    tabs?.select(selected)
  }
  host.addEventListener('pointercancel', cancel)
  host.addEventListener('lostpointercapture', cancel)
  window.addEventListener('blur', cancel)

  const backdrop = {
    element: stage,
    render(width, height) {
      if (image.width !== width) image.width = width
      if (image.height !== height) image.height = height
      const area = stage.getBoundingClientRect()
      ctx.save()
      ctx.scale(width / area.width, height / area.height)
      ctx.translate(-area.left, -area.top)
      render(ctx, area, panels[selected])
      ctx.restore()
      return image
    }
  }

  function drawIcon(ctx, index, size) {
    if (index === 3) {
      ctx.translate(size / 16, size / 16)
      ctx.scale(size * .875 / 15, size * .875 / 15)
    } else ctx.scale(size / 24, size / 24)
    ctx.fill(icons[index], 'evenodd')
  }

  function fallback(labels, label) {
    const row = document.createElement('div')
    row.className = 'basic-tabs'
    row.setAttribute('role', 'tablist')
    row.setAttribute('aria-label', label)
    function highlight(index) {
      for (const [i, button] of [...row.children].entries()) {
        button.setAttribute('aria-selected', String(i === index))
        button.tabIndex = i === index ? 0 : -1
        const canvas = button.querySelector('canvas')
        const pen = canvas.getContext('2d')
        pen.clearRect(0, 0, 48, 48)
        pen.save()
        pen.fillStyle = getComputedStyle(button).color
        drawIcon(pen, i, 48)
        pen.restore()
      }
    }
    labels.forEach((text, i) => {
      const button = document.createElement('button')
      button.setAttribute('role', 'tab')
      const symbol = document.createElement('canvas')
      symbol.width = symbol.height = 48
      symbol.setAttribute('aria-hidden', 'true')
      button.append(symbol, text)
      button.onclick = () => { highlight(i); commit(i) }
      row.append(button)
    })
    row.onkeydown = e => {
      const index = { ArrowLeft: selected - 1, ArrowRight: selected + 1, Home: 0, End: labels.length - 1 }[e.key]
      if (index == null) return
      e.preventDefault()
      const next = row.children[Math.max(0, Math.min(index, labels.length - 1))]
      next.click()
      next.focus()
    }
    let start
    row.onpointerdown = e => { start = e.clientX }
    row.onpointercancel = () => { start = null }
    row.onpointerup = e => {
      if (start != null && Math.abs(e.clientX - start) > 12) {
        const box = row.getBoundingClientRect()
        const index = Math.floor((e.clientX - box.x) * labels.length / box.width)
        row.children[Math.max(0, Math.min(index, labels.length - 1))].click()
      }
      start = null
    }
    host.replaceChildren(row)
    highlight(selected)
    return { select: highlight, refresh() {}, destroy() { row.remove() } }
  }

  function init() {
    const labels = panels.map(el => el.getAttribute('aria-label'))
    const label = stage.parentElement.getAttribute('aria-label')
    const height = Math.min(host.clientHeight, Math.floor(host.clientWidth / (labels.length + 1/8)))
    const tabWidth = Math.floor((host.clientWidth - height / 8) / labels.length)
    if (height < 1) return
    const accentColor = getComputedStyle(host).getPropertyValue('--tab-accent').trim()
    const theme = document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'
    const resolution = Math.min(1.5, 3 / devicePixelRatio)
    const key = [height, tabWidth, labels, theme, accentColor, resolution, forced.matches, reduced.matches].join('|')
    if (key === signature) return
    signature = key
    pointer = null
    tabs?.destroy()
    tabs = null
    if (!forced.matches && !reduced.matches) {
      try {
        tabs = createLiquidTabs({
          host, labels, label, selected, tabWidth, height, theme, resolution, backdrop,
          accentColor,
          frost: theme === 'light' ? .85 : .18,
          contourOpacity: theme === 'light' ? .28 : .16,
          drawIcon,
          onSelect(index) {
            if (pointer == null) commit(index)
            else pending = index
          }
        })
      } catch (error) { console.warn('WebGL tabs unavailable', error) }
    }
    if (!tabs) tabs = fallback(labels, label)
    function connect() {
      host.querySelectorAll('[role="tab"]').forEach((button, i) => button.setAttribute('aria-controls', panels[i].id))
    }
    connect()
    host.querySelector('canvas')?.addEventListener('webglcontextlost', event => {
      if (!host.contains(event.target)) return
      pointer = null
      tabs.destroy()
      tabs = fallback(labels, label)
      connect()
    }, { once: true })
  }
  function refresh() {
    if (frame) return
    frame = requestAnimationFrame(() => {
      frame = 0
      init()
      tabs?.refresh()
    })
  }
  init()
  new ResizeObserver(refresh).observe(host)
  for (const type of ['resize', 'scroll']) window.addEventListener(type, refresh, { passive: true })
  document.addEventListener('themechange', refresh)
  document.addEventListener('load', e => { if (e.target instanceof HTMLImageElement) refresh() }, true)
  document.addEventListener('transitionend', e => { if (e.target === document.documentElement) refresh() })
  reduced.addEventListener('change', refresh)
  forced.addEventListener('change', refresh)
  window.addEventListener('pagehide', e => { if (!e.persisted) tabs?.destroy() })
  return {
    refresh,
    select(index) {
      tabs.select(index, { animate: !reduced.matches })
      commit(index)
    }
  }
}
