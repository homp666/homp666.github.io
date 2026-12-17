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
  const themes = { ink: '#1D1D1F', midnight: '#1B222B', graphite: '#28292C' };
  const defaults = { language: 'en', theme: 'ink', accent: 'cobalt' };

  function read() {
    try {
      const saved = JSON.parse(localStorage.getItem(key));
      if (['en','ru'].includes(saved?.language) && Object.hasOwn(themes, saved.theme)
          && Object.hasOwn(palette, saved.accent)) return saved;
    } catch { /* Browsing without persistent storage is supported. */ }
  }

  function paint({language, theme, accent}) {
    root.lang = language;
    root.dataset.theme = theme;
    root.dataset.accent = accent;
    root.style.setProperty('--accent', palette[accent][0]);
    document.querySelector('meta[name="theme-color"]').content = themes[theme];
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

  // Shared by all three pages, including the buttons created in the dialogs below.
  import('./vendor/apple-buttons/apple-buttons.js?v=1').then(() => {
    Object.assign(window.AppleButtons, { grow: 3, lean: 1.5 });
    // Native link dragging cancels pointer events before the button can follow the hand.
    document.addEventListener('dragstart', event => {
      if (event.target.closest('a.apple-button')) event.preventDefault();
    });
  }).catch(() => { /* The native buttons remain usable without the enhancement. */ });

  function init() {
    const forms = [];
    const mark = `<svg class="app-mark" viewBox="0 0 48 48" aria-hidden="true">
      <path d="M9.5 10.5v22.75a4.25 4.25 0 0 0 4.25 4.25"/>
      <path d="M24 10.5v27m0-8.7 13.4-12.5M29.4 23.75 38.6 37.5"/>
    </svg>`;
    document.querySelector('.sculpture')?.insertAdjacentHTML('beforeend', mark);
    function createWindow(firstRun) {
      const dialog = document.createElement('dialog');
      dialog.id = firstRun ? 'onboarding' : 'preferences';
      dialog.setAttribute('aria-labelledby', dialog.id + '-title');
      const title = firstRun
        ? '<h2 tabindex="-1" autofocus data-ru="Добро пожаловать в littlekit">Welcome to littlekit</h2>'
        : '<h2 tabindex="-1" autofocus data-ru="Настройки">Settings</h2>';
      const close = '<button type="button" class="close" aria-label="Cancel" data-ru-label="Отменить"><span aria-hidden="true"></span></button>';
      dialog.innerHTML = `
      <form>
        <header>${firstRun ? mark : close}${title}
          ${firstRun ? '' : '<button type="submit" data-ru="Готово">Done</button>'}
        </header>
        <fieldset>
          <legend data-ru="Язык">Language</legend>
          <div class="segments">
            <label><input type="radio" name="language" value="en"><span lang="en">English</span></label>
            <label><input type="radio" name="language" value="ru"><span lang="ru">Русский</span></label>
          </div>
        </fieldset>
        <fieldset>
          <legend data-ru="Тема">Theme</legend>
          <div class="segments themes">
            <label><input type="radio" name="theme" value="ink"><span>Ink</span></label>
            <label><input type="radio" name="theme" value="midnight"><span>Midnight</span></label>
            <label><input type="radio" name="theme" value="graphite"><span>Graphite</span></label>
          </div>
        </fieldset>
        <fieldset>
          <legend data-ru="Акцент">Accent color</legend>
          <div class="palette"></div>
        </fieldset>
        ${firstRun ? '<button type="submit" class="apple-button" data-ru="Продолжить">Continue</button>' : ''}
      </form>`;
      const form = dialog.querySelector('form');
      form.querySelector('h2').id = dialog.id + '-title';
      for (const [value, [color, en, ru]] of Object.entries(palette)) {
        const label = document.createElement('label');
        label.style.setProperty('--sample', color);
        label.innerHTML = `<input type="radio" name="accent" value="${value}" aria-label="${en}" data-ru-label="${ru}"><span></span>`;
        form.querySelector('.palette').append(label);
      }
      const selection = () => Object.fromEntries(new FormData(form));
      form.addEventListener('change', () => apply(selection()));
      function finish() {
        saved = selection();
        try { localStorage.setItem(key, JSON.stringify(saved)); } catch { /* Session only. */ }
        dialog.close();
      }
      function cancel() {
        if (firstRun) return finish();
        apply(saved);
        dialog.close();
      }
      form.addEventListener('submit', event => {
        event.preventDefault();
        finish();
      });
      dialog.addEventListener('cancel', event => {
        event.preventDefault();
        cancel();
      });
      form.querySelector('.close')?.addEventListener('click', cancel);
      forms.push(form);
      document.body.append(dialog);
      return dialog;
    }
    const settings = createWindow(false);
    const welcome = saved ? null : createWindow(true);

    // Use the existing Liquid Glass module for the continuous window contours.
    import('./vendor/liquid-glass-surfaces/src/geometry.js').then(({getSvgPath}) => {
      const observer = new ResizeObserver(entries => {
        for (const {target} of entries) {
          const width = target.offsetWidth, height = target.offsetHeight;
          if (!width || !height) continue;
          const cornerRadius = parseFloat(getComputedStyle(target).borderTopLeftRadius);
          const path = getSvgPath({width, height, cornerRadius});
          target.style.clipPath = 'path("' + path + '")';
          target.querySelector('.rim path').setAttribute('d', path);
        }
      });
      for (const dialog of [settings, welcome].filter(Boolean)) {
        dialog.insertAdjacentHTML('beforeend', '<svg class="rim" aria-hidden="true"><path/></svg>');
        observer.observe(dialog);
      }
    }).catch(() => { /* CSS keeps the window rounded when offline. */ });

    // English lives in the HTML. Only translate leaves, preserving links, icons and focus.
    const strings = [...document.querySelectorAll('[data-ru], [data-ru-label]')].map(el => {
      const attr = el.hasAttribute('data-ru-label') ? 'aria-label' : el.matches('meta') ? 'content' : null;
      return { el, attr, en: attr ? el.getAttribute(attr) : el.textContent, ru: el.dataset.ruLabel ?? el.dataset.ru };
    });
    let language;
    function apply(choice) {
      const changed = language !== choice.language || root.dataset.theme !== choice.theme || root.dataset.accent !== choice.accent;
      paint(choice);
      if (language !== choice.language) {
        language = choice.language;
        for (const entry of strings) {
          if (entry.attr) entry.el.setAttribute(entry.attr, entry[language]);
          else entry.el.textContent = entry[language];
        }
        document.dispatchEvent(new Event('languagechange'));
      }
      for (const form of forms) {
        for (const name of Object.keys(defaults)) form.elements[name].value = choice[name];
      }
      document.querySelectorAll('.current').forEach(el => {
        el.textContent = choice.theme[0].toUpperCase() + choice.theme.slice(1);
      });
      if (changed) document.dispatchEvent(new Event('themechange'));
    }
    document.querySelectorAll('.settings').forEach(button => button.addEventListener('click', () => {
      apply(saved || initial);
      settings.showModal();
    }));
    window.addEventListener('storage', event => {
      if (event.key !== key) return;
      const next = read();
      if (!next) return;
      welcome?.close();
      saved = next;
      apply(saved);
    });
    apply(initial);
    welcome?.showModal();
    root.classList.add('ready');
  }
  document.addEventListener('readystatechange', () => {
    if (document.readyState === 'interactive') init();
  });
})();
