import * as icons from './vendor/guide/widget/icons.js'

export function attachTools({button, dialog, t}) {
  const host = document.getElementById('waifu')
  const tools = document.getElementById('waifu-tool')
  const bubble = document.getElementById('waifu-tips')
  const restore = document.getElementById('waifu-toggle')
  const root = document.documentElement
  const mobile = document.createElement('div')
  mobile.className = 'guide-actions'
  dialog.append(mobile)
  let timer
  let outfit = 0
  try { outfit = Number(localStorage.getItem('lk-outfit')) || 0 } catch {}
  const filters = ['none', 'hue-rotate(90deg)', 'hue-rotate(225deg)']
  const apply = () => button.style.setProperty('--outfit', filters[outfit] || 'none')
  apply()
  function say(text) {
    clearTimeout(timer)
    bubble.textContent = text
    bubble.classList.add('waifu-tips-active')
    timer = setTimeout(() => bubble.classList.remove('waifu-tips-active'), 3800)
  }
  function greet() {
    if (!host.offsetWidth) return
    say(t('Need an app? Tap me to check your device and find downloads.', 'Нажмите на меня, чтобы подобрать приложение и найти загрузки.'))
  }
  document.addEventListener('close', greet, true)
  if (!document.querySelector('dialog[open]')) greet()
  button.addEventListener('pointerenter', greet)
  function change() {
    outfit = (outfit + 1) % filters.length
    apply()
    try { localStorage.setItem('lk-outfit', String(outfit)) } catch {}
    say(t('How about this color?', 'Как вам этот цвет?'))
  }
  async function photo() {
    try {
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = 800
      const ctx = canvas.getContext('2d')
      if (root.dataset.guide === 'witch') {
        const svg = button.querySelector('svg').cloneNode(true)
        svg.setAttribute('width', '800')
        svg.setAttribute('height', '672')
        svg.setAttribute('fill', 'none')
        for (const element of svg.querySelectorAll('.costume')) element.style.filter = filters[outfit]
        const image = new Image()
        image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(svg))
        await image.decode()
        ctx.drawImage(image, 0, 64)
      } else {
        const model = button.querySelector('iframe.rendered').contentDocument.querySelector('#live2d')
        ctx.filter = filters[outfit]
        ctx.drawImage(model, 0, 0, 800, 800)
      }
      const link = document.createElement('a')
      link.download = 'littlekit.png'
      link.href = canvas.toDataURL()
      link.click()
    } catch { say(t('Please wait for the portrait to load.', 'Дождитесь загрузки модели.')) }
  }
  function hide() {
    host.classList.add('waifu-hidden')
    restore.hidden = false
    restore.classList.add('waifu-toggle-active')
  }
  restore.innerHTML = icons.fa_child
  restore.onclick = () => {
    host.classList.remove('waifu-hidden')
    restore.hidden = true
    greet()
  }
  new MutationObserver(() => {
    host.classList.remove('waifu-hidden')
    restore.hidden = true
  }).observe(root, { attributes: true, attributeFilter: ['data-guide'] })
  function render() {
    tools.replaceChildren()
    mobile.replaceChildren()
    const actions = [
      ['comment', t('Show a tip','Подсказка'), () => say(t('Open Settings on Home to switch between rain and sakura petals.', 'В настройках на главной можно выбрать дождь или лепестки сакуры.'))],
      ['paper_plane', t('Find an app','Найти приложение'), () => button.click()],
      ['street_view', t('Switch character','Сменить персонажа'), () => document.dispatchEvent(new Event('switchguide'))],
      ['shirt', t('Change colors','Сменить цвет'), change],
      ['camera_retro', t('Save portrait','Сохранить портрет'), photo],
      ['info_circle', 'Live2D Widget · GitHub', () => window.open('https://github.com/stevenjoezhang/live2d-widget','_blank','noopener')],
      ['xmark', t('Hide assistant','Скрыть помощницу'), hide]
    ]
    for (const [name, label, run] of actions) {
      const item = document.createElement('button')
      item.innerHTML = icons['fa_' + name]
      item.setAttribute('aria-label', label)
      item.onpointerenter = item.onfocus = () => say(label)
      item.onclick = run
      tools.append(item)
      if (['comment','paper_plane','street_view'].includes(name)) continue
      const shortcut = item.cloneNode(true)
      shortcut.onclick = () => { dialog.close(); run() }
      mobile.append(shortcut)
    }
  }
  render()
  document.addEventListener('languagechange', render)
}
