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
  ['Find pairs','Найди пары','pairs','game','games игры ігри memory память миниигры'],
  ['Lights out','Погаси свет','lights','game','games игры ігри puzzle головоломка миниигры'],
  ['Midnight','Midnight','midnight','theme','dark синий'],
  ['Sapphire','Sapphire','sapphire','theme','purple фиолетовый'],
  ['English','English','en','language','английский'],
  ['Русский','Русский','ru','language','russian'],
  ['Privacy Policy','Конфиденциальность','privacy.html','page','данные'],
  ['Open GitHub','Открыть GitHub','https://github.com/homp666','web','homp666']
]
let options, active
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
  const category = {game:text('Mini game','Мини-игра'),app:text('Apps','Приложения'),page:text('Page','Раздел'),web:'github.com',theme:text('Theme','Тема'),language:text('Language','Язык')}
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
  if (kind === 'game') return play(action)
  if (kind === 'theme' || kind === 'language') {
    document.dispatchEvent(new CustomEvent('preference', {detail:{[kind]: action}}))
  } else if (kind === 'web' || action === 'privacy.html' || action === 'donate.html') location.assign(action)
  else if (document.getElementById('home')) document.dispatchEvent(new CustomEvent('navigate',{detail:action}))
  else if (action.endsWith('.html')) location.assign(action)
  else location.assign('./#' + action)
}
function open() {
  if (document.querySelector('dialog[open]')) return
  const label = text('Apps, games, commands','Программы, игры, команды')
  panel.setAttribute('aria-label', label)
  input.placeholder = label
  input.setAttribute('aria-label',label)
  input.value = ''
  fitKeyboard()
  window.visualViewport?.addEventListener('resize',fitKeyboard)
  window.visualViewport?.addEventListener('scroll',fitKeyboard)
  panel.showModal()
  render()
  input.focus({preventScroll:true})

}
function fitKeyboard() {
  const viewport = window.visualViewport
  if (!viewport || viewport.scale !== 1) return
  panel.style.setProperty('--visible-height',viewport.height + 'px')
  panel.style.setProperty('--visible-top',viewport.offsetTop + 'px')
}
panel.addEventListener('close', () => {
  window.visualViewport?.removeEventListener('resize',fitKeyboard)
  window.visualViewport?.removeEventListener('scroll',fitKeyboard)
})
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

