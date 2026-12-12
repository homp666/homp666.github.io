(() => {
  const intro = document.querySelector('.intro');
  const number = intro.querySelector('span');
  const track = intro.querySelector('.track');
  const replay = document.querySelector('.replay');
  const scrollLink = document.querySelector('.scroll');
  const scrollLabel = scrollLink.querySelector('span');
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
    play(intro, { transform: 'none' }, 920, 200, { transform: 'translateY(-101%)' });
    document.querySelectorAll('.letter').forEach((letter, i) => {
      play(letter, { transform: 'translateY(110%)' }, 1100, 280 + i * 110);
    });
    play(document.querySelector('.zero'), {
      transform: 'perspective(850px) translateY(65%) rotateY(-110deg) rotate(-70deg) scale(.3)',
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
  function updateScrollLink() {
    if (scrollY > 0 && !intro.hidden) stop();
    const atEnd = scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
    const destination = atEnd ? '#top' : '#creative';
    if (scrollLink.hash !== destination) {
      scrollLink.setAttribute('href', destination);
      scrollLabel.textContent = atEnd ? 'Back to top' : 'Scroll down';
    }
  }
  window.addEventListener('scroll', updateScrollLink, { passive: true });
  window.addEventListener('resize', updateScrollLink);
  document.documentElement.classList.remove('starting');
  if (!location.hash && !scrollY) start();
})();
