/*!
 * Optical geometry from https://github.com/kwlck/liquid-glass-web/blob/a77866771c280eb3edfc108111a01541db6634dc/src/geometry.js
 * MIT License
 *
 * Copyright (c) 2026 kwlck
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 *
 * The original code and documentation are covered by this license. The
 * photographs in assets/*.jpg are excluded and retain the Unsplash License;
 * see ASSETS.md.
 */
import { mountTabs } from './vendor/liquid-glass-surfaces/website/glass-demo.js?v=22';

(() => {
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

  /** Signed distance in CSS pixels; negative values are inside the surface. */
  function distance(x, y, width, height, radius, shape) {
    const a = width / 2;
    const b = height / 2;
    if (shape === 'ellipse') {
      if (x === 0 && y === 0) return -Math.min(a, b);
      const k0 = Math.hypot(x / a, y / b);
      const k1 = Math.hypot(x / (a * a), y / (b * b));
      return k0 * (k0 - 1) / k1;
    }
    const r = shape === 'pill' ? Math.min(a, b) : clamp(radius, 0, Math.min(a, b));
    const qx = Math.abs(x) - a + r;
    const qy = Math.abs(y) - b + r;
    return Math.min(Math.max(qx, qy), 0) + Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) - r;
  }

  /** R/G encode the sampling offset. Each channel's neutral value is 128. */
  function displacementMap(width, height, radius, shape, resolution = 1) {
    const w = Math.max(1, Math.round(width * resolution));
    const h = Math.max(1, Math.round(height * resolution));
    const pixels = new Uint8ClampedArray(w * h * 4);
    const bevel = Math.min(32, Math.min(width, height) * .16);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const px = (x + 0.5) / w * width - width / 2;
        const py = (y + 0.5) / h * height - height / 2;
        const sdf = distance(px, py, width, height, radius, shape);
        const gx = distance(px + 0.5, py, width, height, radius, shape) - distance(px - 0.5, py, width, height, radius, shape);
        const gy = distance(px, py + 0.5, width, height, radius, shape) - distance(px, py - 0.5, width, height, radius, shape);
        const length = Math.hypot(gx, gy) || 1;
        const t = clamp(-sdf / bevel, 0, 1);
        const falloff = 1 - t * t * (3 - 2 * t);
        const curvature = Math.pow(falloff, 1.65);
        const inside = sdf <= 0 ? 1 : 0;
        const index = (y * w + x) * 4;
        pixels[index] = 128 - gx / length * curvature * inside * 127;
        pixels[index + 1] = 128 - gy / length * curvature * inside * 127;
        pixels[index + 2] = 128;
        pixels[index + 3] = 255;
      }
    }
    return { width: w, height: h, pixels };
  }

  const panels = [...document.querySelectorAll('main > [role="tabpanel"]')];
  const stage = document.querySelector('.glass-stage');
  const dark = document.querySelector('#wallpaper-dark');
  const lightSource = document.querySelector('#light-source');
  const light = lightSource.content.querySelector('img');
  const tide = document.querySelector('#wallpaper-tide');
  const themes = document.querySelector('.themes');
  const themeColor = document.querySelector('meta[name="theme-color"]');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const avatar = document.querySelector('.avatar');

  const filters = document.querySelector('.filters defs');
  const template = filters.querySelector('filter');
  const native = CSS.supports('backdrop-filter', 'url(#refraction)') &&
    /Chrom(e|ium)\//.test(navigator.userAgent);
  const surfaces = new Map();
  let nextFilter = 0;
  const resizeGlass = new ResizeObserver(entries => {
    for (const {target} of entries) prepareGlass(target);
  });
  function lensTexture(w, h, radius) {
    const scale = Math.min(2, devicePixelRatio);
    const map = displacementMap(w, h, radius, 'rounded', scale);
    const data = document.createElement('canvas');
    data.width = map.width;
    data.height = map.height;
    const ctx = data.getContext('2d');
    if (!ctx) return;
    ctx.putImageData(new ImageData(map.pixels, map.width, map.height), 0, 0);
    return data.toDataURL();
  }
  function opticalFilter(w, h, radius, strength) {
    const texture = lensTexture(w, h, radius);
    if (!texture) return;
    // Fresh ids avoid stale filter caches after a resize or orientation change.
    const filter = template.cloneNode(true);
    filter.id = 'lens-' + (++nextFilter);
    const image = filter.querySelector('feImage');
    image.setAttribute('width', w);
    image.setAttribute('height', h);
    image.setAttribute('href', texture);
    const displacement = filter.querySelector('feDisplacementMap');
    displacement.setAttribute('scale', strength);
    filters.append(filter);
    return filter;
  }
  function prepareGlass(target) {
    const state = surfaces.get(target);
    const w = target.offsetWidth, h = target.offsetHeight;
    if (!w || !h || (state.w === w && state.h === h)) return;
    const radius = parseFloat(getComputedStyle(target).borderTopLeftRadius);
    const filter = opticalFilter(w, h, radius, Math.min(47, h * .59));
    if (!filter) return;
    state.layer.style.setProperty('--refraction', 'url(#'+filter.id+')');
    state.filter?.remove();
    Object.assign(state, { filter, w, h });
    state.layer.classList.add('native-map');
  }
  for (const surface of document.querySelectorAll('.crystal')) {
    const layer = document.createElement('div');
    layer.className = 'optics';
    layer.setAttribute('aria-hidden', 'true');
    surface.append(layer);
    if (native) {
      surfaces.set(surface, { layer });
      resizeGlass.observe(surface);
    }
    surface.addEventListener('pointermove', event => {
      if (reduced.matches) return;
      const box = surface.getBoundingClientRect();
      const x = clamp((event.clientX - box.left)/box.width, 0, 1);
      const y = clamp((event.clientY - box.top)/box.height, 0, 1);
      surface.style.setProperty('--light', x*100 + '%');
      surface.style.setProperty('--height', y < .5 ? '0%' : '100%');
    }, { passive: true });
  }
  const logo = document.querySelector('.word');
  const letters = [...logo.querySelectorAll('path')].map(node => new Path2D(node.getAttribute('d')));
  const overlaps = (a,b) => a.width && b.width && a.right > b.left && a.left < b.right && a.bottom > b.top && a.top < b.bottom;
  function paintLogo(ctx, box) {
    if (!overlaps(box, logo.getBoundingClientRect())) return;
    const m = logo.getScreenCTM();
    if (!m) return;
    ctx.save();
    ctx.transform(m.a, m.b, m.c, m.d, m.e, m.f);
    ctx.fillStyle = getComputedStyle(logo).color;
    for (const letter of letters) ctx.fill(letter, 'evenodd');
    ctx.restore();
  }

  // Mirror the page's wallpaper layers, including the Tide tint.
  function paintWallpaper(ctx) {
    const {left, top, width, height} = dark.getBoundingClientRect();
    const mix = light.naturalWidth ? Number(getComputedStyle(light).opacity) : 0;
    function cover(image) {
      const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight);
      const w = image.naturalWidth * scale, h = image.naturalHeight * scale;
      ctx.drawImage(image, left + (width - w) / 2, top + (height - h) / 2, w, h);
    }
    if (mix < 1 && dark.naturalWidth) {
      cover(dark);
      const tint = getComputedStyle(tide);
      if (Number(tint.opacity)) {
        ctx.save();
        ctx.globalCompositeOperation = 'color';
        ctx.globalAlpha = Number(tint.opacity);
        ctx.fillStyle = tint.backgroundColor;
        ctx.fillRect(left, top, width, height);
        ctx.restore();
      }
    }
    if (mix > 0) {
      ctx.globalAlpha = mix;
      cover(light);
      ctx.globalAlpha = 1;
    }
  }

  // Draw the visible slice of the portfolio in viewport coordinates. The tabs
  // sample this separate canvas, so they never refract their own previous frame.
  const captions = new Map(panels.map(panel => [
    panel, panel.querySelectorAll('p, h2, h3, a, span, time, li, .apps-link')
  ]));
  let visiblePanel = panels.find(panel => !panel.hidden);
  const range = document.createRange();
  function paintBackdrop(ctx, box) {
    ctx.fillStyle = getComputedStyle(document.documentElement).backgroundColor;
    ctx.fillRect(box.left, box.top, box.width, box.height);
    paintWallpaper(ctx);
    if (visiblePanel.id === 'home') paintLogo(ctx, box);
    const face = visiblePanel.id === 'github' && avatar.getBoundingClientRect();
    if (face && avatar.naturalWidth && overlaps(box, face)) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(face.left + face.width / 2, face.top + face.height / 2, face.width / 2, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(avatar, face.left, face.top, face.width, face.height);
      ctx.restore();
    }
    ctx.textBaseline = 'middle';
    for (const element of captions.get(visiblePanel)) {
      if (!overlaps(box, element.getBoundingClientRect())) continue;
      const style = getComputedStyle(element);
      ctx.font = style.fontWeight + ' ' + style.fontSize + ' ' + style.fontFamily;
      ctx.fillStyle = style.color;
      for (const node of element.childNodes) {
        if (node.nodeType !== Node.TEXT_NODE || !node.textContent.trim()) continue;
        range.selectNodeContents(node);
        const rect = range.getBoundingClientRect();
        ctx.fillText(node.textContent.trim(), rect.left, rect.top + rect.height / 2, rect.width);
      }
    }
  }

  function showPanel(panel) {
    if (!panel.hidden && !scrollY) return;
    visiblePanel.hidden = true;
    visiblePanel = panel;
    panel.hidden = false;
    if (location.hash) history.replaceState(null, '', location.pathname + location.search);
    window.scrollTo({ top: 0, behavior: 'instant' });
    queueSamples();
  }
  const tabs = mountTabs(stage, panels, paintBackdrop, showPanel);
  document.querySelector('.apps-link').addEventListener('click', () => {
    const tab = stage.querySelector('[role="tab"][aria-controls="apps"]');
    tab.click();
    tab.focus({ preventScroll: true });
  });
  // Keep the light image out of the initial download. Only the last choice
  // should take effect if the visitor switches again during decoding.
  let requestedTheme;
  themes.addEventListener('click', async event => {
    const button = event.target.closest('button');
    if (!button) return;
    const mode = button.dataset.mode;
    requestedTheme = mode;
    const root = document.documentElement;
    if (mode === root.dataset.theme) return;
    if (mode === 'light') {
      if (!light.isConnected) lightSource.replaceWith(lightSource.content);
      themes.setAttribute('aria-busy', 'true');
      try {
        await light.decode();
      } catch (error) {
        console.warn('Wallpaper unavailable', error);
        return;
      } finally {
        themes.removeAttribute('aria-busy');
      }
      if (mode !== requestedTheme || mode === root.dataset.theme) return;
    }
    root.dataset.theme = mode;
    for (const option of themes.children) {
      option.setAttribute('aria-pressed', String(option === button));
    }
    themeColor.content = getComputedStyle(root).backgroundColor;
    // Accent, frost and resolution are constructor options. Keep the selected tab.
    tabs.syncTheme();
    queueSamples();
  });
  let refreshFrame;
  function refreshGlass() {
    refreshFrame = 0;
    tabs.refresh();
    if (tide.getAnimations().length || (light.isConnected && light.getAnimations().length)) queueSamples();
  }
  function queueSamples() {
    if (!refreshFrame) refreshFrame = requestAnimationFrame(refreshGlass);
  }
  for (const event of ['scroll', 'resize']) window.addEventListener(event, queueSamples, {passive:true});
  for (const image of [dark, light, avatar]) image.addEventListener('load', queueSamples);
  light.addEventListener('transitionend', queueSamples);
  tide.addEventListener('transitionend', queueSamples);
  new ResizeObserver(queueSamples).observe(dark);
  reduced.addEventListener('change', queueSamples);
  queueSamples();
})();
