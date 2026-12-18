import { mountTabs } from './vendor/liquid-glass-surfaces/website/glass-demo.js?v=29';
import { Spring } from './vendor/liquid-glass-surfaces/src/glass/springs.js';

(() => {
  const panels = [...document.querySelectorAll('main > [role="tabpanel"]')];
  const stage = document.querySelector('.glass-stage');
  const root = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const solidGlass = matchMedia('(prefers-reduced-transparency: reduce), (prefers-contrast: more)');
  const avatar = document.querySelector('.avatar');
  const rust = document.querySelector('.rust-logo');
  const knot = document.querySelector('#knot');

  const logo = document.querySelector('.word');
  const letters = [...logo.querySelectorAll('path')].map(node => new Path2D(node.getAttribute('d')));
  const overlaps = (a,b) => a.width && b.width && a.right > b.left && a.left < b.right && a.bottom > b.top && a.top < b.bottom;
  function paintLogo(ctx, box) {
    if (!overlaps(box, logo.getBoundingClientRect())) return;
    const m = logo.getScreenCTM();
    if (!m) return;
    ctx.save();
    ctx.transform(m.a, m.b, m.c, m.d, m.e, m.f);
    ctx.fillStyle = getComputedStyle(logo).color;
    for (const letter of letters) ctx.fill(letter, 'evenodd');
    ctx.restore();
  }

  // Draw the visible slice of the portfolio in viewport coordinates. The tabs
  // sample this separate canvas, so they never refract their own previous frame.
  const captions = new Map(panels.map(panel => [
    panel, panel.querySelectorAll('p, h2, h3, a, span, time, li, summary, button[aria-controls], .byline')
  ]));
  let visiblePanel = panels.find(panel => !panel.hidden);
  const range = document.createRange();
  function paintBackdrop(ctx, box) {
    const style = getComputedStyle(root);
    ctx.fillStyle = style.backgroundColor;
    ctx.fillRect(box.left, box.top, box.width, box.height);
    if (solidGlass.matches) return;
    if (visiblePanel.id === 'home') {
      paintLogo(ctx, box);
      const mark = rust.getBoundingClientRect();
      if (rust.naturalWidth && overlaps(box, mark)) ctx.drawImage(rust, mark.left, mark.top, mark.width, mark.height);
      const model = knot.getBoundingClientRect();
      if (overlaps(box, model)) ctx.drawImage(knot, model.left, model.top, model.width, model.height);
    }
    const face = visiblePanel.id === 'github' && avatar.getBoundingClientRect();
    if (face && avatar.naturalWidth && overlaps(box, face)) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(face.left + face.width / 2, face.top + face.height / 2, face.width / 2, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(avatar, face.left, face.top, face.width, face.height);
      ctx.restore();
    }
    // Mirror the scroll-edge fade without doubling the contrast of type under the labels.
    ctx.save();
    ctx.globalAlpha = .24;
    ctx.textBaseline = 'middle';
    for (const element of captions.get(visiblePanel)) {
      if (!overlaps(box, element.getBoundingClientRect())) continue;
      const style = getComputedStyle(element);
      ctx.font = style.fontWeight + ' ' + style.fontSize + ' ' + style.fontFamily;
      ctx.fillStyle = style.color;
      for (const node of element.childNodes) {
        if (node.nodeType !== Node.TEXT_NODE || !node.textContent.trim()) continue;
        range.selectNodeContents(node);
        const lines = range.getClientRects();
        if (lines.length === 1) {
          const rect = lines[0];
          ctx.fillText(node.textContent.trim(), rect.left, rect.top + rect.height / 2, rect.width);
          continue;
        }
        // Keep wrapped text on its actual lines as it passes behind the bar.
        for (const word of node.textContent.matchAll(/\S+/g)) {
          range.setStart(node, word.index);
          range.setEnd(node, word.index + word[0].length);
          const rect = range.getBoundingClientRect();
          if (overlaps(box, rect)) ctx.fillText(word[0], rect.left, rect.top + rect.height / 2, rect.width);
        }
      }
    }
    ctx.restore();
  }

  // Retarget live values, including their velocity, when another tab interrupts.
  // Only the selected panel participates in layout and keyboard navigation.
  const moving = new Map();
  let lastFrame, panelFrame;
  function target(panel, enter, direction) {
    const distance = reduced.matches ? 0 : direction * 16;
    let state = moving.get(panel);
    if (!state) {
      state = {
        x: new Spring(enter ? distance : 0, { stiffness: 510, dampingRatio: 1 }),
        alpha: new Spring(enter ? 0 : 1),
      };
      moving.set(panel, state);
    }
    state.x.setTarget(enter ? 0 : -distance);
    state.alpha.setParams({ stiffness: reduced.matches ? 2000 : enter ? 700 : 1150, dampingRatio: 1 })
      .setTarget(enter ? 1 : 0);
    panel.inert = !enter;
    panel.style.top = enter ? '' : -window.scrollY + 'px';
    panel.hidden = false;
    paintPanel(panel, state);
  }
  function paintPanel(panel, { x, alpha }) {
    panel.style.opacity = Math.max(0, Math.min(1, alpha.x));
    panel.style.transform = reduced.matches ? '' : 'translate3d(' + x.x + 'px,0,0)';
  }
  function stepPanels(now) {
    const dt = Math.max(0, Math.min(64, now - lastFrame)) / 1000;
    lastFrame = now;
    for (const [panel, state] of moving) {
      state.alpha.step(dt);
      state.x.step(dt);
      if (state.alpha.settled(.004) && (reduced.matches || state.x.settled(.08))) {
        panel.hidden = panel !== visiblePanel;
        panel.inert = false;
        panel.style.top = panel.style.opacity = panel.style.transform = '';
        moving.delete(panel);
      } else paintPanel(panel, state);
    }
    panelFrame = moving.size ? requestAnimationFrame(stepPanels) : 0;
    if (!panelFrame) queueSamples();
  }
  function showPanel(panel) {
    if (visiblePanel === panel) {
      if (scrollY) window.scrollTo({ top: 0, behavior: reduced.matches ? 'instant' : 'smooth' });
      return;
    }
    const direction = Math.sign(panels.indexOf(panel) - panels.indexOf(visiblePanel));
    target(visiblePanel, false, direction);
    visiblePanel = panel;
    target(panel, true, direction);
    if (location.hash) history.replaceState(null, '', location.pathname + location.search);
    window.scrollTo({ top: 0, behavior: 'instant' });
    if (!panelFrame) {
      lastFrame = performance.now();
      panelFrame = requestAnimationFrame(stepPanels);
    }
    queueSamples();
  }
  const tabs = mountTabs(stage, panels, paintBackdrop, showPanel);
  for (const link of document.querySelectorAll('main button[aria-controls]:not([aria-haspopup])')) {
    link.addEventListener('click', () => {
      const id = link.getAttribute('aria-controls');
      const tab = stage.querySelector('[role="tab"][aria-controls="' + id + '"]');
      tab.click();
      tab.focus({ preventScroll: true });
    });
  }
  document.addEventListener('themechange', () => {
    tabs.syncTheme();
    queueSamples();
  });
  let refreshFrame;
  function refreshGlass() {
    refreshFrame = 0;
    tabs.refresh();
  }
  function queueSamples() {
    if (!refreshFrame) refreshFrame = requestAnimationFrame(refreshGlass);
  }
  for (const event of ['scroll', 'resize']) window.addEventListener(event, queueSamples, {passive:true});
  document.fonts.ready.then(queueSamples);
  avatar.addEventListener('load', queueSamples);
  root.addEventListener('transitionend', event => {
    if (event.target === root && event.propertyName === 'background-color') queueSamples();
  });
  reduced.addEventListener('change', queueSamples);
  solidGlass.addEventListener('change', queueSamples);
  queueSamples();
})();
