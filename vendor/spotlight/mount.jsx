// Bundle on demand with esbuild (ESM, minified, production), see LICENSES.txt.
import React from 'react'
import { createRoot } from 'react-dom/client'
import LiquidGlass from 'liquid-glass-react'

export function mount(host, kind = 'search') {
  const root = createRoot(host)
  const search = kind === 'search'
  const footer = kind === 'footer'
  const fixed = search ? undefined : {x:0, y:0}
  const pointer = {current: host.closest('dialog')}
  const draw = () => {
    const width = host.clientWidth
    const height = host.clientHeight
    if (!width || !height) return
    const optics = footer
      ? {cornerRadius:100, displacementScale:64, blurAmount:.1, saturation:130}
      : {cornerRadius:search ? 26 : height/2, displacementScale:search ? 70 : 17,
         blurAmount:search ? .09 : .025, saturation:148}
    root.render(<LiquidGlass key={width + '/' + height}
      style={{position:'absolute', top:'50%', left:'50%', width, height}}
      {...optics}
      globalMousePos={fixed} mouseOffset={fixed}
      elasticity={0} aberrationIntensity={2}
      padding="0" mouseContainer={pointer}>
      <div style={{width, height}}/>
    </LiquidGlass>)
  }
  const observer = new ResizeObserver(draw)
  observer.observe(host)
  return () => { observer.disconnect(); root.unmount() }
}
