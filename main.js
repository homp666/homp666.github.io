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
  function displacementMap(width, height, radius, shape, resolution = 1, tabLens = false) {
    const w = Math.max(1, Math.round(width * resolution));
    const h = Math.max(1, Math.round(height * resolution));
    const pixels = new Uint8ClampedArray(w * h * 4);
    const bevel = Math.min(32, Math.min(width, height) * (tabLens ? .17 : .16));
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
        // The cubic reaches its peak one third of the way into the bevel.
        // Pin both ends to the original glyph so the edge never splits in two.
        const curvature = tabLens
          ? 4 * t * (1 - t) ** 2 * (.35 + .65 * Math.abs(gx / length))
          : Math.pow(falloff, 1.65);
        const inside = sdf <= 0 ? 1 : 0;
        const index = (y * w + x) * 4;
        pixels[index] = 128 - gx / length * curvature * inside * 127;
        pixels[index + 1] = 128 - gy / length * curvature * inside * 127;
        pixels[index + 2] = tabLens ? 255 * clamp(.5 - sdf * resolution, 0, 1) : 128;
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
  const replay = document.querySelector('.replay');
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
  }

  function play(element, from, duration, delay = 0, to = { transform: 'none', opacity: 1 }) {
    const animation = element.animate([from, to], { duration, delay, easing: ease, fill: 'both' });
    animations.push(animation);
    return animation;
  }

  function start() {
    stop();
    if (reduced.matches || typeof createStarScene !== 'function') return;
    intro.hidden = false;
    intro.setAttribute('data-covering', '');
    let previous, t = 0, opening = false;
    const zero = document.querySelector('.zero');
    const target = {x:0, y:0};
    function locateZero() {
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
        reveal();
      }
      if (t >= 4.98) {
        intro.hidden = true;
        return;
      }
      if (opening) {
        const fade = clamp((t-4.1)/.88, 0, 1);
        intro.style.opacity = 1 - fade*fade*(3-2*fade);
      }
      drawStars(t, target);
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

  function reveal() {
    intro.removeAttribute('data-covering');
    play(number, { opacity: 1 }, 340, 175, { opacity: 0 });
    play(track, { opacity: 1 }, 340, 175, { opacity: 0 });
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
    const edge = matchMedia('(max-width: 720px) and (orientation: portrait)').matches ? 75 : -75;
    play(document.querySelector('.dock'), { transform: `translateY(${edge}%) scale(.78)`, opacity: 0 }, 815, 610);
    play(document.querySelector('.actions'), { transform: 'translateY(60%)', opacity: 0 }, 690, 690);
    play(document.querySelector('.wave'), { opacity: 0 }, 670, 700);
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
  const scrollEdge = document.querySelector('.scroll-edge');
  const selection = nav.querySelector('.selection');
  const [home, lab] = nav.querySelectorAll('a');
  const playground = document.querySelector('#playground');
  /*! Tab spring adapted from https://github.com/0kzh/glisse/blob/91ea5e93786588b57c952ba28add1a4192caecc0/src/internal/spring.ts
   * MIT License
   *
   * Copyright (c) 2026 Kelvin Zhang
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
   */
  function advance(s, dt, {damping, stiffness} = s) {
    const x = s.value - s.target;
    const v = s.velocity;
    const half = damping / 2;
    const discriminant = half * half - stiffness;

    if (Math.abs(discriminant) < 1e-4) {
      const decay = Math.exp(-half * dt);
      const b = v + half * x;
      s.value = s.target + decay * (x + b * dt);
      s.velocity = decay * (v - half * b * dt);
    } else if (discriminant > 0) {
      const root = Math.sqrt(discriminant);
      const r1 = -half + root;
      const r2 = -half - root;
      const a = (v - r2 * x) / (r1 - r2);
      const b = x - a;
      s.value = s.target + a * Math.exp(r1 * dt) + b * Math.exp(r2 * dt);
      s.velocity = a * r1 * Math.exp(r1 * dt) + b * r2 * Math.exp(r2 * dt);
    } else {
      const omega = Math.sqrt(-discriminant);
      const decay = Math.exp(-half * dt);
      const cos = Math.cos(omega * dt);
      const sin = Math.sin(omega * dt);
      s.value = s.target + decay * (x * cos + ((v + half * x) / omega) * sin);
      s.velocity = decay * (v * cos - ((half * v + stiffness * x) / omega) * sin);
    }
  }

  const tabs = [...nav.querySelectorAll('.tabs > *')];
  let active, swipe, springFrame, springTime;
  let visibleTabs = tabs.filter(tab => !tab.hidden);
  const slide = { value: 0, target: 0, velocity: 0, stiffness: 440, damping: 32 };
  // A critically damped spring trails a steady drag by 2 / frequency seconds.
  const frequency = 2 / .09;
  const follow = { stiffness: frequency ** 2, damping: 2 * frequency };
  const lift = { value: 0, target: 0, velocity: 0, stiffness: 620, damping: 36 };
  const pull = { value: 0, target: 0, velocity: 0, stiffness: 410, damping: 26 };
  const trackingY = { stiffness: 900, damping: 60 };
  const bevel = document.querySelector('#tab-bevel feImage');
  const rim = selection.querySelector('.prism');
  const rimWidth = .72;
  let tabWidth = 0, tabHeight = 0, firstLeft = 0, railWidth = 1, railHeight = 1;
  let pressedWidth, travelWidth, pressedHeight, contactLight = 0;

  // Polynomial smooth minimum, with k as the full blending distance.
  // https://iquilezles.org/articles/smin/ and /articles/distfunctions2d/
  function smoothUnion(a, b, k) {
    const h = Math.max(0, 1 - Math.abs(a - b) / k);
    return Math.min(a, b) - .25 * k * h * h;
  }

  // A small drop lags behind the travelling capsule. Only its trailing cap
  // changes shape. Trace that part of the zero contour, leaving the leading
  // semicircle exact. Both the glass and its highlight follow the same field.
  function liquidOutline(width, height, speed) {
    const flowing = Math.abs(speed) >= .045 && width > height;
    selection.classList.toggle('flowing', flowing);
    const radius = Math.min(width, height) / 2;
    const lag = flowing ? Math.abs(speed) * radius * .57 : 0;
    const drop = radius * .74, blend = radius * .26;
    const extra = -smoothUnion(0, radius - lag - drop, blend);
    const reverse = speed > 0;
    const trailing = reverse ? radius + extra : width - radius;
    const leading = reverse ? width + extra - radius : radius;
    const direction = reverse ? -1 : 1;
    function contour(inset) {
      const r = radius - inset;
      if (!flowing) {
        const arc = 'A' + r + ' ' + r + ' 0 0 1 ';
        return 'M' + radius + ' ' + inset + 'H' + (width - radius) +
          arc + (width - radius) + ' ' + (height - inset) + 'H' + radius +
          arc + radius + ' ' + inset + 'Z';
      }
      let d = 'M' + trailing + ' ' + inset;
      for (let i = 1; i < 40; i++) {
        const angle = Math.PI * i / 40;
        const y = -r * Math.cos(angle);
        let low = r * Math.sin(angle), high = low + lag + blend;
        for (let n = 0; n < 10; n++) {
          const x = (low + high) / 2;
          const a = Math.hypot(x, y) - r;
          const b = Math.hypot(x - lag, y) - drop + inset;
          if (smoothUnion(a, b, blend) < 0) low = x;
          else high = x;
        }
        d += 'L' + (trailing + direction * low).toFixed(2) + ' ' + (radius + y).toFixed(2);
      }
      return d + 'L' + trailing + ' ' + (height - inset) + 'H' + leading +
        'A' + r + ' ' + r + ' 0 0 ' + Number(!reverse) + ' ' + leading + ' ' + inset + 'Z';
    }
    const path = contour(0);
    selection.style.clipPath = flowing ? 'path("' + path + '")' : '';
    rim.style.clipPath = 'path(evenodd, "' + path + contour(rimWidth) + '")';
    return extra;
  }

  function paintSelection() {
    if (!tabWidth) return;
    const depth = Math.max(0, lift.value);
    const speed = clamp(slide.velocity / 950, -1, 1);
    const travel = Math.abs(speed);
    const center = slide.value + tabWidth / 2;
    // Open wider between tabs, then settle clear of the neighbouring label.
    const between = Math.sin(Math.PI * (slide.value - firstLeft) / tabWidth) ** 2;
    const span = pressedWidth + (travelWidth - pressedWidth) * between;
    const width = tabWidth * (1 + .025 * Math.abs(speed)) + (span - tabWidth) * depth;
    const height = tabHeight + (pressedHeight - tabHeight) * depth;
    const tail = liquidOutline(width, height, speed);
    const left = center - width / 2 - (speed > 0 ? tail : 0);
    nav.style.setProperty('--lift', depth.toFixed(3));
    nav.style.setProperty('--lens-left', left + 'px');
    nav.style.setProperty('--lens-width', width + tail + 'px');
    nav.style.setProperty('--lens-height', height + 'px');

    // The buttons stay in one fixed grid. Move the displacement field over
    // their pixels, never a second row of text or a translated icon.
    const bending = (depth > .08 && between > .008) || Math.abs(speed) > .045;
    nav.classList.toggle('bending', bending);
    if (bending) {
      bevel.setAttribute('x', left);
      bevel.setAttribute('y', (railHeight - height) / 2);
      bevel.setAttribute('width', width + tail);
      bevel.setAttribute('height', height);
    }
    for (const [i, tab] of visibleTabs.entries()) {
      const dx = Math.abs(slide.value - firstLeft - i * tabWidth);
      const coverage = clamp((width / 2 - dx) / (tabWidth * .23) + .5, 0, 1);
      tab.style.setProperty('--coverage', coverage.toFixed(3));
      tab.style.setProperty('--tint', (coverage * 100).toFixed(1) + '%');
      tab.classList.toggle('selected', coverage > .5);
    }

    const light = .68 * depth + .22 * travel + contactLight;
    const reflection = 30 + 40 * center / railWidth + 14 * speed;
    selection.style.setProperty('--reflection-x', reflection.toFixed(1) + '%');
    selection.style.setProperty('--side-power', (depth * (.58 + .42 * travel)).toFixed(3));
    selection.style.setProperty('--glint-power', clamp(light, 0, 1).toFixed(3));
    selection.style.setProperty('--glint-angle', ((center / railWidth - .5) * 32 + speed * 16).toFixed(2) + 'deg');
  }
  function step(spring, dt, tuning) {
    advance(spring, dt, tuning);
    if (Math.abs(spring.value - spring.target) > .01 || Math.abs(spring.velocity) > .1) return true;
    spring.value = spring.target;
    spring.velocity = 0;
    return false;
  }
  function positionRail() {
    // Translate a single layer on physical pixel boundaries so the label
    // baselines, optical map and contour travel together without resampling.
    const y = Math.round(pull.value * devicePixelRatio) / devicePixelRatio;
    nav.style.translate = y ? '0 ' + y + 'px' : '';
    queueSamples();
  }
  function resistedPull(dy, bounds) {
    // 42% initial travel, smoothly approaching the available screen space.
    const room = dy < 0 ? bounds.top : innerHeight - bounds.bottom;
    const overflow = Math.max(pressedHeight - railHeight, 0) / 2;
    const limit = clamp(room - overflow - 2, 0, railHeight * .82);
    if (!limit) return 0;
    return Math.sign(dy) * limit * -Math.expm1(-.42 * Math.abs(dy) / limit);
  }
  function tick(now) {
    const elapsed = clamp((now - springTime) / 1000, 0, .5);
    const dt = Math.min(elapsed, .08);
    springTime = now;
    const moving = step(slide, dt, swipe?.dragging ? follow : slide);
    const rising = step(lift, dt);
    const previousY = pull.value;
    // The closed-form spring can catch up even after a slow compositor frame.
    const pulling = step(pull, elapsed, swipe ? trackingY : pull);
    if (pull.value !== previousY) positionRail();
    contactLight *= Math.exp(-dt / .085);
    if (contactLight < .003) contactLight = 0;
    springFrame = moving || rising || pulling || contactLight ? requestAnimationFrame(tick) : 0;
    paintSelection();
  }
  function wakeSpring() {
    if (springFrame) return;
    springTime = performance.now();
    springFrame = requestAnimationFrame(tick);
  }
  function moveLens(link, snap = false) {
    slide.target = link.offsetLeft;
    lift.target = swipe && !reduced.matches ? 1 : 0;
    if (snap || reduced.matches || document.hidden) {
      cancelAnimationFrame(springFrame);
      if (pull.value || pull.target || pull.velocity) {
        pull.value = pull.target = pull.velocity = 0;
        positionRail();
      }
      slide.value = slide.target;
      lift.value = lift.target;
      contactLight = lift.velocity = slide.velocity = springFrame = 0;
      paintSelection();
      return;
    }
    slide.velocity = clamp(slide.velocity, -900, 900);
    wakeSpring();
  }
  let bottomDock = false, edgeAmount = 0;
  function updateSection() {
    // Let the edge dissolve at the page boundaries, especially next to
    // the mobile scroll link and footer credits.
    const remaining = document.documentElement.scrollHeight - innerHeight - scrollY;
    edgeAmount = clamp((bottomDock ? Math.min(scrollY, remaining) : scrollY) / 52, 0, 1);
    scrollEdge.style.setProperty('--amount', edgeAmount.toFixed(3));
    const current = playground.getBoundingClientRect().top <= innerHeight * .48 ? lab : home;
    if (current === active) return;
    active = current;
    for (const link of [home, lab]) {
      if (link === active) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
    if (!swipe) moveLens(active);
  }
  updateSection();
  window.addEventListener('scroll', updateSection, { passive: true });
  function placeSelection() {
    tabWidth = home.offsetWidth;
    tabHeight = home.offsetHeight;
    firstLeft = home.offsetLeft;
    railWidth = nav.offsetWidth || 1;
    railHeight = nav.offsetHeight;
    const bounds = nav.parentElement.getBoundingClientRect();
    bottomDock = bounds.top > innerHeight / 2;
    const margin = bottomDock ? innerHeight - bounds.bottom : bounds.top;
    const available = tabWidth + innerWidth - railWidth + 2 * firstLeft - 8;
    pressedWidth = Math.min(available, tabWidth * 1.36);
    travelWidth = 1.41 * tabWidth;
    pressedHeight = Math.min(railHeight * 1.265, railHeight + 2 * Math.max(0, margin - 2));
    const texture = lensTexture(travelWidth, pressedHeight, true);
    if (texture) bevel.setAttribute('href', texture.url);
    bevel.parentNode.querySelector('feDisplacementMap').setAttribute('scale', pressedHeight * .18);
    visibleTabs = tabs.filter(tab => !tab.hidden);
    updateSection();
    moveLens(active, true);
    nav.classList.add('measured');
  }
  new ResizeObserver(placeSelection).observe(nav);
  reduced.addEventListener('change', () => requestAnimationFrame(placeSelection));

  // Move the glass independently of each tab’s fixed hit area.
  nav.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0 || swipe || !tabWidth) return;
    const dx = event.clientX - nav.getBoundingClientRect().left - firstLeft;
    const link = event.target.closest('a, button') ||
      visibleTabs[clamp(Math.floor(dx / tabWidth), 0, visibleTabs.length - 1)];
    swipe = { id: event.pointerId, start: event.clientX, startY: event.clientY,
      bounds: nav.parentElement.getBoundingClientRect(), link, target: link };
    link.setPointerCapture(event.pointerId);
    contactLight = .23;
    nav.classList.toggle('lifted', !reduced.matches);
    moveLens(link);
  });
  nav.addEventListener('pointermove', event => {
    if (swipe?.id !== event.pointerId) return;
    const dx = event.clientX - swipe.start;
    const dy = event.clientY - swipe.startY;
    if (!swipe.dragging && Math.hypot(dx, dy) < 6) return;
    swipe.dragging = true;
    if (!reduced.matches) pull.target = resistedPull(dy, swipe.bounds);
    // A vertical tug may start on any control without activating it.
    if (Math.abs(dx) >= Math.max(6, Math.min(tabWidth * .4, Math.abs(dy) * .45))) {
      swipe.horizontal = true;
    }
    // Hit testing follows the finger, even if the glass is still catching up.
    slide.target = clamp(swipe.link.offsetLeft + dx, home.offsetLeft, visibleTabs.at(-1).offsetLeft);
    swipe.target = visibleTabs.reduce((best, tab) =>
      Math.abs(tab.offsetLeft - slide.target) < Math.abs(best.offsetLeft - slide.target) ? tab : best);
    if (reduced.matches) {
      slide.value = slide.target;
      paintSelection();
    } else wakeSpring();
  });
  function finishSwipe(event) {
    if (swipe?.id !== event.pointerId) return;
    const { target, dragging, horizontal } = swipe;
    pull.target = 0;
    pull.velocity = clamp(pull.velocity, -240, 240);
    swipe = null;
    nav.classList.remove('lifted');
    const local = (!dragging || horizontal) && (target === home || target === lab) && event.type === 'pointerup';
    moveLens(local ? target : active);
    if (dragging && event.type === 'pointerup') {
      // External navigation and replay require a deliberate tap, never a swipe.
      if (local) target.click();
      const cancel = e => {
        if (e.detail) {
          e.preventDefault();
          e.stopImmediatePropagation();
        }
      };
      nav.addEventListener('click', cancel, {capture: true, once: true});
      setTimeout(() => nav.removeEventListener('click', cancel, true), 200);
    }
  }
  nav.addEventListener('pointerup', finishSwipe);
  nav.addEventListener('pointercancel', finishSwipe);
  nav.addEventListener('lostpointercapture', finishSwipe);
  window.addEventListener('blur', () => {
    if (swipe) finishSwipe({type: 'pointercancel', pointerId: swipe.id});
  });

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
  function lensTexture(w, h, tabLens = false) {
    const scale = Math.min(2, devicePixelRatio);
    const map = displacementMap(w, h, h/2, 'pill', scale, tabLens);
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
  const artwork = [...document.querySelectorAll('.word, .creative')].map(svg => ({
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
  const overlaps = (a,b) => a.right > b.left && a.left < b.right && a.bottom > b.top && a.top < b.bottom;
  // Reuse the artwork pass at a much smaller resolution for contrast.
  // Keep the probe separate from the tinted glass so it cannot feed back.
  const probe = document.createElement('canvas').getContext('2d', {willReadFrequently:true});
  const headings = [...document.querySelectorAll('.studies button, .lab-head h2, .roles li, .credits > *')];
  const identity = document.querySelector('.identity');
  const studies = document.querySelector('.studies');
  const columns = 12;
  let lastProbe = 0;
  function adaptContrast(box) {
    for (const node of headings) {
      const rect = node.getBoundingClientRect();
      if (!overlaps(box, rect)) continue;
      const style = getComputedStyle(node);
      probe.fillStyle = style.color;
      probe.font = style.fontWeight + ' ' + style.fontSize + ' ' + style.fontFamily;
      probe.textBaseline = 'middle';
      probe.globalAlpha = Number(getComputedStyle(node.closest('.identity, .studies') || node).opacity);
      probe.fillText(node.lastChild.textContent.trim(), rect.left, rect.top + rect.height / 2, rect.width);
    }
    probe.globalAlpha = 1;
    const {width, height} = probe.canvas;
    const pixels = probe.getImageData(0, 0, width, height).data;
    visibleTabs.forEach((tab, i) => {
      let sum = 0;
      // Sample the icon and caption, excluding the gaps between tabs.
      for (let y = 1; y < height - 1; y++) {
        for (let x = 2; x < columns - 2; x++) {
          const p = 4 * (y * width + i * columns + x);
          sum += (.213 * pixels[p] + .715 * pixels[p+1] + .072 * pixels[p+2]) * pixels[p+3];
        }
      }
      const light = sum / ((height - 2) * (columns - 4) * 255 * 255);
      // Different on/off thresholds prevent shimmering on moving chrome.
      const bright = light > (tab.classList.contains('bright') ? .43 : .56);
      const lit = light > (tab.classList.contains('lit') ? .075 : .14);
      tab.classList.toggle('bright', bright);
      tab.classList.toggle('lit', lit);
    });
  }
  function paintSample(surface, contrast = false) {
    const {ctx:buffer, w, h, scale} = surfaces.get(surface);
    const ctx = contrast ? probe : buffer;
    if (!ctx || !w || !surface.offsetWidth || (surface === scrollEdge && !edgeAmount)) return;
    if (contrast && ctx.canvas.width !== visibleTabs.length * columns) {
      ctx.canvas.width = visibleTabs.length * columns;
      ctx.canvas.height = 10;
    }
    const zoom = surface === loupe ? 1.42 : 1;
    const box = surface.getBoundingClientRect();
    ctx.setTransform(1,0,0,1,0,0);
    ctx.clearRect(0,0,ctx.canvas.width,ctx.canvas.height);
    ctx.setTransform(contrast ? ctx.canvas.width/w : scale,0,0,contrast ? ctx.canvas.height/h : scale,0,0);
    if (contrast) {
      for (const background of [document.documentElement, document.body]) {
        ctx.fillStyle = getComputedStyle(background).backgroundColor;
        ctx.fillRect(0,0,w,h);
      }
    }
    if (surface === loupe) { ctx.fillStyle = 'black'; ctx.fillRect(0,0,w,h); }
    ctx.translate(w/2,h/2);
    ctx.scale(zoom,zoom);
    ctx.translate(-box.left-box.width/2, -box.top-box.height/2);
    const edge = surface === scrollEdge;
    function clearArt(rect) {
      ctx.fillStyle = '#000';
      ctx.fillRect(rect.left,rect.top,rect.width,rect.height);
    }
    for (const {svg, paths} of artwork) {
      const rect = svg.getBoundingClientRect();
      if (!overlaps(box,rect)) continue;
      if (edge) clearArt(rect);
      ctx.fillStyle = '#fff';
      if ((contrast || edge) && svg.parentNode === word) ctx.globalAlpha = Number(getComputedStyle(identity).opacity);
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
      if (!liveFrame && (!image.naturalWidth || (contrast && location.protocol === 'file:'))) continue;
      if (edge && !isZero) clearArt(rect);
      if (contrast || edge) ctx.globalAlpha = Number(getComputedStyle(isZero ? identity : canvas.parentNode).opacity);
      ctx.drawImage(image,rect.left,rect.top,rect.width,rect.height);
      ctx.globalAlpha = 1;
    }
    if (contrast) adaptContrast(box);
  }
  // Some WebKit compositors accept masked backdrop filters but don't draw
  // them. Reuse the artwork crop for a low-resolution soft edge there.
  if (!native) {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    scrollEdge.append(canvas);
    function resizeEdge() {
      const w = scrollEdge.offsetWidth, h = scrollEdge.offsetHeight;
      canvas.width = Math.ceil(w / 2);
      canvas.height = Math.ceil(h / 2);
      surfaces.set(scrollEdge, { ctx, w, h, scale: .5 });
    }
    resizeEdge();
    window.addEventListener('resize', resizeEdge);
  }
  // Reading only the two artwork canvases avoids snapshots of the document.
  const samples = [...surfaces.keys()].filter(element => element === nav || (element !== loupe && surfaces.get(element).ctx));
  let sampling = [], refreshFrame;
  function locateSamples() {
    refreshFrame = 0;
    const art = [...renderers, ...artwork.map(item => item.svg)].map(item => item.getBoundingClientRect());
    const previous = sampling;
    sampling = samples.filter(surface => {
      if (surface === scrollEdge && !edgeAmount) return false;
      const rect = surface.getBoundingClientRect();
      return art.some(box => overlaps(rect,box));
    });
    for (const surface of new Set([...previous,...sampling])) paintSample(surface);
    paintSample(nav, true);
  }
  function queueSamples() {
    if (samples.length && !refreshFrame) refreshFrame = requestAnimationFrame(locateSamples);
  }
  for (const event of ['scroll', 'resize']) window.addEventListener(event, queueSamples, {passive:true});
  studies.addEventListener('transitionend', queueSamples);
  reduced.addEventListener('change', queueSamples);
  stillZero.addEventListener('load', queueSamples);
  queueSamples();
  for (const canvas of renderers) {
    canvas.addEventListener('surfacepaint', () => {
      const magnifying = loupe.classList.contains('on') && canvas === renderers[0];
      if (!magnifying && !sampling.length) return;
      const bounds = canvas.getBoundingClientRect();
      const visible = sampling.filter(s => overlaps(bounds, s.getBoundingClientRect()));
      const underLoupe = magnifying && overlaps(bounds, loupe.getBoundingClientRect());
      if (!visible.length && !underLoupe) return;
      const measure = visible.includes(nav) && performance.now() - lastProbe >= 72;
      const probeOnly = native && !underLoupe;
      if (probeOnly && !measure) return;
      if (!frames.has(canvas)) frames.set(canvas, document.createElement('canvas').getContext('2d'));
      const copy = frames.get(canvas);
      const size = probeOnly ? 64 : canvas.width;
      if (copy.canvas.width !== size) copy.canvas.width = copy.canvas.height = size;
      copy.clearRect(0,0,size,size);
      copy.drawImage(canvas,0,0,size,size);
      for (const surface of visible) paintSample(surface);
      if (measure) {
        lastProbe = performance.now();
        paintSample(nav, true);
      }
      if (underLoupe) paintSample(loupe);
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
