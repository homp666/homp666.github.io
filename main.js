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
import { mountTabs } from './vendor/liquid-glass-surfaces/website/glass-demo.js?v=19';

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

  const intro = document.querySelector('.intro');
  const number = intro.querySelector('span');
  const track = intro.querySelector('.track');
  const sky = intro.querySelector('.starfield');
  let drawStars;
  const panels = [...document.querySelectorAll('main > [role="tabpanel"]')];
  const replay = document.querySelector('#replay');
  const stage = document.querySelector('.glass-stage');
  const dark = document.querySelector('#wallpaper-dark');
  const light = document.querySelector('#wallpaper-light');
  const toggle = document.querySelector('.theme-toggle');
  const themeColor = document.querySelector('meta[name="theme-color"]');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const ease = 'cubic-bezier(.16, 1, .3, 1)';
  const animations = [];
  let frame;

  function stop() {
    cancelAnimationFrame(frame);
    animations.splice(0).forEach(animation => animation.cancel());
    intro.removeAttribute('data-covering');
    intro.hidden = true;
    intro.style.opacity = '';
    if (!replay.hidden) queueSamples();
  }

  function play(element, from, duration, delay = 0, to = { transform: 'none', opacity: 1 }) {
    const animation = element.animate([from, to], { duration, delay, easing: ease, fill: 'both' });
    animations.push(animation);
    return animation;
  }

  function start(requested = false) {
    stop();
    if ((!requested && reduced.matches) || typeof createStarScene !== 'function') return;
    intro.hidden = false;
    intro.setAttribute('data-covering', '');
    let previous, t = 0, opening = false;
    const zero = document.querySelector('.zero');
    const target = {x:0, y:0};
    function locateZero() {
      if (requested) return;
      const rect = zero.getBoundingClientRect();
      const unit = Math.min(innerWidth,innerHeight);
      target.x = (2*rect.left + rect.width - innerWidth)/unit;
      target.y = (innerHeight - 2*rect.top - rect.height)/unit;
    }
    function count() {
      const now = performance.now();
      const dt = previous == null ? 0 : (now - previous) / 1000;
      previous = now;
      t += opening ? dt : Math.min(.1, dt);
      const progress = Math.min(t/4.12, 1);
      number.textContent = String(Math.floor(progress*100)).padStart(2,'0');
      track.style.transform = 'scaleX(' + progress + ')';
      if (!opening && t >= 4.02) {
        opening = true;
        locateZero();
        reveal(requested);
      }
      if (t >= 4.98) {
        intro.hidden = true;
        if (requested) stop();
        return;
      }
      if (opening) {
        const fade = clamp((t-4.1)/.88, 0, 1);
        intro.style.opacity = 1 - fade*fade*(3-2*fade);
      }
      drawStars(t, target);
      if (requested) tabs.refresh();
      frame = requestAnimationFrame(count);
    }
    number.textContent = '00';
    track.style.transform = 'scaleX(0)';
    try {
      drawStars ??= createStarScene(sky);
      if (!drawStars) return stop();
      drawStars(0, target);
      play(sky, {opacity: 0}, 690, 0, {opacity: 1});
      frame = requestAnimationFrame(count);
    } catch (error) {
      console.warn('Star intro unavailable', error);
      stop();
    }
  }

  function reveal(requested) {
    intro.removeAttribute('data-covering');
    play(number, { opacity: 1 }, 340, 175, { opacity: 0 });
    play(track, { opacity: 1 }, 340, 175, { opacity: 0 });
    if (requested) return;
    document.querySelectorAll('.letter').forEach((letter, i) => {
      play(letter, { transform: 'translateY(110%) skewY(9deg)' }, 980, 200 + i * 65);
    });
    const spin = play(document.querySelector('.zero'), {
      transform: 'perspective(850px) rotateY(-91deg) rotate(-28deg) scale(.32)',
      opacity: 0
    }, 1120, 375);
    document.querySelectorAll('.roles li').forEach((role, i) => {
      play(role, { transform: 'translateY(100%)', opacity: 0 }, 680, 600 + 55 * i);
    });
    play(stage, { opacity: 0 }, 815, 610, { opacity: 1 });
    play(document.querySelector('.actions'), { transform: 'translateY(60%)', opacity: 0 }, 690, 690);
    play(document.querySelector('.wave'), { opacity: 0 }, 670, 700);
    spin.onfinish = stop;
  }

  reduced.addEventListener('change', () => { if (reduced.matches) stop(); });
  replay.querySelector('button').addEventListener('click', () => start(true));
  intro.addEventListener('click', stop);
  window.addEventListener('keydown', event => {
    if (['Escape', 'Tab'].includes(event.key)) stop();
  });
  window.addEventListener('scroll', () => {
    if (scrollY > 0 && !intro.hidden) stop();
  }, { passive: true });

  const pointer = document.querySelector('.pointer');
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  // Use a native backdrop where supported. For other engines, feed the same
  // displacement filter a small live crop of the vectors and WebGL surfaces.
  const loupe = document.querySelector('.loupe');
  const word = document.querySelector('h1');
  const svgNS = 'http://www.w3.org/2000/svg';
  const filters = document.querySelector('.filters defs');
  const template = filters.querySelector('filter');
  const native = CSS.supports('backdrop-filter', 'url(#refraction)') &&
    /Chrom(e|ium)\//.test(navigator.userAgent);
  const surfaces = new Map();
  let nextFilter = 0;
  const resizeGlass = new ResizeObserver(entries => {
    for (const {target} of entries) prepareGlass(target);
  });
  function lensTexture(w, h) {
    const scale = Math.min(2, devicePixelRatio);
    const map = displacementMap(w, h, h/2, 'pill', scale);
    const data = document.createElement('canvas');
    data.width = map.width;
    data.height = map.height;
    const ctx = data.getContext('2d');
    if (!ctx) return;
    ctx.putImageData(new ImageData(map.pixels, map.width, map.height), 0, 0);
    return { url: data.toDataURL(), scale, width: map.width, height: map.height };
  }
  function opticalFilter(w, h, strength, dispersion = 0) {
    const texture = lensTexture(w, h);
    if (!texture) return;
    // Fresh ids avoid stale filter caches after a resize or orientation change.
    const filter = template.cloneNode(true);
    filter.id = 'lens-' + (++nextFilter);
    const image = filter.querySelector('feImage');
    image.setAttribute('width', w);
    image.setAttribute('height', h);
    image.setAttribute('href', texture.url);
    const displacement = filter.querySelector('feDisplacementMap');
    displacement.setAttribute('scale', strength);
    if (dispersion) {
      // Very slight dispersion near the curved edge, zero in the center.
      displacement.remove();
      function primitive(type, attrs) {
        const node = document.createElementNS(svgNS, type);
        for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
        filter.append(node);
      }
      for (const [index, channel] of ['red','green','blue'].entries()) {
        const bend = displacement.cloneNode();
        bend.setAttribute('scale', strength + (index-1)*dispersion);
        filter.append(bend);
        const matrix = Array(20).fill(0);
        matrix[index*6] = matrix[18] = 1;
        primitive('feColorMatrix', {values:matrix.join(' '), result:channel});
      }
      primitive('feBlend', {in:'red', in2:'green', mode:'screen', result:'rg'});
      primitive('feBlend', {in:'rg', in2:'blue', mode:'screen'});
    }
    filters.append(filter);
    return { filter, scale: texture.scale, width: texture.width, height: texture.height };
  }
  function prepareGlass(target) {
    const state = surfaces.get(target);
    const w = target.offsetWidth, h = target.offsetHeight;
    if (!w || !h || (state.w === w && state.h === h)) return;
    const map = opticalFilter(w, h, Math.min(47, h * .59), target === loupe ? 1.8 : 0);
    if (!map) return;
    const { filter, scale } = map;
    state.layer.style.setProperty('--refraction', 'url(#'+filter.id+')');
    state.filter?.remove();
    Object.assign(state, { filter, w, h, scale });
    if (state.ctx) {
      state.ctx.canvas.width = map.width;
      state.ctx.canvas.height = map.height;
    } else state.layer.classList.add('native-map');
  }
  for (const surface of document.querySelectorAll('.crystal')) {
    const layer = document.createElement('div');
    layer.className = 'optics';
    layer.setAttribute('aria-hidden', 'true');
    surface.append(layer);
    const state = { layer };
    if (!native || surface === loupe) {
      const sample = document.createElement('canvas');
      sample.className = 'sample';
      layer.append(sample);
      state.ctx = sample.getContext('2d');
    }
    surfaces.set(surface, state);
    resizeGlass.observe(surface);
    if (surface === loupe) continue;
    surface.addEventListener('pointermove', event => {
      if (reduced.matches) return;
      const box = surface.getBoundingClientRect();
      const x = clamp((event.clientX - box.left)/box.width, 0, 1);
      const y = clamp((event.clientY - box.top)/box.height, 0, 1);
      surface.style.setProperty('--light', x*100 + '%');
      surface.style.setProperty('--height', y < .5 ? '0%' : '100%');
    }, { passive: true });
  }
  const artwork = [...document.querySelectorAll('.word, .creative, .github-mark')].map(svg => ({
    svg,
    paths: [...svg.querySelectorAll('path:not(defs path), use')].map(node => ({
      node,
      path: new Path2D((node.correspondingElement || (node.hasAttribute('href')
        ? svg.querySelector(node.getAttribute('href')) : node)).getAttribute('d')),
      x: Number(node.getAttribute('x') || 0)
    }))
  }));
  const renderers = [...document.querySelectorAll('.zero > canvas, .sculpture > canvas')];
  const stillZero = new Image();
  stillZero.src = './zero.webp';
  const stillStudies = new Map();
  function studyImage(mode) {
    if (!stillStudies.has(mode)) {
      const image = new Image();
      image.onload = queueSamples;
      image.src = './' + ['knot', 'bloom', 'pulse'][mode] + '.webp';
      stillStudies.set(mode, image);
    }
    return stillStudies.get(mode);
  }
  const frames = new Map();
  const overlaps = (a,b) => a.width && b.width && a.right > b.left && a.left < b.right && a.bottom > b.top && a.top < b.bottom;
  const identity = document.querySelector('.identity');
  const studies = document.querySelector('.studies');
  function paintSample(surface) {
    const {ctx, w, h, scale} = surfaces.get(surface);
    if (!ctx || !w || !surface.offsetWidth) return;
    const zoom = surface === loupe ? 1.42 : 1;
    const box = surface.getBoundingClientRect();
    ctx.setTransform(1,0,0,1,0,0);
    ctx.clearRect(0,0,ctx.canvas.width,ctx.canvas.height);
    ctx.setTransform(scale,0,0,scale,0,0);
    ctx.translate(w/2,h/2);
    ctx.scale(zoom,zoom);
    ctx.translate(-box.left-box.width/2, -box.top-box.height/2);
    if (surface === loupe) paintWallpaper(ctx);
    paintArtwork(ctx, box);
  }
  function paintArtwork(ctx, box) {
    for (const {svg, paths} of artwork) {
      const rect = svg.getBoundingClientRect();
      if (!overlaps(box,rect)) continue;
      ctx.fillStyle = getComputedStyle(svg).color;
      if (svg.parentNode === word) ctx.globalAlpha = Number(getComputedStyle(identity).opacity);
      for (const {node,path,x} of paths) {
        const m = node.getScreenCTM();
        if (!m) continue;
        ctx.save();
        ctx.transform(m.a,m.b,m.c,m.d,m.e,m.f);
        ctx.translate(x,0);
        ctx.fill(path,'evenodd');
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    }
    for (const canvas of renderers) {
      const rect = canvas.getBoundingClientRect();
      if (!overlaps(box,rect)) continue;
      const isZero = canvas === renderers[0];
      const liveFrame = canvas.parentNode.classList.contains('live') && frames.get(canvas)?.canvas;
      const image = liveFrame || (isZero ? stillZero : studyImage(canvas.parentNode.dataset.mode || 0));
      if (!liveFrame && !image.naturalWidth) continue;
      ctx.globalAlpha = Number(getComputedStyle(isZero ? identity : canvas.parentNode).opacity);
      ctx.drawImage(image,rect.left,rect.top,rect.width,rect.height);
      ctx.globalAlpha = 1;
    }
  }

  // Match object-fit: cover and the centered position of both fixed images.
  // The canvas is already transformed to the sampled area of the viewport.
  function paintWallpaper(ctx) {
    const {left, top, width, height} = dark.getBoundingClientRect();
    const mix = Number(getComputedStyle(light).opacity);
    for (const image of [dark, light]) {
      if (!image.naturalWidth || !image.naturalHeight) continue;
      if (image === dark && mix === 1 && light.naturalWidth) continue;
      if (image === light && mix === 0) continue;
      const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight);
      const w = image.naturalWidth * scale, h = image.naturalHeight * scale;
      ctx.globalAlpha = image === light ? mix : 1;
      ctx.drawImage(image, left + (width - w) / 2, top + (height - h) / 2, w, h);
    }
    ctx.globalAlpha = 1;
  }

  // Draw the visible slice of the portfolio in viewport coordinates. The tabs
  // sample this separate canvas, so they never refract their own previous frame.
  const captions = document.querySelectorAll('.roles li, .credits > *, .lab-head h2, .studies button, .studies sup, .destination h2, .hint, main .source, .scroll span');
  const range = document.createRange();
  function paintBackdrop(ctx, box) {
    ctx.fillStyle = getComputedStyle(document.documentElement).backgroundColor;
    ctx.fillRect(box.left, box.top, box.width, box.height);
    paintWallpaper(ctx);
    if (!intro.hidden && !replay.hidden) {
      ctx.globalAlpha = Number(getComputedStyle(intro).opacity);
      ctx.drawImage(sky, 0, 0, innerWidth, innerHeight);
      ctx.globalAlpha = 1;
      return;
    }
    paintArtwork(ctx, box);
    ctx.textBaseline = 'middle';
    for (const element of captions) {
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
    if (!panel.hidden && panel !== replay && !scrollY) return;
    stop();
    hideLoupe();
    for (const item of panels) item.hidden = item !== panel;
    if (location.hash) history.replaceState(null, '', location.pathname + location.search);
    window.scrollTo({ top: 0, behavior: 'instant' });
    if (panel === replay) {
      replay.append(intro);
      start(true);
    }
    queueSamples();
  }
  const tabs = mountTabs(stage, panels, paintBackdrop, showPanel);
  toggle.addEventListener('click', async () => {
    const useLight = document.documentElement.dataset.theme === 'dark';
    const next = useLight ? light : dark;
    try {
      await next.decode();
    } catch (error) {
      console.warn('Wallpaper unavailable', error);
      return;
    }
    document.documentElement.dataset.theme = useLight ? 'light' : 'dark';
    toggle.setAttribute('aria-pressed', String(useLight));
    themeColor.content = useLight ? '#e7ded4' : '#171725';
    // Accent, frost and resolution are constructor options. Keep the selected tab.
    tabs.syncTheme();
    queueSamples();
  });
  const samples = [...surfaces.keys()].filter(element => element !== loupe && surfaces.get(element).ctx);
  let sampling = [], refreshFrame;
  function locateSamples() {
    refreshFrame = 0;
    tabs.refresh();
    if (light.getAnimations().length) queueSamples();
    const art = [...renderers, ...artwork.map(item => item.svg)].map(item => item.getBoundingClientRect());
    const previous = sampling;
    sampling = samples.filter(surface => {
      const rect = surface.getBoundingClientRect();
      return art.some(box => overlaps(rect,box));
    });
    for (const surface of new Set([...previous, ...sampling])) paintSample(surface);
  }
  function queueSamples() {
    if (!refreshFrame) refreshFrame = requestAnimationFrame(locateSamples);
  }
  for (const event of ['scroll', 'resize']) window.addEventListener(event, queueSamples, {passive:true});
  for (const image of [dark, light]) image.addEventListener('load', queueSamples);
  light.addEventListener('transitionend', queueSamples);
  new ResizeObserver(queueSamples).observe(dark);
  studies.addEventListener('transitionend', queueSamples);
  reduced.addEventListener('change', queueSamples);
  stillZero.addEventListener('load', queueSamples);
  queueSamples();
  for (const canvas of renderers) {
    canvas.addEventListener('surfacepaint', () => {
      const magnifying = loupe.classList.contains('on') && canvas === renderers[0];
      const bounds = canvas.getBoundingClientRect();
      const underTabs = overlaps(bounds, stage.querySelector('.glass-mount').getBoundingClientRect());
      const visible = sampling.filter(s => overlaps(bounds, s.getBoundingClientRect()));
      const underLoupe = magnifying && overlaps(bounds, loupe.getBoundingClientRect());
      if (!visible.length && !underLoupe && !underTabs) return;
      if (!frames.has(canvas)) frames.set(canvas, document.createElement('canvas').getContext('2d'));
      const copy = frames.get(canvas);
      const size = canvas.width;
      if (copy.canvas.width !== size) copy.canvas.width = copy.canvas.height = size;
      copy.clearRect(0,0,size,size);
      copy.drawImage(canvas,0,0,size,size);
      for (const surface of visible) paintSample(surface);
      if (underLoupe) paintSample(loupe);
      if (underTabs) tabs.refresh();
    });
  }
  function hideLoupe() { loupe.classList.remove('on'); }
  function magnify(e) {
    if (reduced.matches || !intro.hidden || !surfaces.get(loupe).ctx) return;
    if (e.pointerType !== 'mouse' && !e.buttons) return;
    loupe.style.translate = (e.clientX-loupe.offsetWidth/2)+'px '+(e.clientY-loupe.offsetHeight/2)+'px';
    loupe.classList.add('on');
    paintSample(loupe);
  }
  word.addEventListener('pointermove', magnify, {passive:true});
  word.addEventListener('pointerdown', magnify);
  word.addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') hideLoupe(); });
  word.addEventListener('pointercancel', hideLoupe);
  word.addEventListener('pointerleave', hideLoupe);
  window.addEventListener('scroll', hideLoupe, {passive:true});
  reduced.addEventListener('change', hideLoupe);

  const footer = document.querySelector('.creative');
  const glyphs = footer.querySelectorAll(':scope > path, :scope > use, :scope > g > path');
  function resetWave() {
    glyphs.forEach(glyph => glyph.style.translate = '');
  }
  footer.addEventListener('pointermove', event => {
    if (reduced.matches) return;
    const bounds = footer.getBoundingClientRect();
    const x = (event.clientX - bounds.left) / bounds.width;
    glyphs.forEach((glyph, i) => {
      const distance = (i + .5) / glyphs.length - x;
      glyph.style.translate = `0 ${-10 * Math.exp(-distance * distance * 80)}%`;
    });
  });
  footer.addEventListener('pointerleave', resetWave);
  footer.addEventListener('pointercancel', resetWave);
  window.addEventListener('pointermove', event => {
    if (reduced.matches || !fine.matches || event.pointerType !== 'mouse') return;
    pointer.hidden = false;
    pointer.style.transform = `translate3d(${event.clientX}px,${event.clientY}px,0)`;
    pointer.classList.toggle('over', !!event.target.closest('a,button,canvas,.creative'));
  }, { passive: true });
  document.addEventListener('pointerleave', () => { pointer.hidden = true; });
  for (const link of document.querySelectorAll('.actions > *, .lab-head a')) {
    link.addEventListener('pointermove', event => {
      if (reduced.matches || !fine.matches) return;
      const box = link.getBoundingClientRect();
      link.style.translate = `${(event.clientX-box.left-box.width/2)*.19}px ${(event.clientY-box.top-box.height/2)*.24}px`;
    });
    link.addEventListener('pointerleave', () => { link.style.translate = ''; });
  }
  document.documentElement.classList.remove('starting');
  if (!location.hash && !scrollY) start();
})();
