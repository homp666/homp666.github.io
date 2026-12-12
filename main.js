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
    play(document.querySelector('.zero'), {
      transform: 'perspective(850px) translate(55%, 72%) rotateY(-120deg) rotate(-110deg) scale(.28)',
      opacity: 0
    }, 1450, 310);
    document.querySelectorAll('.roles li').forEach((role, i) => {
      play(role, { transform: 'translateY(100%)', opacity: 0 }, 740, 660 + 65 * i);
    });
    play(document.querySelector('nav'), { transform: 'translateY(-60%)', opacity: 0 }, 850, 660);
    const spin = play(document.querySelector('.mark'), { transform: 'rotate(-150deg)' }, 1100, 660);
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
  for (const link of document.querySelectorAll('nav a,.actions > *, .lab-head a')) {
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
