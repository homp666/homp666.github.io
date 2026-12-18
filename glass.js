// Adapted from the shader displacement map and SVG filter in rdev/liquid-glass-react.
// https://github.com/rdev/liquid-glass-react (MIT, see vendor/liquid-glass-react/LICENSE).
// Generate one map per size, in CSS pixels at half resolution. Only the rim bends.
function displacementMap(width, height, radius) {
  const canvas = document.createElement('canvas');
  const w = canvas.width = Math.ceil(width / 2);
  const h = canvas.height = Math.ceil(height / 2);
  const ctx = canvas.getContext('2d');
  const pixels = ctx.createImageData(w, h);
  const r = radius / 2;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = x + .5 - w / 2, dy = y + .5 - h / 2;
      const qx = Math.abs(dx) - w / 2 + r, qy = Math.abs(dy) - h / 2 + r;
      const nx = Math.max(0, qx), ny = Math.max(0, qy);
      const length = Math.hypot(nx, ny);
      const distance = Math.min(Math.max(qx, qy), 0) + length - r;
      const t = Math.max(0, Math.min(1, 1 + distance / 10));
      const bend = 127 * t * t * (3 - 2 * t);
      const i = (y * w + x) * 4;
      pixels.data[i] = 128 - bend * Math.sign(dx) * (length ? nx / length : 0);
      pixels.data[i + 1] = 128 - bend * Math.sign(dy) * (length ? ny / length : 0);
      pixels.data[i + 3] = 255;
    }
  }
  ctx.putImageData(pixels, 0, 0);
  return canvas.toDataURL();
}

export function mountGlass(surface) {
  const id = surface.id + '-lens';
  document.body.insertAdjacentHTML('beforeend', `<svg width="0" height="0" aria-hidden="true" style="position:absolute;inset:0;width:0;pointer-events:none">
    <defs>
      <filter id="${id}" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
        <feImage x="0" y="0" width="100%" height="100%" preserveAspectRatio="none" result="map"/>
        <feDisplacementMap in="SourceGraphic" in2="map" xChannelSelector="R" yChannelSelector="G" scale="40"/>
      </filter>
    </defs>
  </svg>`);
  const map = document.getElementById(id).querySelector('feImage');
  const simple = matchMedia('(prefers-contrast: more)');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  let size;
  function refresh() {
    const w = surface.offsetWidth, h = surface.offsetHeight;
    if (!w || !h || simple.matches || size === w + ':' + h) return;
    size = w + ':' + h;
    map.setAttribute('href', displacementMap(w, h, parseFloat(getComputedStyle(surface).borderTopLeftRadius)));
    surface.style.setProperty('--lens', 'url(#' + id + ')');
  }
  new ResizeObserver(refresh).observe(surface);
  simple.addEventListener('change', refresh);
  surface.addEventListener('pointermove', event => {
    if (still.matches || simple.matches || event.pointerType !== 'mouse') return;
    const rect = surface.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width;
    surface.style.setProperty('--light', Math.round(x * 100) + '%');
  });
}
