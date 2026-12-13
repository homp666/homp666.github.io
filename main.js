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
  const sky = intro.querySelector('.starfield');
  const ink = sky.getContext('2d');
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
    if (sky.width > 1) sky.width = sky.height = 1;
  }

  function play(element, from, duration, delay = 0, to = { transform: 'none', opacity: 1 }) {
    const animation = element.animate([from, to], { duration, delay, easing: ease, fill: 'both' });
    animations.push(animation);
    return animation;
  }

  // Use the same five-point silhouette for every star and the opening iris.
  const star = new Path2D();
  const tau = Math.PI * 2;
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? .39 : 1;
    star.lineTo(Math.sin(i * tau / 10) * r, -Math.cos(i * tau / 10) * r);
  }
  star.closePath();

  function smooth(t) {
    t = clamp(t, 0, 1);
    return t * t * (3 - 2 * t);
  }
  function stamp(x, y, radius, angle, color) {
    ink.save();
    ink.translate(x, y);
    ink.rotate(angle);
    ink.scale(radius, radius);
    ink.fillStyle = color;
    ink.fill(star);
    ink.restore();
  }

  function drawSky(t, dust) {
    const w = sky.clientWidth, h = sky.clientHeight;
    if (!w || !h) return;
    const scale = Math.min(devicePixelRatio, 2, Math.sqrt(2100000 / (w * h)));
    const width = Math.round(w * scale), height = Math.round(h * scale);
    if (sky.width !== width || sky.height !== height) {
      sky.width = width;
      sky.height = height;
    }
    ink.setTransform(width / w, 0, 0, height / h, width / 2, height / 2);
    ink.fillStyle = '#000';
    ink.fillRect(-w / 2, -h / 2, w, h);
    const r = Math.min(w * .138, h * .145, 190);
    const open = clamp((t - 1.42) / .64, 0, 1);
    const arrive = 1 - Math.pow(1 - Math.min(t / .8, 1), 4);
    const gather = smooth((t - 1.06) / .36);
    const halo = ink.createRadialGradient(0, 0, 0, 0, 0, 2.9 * r);
    halo.addColorStop(0, '#ffc63240');
    halo.addColorStop(.45, '#ffae1112');
    halo.addColorStop(1, '#ff990000');
    ink.globalAlpha = arrive * (1 - open);
    ink.fillStyle = halo;
    ink.fillRect(-3*r, -3*r, 6*r, 6*r);

    // The nearer stars travel faster as the viewer moves into the scene.
    const count = clamp(Math.round(w * h / 4800), 95, dust.length);
    for (let i = 0; i < count; i++) {
      const {u, v, z, phase} = dust[i];
      const depth = 1 + z * (.11 * t + 3.8 * open * open);
      const x = u * w * depth, y = v * h * depth;
      if (Math.hypot(x, y) < r * 1.14) continue;
      ink.globalAlpha = (.3 + .7 * z) * (.72 + .28 * Math.sin(t * 4 + phase));
      if (i % 11 === 0) {
        stamp(x, y, (2 + z * 4) * depth, phase + t * .23, '#ffdb71');
      } else {
        ink.fillStyle = i % 4 ? '#fff' : '#ffdc94';
        ink.beginPath();
        ink.arc(x, y, (.28 + z * .92) * depth, 0, tau);
        ink.fill();
      }
    }
    ink.globalAlpha = 1;

    // Project seven trailing stars onto a tilted orbit before they converge.
    ink.save();
    ink.rotate(-.36);
    ink.lineCap = 'round';
    for (let i = 0; i < 7 && gather < 1; i++) {
      const a = i * tau / 7 + .68 * t - 2.55 * (1 - arrive) + gather * 1.46;
      const size = .075 + .038 * Math.cos(i * 3.2) + .022 * Math.sin(a);
      const distance = r * (1 + (1 - arrive) * 2.1) * (1 - gather);
      const rx = distance * (2.74 + .13 * Math.cos(i * 4));
      const ry = distance * (1.31 + .1 * Math.sin(i * 5));
      const tail = .31 + .5 * (1 - arrive) + gather * .5;
      const x = rx * Math.cos(a), y = ry * Math.sin(a);
      const streak = ink.createLinearGradient(rx * Math.cos(a - tail), ry * Math.sin(a - tail), x, y);
      streak.addColorStop(0, '#ffcc3300');
      streak.addColorStop(1, '#ffdc7799');
      ink.globalAlpha = arrive;
      ink.strokeStyle = streak;
      ink.lineWidth = Math.max(.6, r * .006);
      ink.beginPath();
      ink.ellipse(0, 0, rx, ry, 0, a - tail, a);
      ink.stroke();
      stamp(x, y, r * size + 2, a * .64, i % 3 ? '#ffcd36' : '#fff0b2');
    }
    ink.restore();

    const angle = -.96 * (1 - arrive) + .17 * open;
    const radius = r * (.12 + .88 * arrive + .06 * Math.sin(arrive * Math.PI) - .13 * gather)
      + Math.hypot(w, h) * 1.38 * Math.pow(open, 2.6);
    const gold = ink.createLinearGradient(-.55, -1, .48, 1);
    gold.addColorStop(0, '#ffe880');
    gold.addColorStop(.48, '#ffce31');
    gold.addColorStop(1, '#ffb817');
    stamp(0, 0, radius, angle, gold);
    if (t > .46 && t < 1.16) {
      const x = ((t - .46) / .7 - .5) * 3.8;
      const shine = ink.createLinearGradient(x - .45, 0, x + .45, .38);
      shine.addColorStop(0, '#ffffed00');
      shine.addColorStop(.52, '#ffffed9c');
      shine.addColorStop(1, '#ffffed00');
      stamp(0, 0, radius, angle, shine);
    }
    if (open > 0) {
      // Cut through the canvas to reveal the live page inside the star.
      const cutout = radius - r * .87 * (1 - smooth(open / .32));
      ink.globalCompositeOperation = 'destination-out';
      stamp(0, 0, cutout, angle, '#000');
      ink.globalCompositeOperation = 'source-over';
    }
  }

  function start() {
    stop();
    if (reduced.matches || !ink) return;
    intro.hidden = false;
    intro.setAttribute('data-covering', '');
    const dust = Array.from({length: 360}, () => ({
      u: Math.random() - .5, v: Math.random() - .5, z: Math.random(), phase: Math.random() * tau
    }));
    // Shader compilation on a cold load can delay the first painted frame.
    // Start the clock on that frame so the passing stars are never skipped.
    let previous, t = 0;
    let opening = false;
    function count() {
      const now = performance.now();
      const dt = previous == null ? 0 : (now - previous) / 1000;
      previous = now;
      t += opening ? dt : Math.min(.085, dt);
      const progress = smooth(t / 1.33);
      number.textContent = String(Math.floor(progress * 100)).padStart(2, '0');
      track.style.transform = 'scaleX(' + progress + ')';
      if (!opening && t >= 1.42) {
        opening = true;
        reveal();
      }
      if (t >= 2.06) {
        intro.hidden = true;
        sky.width = sky.height = 1;
        return;
      }
      drawSky(t, dust);
      frame = requestAnimationFrame(count);
    }
    number.textContent = '00';
    track.style.transform = 'scaleX(0)';
    drawSky(0, dust);
    frame = requestAnimationFrame(count);
  }

  function reveal() {
    intro.removeAttribute('data-covering');
    play(number, { opacity: 1 }, 220, 30, { opacity: 0 });
    play(track, { opacity: 1 }, 220, 30, { opacity: 0 });
    document.querySelectorAll('.letter').forEach((letter, i) => {
      play(letter, { transform: 'translateY(110%) skewY(9deg)' }, 1080, 80 + i * 80);
    });
    const spin = play(document.querySelector('.zero'), {
      transform: 'perspective(850px) translate(55%, 72%) rotateY(-120deg) rotate(-110deg) scale(.28)',
      opacity: 0
    }, 1290, 100);
    document.querySelectorAll('.roles li').forEach((role, i) => {
      play(role, { transform: 'translateY(100%)', opacity: 0 }, 690, 430 + 55 * i);
    });
    const edge = matchMedia('(max-width: 720px) and (orientation: portrait)').matches ? 75 : -75;
    play(document.querySelector('.dock'), { transform: `translateY(${edge}%) scale(.78)`, opacity: 0 }, 860, 450);
    play(document.querySelector('.actions'), { transform: 'translateY(60%)', opacity: 0 }, 720, 560);
    play(document.querySelector('.wave'), { opacity: 0 }, 670, 580);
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
  function advance(s, dt) {
    const x = s.value - s.target;
    const v = s.velocity;
    const half = s.damping / 2;
    const discriminant = half * half - s.stiffness;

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
      s.velocity = decay * (v * cos - ((half * v + s.stiffness * x) / omega) * sin);
    }
  }

  const tabs = [...nav.querySelectorAll('.tabs > *')];
  const mirror = selection.querySelector('.mirror');
  for (const tab of tabs) {
    const face = document.createElement('span');
    for (const child of tab.childNodes) face.append(child.cloneNode(true));
    mirror.append(face);
  }
  let active, swipe, springFrame, springTime;
  const slide = { value: 0, target: 0, velocity: 0, stiffness: 440, damping: 32 };
  const lift = { value: 0, target: 0, velocity: 0, stiffness: 620, damping: 36 };
  let tabWidth = 0, tabHeight = 0, firstLeft = 0, railWidth = 1;
  let glide = 0, contactLight = 0;

  function paintSelection() {
    const depth = Math.max(0, lift.value);
    const stretch = Math.min(.08, Math.abs(slide.velocity) / 8600);
    const center = slide.value + tabWidth / 2;
    // Give the two adjoining icons room while the lens straddles a divider.
    const between = Math.sin(Math.PI * (slide.value - firstLeft) / (tabWidth || 1)) ** 2;
    const width = tabWidth * (1 + (.235 + .13 * between) * depth + stretch);
    const height = tabHeight * (1 + .37 * depth - stretch * .36);
    nav.style.setProperty('--lens-left', center - width / 2 + 'px');
    nav.style.setProperty('--lens-center', center + 'px');
    nav.style.setProperty('--lens-width', width + 'px');
    nav.style.setProperty('--lens-height', height + 'px');
    nav.style.setProperty('--zoom', 1 + .19 * depth);
    nav.style.setProperty('--compression', 1 - .18 * depth * between);
    nav.classList.toggle('refracting', depth > .015);

    // Let a faster swipe sweep the reflection around the bevel. Decay even
    // when the finger stops moving but remains in contact with the glass.
    const speed = clamp((glide + slide.velocity) / 950, -1, 1);
    const light = .28 * depth + .14 * Math.abs(speed) + contactLight;
    selection.style.setProperty('--glint-power', clamp(light, 0, 1).toFixed(3));
    selection.style.setProperty('--glint-angle', ((center / railWidth - .5) * 32 + speed * 16).toFixed(2) + 'deg');
  }
  function step(spring, dt) {
    advance(spring, dt);
    if (Math.abs(spring.value - spring.target) > .01 || Math.abs(spring.velocity) > .1) return true;
    spring.value = spring.target;
    spring.velocity = 0;
    return false;
  }
  function tick(now) {
    const dt = clamp((now - springTime) / 1000, 0, .08);
    springTime = now;
    const moving = !swipe?.dragging && step(slide, dt);
    const rising = step(lift, dt);
    glide *= Math.exp(-dt / .105);
    if (Math.abs(glide) < 1) glide = 0;
    contactLight *= Math.exp(-dt / .085);
    if (contactLight < .003) contactLight = 0;
    springFrame = moving || rising || glide || contactLight ? requestAnimationFrame(tick) : 0;
    paintSelection();
  }
  function wakeSpring() {
    if (springFrame) return;
    springTime = performance.now();
    springFrame = requestAnimationFrame(tick);
  }
  function moveLens(link, snap = false, velocity = 0) {
    slide.target = link.offsetLeft;
    lift.target = swipe && !reduced.matches ? 1 : 0;
    if (snap || reduced.matches || document.hidden) {
      cancelAnimationFrame(springFrame);
      slide.value = slide.target;
      lift.value = lift.target;
      glide = contactLight = lift.velocity = slide.velocity = springFrame = 0;
      paintSelection();
      return;
    }
    if (velocity) slide.velocity = clamp(velocity, -900, 900);
    wakeSpring();
  }
  function updateSection() {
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
    nav.style.setProperty('--rail-width', railWidth + 'px');
    for (const [i, tab] of tabs.entries()) mirror.children[i].hidden = tab.hidden;
    prepareAperture(tabWidth * 1.235, tabHeight * 1.37);
    updateSection();
    moveLens(active, true);
    nav.classList.add('measured');
  }
  new ResizeObserver(placeSelection).observe(nav);
  reduced.addEventListener('change', () => requestAnimationFrame(placeSelection));

  // Lift on contact. The optical layer follows the finger between tabs.
  nav.addEventListener('pointerdown', event => {
    const link = event.target.closest('a, button');
    if (!event.isPrimary || event.button !== 0 || !link || swipe) return;
    swipe = { id: event.pointerId, start: event.clientX, last: event.clientX,
      time: event.timeStamp, link, target: link };
    link.setPointerCapture(event.pointerId);
    contactLight = .23;
    nav.classList.toggle('lifted', !reduced.matches);
    moveLens(link);
  });
  nav.addEventListener('pointermove', event => {
    if (swipe?.id !== event.pointerId) return;
    const dx = event.clientX - swipe.start;
    if (!swipe.dragging && Math.abs(dx) < 6) return;
    swipe.dragging = true;
    if (!reduced.matches) {
      const speed = 1000 * (event.clientX - swipe.last) / Math.max(5, event.timeStamp - swipe.time);
      glide = .32 * glide + .68 * clamp(speed, -1400, 1400);
      wakeSpring();
    }
    swipe.time = event.timeStamp;
    swipe.last = event.clientX;
    const visible = tabs.filter(tab => !tab.hidden);
    slide.velocity = 0;
    slide.value = clamp(swipe.link.offsetLeft + dx, home.offsetLeft, visible.at(-1).offsetLeft);
    swipe.target = visible.reduce((best, tab) =>
      Math.abs(tab.offsetLeft - slide.value) < Math.abs(best.offsetLeft - slide.value) ? tab : best);
    paintSelection();
  });
  function finishSwipe(event) {
    if (swipe?.id !== event.pointerId) return;
    const { target, dragging } = swipe;
    const speed = glide;
    glide = 0;
    swipe = null;
    nav.classList.remove('lifted');
    const local = (target === home || target === lab) && event.type === 'pointerup';
    moveLens(local ? target : active, false, speed);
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
  function opticalFilter(w, h, strength, dispersion = 0) {
    const scale = Math.min(2, devicePixelRatio);
    const map = displacementMap(w, h, h/2, 'pill', scale);
    const data = document.createElement('canvas');
    data.width = map.width;
    data.height = map.height;
    const ctx = data.getContext('2d');
    if (!ctx) return;
    ctx.putImageData(new ImageData(map.pixels, map.width, map.height), 0, 0);
    // Fresh ids avoid stale filter caches after a resize or orientation change.
    const filter = template.cloneNode(true);
    filter.id = 'lens-' + (++nextFilter);
    const image = filter.querySelector('feImage');
    image.setAttribute('width', w);
    image.setAttribute('height', h);
    image.setAttribute('href', data.toDataURL());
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
    return { filter, scale, width: map.width, height: map.height };
  }
  let apertureFilter;
  function prepareAperture(w, h) {
    // Size the optical map once per layout, then stretch it with the spring.
    const mask = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+w+' '+h+
      '" preserveAspectRatio="none"><rect width="100%" height="100%" rx="'+h/2+'"/></svg>';
    nav.style.setProperty('--aperture', 'url("data:image/svg+xml,' + encodeURIComponent(mask) + '")');
    // Magnify the face without splitting its text and icons into RGB copies.
    const lens = opticalFilter(w, h, h * .135);
    if (!lens) return;
    const map = lens.filter.querySelector('feImage');
    map.setAttribute('width', '100%');
    map.setAttribute('height', '100%');
    selection.style.setProperty('--bend', 'url(#'+lens.filter.id+')');
    apertureFilter?.remove();
    apertureFilter = lens.filter;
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
  const frames = new Map();
  const overlaps = (a,b) => a.right > b.left && a.left < b.right && a.bottom > b.top && a.top < b.bottom;
  function paintSample(surface) {
    const {ctx, w, h, scale} = surfaces.get(surface);
    if (!ctx || !w || !surface.offsetWidth) return;
    const zoom = surface === loupe ? 1.42 : 1;
    const box = surface.getBoundingClientRect();
    ctx.setTransform(1,0,0,1,0,0);
    ctx.clearRect(0,0,ctx.canvas.width,ctx.canvas.height);
    ctx.setTransform(scale,0,0,scale,0,0);
    if (surface === loupe) { ctx.fillStyle = 'black'; ctx.fillRect(0,0,w,h); }
    ctx.translate(w/2,h/2);
    ctx.scale(zoom,zoom);
    ctx.translate(-box.left-box.width/2, -box.top-box.height/2);
    ctx.fillStyle = '#fff';
    for (const {svg, paths} of artwork) {
      if (!overlaps(box,svg.getBoundingClientRect())) continue;
      for (const {node,path,x} of paths) {
        const m = node.getScreenCTM();
        if (!m) continue;
        ctx.save();
        ctx.transform(m.a,m.b,m.c,m.d,m.e,m.f);
        ctx.translate(x,0);
        ctx.fill(path,'evenodd');
        ctx.restore();
      }
    }
    for (const canvas of renderers) {
      const still = canvas === renderers[0] && !canvas.parentNode.classList.contains('live');
      const image = still ? (stillZero.naturalWidth && stillZero) : frames.get(canvas)?.canvas;
      if (!image) continue;
      const rect = canvas.getBoundingClientRect();
      if (overlaps(box,rect)) ctx.drawImage(image,rect.left,rect.top,rect.width,rect.height);
    }
  }
  // Reading only the two artwork canvases avoids snapshots of the document.
  const samples = [...surfaces.keys()].filter(element => element !== loupe && surfaces.get(element).ctx);
  let sampling = [], refreshFrame;
  function locateSamples() {
    refreshFrame = 0;
    const art = [...renderers, ...artwork.map(item => item.svg)].map(item => item.getBoundingClientRect());
    const previous = sampling;
    sampling = samples.filter(surface => {
      const rect = surface.getBoundingClientRect();
      return art.some(box => overlaps(rect,box));
    });
    for (const surface of new Set([...previous,...sampling])) paintSample(surface);
  }
  function queueSamples() {
    if (samples.length && !refreshFrame) refreshFrame = requestAnimationFrame(locateSamples);
  }
  for (const event of ['scroll', 'resize']) window.addEventListener(event, queueSamples, {passive:true});
  queueSamples();
  for (const canvas of renderers) {
    canvas.addEventListener('surfacepaint', () => {
      const magnifying = loupe.classList.contains('on') && canvas === renderers[0];
      if (!magnifying && !sampling.length) return;
      const bounds = canvas.getBoundingClientRect();
      const visible = sampling.filter(s => overlaps(bounds, s.getBoundingClientRect()));
      const underLoupe = magnifying && overlaps(bounds, loupe.getBoundingClientRect());
      if (!visible.length && !underLoupe) return;
      if (!frames.has(canvas)) frames.set(canvas, document.createElement('canvas').getContext('2d'));
      const copy = frames.get(canvas);
      if (copy.canvas.width !== canvas.width) copy.canvas.width = copy.canvas.height = canvas.width;
      copy.clearRect(0,0,canvas.width,canvas.height);
      copy.drawImage(canvas,0,0);
      for (const surface of visible) paintSample(surface);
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
