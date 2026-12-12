(() => {
  const audio = document.querySelector('audio');
  const button = document.querySelector('.wave');
  let muted = false;
  let fade;
  try { muted = localStorage.getItem('h0mp-muted') === '1'; } catch {}

  function start() {
    if (muted || document.hidden || !audio.paused) return;
    audio.volume = 0;
    // Browsers may require the first play call to be inside a user gesture.
    audio.play().catch(() => button.setAttribute('aria-pressed', 'false'));
  }

  audio.addEventListener('playing', () => {
    button.setAttribute('aria-pressed', 'true');
    cancelAnimationFrame(fade);
    const since = performance.now();
    function rise(now) {
      const progress = Math.min(1, Math.max(0, (now - since) / 1300));
      audio.volume = .64 * progress;
      if (progress < 1) fade = requestAnimationFrame(rise);
    }
    fade = requestAnimationFrame(rise);
  });
  audio.addEventListener('pause', () => {
    cancelAnimationFrame(fade);
    button.setAttribute('aria-pressed', 'false');
  });
  button.addEventListener('click', () => {
    muted = !audio.paused;
    if (muted) audio.pause();
    else start();
    try { localStorage.setItem('h0mp-muted', muted ? '1' : '0'); } catch {}
  });
  for (const name of ['click', 'pointerup', 'keydown']) {
    window.addEventListener(name, event => {
      if (!button.contains(event.target) && event.key !== 'Tab') start();
    }, { capture: true, passive: true });
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) audio.pause();
    else start();
  });
  button.hidden = false;
  start();
})();
