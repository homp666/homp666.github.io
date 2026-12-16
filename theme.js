// Read the preference before the first paint, including on standalone pages.
(() => {
  const key = 'littlekit-theme';
  const root = document.documentElement;
  const meta = document.querySelector('meta[name="theme-color"]');
  const modes = ['cream', 'graphite', 'midnight'];
  const normalize = value => modes.includes(value) ? value : 'midnight';
  try {
    const saved = localStorage.getItem(key);
    const previous = saved ?? localStorage.getItem('homp-theme');
    root.dataset.theme = normalize(previous);
    if (!saved && modes.includes(previous)) localStorage.setItem(key, previous);
  } catch { /* Storage is optional. */ }

  document.addEventListener('DOMContentLoaded', () => {
    const picker = document.querySelector('.themes');
    function apply(mode) {
      root.dataset.theme = mode;
      meta.content = getComputedStyle(root).getPropertyValue('--surface').trim();
      if (!picker) return;
      for (const button of picker.children) {
        button.setAttribute('aria-pressed', String(button.dataset.mode === mode));
      }
      document.dispatchEvent(new Event('themechange'));
    }
    apply(root.dataset.theme);
    picker?.addEventListener('click', event => {
      const button = event.target.closest('button[data-mode]');
      if (!button || button.dataset.mode === root.dataset.theme) return;
      apply(button.dataset.mode);
      try { localStorage.setItem(key, root.dataset.theme); } catch { /* Keep the in-page choice. */ }
    });
    window.addEventListener('storage', event => {
      if (event.key === key || event.key === null) apply(normalize(event.newValue));
    });
  });
})();
