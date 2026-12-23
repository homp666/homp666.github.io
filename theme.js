// Apply the saved colors and language before the first paint on every page.
(() => {
  const root = document.documentElement;
  const key = 'littlekit-preferences';
  const themes = { dark: '#121419', midnight: '#181C23' };
  const defaults = { language: 'en', theme: 'dark', weather: 'off', guide: 'witch' };
  function read() {
    try {
      const value = JSON.parse(localStorage.getItem(key));
      if (!['en','ru'].includes(value?.language)) return;
      const theme = value.theme === 'midnight' ? 'midnight' : 'dark';
      const weather = ['off', 'sakura', 'rain'].includes(value.weather)
        ? value.weather : value.petals === 'on' ? 'sakura' : 'off';
      return { language: value.language, theme, weather, guide: ['off', 'witch', 'elf', 'on'].includes(value.guide) ? value.guide : defaults.guide };
    } catch { /* Storage may be disabled. */ }
  }
  function paint({language, theme, weather, guide}) {
    root.lang = language;
    root.dataset.theme = theme;
    root.dataset.weather = weather;
    root.dataset.guide = guide;
    document.querySelector('meta[name="theme-color"]').content = themes[theme];
  }
  let saved = read();
  const initial = saved || defaults;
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
    const hasSettings = Boolean(document.querySelector('.settings'));
    const portrait = matchMedia('(orientation: portrait)');
    const wallpaper = document.querySelector('.hero .wallpaper') || (hasSettings && !saved && new Image());
    if (wallpaper && !wallpaper.isConnected) {
      wallpaper.className = 'wallpaper';
      wallpaper.alt = '';
      document.body.append(wallpaper);
    }
    function syncWallpaper() {
      if (!wallpaper?.isConnected) return;
      wallpaper.hidden = false;
      const isMidnight = root.dataset.theme === 'midnight';
      const rawPath = isMidnight
        ? (portrait.matches ? './ios 26 tel.jpg' : './ios 26 pc.jpeg')
        : (portrait.matches ? './iphone-black.webp' : './pc-black.webp');
      const path = encodeURI(rawPath);
      if (wallpaper.getAttribute('src') !== path) wallpaper.src = path;
    }
    if (wallpaper) portrait.addEventListener('change', syncWallpaper);

    const forms = [];
    let syncSegments = [];
    const mark = '<img class="app-mark" src="./mark.svg?v=5" width="60" height="60" alt="">';
    function createWindow(firstRun) {
      const dialog = document.createElement('dialog');
      dialog.className = 'preferences';
      dialog.id = firstRun ? 'onboarding' : 'preferences';
      dialog.setAttribute('data-glass', 'panel');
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
          <div class="segments">
            <label><input type="radio" name="theme" value="dark"><span>Dark</span></label>
            <label><input type="radio" name="theme" value="midnight"><span>Midnight</span></label>
          </div>
        </fieldset>
        <fieldset>
          <legend data-ru="Эффекты">Atmosphere</legend>
          <div class="segments" style="--count:3">
            <label><input type="radio" name="weather" value="off"><span data-ru="Нет">Off</span></label>
            <label><input type="radio" name="weather" value="sakura"><span data-ru="Сакура">Sakura</span></label>
            <label><input type="radio" name="weather" value="rain"><span data-ru="Дождь">Rain</span></label>
          </div>
        </fieldset>
        <fieldset>
          <legend data-ru="Помощница">Assistant</legend>
          <div class="segments">
            <label><input type="radio" name="guide" value="off"><span data-ru="Выкл.">Off</span></label>
            <label><input type="radio" name="guide" value="witch"><span data-ru="Ведьма">Witch</span></label>
            <label><input type="radio" name="guide" value="elf"><span data-ru="Эльф">Elf</span></label>
            <label><input type="radio" name="guide" value="on"><span>Live2D</span></label>
          </div>
        </fieldset>
        ${firstRun ? '<button type="submit" class="apple-button" data-ru="Продолжить">Continue</button>' : ''}
      </form>`;
      const form = dialog.querySelector('form');
      form.querySelector('h2').id = dialog.id + '-title';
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
    const settings = hasSettings ? createWindow(false) : null;
    const welcome = hasSettings && !saved ? createWindow(true) : null;
    if (wallpaper && wallpaper.parentElement === document.body) {
      welcome.addEventListener('close', () => {
        portrait.removeEventListener('change', syncWallpaper);
        wallpaper.remove();
      }, { once: true });
    }

    if (hasSettings) {
      import('./segments.js?v=2').then(({ attachSegment }) => {
        syncSegments = forms.flatMap(form => [...form.querySelectorAll('.segments')].map(attachSegment));
      }).catch(() => { /* Radio buttons still work without drag. */ });
    }

    // English lives in the HTML. Only translate leaves, preserving links, icons and focus.
    const strings = [...document.querySelectorAll('[data-ru], [data-ru-label]')].map(el => {
      const attr = el.hasAttribute('data-ru-label') ? 'aria-label' : el.matches('meta') ? 'content' : null;
      return { el, attr, en: attr ? el.getAttribute(attr) : el.textContent, ru: el.dataset.ruLabel ?? el.dataset.ru };
    });
    let language;
    function apply(choice) {
      const changed = language !== choice.language || root.dataset.theme !== choice.theme;
      paint(choice);
      syncWallpaper();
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
      for (const sync of syncSegments) sync();
      document.querySelectorAll('.current').forEach(el => {
        el.textContent = choice.theme[0].toUpperCase() + choice.theme.slice(1);
      });
      if (changed) document.dispatchEvent(new Event('themechange'));
    }
    document.addEventListener('switchguide', () => {
      const choice = saved || initial;
      saved = { ...choice, guide: ({ witch: 'elf', elf: 'on' })[choice.guide] || 'witch' };
      try { localStorage.setItem(key, JSON.stringify(saved)); } catch { /* Session only. */ }
      apply(saved);
    });
    if (settings) {
      document.querySelectorAll('.settings').forEach(button => button.addEventListener('click', () => {
        apply(saved || initial);
        settings.showModal();
      }));
    }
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
  document.addEventListener('DOMContentLoaded', () => {
    if (window.LiquidGlass) LiquidGlass.config.sound = 0;
  }, { once: true });
  document.addEventListener('readystatechange', () => {
    if (document.readyState === 'interactive') init();
  });
})();
