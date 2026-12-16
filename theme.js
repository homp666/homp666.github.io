// Apply the saved colors and language before the first paint on every page.
(() => {
  const root = document.documentElement;
  const key = 'littlekit-preferences';
  const palette = {
    neutral: ['#E1E6ED', 'Silver', 'Серебристый'],
    mint: ['#72E2CE', 'Mint', 'Мятный'],
    blue: ['#8FC5FF', 'Sky', 'Голубой'],
    violet: ['#C4AFFF', 'Lavender', 'Лавандовый'],
    rose: ['#FFAFCA', 'Rose', 'Розовый'],
    amber: ['#FFC28B', 'Apricot', 'Абрикосовый']
  };
  const defaults = { language: 'en', theme: 'midnight', accent: 'neutral' };

  function read() {
    try {
      const saved = JSON.parse(localStorage.getItem(key));
      if (['en','ru'].includes(saved?.language) && ['midnight','graphite'].includes(saved.theme)
          && Object.hasOwn(palette, saved.accent)) return saved;
    } catch { /* Browsing without persistent storage is supported. */ }
  }

  function paint({language, theme, accent}) {
    root.lang = language;
    root.dataset.theme = theme;
    root.dataset.accent = accent;
    root.style.setProperty('--accent', palette[accent][0]);
    document.querySelector('meta[name="theme-color"]').content = theme === 'graphite' ? '#28292C' : '#1B222B';
  }

  let saved = read();
  let initial = saved || defaults;
  if (!saved) {
    try {
      const legacy = localStorage.getItem('littlekit-theme') ?? localStorage.getItem('homp-theme');
      if (legacy === 'graphite') initial = { ...defaults, theme: legacy };
    } catch { /* Use defaults. */ }
  }
  paint(initial);

  function init() {
    const dialog = document.createElement('dialog');
    dialog.id = 'preferences';
    dialog.setAttribute('aria-labelledby', 'welcome');
    dialog.innerHTML = `
      <form>
        <h2 id="welcome" tabindex="-1" autofocus></h2>
        <fieldset>
          <legend data-ru="Язык">Language</legend>
          <div class="segments">
            <label><input type="radio" name="language" value="en"><span lang="en">English</span></label>
            <label><input type="radio" name="language" value="ru"><span lang="ru">Русский</span></label>
          </div>
        </fieldset>
        <fieldset>
          <legend data-ru="Тема">Theme</legend>
          <div class="segments">
            <label><input type="radio" name="theme" value="midnight"><span>Midnight</span></label>
            <label><input type="radio" name="theme" value="graphite"><span>Graphite</span></label>
          </div>
        </fieldset>
        <fieldset>
          <legend data-ru="Цвет интерфейса">Accent color</legend>
          <div class="palette"></div>
        </fieldset>
        <button type="submit"></button>
        <p data-ru="Настройки можно изменить внизу страницы.">You can change these settings in the footer.</p>
      </form>`;
    document.body.append(dialog);
    const form = dialog.querySelector('form');
    for (const [value, [color, en, ru]] of Object.entries(palette)) {
      const label = document.createElement('label');
      label.style.setProperty('--sample', color);
      label.innerHTML = `<input type="radio" name="accent" value="${value}" aria-label="${en}" data-ru-label="${ru}"><span></span>`;
      form.querySelector('.palette').append(label);
    }

    // English lives in the HTML. Only translate leaves, preserving links, icons and focus.
    const strings = [...document.querySelectorAll('[data-ru], [data-ru-label]')].map(el => {
      const attr = el.hasAttribute('data-ru-label') ? 'aria-label' : el.matches('meta') ? 'content' : null;
      return { el, attr, en: attr ? el.getAttribute(attr) : el.textContent, ru: el.dataset.ruLabel ?? el.dataset.ru };
    });
    let language;
    function apply(choice) {
      paint(choice);
      if (language !== choice.language) {
        language = choice.language;
        for (const entry of strings) {
          if (entry.attr) entry.el.setAttribute(entry.attr, entry[language]);
          else entry.el.textContent = entry[language];
        }
        document.dispatchEvent(new Event('languagechange'));
      }
      for (const name of Object.keys(defaults)) form.elements[name].value = choice[name];
      const ru = language === 'ru';
      form.querySelector('h2').textContent = saved
        ? (ru ? 'Настройки' : 'Settings')
        : (ru ? 'Добро пожаловать в littlekit' : 'Welcome to littlekit');
      form.querySelector('button').textContent = saved ? (ru ? 'Готово' : 'Done') : (ru ? 'Продолжить' : 'Continue');
      form.querySelector('p').hidden = !!saved;
      document.querySelectorAll('.current').forEach(el => {
        el.textContent = choice.theme === 'graphite' ? 'Graphite' : 'Midnight';
      });
      document.dispatchEvent(new Event('themechange'));
    }
    const selection = () => Object.fromEntries(new FormData(form));
    form.addEventListener('change', () => apply(selection()));
    function finish() {
      saved = selection();
      try { localStorage.setItem(key, JSON.stringify(saved)); } catch { /* Session only. */ }
      dialog.close();
    }
    form.addEventListener('submit', event => {
      event.preventDefault();
      finish();
    });
    dialog.addEventListener('cancel', event => {
      event.preventDefault();
      if (!saved) return finish();
      apply(saved);
      dialog.close();
    });
    document.querySelectorAll('.settings').forEach(button => button.addEventListener('click', () => {
      apply(saved || initial);
      dialog.showModal();
    }));
    window.addEventListener('storage', event => {
      if (event.key !== key) return;
      const next = read();
      if (!next) return;
      saved = next;
      apply(saved);
    });
    apply(initial);
    if (!saved) dialog.showModal();
    root.classList.add('ready');
  }
  document.addEventListener('readystatechange', () => {
    if (document.readyState === 'interactive') init();
  });
})();
