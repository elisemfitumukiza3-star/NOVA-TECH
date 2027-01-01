import { badge, byteLength, snippet, toDom } from './badge.js';

const form = document.getElementById('generator');
const slot = document.getElementById('preview-badge');
const stage = document.getElementById('stage');
const code = document.getElementById('snippet');
const size = document.getElementById('size');
const notes = document.querySelectorAll('[data-note]');
const match = form.querySelector('[name=style][value=match]');

function render() {
  // An <img> can't inherit the page's text colour, so "Match" has no image version.
  // Settle this before reading the form: FormData leaves out disabled fields.
  match.disabled = form.elements.format.value === 'image';
  if (match.disabled && match.checked) form.querySelector('[name=style][value=ink]').checked = true;
  const { label, style, format, footer } = Object.fromEntries(new FormData(form));

  const text = snippet(label, style, format);
  code.textContent = text;
  size.textContent = `${byteLength(text).toLocaleString('en')} bytes`;
  stage.dataset.footer = footer;

  if (format === 'text') {
    const link = document.createElement('span');
    link.className = 'text-badge';
    link.textContent = badge(label, style).attrs['aria-label'];
    slot.replaceChildren(link);
  } else {
    slot.replaceChildren(toDom(badge(label, style)));
  }

  for (const note of notes) note.hidden = ![label, format].includes(note.dataset.note);
}

form.hidden = false;
form.addEventListener('change', render);
form.addEventListener('submit', (event) => event.preventDefault());
render();
