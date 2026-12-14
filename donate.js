const statusMessage = document.querySelector('.status');

for (const row of document.querySelectorAll('.wallets li')) {
  const code = row.querySelector('code');
  const address = code.textContent;
  const copy = row.querySelector('button');
  if (!navigator.clipboard?.writeText) continue;

  code.textContent = address.slice(0, 6) + '…' + address.slice(-6);
  code.title = address;
  copy.hidden = false;
  let reset;
  copy.addEventListener('click', async () => {
    clearTimeout(reset);
    try {
      await navigator.clipboard.writeText(address);
      copy.textContent = 'Copied';
      statusMessage.textContent = row.querySelector('h2').firstChild.textContent + 'address copied.';
      reset = setTimeout(() => {
        copy.textContent = 'Copy';
      }, 2000);
    } catch {
      code.textContent = address;
      copy.hidden = true;
      statusMessage.textContent = 'Copy unavailable. Select the full address to copy it manually.';
      const range = document.createRange();
      range.selectNodeContents(code);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
    }
  });
}
