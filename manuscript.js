(() => {
  const opener = document.querySelector('.full-figure');
  const dialog = document.querySelector('.figure-dialog');
  if (!opener || !dialog || typeof dialog.showModal !== 'function') return;
  opener.addEventListener('click', event => {
    if (event.ctrlKey || event.shiftKey || event.metaKey || event.altKey) return;
    event.preventDefault();
    const img = dialog.querySelector('img');
    if (!img.src) img.src = opener.href;
    dialog.showModal();
    dialog.scrollTop = 0;
  });
  dialog.querySelector('button').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => opener.focus());
})();
