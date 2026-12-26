// Bundle on demand with esbuild (ESM, minified, production), see LICENSES.txt.
import React from 'react'
import { createRoot } from 'react-dom/client'
import LiquidGlass from 'liquid-glass-react'

export function mount(host) {
  const root = createRoot(host)
  const panel = host.closest('dialog')
  const draw = () => {
    const width = host.clientWidth
    const height = host.clientHeight
    root.render(<LiquidGlass key={width + '/' + height}
      style={{position:'absolute', top:'50%', left:'50%', width, height}}
      cornerRadius={26} displacementScale={42} blurAmount={.42}
      elasticity={0} saturation={148} aberrationIntensity={1.4}
      padding="0" mouseContainer={{ current: panel }}>
      <div style={{width, height}}/>
    </LiquidGlass>)
  }
  const observer = new ResizeObserver(draw)
  observer.observe(host)
  return () => { observer.disconnect(); root.unmount() }
}
