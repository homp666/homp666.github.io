// Apply the saved theme, snowfall and language before the first paint on every page.
(() => {
  // Keep spring tracking on links instead of handing off to the browser drag preview.
  document.addEventListener('dragstart', event => {
    if (event.target.closest?.('.apple-button, .details')) event.preventDefault();
  });
  const root = document.documentElement;
  const key = 'hompkit-preferences';
  const defaults = { language: 'en', theme: 'midnight', holiday: 'on' };
  function read() {
    try {
      const value = JSON.parse(localStorage.getItem(key) ?? localStorage.getItem('littlekit-preferences'));
      if (!['en','ru'].includes(value?.language)) return;
      const holiday = value.holiday === 'off' ? 'off' : 'on';
      const theme = value.theme === 'sapphire' ? 'sapphire' : 'midnight';
      return { language: value.language, theme, holiday };
    } catch { /* Storage may be disabled. */ }
  }
  function paint({language, theme, holiday}) {
    root.lang = language;
    root.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]').content = theme === 'midnight' ? '#151d29' : '#100f1d';
    root.dataset.holiday = holiday;
  }
  let saved = read();
  const initial = saved || defaults;
  paint(initial);
  const phone = matchMedia('(pointer: coarse) and (max-width: 1100px)');
  function wallpaperURL(theme) {
    if (phone.matches) return theme === 'sapphire' ? './hompkit-mobile-sapphire.jpg' : './hompkit-mobile-midnight.jpg';
    return theme === 'sapphire' ? './hompkit-sapphire.jpeg' : './hompkit-dark.jpeg';
  }
  let deferWallpaper = ['#apps', '#updates', '#github'].includes(location.hash);
  if (document.querySelector('meta[property="og:site_name"]')) {
    if (!deferWallpaper) {
      const preload = document.createElement('link');
      preload.rel = 'preload';
      preload.as = 'image';
      preload.href = wallpaperURL(initial.theme);
      document.head.append(preload);
    }
    if (!saved) root.classList.add('first-visit');
  }
  document.addEventListener('pointerup', e => {
    if (e.pointerType === 'touch' && navigator.userActivation?.hasBeenActive && e.target.closest('button, .apple-button, .segments label, .liquid-tabs') &&
        !matchMedia('(prefers-reduced-motion: reduce)').matches) navigator.vibrate?.(7);
  }, { passive: true });

  // Preview the thumb position while dragging. Commit once, on release,
  // so a gesture never reloads wallpapers or changes language mid-drag.
  function enableSliding(track) {
    const toggle = track.matches('[role="switch"]');
    const choices = track.querySelectorAll('input');
    const right = toggle ? track : choices[1];
    let gesture, suppressClick = false;

    track.addEventListener('pointerdown', e => {
      if (!e.isPrimary || e.button !== 0 || gesture) return;
      suppressClick = false;
      const rect = track.getBoundingClientRect();
      const travel = toggle ? rect.width - rect.height : (rect.width - 6) / 2;
      const start = Number(right.checked);
      const onThumb = toggle || (e.clientX >= rect.left + rect.width / 2) === right.checked;
      const origin = onThumb ? start : .5 + (e.clientX - rect.left - rect.width / 2) / travel;
      gesture = { id: e.pointerId, x: e.clientX, origin, travel, position: start };
      e.target.setPointerCapture(e.pointerId);
    });

    function move(e) {
      if (gesture?.id !== e.pointerId) return;
      const delta = e.clientX - gesture.x;
      if (!suppressClick && Math.abs(delta) < 4) return;
      suppressClick = true;
      const pos = Math.min(1, Math.max(0, gesture.origin + delta / gesture.travel));
      gesture.position = pos;
      track.style.setProperty('--slide', String(pos));
      track.dataset.sliding = pos >= .5 ? 'right' : 'left';
    }
    function reset() {
      gesture = null;
      delete track.dataset.sliding;
      track.style.removeProperty('--slide');
    }
    track.addEventListener('pointermove', move);
    track.addEventListener('pointerup', e => {
      if (gesture?.id !== e.pointerId) return;
      move(e);
      const next = gesture.position >= .5;
      reset();
      if (!suppressClick || next === right.checked) return;
      const input = toggle ? track : choices[Number(next)];
      input.checked = toggle ? next : true;
      input.dispatchEvent(new Event('change', { bubbles: true }));
    });
    // A native click following a swipe would toggle the switch a second time.
    track.addEventListener('click', e => {
      if (suppressClick && e.detail) e.preventDefault();
    }, true);
    for (const type of ['pointercancel', 'lostpointercapture']) {
      track.addEventListener(type, e => { if (gesture?.id === e.pointerId) reset(); });
    }
    track.closest('dialog').addEventListener('close', reset);
  }

  function init() {
    const target = document.querySelector('main > [role="tabpanel"]:target');
    if (target) {
      document.getElementById("home").hidden = true;
      target.hidden = false;
    }
    const hasSettings = Boolean(document.querySelector('.settings'));
    const home = document.getElementById('home');
    const wallpaper = home?.querySelector('.hero .wallpaper');
    function syncWallpaper() {
      if (!wallpaper || deferWallpaper || home.hidden) return;
      const path = wallpaperURL(root.dataset.theme);
      if (wallpaper.getAttribute('src') !== path) wallpaper.src = path;
    }

    if (wallpaper) {
      phone.addEventListener('change', syncWallpaper);
      document.addEventListener('screenchange', () => {
        deferWallpaper = false;
        syncWallpaper();
      });
    }
    const settings = hasSettings ? document.createElement('dialog') : null;
    let form;
    if (settings) {
      const dialog = settings;
      dialog.className = 'preferences';
      dialog.id = 'preferences';
      dialog.setAttribute('aria-labelledby', 'preferences-title');
      dialog.innerHTML = `
      <form>
        <header>
          <button type="button" class="close" aria-label="Save and close" data-ru-label="Сохранить и закрыть"><span aria-hidden="true"></span></button>
          <h2 id="preferences-title" tabindex="-1" autofocus data-ru="Настройки">Settings</h2>
        </header>
        <div class="preference-row" role="group" aria-labelledby="option-1">
          <div class="option-name" id="option-1" data-ru="Язык">Language</div>
          <div class="segments">
            <label><input type="radio" name="language" value="en"><span lang="en">English</span></label>
            <label><input type="radio" name="language" value="ru"><span lang="ru">Русский</span></label>
          </div>
        </div>
        <div class="preference-row" role="group" aria-labelledby="option-2">
          <div class="option-name" id="option-2" data-ru="Тема">Theme</div>
          <div class="segments">
            <label><input type="radio" name="theme" value="midnight"><span>Midnight</span></label>
            <label><input type="radio" name="theme" value="sapphire"><span>Sapphire</span></label>
          </div>
        </div>
        <label class="preference-row snow-toggle">
          <span class="option-name" data-ru="Снег">Snow</span>
          <input type="checkbox" name="holiday" role="switch">
        </label>
      </form>`;
      form = dialog.querySelector('form');
      form.querySelectorAll('.segments, .snow-toggle input').forEach(enableSliding);
      const selection = () => ({...Object.fromEntries(new FormData(form)), holiday: form.elements.holiday.checked ? 'on' : 'off'});
      form.addEventListener('change', () => apply(selection()));
      function finish() {
        saved = selection();
        try { localStorage.setItem(key, JSON.stringify(saved)); } catch { /* Session only. */ }
        dialog.close();
      }
      dialog.addEventListener('click', e => {
        if (e.target !== dialog || dialog.classList.contains('welcome')) return;
        const r = dialog.getBoundingClientRect();
        if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) finish();
      });
      form.addEventListener('submit', event => {
        event.preventDefault();
        finish();
      });
      dialog.addEventListener('cancel', event => {
        event.preventDefault();
        finish();
      });
      form.querySelector('.close')?.addEventListener('click', finish);
      document.body.append(dialog);
      if (!saved) {
        const welcome = document.createElement('div');
        welcome.className = 'greeting';
        welcome.textContent = 'Hello';
        dialog.prepend(welcome);
        dialog.classList.add('welcome');
        const reveal = () => {
          dialog.classList.remove('welcome');
          welcome.remove();
          form.inert = false;
          if (dialog.open) form.querySelector('h2').focus({preventScroll:true});
        };
        dialog.addEventListener('close', reveal, {once:true});
        {
          root.classList.remove('first-visit');
          dialog.showModal();
          if (matchMedia('(prefers-reduced-motion: reduce)').matches) queueMicrotask(reveal);
          form.inert = true;
          welcome.addEventListener('animationend', reveal, {once:true});
          welcome.onclick = reveal;
          setTimeout(() => { if (welcome.isConnected) reveal(); }, 3400);
        }
      }
    }

    // English lives in the HTML. Only translate leaves, preserving links, icons and focus.
    const strings = [];
    function register(root) {
      const start = strings.length;
      for (const el of root.querySelectorAll('[data-ru], [data-ru-label]')) {
        if (el.hasAttribute('data-ru')) {
          const attr = el.matches('meta') ? 'content' : null;
          strings.push({ el, attr, en: attr ? el.getAttribute(attr) : el.textContent, ru: el.dataset.ru });
        }
        if (el.hasAttribute('data-ru-label')) {
          strings.push({ el, attr: 'aria-label', en: el.getAttribute('aria-label'), ru: el.dataset.ruLabel });
        }
      }
      return strings.slice(start);
    }
    function translate(entries, language) {
      for (const entry of entries) {
        if (entry.attr) entry.el.setAttribute(entry.attr, entry[language]);
        else entry.el.textContent = entry[language];
      }
    }
    document.querySelector('title').dataset.en = document.title;
    register(document);
    document.addEventListener('productready', e => translate(register(e.target), root.lang));
    let language;
    function apply(choice) {
      const changed = root.dataset.theme !== choice.theme;
      paint(choice);
      syncWallpaper();
      if (language !== choice.language) {
        language = choice.language;
        translate(strings, language);
        document.dispatchEvent(new Event('languagechange'));
      }
      if (form) {
        form.elements.language.value = choice.language;
        form.elements.theme.value = choice.theme;
        form.elements.holiday.checked = choice.holiday === 'on';
      }

      if (changed) document.dispatchEvent(new Event('themechange'));
    }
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
      settings?.close();
      saved = next;
      apply(saved);
    });
    document.addEventListener('preference', event => {
      const {theme, language} = event.detail;
      const next = {...(saved || initial)};
      if (['midnight','sapphire'].includes(theme)) next.theme = theme;
      if (['ru','en'].includes(language)) next.language = language;
      apply(next);
      saved = next;
      try { localStorage.setItem(key, JSON.stringify(next)); } catch {}
    });
    apply(initial);

    root.classList.add('ready');
    window.addEventListener('pageshow', event => {
      if (event.persisted) { saved = read(); apply(saved || defaults); }
    });
  }
  document.addEventListener('readystatechange', () => {
    if (document.readyState === 'interactive') init();
  });
})();
