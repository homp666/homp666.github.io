// The built-in model uses same-origin assets. Optional ZIP imports stay local.
const $ = id => document.getElementById('moon-' + id)
const root = document.getElementById('moon')
const language = (en, ru) => document.documentElement.lang === 'ru' ? ru : en
const script = name => new Promise((resolve, reject) => {
  const tag = document.createElement('script')
  tag.src = './vendor/moon/' + name + '.js'
  tag.onload = resolve
  tag.onerror = reject
  document.head.append(tag)
})
let libraries
let zipLibrary
async function localAssets(file, urls) {
  if (file.size > 65000000) throw Error('ZIP size')
  zipLibrary ??= script('zip')
  await zipLibrary
  const names = ['003.model3.json', '003.moc3', 'textures/texture_00.png', '003.physics3.json',
    'ParamEyaStar.exp3.json', 'ParamTere.exp3.json', 'ParamBrow.exp3.json']
  let total = 0
  const entries = fflate.unzipSync(new Uint8Array(await file.arrayBuffer()), {
    filter(entry) {
      if (!names.includes(entry.name)) return false
      total += entry.originalSize
      if (total > 70000000) throw Error('Archive size')
      return true
    }
  })
  function url(blob) {
    const src = URL.createObjectURL(blob)
    urls.push(src)
    return src
  }
  const asset = name => url(new Blob([entries[name]]))
  if (!names.slice(0, 4).every(name => entries[name])) throw Error('Expected Moon Rabbit 003')
  const png = entries[names[2]]
  const size = new DataView(png.buffer, png.byteOffset)
  if (size.getUint32(16) > 8192 || size.getUint32(20) > 8192) throw Error('Texture size')
  const image = await createImageBitmap(new Blob([png], { type: 'image/png' }), { resizeWidth: 2048, resizeQuality: 'high' })
  const canvas = document.createElement('canvas')
  canvas.width = image.width
  canvas.height = image.height
  canvas.getContext('2d').drawImage(image, 0, 0)
  image.close()
  const texture = await new Promise(resolve => canvas.toBlob(resolve))
  return {
    Moc: asset(names[1]), Textures: [url(texture)], Physics: asset(names[3]),
    Expressions: names.slice(4).filter(name => entries[name]).map(name => ({ Name: name, File: asset(name) }))
  }
}

async function render(file, reduced) {
  libraries ??= Promise.all([script('core.min'), script('pixi')]).then(() => script('display'))
  await libraries
  const urls = []
  const app = new PIXI.Application({ width: 600, height: 600, backgroundAlpha: 0, autoStart: false })
  function dispose() {
    app.destroy(true, { children: true, texture: true, baseTexture: true })
    urls.forEach(src => URL.revokeObjectURL(src))
  }
  try {
    const settings = new PIXI.live2d.Cubism4ModelSettings({
      url: new URL('./vendor/moon/model/003.model3.json', location.href).href, Version: 3,
      FileReferences: file ? await localAssets(file, urls) : {
        Moc: '003.moc3', Textures: ['texture.png'], Physics: '003.physics3.json',
        Expressions: ['ParamEyaStar', 'ParamTere', 'ParamBrow'].map(Name => ({ Name, File: Name + '.exp3.json' }))
      },
      Groups: [{ Target: 'Parameter', Name: 'EyeBlink', Ids: ['ParamEyeLOpen', 'ParamEyeROpen'] }]
    })
    if (file) settings.resolveURL = src => {
      if (!urls.includes(src)) throw Error('Unknown model asset')
      return src
    }
    const model = await PIXI.live2d.Live2DModel.from(settings, { autoInteract: false, autoUpdate: false })
    model.scale.set(1800 / model.height)
    model.x = (600 - model.width) / 2
    model.y = -100
    app.stage.addChild(model)
    model.update(16)
    app.render()
    app.ticker.maxFPS = 30
    app.ticker.add(() => model.update(app.ticker.deltaMS))
    $('open').append(app.view)
    const events = new AbortController()
    const options = { signal: events.signal }
    document.addEventListener('pointermove', event => {
      if (!app.ticker.started) return
      const box = app.view.getBoundingClientRect()
      if (box.width) model.focus((event.clientX - box.left) * 600 / box.width, (event.clientY - box.top) * 600 / box.height)
    }, options)
    let timer
    $('open').addEventListener('click', () => {
      if (reduced.matches) return
      model.expression()
      clearTimeout(timer)
      timer = setTimeout(() => model.internalModel.motionManager.expressionManager?.resetExpression(), 2200)
    }, options)
    const sync = () => {
      if (document.hidden || root.hidden || reduced.matches || !root.offsetWidth) app.stop()
      else app.start()
    }
    document.addEventListener('visibilitychange', sync, options)
    reduced.addEventListener('change', sync, options)
    const observer = new ResizeObserver(sync)
    observer.observe(root)
    return () => {
      clearTimeout(timer)
      observer.disconnect()
      events.abort()
      dispose()
    }
  } catch (error) {
    dispose()
    throw error
  }
}

