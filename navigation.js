import { createLiquidTabs } from './vendor/liquid-glass-surfaces/glass/index.js';

// Keep the SVGs and destinations in the HTML as the single source of truth.
export function mountNavigation(nav, backdrop) {
  const host = nav.querySelector('.glass-host');
  const fallback = nav.querySelector('.tabs');
  const actions = Array.from(fallback.children);
  const labels = actions.map(action => action.textContent.trim());
  const icons = actions.map(action =>
    Array.from(action.querySelectorAll('path'), path => ({
      shape: new Path2D(path.getAttribute('d')),
      stroke: Number(path.getAttribute('stroke-width'))
    }))
  );
  function drawIcon(ctx, index, size) {
    ctx.scale(size / 24, size / 24);
    ctx.lineCap = ctx.lineJoin = 'round';
    for (const {shape, stroke} of icons[index]) {
      if (stroke) {
        ctx.lineWidth = stroke;
        ctx.stroke(shape);
      } else ctx.fill(shape);
    }
  }

  const simple = matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active), (prefers-contrast: more)');
  const opaque = matchMedia('(prefers-reduced-transparency: reduce)');
  let tabs, size, rebuild, reset;
  const current = () => actions[1].hasAttribute('aria-current') ? 1 : 0;
  function sync() {
    clearTimeout(reset);
    if (!tabs?.interacting) tabs?.select(current());
  }
  // The original onSelect previews a tab on pointerdown. Only commit a page
  // action on release. A vertical pull, cancellation or swipe over an action
  // must never start the intro or open another browser tab.
  function onCommit(index, dragged) {
    clearTimeout(reset);
    if (index === null || (dragged && index >= 2)) return sync();
    actions[index].click();
    if (index >= 2) reset = setTimeout(sync, 280);
  }
  function unmount() {
    clearTimeout(reset);
    tabs?.destroy();
    tabs = null;
    size = null;
    fallback.hidden = false;
  }
  function mount() {
    const {clientWidth: width, clientHeight: height} = host;
    const density = window.devicePixelRatio || 1;
    const key = [width, height, density, opaque.matches].join('/');
    if (simple.matches || !width || !height) return unmount();
    if (key === size) return;
    const focused = host.contains(document.activeElement);
    unmount();
    // Two horizontal insets of height / 16, per the component's geometry.
    const barHeight = Math.min(height, Math.floor(width / (labels.length + .125)));
    const tabWidth = (width - barHeight / 8) / labels.length;
    try {
      tabs = createLiquidTabs({
        host, labels, selected: current(), label: 'Main navigation',
        height: barHeight, tabWidth, resolution: 2 / density,
        theme: 'dark', frost: opaque.matches ? 1 : .7, accentColor: '#3294ff', contourOpacity: .32,
        drawIcon, backdrop, onCommit
      });
      size = key;
      fallback.hidden = true;
      host.querySelector('canvas').addEventListener('webglcontextlost', event => {
        if (host.contains(event.target)) unmount();
      }, {once: true});
      if (focused) host.querySelector('[aria-selected="true"]').focus({preventScroll: true});
    } catch (error) {
      unmount();
      // Ignore the ResizeObserver's initial notification after a failed mount.
      size = key;
      console.warn('Liquid Glass unavailable, using HTML navigation.', error);
    }
  }
  function scheduleMount() {
    clearTimeout(rebuild);
    rebuild = setTimeout(mount, 110);
  }
  new ResizeObserver(scheduleMount).observe(host);
  window.addEventListener('resize', scheduleMount);
  simple.addEventListener('change', mount);
  opaque.addEventListener('change', mount);
  mount();
  return { sync, refresh: () => tabs?.refresh(), get ready() { return !!tabs; } };
}
