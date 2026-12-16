// The source and the encoded copy live only in this tab.
const tool = document.querySelector('.image-tool');
const input = tool.querySelector('#image-file');
const pick = tool.querySelector('.pick-image');
const options = tool.querySelector('.image-options');
const format = tool.querySelector('select');
const quality = tool.querySelector('[type="range"]');
const preview = tool.querySelector('img');
const status = tool.querySelector('[role="status"]');
const download = tool.querySelector('a');
const canvas = document.createElement('canvas');
let ctx;
let source, result, timer, revision = 0, message = '';

function render() {
  const ru = document.documentElement.lang === 'ru';
  const size = bytes => {
    const unit = bytes >= 1e6 ? 1e6 : bytes >= 1e3 ? 1e3 : 1;
    const suffix = unit === 1e6 ? (ru ? 'МБ' : 'MB') : unit === 1e3 ? (ru ? 'КБ' : 'KB') : (ru ? 'Б' : 'B');
    return (bytes / unit).toLocaleString(ru ? 'ru' : 'en', {maximumFractionDigits: 2}) + ' ' + suffix;
  };
  const messages = {
    busy: ru ? 'Обработка…' : 'Processing…',
    invalid: ru ? 'Выберите один файл JPG, PNG или WebP.' : 'Choose one JPG, PNG or WebP file.',
    large: ru ? 'Выберите изображение до 16 Мп и 8192 пикселей по каждой стороне.' : 'Choose an image up to 16 MP and 8,192 pixels per side.',
    error: ru ? 'Не удалось обработать изображение. Попробуйте другой файл.' : 'Could not process this image. Try another file.'
  };
  status.parentElement.hidden = !message && !result;
  status.classList.toggle('warning', Boolean(message && message !== 'busy'));
  status.textContent = messages[message] || '';
  tool.querySelector('.jpeg-note').hidden = format.value !== 'jpeg';
  if (!source) return;
  tool.querySelector('.image-size').textContent = preview.naturalWidth + ' × ' + preview.naturalHeight + ' · ' + size(source.size);
  if (!result) return;
  const delta = Math.round((result.size / source.size - 1) * 100);
  const change = delta ? (delta > 0 ? '+' : '−') + Math.abs(delta) + '%' : (ru ? '≈ исходный размер' : '≈ original size');
  status.textContent = size(result.size) + ' · ' + change;
  status.classList.toggle('warning', result.size > source.size);
}

function clearResult() {
  revision++;
  clearTimeout(timer);
  if (result) URL.revokeObjectURL(download.href);
  result = null;
  download.removeAttribute('href');
  download.hidden = true;
}

function reset(reason = '') {
  clearResult();
  if (source) URL.revokeObjectURL(preview.src);
  preview.removeAttribute('src');
  source = null;
  canvas.width = canvas.height = 0;
  tool.querySelector('b').textContent = '';
  tool.querySelector('.image-size').textContent = '';
  options.hidden = true;
  pick.hidden = tool.querySelector('.image-types').hidden = false;
  message = reason;
  render();
}

function encode(delay = 0) {
  clearResult();
  const id = revision;
  message = 'busy';
  render();
  timer = setTimeout(async () => {
    try {
      const type = 'image/' + format.value;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      if (type === 'image/jpeg') {
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
      ctx.drawImage(preview, 0, 0);
      const blob = await new Promise(resolve => canvas.toBlob(resolve, type, quality.valueAsNumber / 100));
      if (id !== revision) return;
      if (!blob || blob.type !== type) throw Error('Encoding failed');
      result = blob;
      download.href = URL.createObjectURL(blob);
      download.download = source.name.replace(/\.[^.]+$/, '') + '-littlekit.' + (type === 'image/jpeg' ? 'jpg' : 'webp');
      download.hidden = false;
      message = '';
      render();
    } catch {
      if (id === revision) reset('error');
    }
  }, delay);
}

async function choose(files) {
  if (!files.length) return;
  const file = files[0];
  if (files.length !== 1 || !['image/webp', 'image/jpeg', 'image/png'].includes(file.type)) {
    reset('invalid');
    return;
  }
  reset('busy');
  const id = revision;
  if (!ctx) {
    // Test encoder support on the small, empty canvas only when first used.
    canvas.width = canvas.height = 1;
    ctx = canvas.getContext('2d');
    if (!canvas.toDataURL('image/webp').startsWith('data:image/webp')) {
      format.value = 'jpeg';
      format.options[0].disabled = true;
    }
  }
  source = file;
  preview.src = URL.createObjectURL(file);
  try {
    await preview.decode();
    if (id !== revision) return;
    const {naturalWidth: w, naturalHeight: h} = preview;
    if (w * h > 16e6 || Math.max(w, h) > 8192) return reset('large');
    canvas.width = w;
    canvas.height = h;
    tool.querySelector('b').textContent = file.name;
    const fromPicker = document.activeElement === pick;
    options.hidden = false;
    pick.hidden = tool.querySelector('.image-types').hidden = true;
    encode();
    if (fromPicker) format.focus({preventScroll: true});
    if (tool.offsetHeight) tool.scrollIntoView({block: 'nearest'});
  } catch {
    if (id === revision) reset('error');
  }
}

pick.addEventListener('click', () => input.click());
input.addEventListener('change', () => {
  choose(input.files);
  input.value = '';
});
tool.querySelector('.clear-image').addEventListener('click', () => {
  reset();
  pick.focus({preventScroll: true});
});
format.addEventListener('change', () => encode());
quality.addEventListener('input', () => {
  tool.querySelector('output').value = quality.value + '%';
  encode(180);
});
document.addEventListener('languagechange', render);
tool.addEventListener('dragover', event => {
  event.preventDefault();
  tool.classList.add('dragging');
});
tool.addEventListener('dragleave', event => {
  if (!tool.contains(event.relatedTarget)) tool.classList.remove('dragging');
});
tool.addEventListener('drop', event => {
  event.preventDefault();
  tool.classList.remove('dragging');
  choose(event.dataTransfer.files);
});
