(() => {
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
  for (const link of nav.querySelectorAll('a')) {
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
  for (const surface of document.querySelectorAll('.glass')) {
    surface.addEventListener('pointermove', event => {
      if (reduced.matches) return;
      const { left, width } = surface.getBoundingClientRect();
      surface.style.setProperty('--light', (event.clientX - left) / width * 100 + '%');
    }, { passive: true });
  }

  // The red and green channels describe offsets toward the capsule's
  // centerline. Only the rounded rim bends the scene behind the dock.
  function buildRefraction() {
    if (!CSS.supports('backdrop-filter', 'url(#refraction)')) return;
    const map = document.createElement('canvas');
    const w = map.width = nav.offsetWidth;
    const h = map.height = nav.offsetHeight;
    const r = h / 2;
    const ctx = map.getContext('2d');
    const pixels = ctx.createImageData(w,h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const dx = x + .5 - Math.max(r, Math.min(w-r, x+.5));
        const dy = y + .5 - r;
        const distance = Math.hypot(dx, dy);
        const strength = 115 * Math.pow(Math.max(0, 1 - (r-distance)/13), 2) / Math.max(distance,1);
        const i = 4 * (y*w+x);
        pixels.data[i] = 128 - strength*dx;
        pixels.data[i+1] = 128 - strength*dy;
        pixels.data[i+3] = 255;
      }
    }
    ctx.putImageData(pixels,0,0);
    document.querySelector('#refraction feImage').setAttribute('href', map.toDataURL());
    nav.classList.add('refracting');
  }
  new ResizeObserver(() => {
    nav.classList.remove('measured');
    updateSection();
    moveLens(hovered || active);
    buildRefraction();
    requestAnimationFrame(() => nav.classList.add('measured'));
  }).observe(nav);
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
