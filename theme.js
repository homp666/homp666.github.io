// Apply the saved colors and language before the first paint on every page.
(() => {
  const root = document.documentElement;
  const key = 'littlekit-preferences';
  const palette = {
    neutral: ['#E1E6ED', 'Silver', 'Серебристый'],
    mint: ['#72E2CE', 'Mint', 'Мятный'],
    cobalt: ['#2F74E6', 'Blue', 'Синий'],
    blue: ['#8FC5FF', 'Sky', 'Голубой'],
    violet: ['#C4AFFF', 'Lavender', 'Лавандовый'],
    rose: ['#FFAFCA', 'Rose', 'Розовый'],
    amber: ['#FFC28B', 'Apricot', 'Абрикосовый']
  };
  const themes = { midnight: '#1B2028', graphite: '#54524F' };
  const defaults = { language: 'en', theme: 'midnight', accent: 'cobalt' };

  function read() {
    try {
      const saved = JSON.parse(localStorage.getItem(key));
      if (saved?.theme === 'ink') saved.theme = defaults.theme;
      if (['en','ru'].includes(saved?.language) && Object.hasOwn(themes, saved.theme)
          && Object.hasOwn(palette, saved.accent)) return saved;
    } catch { /* Browsing without persistent storage is supported. */ }
  }

  function paint({language, theme, accent}) {
    root.lang = language;
    root.dataset.palette = theme;
    root.dataset.accent = accent;
    root.style.setProperty('--accent', palette[accent][0]);
    document.querySelector('meta[name="theme-color"]').content = themes[theme];
  }

  const saved = read();
  let initial = saved || defaults;
  if (!saved) {
    try {
      const legacy = localStorage.getItem('littlekit-theme') ?? localStorage.getItem('homp-theme');
      if (legacy === 'graphite') initial = { ...defaults, theme: legacy };
    } catch { /* Use defaults. */ }
  }
  paint(initial);

  // The deferred UI bundle binds controls after this first-paint pass.
  window.littlekit = { initial, saved, palette, key, read, paint };
})();
