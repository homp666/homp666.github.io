const statusMessage = document.querySelector('.status');

const translate = (en, ru) => document.documentElement.lang === 'ru' ? ru : en;
let status;
document.addEventListener('languagechange', () => {
  statusMessage.textContent = status?.() ?? '';
});

for (const row of document.querySelectorAll('.wallets li')) {
  const code = row.querySelector('code');
  const address = code.textContent;
  const copy = row.querySelector('button');
  const coin = row.querySelector('h2').firstChild.textContent.trim();
  let copied = false;
  function label() {
    copy.toggleAttribute('data-copied', copied);
    const label = copy.querySelector('.lg-button__label') || copy;
    label.textContent = copied ? translate('Copied', 'Скопировано') : translate('Copy', 'Копировать');
  }
  label();
  document.addEventListener('languagechange', label);
  if (!navigator.clipboard?.writeText) continue;

  code.textContent = address.slice(0, 6) + '…' + address.slice(-6);
  code.title = address;
  copy.hidden = false;
  let reset;
  copy.addEventListener('click', async () => {
    clearTimeout(reset);
    try {
      await navigator.clipboard.writeText(address);
      copied = true;
      label();
      status = () => translate(coin + ' address copied.', 'Адрес ' + coin + ' скопирован.');
      statusMessage.textContent = status();
      reset = setTimeout(() => {
        copied = false;
        label();
      }, 2000);
    } catch {
      code.textContent = address;
      copy.hidden = true;
      status = () => translate('Copy unavailable. Select the full address to copy it manually.', 'Не удалось скопировать адрес. Выделите его и скопируйте вручную.');
      statusMessage.textContent = status();
      const range = document.createRange();
      range.selectNodeContents(code);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
    }
  });
}
