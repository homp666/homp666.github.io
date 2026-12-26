const ru = () => document.documentElement.lang === 'ru'
const text = (en, russian) => ru() ? russian : en
const panel = document.createElement('dialog')
panel.className = 'spotlight'
panel.innerHTML = `<div class="optics" aria-hidden="true"></div>
  <div class="commands">
    <div class="query">
      <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>
      <input type="text" autofocus autocomplete="off" spellcheck="false" role="combobox" aria-controls="results" aria-expanded="true" aria-autocomplete="list">
      <button type="button">Esc</button>
    </div>
    <ul id="results" role="listbox"></ul>
    <p role="status" hidden></p>
  </div>`
document.body.append(panel)
const input = panel.querySelector('input')
const list = panel.querySelector('ul')
const message = panel.querySelector('p')
const trigger = document.querySelector('.search-open')
if (trigger && /Mac|iPhone|iPad/.test(navigator.platform)) trigger.querySelector('kbd').textContent = '⌘ K'
const commands = [
  ['Apps','Приложения','apps','page','catalog каталог'],
  ['HompCord','HompCord','hompcord.html','app','discord windows дискорд'],
  ['Flow TV Launcher','Flow TV Launcher','flow-tv-launcher.html','app','android tv apk'],
  ['Updates','Что нового','updates','page','обновления'],
  ['Home','Главная','home','page','hompkit'],
  ['GitHub profile','Профиль GitHub','github','page','homp666'],
  ['Donate','Поддержать','donate.html','page','support донат'],
  ['Midnight','Midnight','midnight','theme','dark синий'],
  ['Sapphire','Sapphire','sapphire','theme','purple фиолетовый'],
  ['English','English','en','language','английский'],
  ['Русский','Русский','ru','language','russian'],
  ['Privacy Policy','Конфиденциальность','privacy.html','page','данные'],
  ['Open GitHub','Открыть GitHub','https://github.com/homp666','web','homp666']
]
let options, active, cleanup
function select(index) {
  if (!options.length) return
  list.children[active]?.setAttribute('aria-selected','false')
  active = (index + options.length) % options.length
  const item = list.children[active]
  item.setAttribute('aria-selected','true')
  input.setAttribute('aria-activedescendant', item.id)
  item.scrollIntoView({block:'nearest'})
}
function render() {
  const category = {app:text('Apps','Приложения'),page:text('Page','Раздел'),web:'github.com',theme:text('Theme','Тема'),language:text('Language','Язык')}
  const words = input.value.trim().toLowerCase().split(/\s+/)
  options = commands.filter(row => words.every(term => (row.join(' ')+' '+category[row[3]]).toLowerCase().includes(term)))
  list.replaceChildren()
  input.removeAttribute('aria-activedescendant')
  options.forEach(([en,russian,action,kind],i) => {
    const item = document.createElement('li')
    item.setAttribute('role','option')
    item.id = 'cmd-' + i
    const name = document.createElement('span')
    name.textContent = text(en,russian)
    const hint = document.createElement('small')
    hint.textContent = category[kind]
    if (action === document.documentElement.dataset.theme || action === document.documentElement.lang) hint.textContent += ' ✓'
    item.append(name,hint)
    item.onpointermove = e => { if (e.pointerType === 'mouse' && active !== i) select(i) }
    item.onmousedown = e => e.preventDefault()
    item.onclick = () => execute(i)
    list.append(item)
  })
  message.hidden = options.length > 0
  message.textContent = text('No results','Ничего не найдено')
  active = 0
  list.scrollTop = 0
  select(0)
}
function execute(i) {
  if (!options[i]) return
  const [,,action,kind] = options[i]
  panel.close()
  if (kind === 'theme' || kind === 'language') {
    document.dispatchEvent(new CustomEvent('preference', {detail:{[kind]: action}}))
  } else if (action === 'donate.html') window.open(action,'_blank','noopener,noreferrer')
  else if (kind === 'web' || action === 'privacy.html') location.assign(action)
  else if (document.getElementById('home')) document.dispatchEvent(new CustomEvent('navigate',{detail:action}))
  else if (action.endsWith('.html')) location.assign(action)
  else location.assign('./#' + action)
}
function open() {
  if (document.querySelector('dialog[open]')) return
  const label = text('Search apps and commands','Поиск приложений и команд')
  panel.setAttribute('aria-label', label)
  input.placeholder = label
  input.setAttribute('aria-label',label)
  input.value = ''
  panel.showModal()
  render()
  input.focus({preventScroll:true})
  if (!matchMedia('(prefers-contrast: more), (forced-colors: active)').matches)
    import('./vendor/spotlight/glass.js?v=114').then(({mount}) => {
      if (panel.open && !cleanup) cleanup = mount(panel.querySelector('.optics'))
    }).catch(() => {}) // CSS glass remains available offline.
}
panel.addEventListener('close', () => { cleanup?.(); cleanup = null })
panel.addEventListener('click',e => {
  if (e.target === panel || e.target.closest('.query button')) panel.close()
})
input.addEventListener('input',render)
input.addEventListener('keydown',e => {
  if (e.isComposing) return
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault()
    select(active + (e.key === 'ArrowDown' ? 1 : -1))
  }
  if (e.key === 'Enter') {
    e.preventDefault()
    execute(active)
  }
})
trigger?.addEventListener('click',open)
document.addEventListener('keydown',e => {
  if ((e.ctrlKey || e.metaKey) && e.code === 'KeyK') {
    e.preventDefault()
    if (!e.repeat) panel.open ? panel.close() : open()
  }
})