function storage(action, value) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('littlekit-live2d', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('files')
    request.onerror = () => reject(request.error)
    request.onsuccess = () => {
      const db = request.result
      const tx = db.transaction('files', action === 'get' ? 'readonly' : 'readwrite')
      const files = tx.objectStore('files')
      const op = action === 'put' ? files.put(value, 'moon') : files[action]('moon')
      tx.oncomplete = () => resolve(op.result)
      tx.onabort = () => reject(tx.error)
      db.close()
    }
  })
}

export async function setupMoon(navigate, reduced) {
  if (!$('file')) return
  const status = document.querySelector('.moon-controls [role=status]')
  let dispose, saved = false
  // Keep narrow screens clear when reading the app list or the Home footer.
  const hero = document.querySelector('.hero')
  const layout = () => {
    const compact = innerWidth < 1640
    root.classList.toggle('away', compact && hero.getBoundingClientRect().bottom < innerHeight - 40)
  }
  window.addEventListener('scroll', layout, { passive: true })
  window.addEventListener('resize', layout)
  new ResizeObserver(layout).observe(hero)
  layout()
  function menu(open) {
    $('open').setAttribute('aria-expanded', String(open))
    $('menu').hidden = !open
  }
  function refresh() {
    $('toggle').hidden = false
    $('remove').hidden = !saved
    $('toggle').textContent = root.hidden ? language('Show', 'Показать') : language('Hide', 'Скрыть')
  }
  function visible(show) {
    layout()
    root.hidden = !show
    menu(false)
    refresh()
    try { localStorage.setItem('moon-visible', String(show)) } catch {}
  }
  async function start(input) {
    $('import').disabled = $('toggle').disabled = $('remove').disabled = true
    status.textContent = language('Loading…', 'Загрузка…')
    try {
      const file = input || (saved && await storage('get').catch(() => null))
      if (!input) saved = Boolean(file)
      const cleanup = await render(file, reduced)
      dispose?.()
      dispose = cleanup
      visible(true)
      status.textContent = language('Ready on Home.', 'Готово на главной.')
      if (input) {
        try {
          await storage('put', input)
          saved = true
        } catch {
          status.textContent = language('Only available until reload.', 'Доступно до перезагрузки.')
        }
      }
    } catch (error) {
      console.error(error)
      status.textContent = !input && !saved ? language('Check your connection and WebGL support.', 'Проверьте подключение и поддержку WebGL.') : language('Check the Moon Rabbit 003 ZIP and WebGL support.', 'Проверьте ZIP Moon Rabbit 003 и поддержку WebGL.')
    } finally {
      $('import').disabled = $('toggle').disabled = $('remove').disabled = false
      refresh()
    }
  }
  $('import').onclick = () => $('file').click()
  $('file').onchange = event => {
    event.stopPropagation()
    const file = $('file').files[0]
    $('file').value = ''
    if (file) start(file)
  }
  $('remove').onclick = async () => {
    try {
      await storage('delete')
      const showDefault = !root.hidden
      saved = false
      root.hidden = true
      dispose?.()
      dispose = null
      status.textContent = ''
      if (showDefault) await start()
      else refresh()
    } catch { status.textContent = language('Could not remove ZIP.', 'Не удалось удалить ZIP.') }
  }
  $('toggle').onclick = () => dispose ? visible(root.hidden) : start()
  $('open').onclick = () => menu($('menu').hidden)
  $('hide').onclick = () => visible(false)
  $('news').onclick = () => navigate('updates')
  $('menu').onclick = event => {
    menu(false)
    const id = event.target.dataset.appId
    if (id) navigate('apps', id)
  }
  document.addEventListener('pointerdown', event => { if (!root.contains(event.target)) menu(false) })
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !$('menu').hidden) { menu(false); $('open').focus() }
  })
  document.addEventListener('languagechange', refresh)
  try {
    const state = localStorage.getItem('moon-visible')
    if (state !== null) {
      $('import').disabled = true
      saved = Boolean(await storage('get').catch(() => null))
      $('import').disabled = false
    }
    refresh()
    if (state === 'false') return
  } catch {}
  start()
}
