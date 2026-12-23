import { tr, plainNumber } from './i18n.js';

// Kleine DOM-Helfer. Text wird immer als textContent gesetzt (nie innerHTML).
export function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'class') node.className = v;
    else if (k.startsWith('on')) node.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k in node) node[k] = v;
    else node.setAttribute(k, v);
  }
  for (const c of children.flat()) {
    if (c == null || c === false) continue;
    node.append(c.nodeType ? c : document.createTextNode(String(c)));
  }
  return node;
}

// Macht aus einem <select> einen Apple-artigen Segment-Schalter.
// Das <select> bleibt die Quelle der Wahrheit (value + input-Event), so ändert sich die Formularlogik nicht.
export function segmented(select) {
  const wrap = el('div', { class: 'seg' }, select);
  const buttons = [...select.options].map((opt) => {
    const b = el('button', { type: 'button', onClick: () => { select.value = opt.value; select.dispatchEvent(new Event('input', { bubbles: true })); sync(); } }, opt.dataset.short ?? opt.textContent);
    return [opt.value, b];
  });
  function sync() {
    for (const [v, b] of buttons) b.classList.toggle('on', select.value === v);
  }
  wrap.append(...buttons.map(([, b]) => b));
  select.addEventListener('input', sync);
  sync();
  return wrap;
}

// Ersetzt den Inhalt einer Ansicht. Leere Einträge (null/undefined/false) werden ausgelassen,
// denn Element.replaceChildren(null) würde sonst den Text "null" anzeigen.
export function mount(root, ...children) {
  root.replaceChildren(...children.flat().filter((c) => c != null && c !== false));
}

// Hintergrund festsetzen: Safari scrollt sonst die Seite hinter dem Dialog mit. body wird fixiert und die Position gemerkt.
let lockedAt = null;
function lockPage() {
  if (lockedAt != null) return;
  lockedAt = window.scrollY;
  document.body.style.top = `-${lockedAt}px`;
  document.body.classList.add('sheet-open');
}
function unlockPage() {
  if (lockedAt == null) return;
  const y = lockedAt;
  lockedAt = null;
  document.body.classList.remove('sheet-open');
  document.body.style.top = '';
  window.scrollTo(0, y);
}

export function openSheet(...content) {
  const root = document.getElementById('dialog-root');
  lockPage();
  root.replaceChildren(el('div', { class: 'overlay' }, el('div', { class: 'sheet' }, ...content)));
  root.firstChild.scrollTop = 0;
}

// Kurze Einblendung unten mit optionaler Aktion (z. B. "Rückgängig").
export function toast(text, actionLabel, onAction, ms = 5000) {
  document.getElementById('toast-root')?.remove();
  const node = el('div', { id: 'toast-root', class: 'toast', role: 'status' },
    el('span', {}, text),
    actionLabel ? el('button', { onClick: () => { node.remove(); onAction?.(); } }, actionLabel) : null);
  document.body.append(node);
  setTimeout(() => node.remove(), ms);
  return node;
}

// Kopfzeile für lange Listen: Titel und ✕ bleiben beim Scrollen oben stehen. Ohne sie läge der Schließen-Knopf ganz am Ende.
export function sheetHead(title) {
  return el('div', { class: 'sheethead' },
    el('h1', {}, title),
    el('button', { type: 'button', class: 'sheetclose', 'aria-label': tr('Schließen'), onClick: closeSheet }, '✕'));
}

export function closeSheet() {
  document.getElementById('dialog-root').replaceChildren();
  unlockPage();
}

// "72,5" und "72.5" -> 72.5; leer/ungültig/negativ -> null
export function parseNum(text) {
  const t = plainNumber(String(text ?? '').trim());
  if (t === '') return null;
  const n = Number(t);
  return Number.isFinite(n) && n >= 0 ? n : null;
}
