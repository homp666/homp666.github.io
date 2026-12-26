const statusMessage = document.querySelector('.status');

const translate = (en, ru) => document.documentElement.lang === 'ru' ? ru : en;
let status;
document.addEventListener('languagechange', () => {
  statusMessage.textContent = status?.() ?? '';
});

for (const row of document.querySelectorAll('.wallets li')) {
  const code = row.querySelector('code');
  const address = code.textContent.trim();
  const copy = row.querySelector('button');
  const coin = row.querySelector('h2').firstChild.textContent.trim();
  let copied = false;
  function label() {
    copy.toggleAttribute('data-copied', copied);
  }

  let reset;
  copy.addEventListener('click', async () => {
    clearTimeout(reset);
    try {
      await navigator.clipboard.writeText(address);
      copied = true;
      label();
      const success = () => translate(coin + ' address copied.', 'Адрес ' + coin + ' скопирован.');
      status = success;
      statusMessage.textContent = status();
      reset = setTimeout(() => {
        if (status === success) {
          status = null;
          statusMessage.textContent = '';
        }
        copied = false;
        label();
      }, 2000);
    } catch {
      copied = false;
      label();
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
