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
    const bevel = Math.min(32, Math.min(width, height) * 0.16);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const px = (x + 0.5) / w * width - width / 2;
        const py = (y + 0.5) / h * height - height / 2;
        const sdf = distance(px, py, width, height, radius, shape);
        const gx = distance(px + 0.5, py, width, height, radius, shape) - distance(px - 0.5, py, width, height, radius, shape);
        const gy = distance(px, py + 0.5, width, height, radius, shape) - distance(px, py - 0.5, width, height, radius, shape);
        const length = Math.hypot(gx, gy) || 1;
        const t = clamp(-sdf / bevel, 0, 1);
        const curvature = Math.pow(1 - t * t * (3 - 2 * t), 1.65);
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
  const replay = document.querySelector('.replay');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const ease = 'cubic-bezier(.16, 1, .3, 1)';
  const animations = [];
  let frame;

  function stop() {
    cancelAnimationFrame(frame);
    animations.splice(0).forEach(animation => animation.cancel());
    intro.hidden = true;
  }

  function play(element, from, duration, delay = 0, to = { transform: 'none', opacity: 1 }) {
    const animation = element.animate([from, to], { duration, delay, easing: ease, fill: 'both' });
    animations.push(animation);
    return animation;
  }

  function start() {
    stop();
    if (reduced.matches) return;
    intro.hidden = false;
    number.textContent = '00';
    track.style.transform = 'scaleX(0)';
    play(number, { transform: 'translateY(105%)' }, 580);
    const startTime = performance.now();

    function count(time) {
      const t = Math.min(1, Math.max(0, time - startTime) / 1100);
      const progress = t * t * (3 - 2 * t);
      number.textContent = String(Math.floor(progress * 100)).padStart(2, '0');
      track.style.transform = `scaleX(${progress})`;
      if (t < 1) frame = requestAnimationFrame(count);
      else reveal();
    }
    frame = requestAnimationFrame(count);
  }

  function reveal() {
    play(number, { transform: 'none' }, 530, 130, { transform: 'translateY(-110%)' });
    play(intro, { transform: 'none' }, 1010, 200, { transform: 'translateY(-101%)' });
    document.querySelectorAll('.letter').forEach((letter, i) => {
      play(letter, { transform: 'translateY(110%) skewY(9deg)' }, 1250, 280 + i * 110);
    });
    const spin = play(document.querySelector('.zero'), {
      transform: 'perspective(850px) translate(55%, 72%) rotateY(-120deg) rotate(-110deg) scale(.28)',
      opacity: 0
    }, 1450, 310);
    document.querySelectorAll('.roles li').forEach((role, i) => {
      play(role, { transform: 'translateY(100%)', opacity: 0 }, 740, 660 + 65 * i);
    });
    const edge = matchMedia('(max-width: 720px) and (orientation: portrait)').matches ? 75 : -75;
    play(document.querySelector('.dock'), { transform: `translateY(${edge}%) scale(.78)`, opacity: 0 }, 970, 660);
    play(document.querySelector('.actions'), { transform: 'translateY(60%)', opacity: 0 }, 780, 830);
    play(document.querySelector('.wave'), { opacity: 0 }, 700, 840);
    spin.onfinish = stop;
  }

  function configure() {
    replay.hidden = reduced.matches;
    if (reduced.matches) stop();
  }
  reduced.addEventListener('change', configure);
  configure();
  replay.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: 'instant' });
    if (location.hash) history.replaceState(null, '', location.pathname + location.search);
    start();
  });
  intro.addEventListener('click', stop);
  window.addEventListener('keydown', event => {
    if (['Escape', 'Tab'].includes(event.key)) stop();
  });
  window.addEventListener('scroll', () => {
    if (scrollY > 0 && !intro.hidden) stop();
  }, { passive: true });

  const pointer = document.querySelector('.pointer');
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  const nav = document.querySelector('nav');
  const selection = nav.querySelector('.selection');
  const [home, lab] = nav.querySelectorAll('a');
  const playground = document.querySelector('#playground');
  let active, hovered, swipe;

  function moveLens(link) {
    selection.style.translate = link.offsetLeft + 'px 0';
    selection.style.width = link.offsetWidth + 'px';
  }
  function updateSection() {
    const current = playground.getBoundingClientRect().top <= innerHeight * .48 ? lab : home;
    if (current === active) return;
    active = current;
    for (const link of [home, lab]) {
      if (link === active) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
    moveLens(active);
  }
  updateSection();
  window.addEventListener('scroll', updateSection, { passive: true });
  for (const link of nav.querySelectorAll('a,button')) {
    link.addEventListener('pointerenter', event => {
      if (event.pointerType !== 'mouse' || swipe) return;
      hovered = link;
      moveLens(link);
    });
    link.addEventListener('focus', () => {
      if (link.matches(':focus-visible')) moveLens(link);
    });
    link.addEventListener('blur', () => moveLens(active));
    link.addEventListener('click', () => moveLens(link === home || link === lab ? link : active));
  }
  nav.addEventListener('pointerleave', () => {
    hovered = null;
    if (!swipe?.dragging) moveLens(active);
  });
  // Let taps remain native links. Horizontal swipes only switch local sections.
  nav.addEventListener('pointerdown', event => {
    const link = event.target.closest('a');
    if (!event.isPrimary || event.button !== 0 || ![home, lab].includes(link)) return;
    swipe = { id: event.pointerId, start: event.clientX, link };
    link.setPointerCapture(event.pointerId);
  });
  nav.addEventListener('pointermove', event => {
    if (event.pointerId !== swipe?.id) return;
    const dx = event.clientX - swipe.start;
    if (!swipe.dragging && Math.abs(dx) < 7) return;
    swipe.dragging = true;
    nav.classList.add('dragging');
    const distance = lab.offsetLeft - home.offsetLeft;
    const t = Math.min(1, Math.max(0, (swipe.link === home ? 0 : 1) + dx / distance));
    selection.style.translate = `${home.offsetLeft + t * distance}px 0`;
    selection.style.width = `${home.offsetWidth + t * (lab.offsetWidth - home.offsetWidth)}px`;
    swipe.destination = t < .5 ? home : lab;
  });
  function finishSwipe(event) {
    if (swipe?.id !== event.pointerId) return;
    const { destination, dragging } = swipe;
    swipe = null;
    nav.classList.remove('dragging');
    if (dragging && event.type === 'pointerup') {
      moveLens(destination);
      destination.click();
      // Suppress the browser click on the tab where the drag started.
      const cancel = e => {
        if (e.detail) {
          e.preventDefault();
          e.stopImmediatePropagation();
        }
      };
      nav.addEventListener('click', cancel, { capture: true, once: true });
      setTimeout(() => nav.removeEventListener('click', cancel, true), 200);
    } else {
      moveLens(active);
    }
  }
  nav.addEventListener('pointerup', finishSwipe);
  nav.addEventListener('lostpointercapture', finishSwipe);
  // Move the reflected colour field independently of the tab labels.
  nav.addEventListener('pointermove', event => {
    if (reduced.matches) return;
    const box = nav.getBoundingClientRect();
    const u = clamp((event.clientX - box.left) / box.width, 0, 1);
    const v = clamp((event.clientY - box.top) / box.height, 0, 1);
    nav.style.setProperty('--light', u * 100 + '%');
    nav.style.setProperty('--drift', (u - .5) * 42 + 'px');
    nav.style.setProperty('--lift', (v - .5) * 16 + 'px');
  }, { passive: true });
  nav.addEventListener('pointerleave', () => {
    for (const key of ['--light', '--drift', '--lift']) nav.style.removeProperty(key);
  });

  function buildRefraction() {
    // Some engines accept the URL syntax without rendering a backdrop SVG.
    if (!CSS.supports('backdrop-filter', 'url(#refraction)') ||
        !/Chrom(e|ium)\//.test(navigator.userAgent)) return;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = nav.offsetWidth, h = nav.offsetHeight;
    const map = displacementMap(w, h, h/2, 'pill', Math.min(2, devicePixelRatio));
    canvas.width = map.width;
    canvas.height = map.height;
    ctx.putImageData(new ImageData(map.pixels, map.width, map.height), 0, 0);
    const image = document.querySelector('#refraction feImage');
    image.setAttribute('width', w);
    image.setAttribute('height', h);
    image.setAttribute('href', canvas.toDataURL());
    nav.classList.add('refracting');
  }
  new ResizeObserver(() => {
    nav.classList.remove('measured');
    updateSection();
    moveLens(hovered || active);
    buildRefraction();
    requestAnimationFrame(() => nav.classList.add('measured'));
  }).observe(nav);
  reduced.addEventListener('change', () => requestAnimationFrame(() => moveLens(active)));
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
