// Read the preference before the first paint, including on standalone pages.
(() => {
  const key = 'homp-theme';
  const root = document.documentElement;
  const meta = document.querySelector('meta[name="theme-color"]');
  const modes = ['cream', 'graphite', 'midnight'];
  const normalize = value => modes.includes(value) ? value : 'midnight';
  try {
    root.dataset.theme = normalize(localStorage.getItem(key));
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
    let labelTimer;
    picker?.addEventListener('click', event => {
      const button = event.target.closest('button[data-mode]');
      if (!button) return;
      if (event.pointerType === 'touch' || matchMedia('(hover: none)').matches) {
        clearTimeout(labelTimer);
        picker.dataset.preview = button.getAttribute('aria-label');
        labelTimer = setTimeout(() => delete picker.dataset.preview, 1500);
      }
      if (button.dataset.mode === root.dataset.theme) return;
      apply(button.dataset.mode);
      try { localStorage.setItem(key, root.dataset.theme); } catch { /* Keep the in-page choice. */ }
    });
    window.addEventListener('storage', event => {
      if (event.key === key || event.key === null) apply(normalize(event.newValue));
    });
  });
})();
