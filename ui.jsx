import { createElement, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import {
  GlassButton, GlassCard, GlassSegmented, GlassSheet, GlassSlider, SPRINGS, springFrom
} from '@zakisheriff/liquid-glass';
import '@zakisheriff/liquid-glass/styles.css';
import { mountKnot } from './knot.js';

const { initial, palette, key, read, paint } = window.littlekit;
// Only the new controls use this spring. The WebGL tab bar has its own engine.
SPRINGS.drag = springFrom(.25, .96);
const intensity = 5;

// Keep the public HTML readable before JS runs. Upgrade just the marked regions
// once, before main.js and donate.js bind their existing controls.
const propNames = { class: 'className', datetime: 'dateTime', 'fill-rule': 'fillRule' };
function content(parent) {
  return Array.from(parent.childNodes, (node, index) => {
    if (node.nodeType === Node.TEXT_NODE) return node.textContent;
    if (node.nodeType !== Node.ELEMENT_NODE) return null;
    const props = { key: index };
    for (const { name, value } of node.attributes) {
      props[propNames[name] || name] = name === 'hidden' ? true : value;
    }
    if (node.matches('button, a') && !node.closest('.privacy p')) {
      const variant = node.dataset.variant || (node.closest('[data-card]') ? 'clear' : 'glass');
      const label = node.dataset.ru;
      delete props['data-variant'];
      delete props['data-ru'];
      const icon = node.querySelector('svg');
      const children = content(node);
      if (icon) props.icon = children.splice(Array.from(node.childNodes).indexOf(icon), 1)[0];
      return createElement(GlassButton, { ...props, intensity, variant },
        label ? <span data-ru={label}>{children}</span> : children);
    }
    return createElement(node.localName, props, ...content(node));
  });
}

function Rotation({ canvas }) {
  const [angle, setAngle] = useState(0);
  const rotate = useRef();
  useLayoutEffect(() => { rotate.current = mountKnot(canvas, setAngle); }, [canvas]);
  return <GlassSlider intensity={intensity} min={-180} max={180} step={1}
    aria-label="Rotate the glass knot" data-ru-label="Вращение стеклянного узла"
    value={angle} aria-valuetext={angle + '°'} onChange={value => {
      setAngle(value);
      rotate.current?.(value);
    }} />;
}

flushSync(() => {
  const canvas = document.querySelector('#knot');
  if (canvas) createRoot(document.querySelector('.rotation')).render(<Rotation canvas={canvas} />);
  for (const host of document.querySelectorAll('[data-actions], [data-card]')) {
    const nodes = content(host);
    createRoot(host).render(host.hasAttribute('data-card')
      ? <GlassCard className={host.dataset.card} intensity={intensity} padding="var(--card-padding, 0px)" radius="var(--card-radius)">{nodes}</GlassCard>
      : nodes);
  }
});

const strings = [...document.querySelectorAll('[data-ru], [data-ru-label]')].map(el => {
  const attr = el.hasAttribute('data-ru-label') ? 'aria-label' : el.matches('meta') ? 'content' : null;
  return { el, attr, en: attr ? el.getAttribute(attr) : el.textContent, ru: el.dataset.ruLabel ?? el.dataset.ru };
});
let language;
function preview(choice) {
  paint(choice);
  if (language !== choice.language) {
    language = choice.language;
    for (const entry of strings) {
      if (entry.attr) entry.el.setAttribute(entry.attr, entry[language]);
      else entry.el.textContent = entry[language];
    }
    document.dispatchEvent(new Event('languagechange'));
  }
  for (const el of document.querySelectorAll('.current')) {
    el.textContent = choice.theme[0].toUpperCase() + choice.theme.slice(1);
  }
  document.dispatchEvent(new Event('themechange'));
}

function Selector({ label, options, value, onChange, className }) {
  return <div className="preference">
    <p>{label}</p>
    <GlassSegmented intensity={intensity} className={className} aria-label={label}
      options={Object.values(options)} value={Object.keys(options).indexOf(value)}
      onChange={index => onChange(Object.keys(options)[index])} />
  </div>;
}

function SheetContent({ firstRun, choice, update, cancel, finish }) {
  const ru = choice.language === 'ru';
  const title = firstRun ? (ru ? 'Добро пожаловать в littlekit' : 'Welcome to littlekit')
    : (ru ? 'Настройки' : 'Settings');
  // The sheet lives in a body portal. Keep keyboard focus inside until it unmounts.
  useLayoutEffect(() => {
    const origin = document.activeElement;
    const background = document.querySelectorAll('body > :is(main, nav, footer, .back)');
    background.forEach(el => { el.inert = true; });
    return () => {
      background.forEach(el => { el.inert = false; });
      origin?.focus({ preventScroll: true });
    };
  }, []);
  const colors = Object.fromEntries(Object.entries(palette).map(([id,[color,en,name]]) =>
    [id, { label: ru ? name : en, icon: <span className="swatch" style={{ backgroundColor: color }} /> }]));
  const theme = (label, color) => ({ label, icon: <span className="theme-dot" style={{ backgroundColor: color }} /> });
  return <div id="preferences" className={firstRun ? 'welcome' : 'settings-form'}>
    <header>
      {firstRun ? <img className="app-mark" src="./loop.webp" alt="" /> :
        <GlassButton variant="clear" intensity={intensity} onClick={cancel}
          aria-label={ru ? 'Отменить' : 'Cancel'} icon={<svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M5 5l14 14M5 19 19 5" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round"/>
          </svg>} />}
      <h2>{title}</h2>
      {!firstRun && <GlassButton variant="filled" intensity={intensity} onClick={finish}>
        {ru ? 'Готово' : 'Done'}
      </GlassButton>}
    </header>
    <Selector label={ru ? 'Язык' : 'Language'} options={{ en: 'English', ru: 'Русский' }}
      value={choice.language} onChange={language => update({ language })} />
    <Selector label={ru ? 'Тема' : 'Theme'} options={{
      midnight: theme('Midnight', 'var(--midnight)'), graphite: theme('Graphite', 'var(--graphite)')
    }} value={choice.theme} onChange={theme => update({ theme })} />
    <Selector label={ru ? 'Акцент' : 'Accent color'} options={colors} className="palette"
      value={choice.accent} onChange={accent => update({ accent })} />
    {firstRun && <GlassButton variant="filled" size="lg" intensity={intensity} onClick={finish}>
      {ru ? 'Продолжить' : 'Continue'}
    </GlassButton>}
  </div>;
}

function Preferences() {
  const [saved, setSaved] = useState(window.littlekit.saved);
  const [choice, setChoice] = useState(initial);
  const [open, setOpen] = useState(!saved);
  const [firstRun, setFirstRun] = useState(!saved);
  useLayoutEffect(() => { preview(choice); }, [choice]);
  useEffect(() => {
    const show = () => { setFirstRun(false); setOpen(true); };
    const sync = event => {
      if (event.key !== key) return;
      const next = read();
      if (!next) return;
      setSaved(next);
      setChoice(next);
      setOpen(false);
    };
    const buttons = document.querySelectorAll('.settings');
    buttons.forEach(button => button.addEventListener('click', show));
    window.addEventListener('storage', sync);
    return () => {
      buttons.forEach(button => button.removeEventListener('click', show));
      window.removeEventListener('storage', sync);
    };
  }, []);
  function finish() {
    if (!open) return;
    try { localStorage.setItem(key, JSON.stringify(choice)); } catch { /* Session only. */ }
    setSaved(choice);
    setOpen(false);
  }
  function cancel() {
    if (!open) return;
    if (firstRun) return finish();
    setChoice(saved);
    setOpen(false);
  }
  return <GlassSheet open={open} onClose={cancel} intensity={intensity}
    aria-label={choice.language === 'ru' ? 'Настройки' : 'Settings'}>
    <SheetContent firstRun={firstRun} choice={choice} update={patch => setChoice(prev => ({ ...prev, ...patch }))}
      cancel={cancel} finish={finish} />
  </GlassSheet>;
}

const mount = document.createElement('div');
mount.hidden = true; // GlassSheet portals to document.body, outside the page layout.
document.body.append(mount);
flushSync(() => createRoot(mount).render(<Preferences />));
document.documentElement.classList.add('ready');
