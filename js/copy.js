// Copy buttons: <button data-copy="id-of-code">. Hidden in the HTML, shown only when they can work.
for (const button of document.querySelectorAll('[data-copy]')) {
  const source = document.getElementById(button.dataset.copy);
  const idle = button.textContent;
  let timer;
  button.hidden = false;
  button.addEventListener('click', async () => {
    let message = 'Copied';
    try {
      await navigator.clipboard.writeText(source.textContent);
    } catch {
      getSelection().selectAllChildren(source);
      message = 'Selected. Press Ctrl or Cmd + C';
    }
    button.textContent = message;
    clearTimeout(timer);
    timer = setTimeout(() => (button.textContent = idle), 2500);
  });
}