function play(mode) {
  const pairs = mode === 'pairs'
  const game = document.createElement('dialog')
  game.className = 'mini-game'
  game.setAttribute('aria-labelledby','game-title')
  game.innerHTML = '<header><button class="return"></button><button class="close"><span></span></button></header>' +
    '<h2 id="game-title"></h2><p></p><div class="board"></div><footer><output></output><button class="restart"></button></footer>'
  const board = game.querySelector('.board')
  const score = game.querySelector('output')
  const restart = game.querySelector('.restart')
  const back = game.querySelector('.return')
  const close = game.querySelector('.close')
  close.setAttribute('aria-label',text('Close','Закрыть'))
  close.onclick = () => game.close()
  back.textContent = '‹ Spotlight'
  back.onclick = () => { game.close(); open() }
  game.querySelector('h2').textContent = pairs ? text('Find pairs','Найди пары') : text('Lights out','Погаси свет')
  game.querySelector('p').textContent = pairs
    ? text('Flip two tiles at a time. Match all six pairs.','Открывайте по две плитки. Найдите все шесть пар.')
    : text('Tap a tile to switch it and its neighbours. Turn off all the lights.','Нажатие переключает плитку и соседей по вертикали и горизонтали. Погасите весь свет.')
  restart.textContent = text('Restart','Заново')
  const cells = Array.from({length:pairs ? 12 : 9}, (_,i) => {
    const cell = document.createElement('button')
    cell.onclick = () => turn(i)
    board.append(cell)
    return cell
  })
  board.style.setProperty('--columns',pairs ? 4 : 3)
  let deck, shown, first, moves, timer, won
  function toggle(i) {
    for (let j=0; j<9; j++) {
      if (Math.abs(i%3-j%3) + Math.abs(Math.floor(i/3)-Math.floor(j/3)) <= 1) shown[j] = !shown[j]
    }
  }
  function draw() {
    cells.forEach((cell,i) => {
      cell.setAttribute('aria-pressed',String(shown[i]))
      cell.textContent = pairs ? (shown[i] ? deck[i] : '?') : (shown[i] ? '●' : '○')
      cell.setAttribute('aria-label',(i+1) + ' ' + (pairs ? cell.textContent : text('Light','Свет')))
    })
    score.textContent = (won ? text('Solved! ','Готово! ') : '') + text('Moves: ','Ходов: ') + moves
  }
  function turn(i) {
    if (won || timer) return
    if (pairs) {
      if (shown[i]) return
      shown[i] = true
      if (first === null) { first = i; draw(); return }
      const previous = first
      first = null
      if (deck[previous] !== deck[i]) {
        timer = setTimeout(() => {
          shown[previous] = shown[i] = false
          timer = null
          draw()
        }, 700)
      } else won = shown.every(Boolean)
    } else {
      toggle(i)
      won = !shown.some(Boolean)
    }
    moves++
    draw()
  }
  function start() {
    clearTimeout(timer)
    timer = first = null
    moves = 0
    won = false
    shown = cells.map(() => false)
    if (pairs) {
      deck = Array.from('★◆▲●♥☀'.repeat(2))
      for (let i=deck.length-1; i>0; i--) {
        const j = Math.floor(Math.random()*(i+1))
        ;[deck[i], deck[j]] = [deck[j], deck[i]]
      }
    } else {
      // Generate a reachable puzzle by playing legal moves from the solved board.
      do { cells.forEach((_,i) => { if (Math.random()<.5) toggle(i) }) } while (!shown.some(Boolean))
    }
    draw()
  }
  restart.onclick = start
  game.onclose = () => { clearTimeout(timer); game.remove() }
  document.body.append(game)
  start()
  game.showModal()
}

// Keep the glass behind the content, independent of the dialog animation.
function prepareSurface(dialog, kind) {
  const layer = dialog.querySelector('.optics') || document.createElement('div')
  layer.className = 'optics'
  layer.setAttribute('aria-hidden','true')
  if (!layer.parentNode) dialog.prepend(layer)
  const art = document.querySelector('.hero .wallpaper')
  let cleanup
  function align() {
    if (!dialog.open || !art?.naturalWidth || !art.offsetWidth) {
      layer.style.removeProperty('--wall')
      return
    }
    const image = art.getBoundingClientRect()
    const rect = layer.getBoundingClientRect()
    const zoom = Math.max(image.width / art.naturalWidth, image.height / art.naturalHeight)
    const w = art.naturalWidth * zoom
    const h = art.naturalHeight * zoom
    const x = image.x + (image.width - w) / 2 - rect.x - (rect.width - layer.offsetWidth) / 2
    const y = image.y + (image.height - h) / 2 - rect.y - (rect.height - layer.offsetHeight) / 2
    layer.style.setProperty('--wall','url("' + art.currentSrc + '")')
    layer.style.setProperty('--wall-size',w+'px '+h+'px')
    layer.style.setProperty('--wall-pos',x+'px '+y+'px')
  }
  function sync() {
    if (!dialog.open || dialog.classList.contains('welcome')) return
    align()
    if (!cleanup && !matchMedia('(prefers-contrast: more), (forced-colors: active)').matches)
      import(kind === 'settings' ? './vendor/lore-glass/glass.js?v=136' : './vendor/spotlight/glass.js?v=128').then(({mount}) => {
        if (dialog.open && !cleanup) cleanup = mount(layer,kind)
      }).catch(() => {}) // Native blur still works if the bundle is unavailable.
  }
  new MutationObserver(sync).observe(dialog,{attributes:true,attributeFilter:['open','class']})
  new ResizeObserver(align).observe(layer)
  art?.addEventListener('load',align)
  window.visualViewport?.addEventListener('resize',align)
  dialog.addEventListener('close', () => {
    cleanup?.()
    cleanup = null
    if (dialog.open) sync()
  })
  sync()
}
prepareSurface(panel,'search')
const preferences = document.querySelector('#preferences')
if (preferences) prepareSurface(preferences,'settings')
