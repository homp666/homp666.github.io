// The browser composites the live DOM behind these surfaces, including text.
// Only the interaction spring runs during a drag. Static glass ignores mousemove.
let module
export function attachGlass(parent, kind) {
  const layer = document.createElement('div')
  layer.className = 'live-glass'
  layer.setAttribute('aria-hidden', 'true')
  parent.prepend(layer)
  let unmount
  if (!matchMedia('(forced-colors: active), (prefers-contrast: more)').matches) {
    module ??= import('../../spotlight/glass.js?v=128')
    module.then(({mount}) => {
      if (layer.isConnected) unmount = mount(layer, kind)
    }).catch(() => {}) // Native backdrop blur remains available without React.
  }
  return () => {
    unmount?.()
    layer.remove()
  }
}

// Retain the tab engine's physics, touch capture and keyboard handling. Render
// labels in the DOM so scrolling never needs a page capture or texture upload.
export function renderTabs(cfg, {wrap, buttons, drawIcon}) {
  const {barPadding, tabWidth, innerBarHeight} = cfg.geometry
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const lens = document.createElement('div')
  lens.className = 'tracking-lens'
  lens.setAttribute('aria-hidden', 'true')
  lens.style.cssText = 'left:'+barPadding+'px;top:'+barPadding+'px;width:'+tabWidth+'px;height:'+innerBarHeight+'px'
  wrap.append(lens)
  const release = attachGlass(lens, 'lens')
  buttons.forEach((button, i) => {
    const caption = button.textContent
    button.replaceChildren(drawIcon(i))
    if (caption) {
      const text = document.createElement('span')
      text.textContent = caption
      button.append(text)
    }
  })
  return {
    frame({xCenter,barShift,press,sx,sy,index}) {
      if (reduced.matches) {
        lens.style.transform = 'translateX('+(index * tabWidth)+'px)'
        lens.style.setProperty('--press',0)
        return
      }
      const x = xCenter - tabWidth/2 + barShift
      lens.style.transform = 'translate3d('+x+'px,0,0) scale('+(1+(sx-1)*.66)+','+(1+(sy-1)*.66)+')'
      lens.style.setProperty('--press',press)
    },
    destroy: release
  }
}

export function glyph(path, size = 24) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg','svg')
  svg.setAttribute('viewBox','0 0 '+size+' '+size)
  svg.setAttribute('aria-hidden','true')
  const shape = document.createElementNS(svg.namespaceURI,'path')
  shape.setAttribute('d',path)
  shape.setAttribute('fill-rule','evenodd')
  svg.append(shape)
  return svg
}
