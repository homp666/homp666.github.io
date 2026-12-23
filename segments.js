import { Spring } from './vendor/liquid-glass-surfaces/src/glass/springs.js';

const reduced = matchMedia('(prefers-reduced-motion: reduce)');

// The radio group keeps native tab, arrow-key and assistive technology behavior.
// Travel is in units of one segment, so resizing doesn't shift either endpoint.
export function attachSegment(track) {
  const choices = [...track.querySelectorAll('input')];
  const index = () => choices.findIndex(choice => choice.checked);
  const lastIndex = choices.length - 1;
  track.style.setProperty('--count', choices.length);
  const spring = new Spring(index());
  let drag, frame, last, dragged;

  function draw() {
    track.style.setProperty('--position', spring.x * 100 + '%');
  }
  function tick(now) {
    spring.step(Math.min(.064, Math.max(0, now - last) / 1000));
    last = now;
    if (spring.settled(.001) || reduced.matches) {
      spring.snap(index());
      frame = 0;
    } else frame = requestAnimationFrame(tick);
    draw();
  }
  function settle(velocity) {
    cancelAnimationFrame(frame);
    if (reduced.matches || !track.closest('dialog').open) {
      spring.snap(index());
      draw();
      return;
    }
    if (velocity !== undefined) spring.v = velocity;
    spring.setParams({ stiffness: 540, dampingRatio: velocity ? .87 : 1 }).setTarget(index());
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }
  function move(event) {
    if (!drag || drag.id !== event.pointerId) return;
    const dx = event.clientX - drag.x;
    if (!dragged) {
      if (Math.abs(dx) < 6) return;
      dragged = true;
      cancelAnimationFrame(frame);
      if (drag.grabbed) drag.from = spring.x;
      track.setPointerCapture(drag.id);
      track.classList.add('dragging');
    }
    const position = drag.from + dx / drag.width;
    const bound = Math.max(0, Math.min(lastIndex, position));
    const over = position - bound;
    spring.x = bound + over / (4 + 16 * Math.abs(over));
    draw();
    const history = drag.history;
    history.push([event.timeStamp, spring.x]);
    while (history.length > 1 && event.timeStamp - history[0][0] > 85) history.shift();
  }
  function release(event) {
    if (!drag || drag.id !== event.pointerId) return;
    const start = drag.history[0];
    drag = null;
    if (!dragged) return;
    track.classList.remove('dragging');
    const dt = event.timeStamp - start[0];
    const speed = dt > 0 && dt < 110 ? (spring.x - start[1]) * 1000 / dt : 0;
    const velocity = Math.min(4, Math.max(-4, speed));
    if (event.type === 'pointerup') {
      const target = Math.min(lastIndex, Math.max(0, Math.round(spring.x + velocity * .095)));
      if (target !== index()) choices[target].click();
      choices[target].focus({ preventScroll: true });
      settle(velocity);
    } else settle(0);
  }

  track.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0 || drag) return;
    dragged = false;
    const rect = track.getBoundingClientRect();
    const width = (rect.width - 8) / choices.length;
    const offset = (event.clientX - rect.left - 4) / width;
    const grabbed = offset >= spring.x && offset <= spring.x + 1;
    const from = grabbed ? spring.x : Math.min(lastIndex, Math.max(0, Math.floor(offset)));
    drag = { id: event.pointerId, x: event.clientX, width, from, grabbed, history: [[event.timeStamp, from]] };
    event.target.setPointerCapture(event.pointerId);
  });
  track.addEventListener('pointermove', move);
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    track.addEventListener(name, event => {
      // Capture passes from the pressed radio to the track when a drag starts.
      if (name === 'lostpointercapture' && track.hasPointerCapture(event.pointerId)) return;
      release(event);
    });
  }
  track.addEventListener('click', event => {
    if (dragged && event.detail) event.preventDefault();
  }, true);
  draw();
  return () => { if (!drag && spring.target !== index()) settle(); };
}
