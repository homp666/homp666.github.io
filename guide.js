import { attachTools } from './tools-guide.js'

async function witch(button, reduced) {
  const response = await fetch('./witch.svg')
  if (!response.ok) throw new Error('Portrait unavailable')
  const svg = new DOMParser().parseFromString(await response.text(), 'image/svg+xml').documentElement
  svg.setAttribute('aria-hidden', 'true')
  button.append(svg)
  const pupils = svg.querySelector('#pupils')
  const head = svg.querySelector('#head')
  function look(e) {
    if (reduced.matches || !svg.clientWidth) return
    const box = svg.getBoundingClientRect()
    const x = Math.tanh((e.clientX - box.left - box.width / 2) / 320)
    const y = Math.tanh((e.clientY - box.top - box.height / 2) / 300)
    pupils.setAttribute('transform', 'translate(' + x * 2.2 + ' ' + y * 1.4 + ')')
    head.setAttribute('transform', 'rotate(' + x * 3 + ' 150 158)')
  }
  document.addEventListener('pointermove', look, { passive: true })
}

async function portrait(button, reduced) {
  const frame = document.createElement('iframe')
  frame.src = './vendor/guide/widget/index.html'
  frame.title = 'Arch-chan'
  frame.tabIndex = -1
  frame.setAttribute('aria-hidden', 'true')
  button.append(frame)
  const dispose = new MutationObserver(() => {
    if (document.documentElement.dataset.guide === 'on') return
    frame.remove()
    dispose.disconnect()
    document.removeEventListener('pointermove', follow)
  })
  dispose.observe(document.documentElement, { attributes: true, attributeFilter: ['data-guide'] })
  function follow(e) {
    if (reduced.matches || !frame.offsetWidth) return
    const box = frame.getBoundingClientRect()
    frame.contentDocument?.dispatchEvent(new MouseEvent('mousemove', {
      clientX: e.clientX - box.left, clientY: e.clientY - box.top
    }))
  }
  document.addEventListener('pointermove', follow, { passive: true })
}

export function setupGuide({ select, open, reduced }) {
  const root = document.documentElement
  const button = document.querySelector('#guide')
  const dialog = document.querySelector('#help')
  const answers = dialog.querySelector('.answers')
  const apk = document.querySelector('[data-app="flowtv"] .product-get')
  const started = new Set()
  function sync() {
    const choice = root.dataset.guide
    if (choice !== 'on') started.delete('on')
    if (!choice || choice === 'off' || started.has(choice) || document.querySelector('.preferences[open]')) return
    started.add(choice)
    const create = choice === 'witch' ? witch : portrait
    create(button, reduced).catch(error => console.warn('Portrait unavailable', error))
  }
  new MutationObserver(sync).observe(root, { attributes: true, attributeFilter: ['data-guide'] })
  document.addEventListener('close', sync, true)
  sync()

  const t = (en, ru) => root.lang === 'ru' ? ru : en
  attachTools({ button, dialog, t })
  function menu(message, actions) {
    const note = document.createElement('p')
    note.textContent = message
    answers.replaceChildren(note)
    for (const [label, action] of actions) {
      const link = typeof action === 'string'
      const item = document.createElement(link ? 'a' : 'button')
      item.textContent = label
      if (link) {
        item.href = action
        item.target = '_blank'
        item.rel = 'noopener'
      } else item.onclick = action
      answers.append(item)
    }
    if (dialog.open) answers.querySelector('button,a').focus({ preventScroll: true })
  }
  const go = id => () => { dialog.close(); select(id) }
  const details = app => () => {
    dialog.close()
    select('apps')
    const card = document.querySelector('[data-app="' + app + '"]')
    card.scrollIntoView({ block: 'nearest', behavior: 'instant' })
    open(card)
  }
  const back = () => [t('Back', 'Назад'), home]
  function tv() {
    menu(t('Flow TV Launcher runs on Android TV 9 or later. Open the release notes or download the 13.8 MB APK from GitHub.',
      'Flow TV Launcher работает на Android TV 9 и новее. Скачайте APK (13,8 МБ) с GitHub или посмотрите описание версии.'), [
      [apk.textContent, apk.href],
      [t('View screenshots and requirements', 'Скриншот и требования'), details('flowtv')],
      [t('Release notes', 'Что нового'), go('updates')], back()
    ])
  }
  function desktop() {
    menu(t('Discord Phoenix is a desktop client for Windows, Linux and macOS. There is no desktop download on this site yet.',
      'Discord Phoenix — клиент для Windows, Linux и macOS. На сайте пока нет ссылки для скачивания.'), [
      [t('Preview Discord Phoenix', 'Посмотреть Discord Phoenix'), details('discord')],
      [t('Check updates', 'Проверить обновления'), go('updates')], back()
    ])
  }
  function home() {
    const panel = document.querySelector('main > [role="tabpanel"]:not([hidden])').id
    const extra = panel === 'github'
      ? [t('Browse the site source', 'Открыть код сайта'), document.querySelector('.profile-links .more').href]
      : panel === 'updates' ? [t('Browse all apps', 'Все приложения'), go('apps')]
      : [t('See what’s new', 'Что нового'), go('updates')]
    menu(t('Choose your device to check compatibility and find downloads.', 'Выберите устройство, чтобы проверить совместимость и найти загрузки.'), [
      ['Android TV', tv], ['Windows · Linux · macOS', desktop], extra,
      [root.dataset.guide === 'witch' ? t('Switch to Arch-chan', 'Выбрать Arch-chan') : t('Switch to Witch', 'Выбрать ведьмочку'), () => {
        dialog.close()
        document.dispatchEvent(new Event('switchguide'))
      }],
      [t('Change theme or effects', 'Тема и эффекты'), () => {
        dialog.close()
        document.querySelector('.settings').click()
      }]
    ])
  }
  button.onclick = () => { home(); dialog.showModal() }
  dialog.addEventListener('close', () => {
    if (button.offsetWidth) button.focus({ preventScroll: true })
  })
  dialog.querySelector('.dismiss').onclick = () => dialog.close()
  dialog.addEventListener('click', e => {
    if (e.target !== dialog) return
    const r = dialog.getBoundingClientRect()
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close()
  })
}
