import { gramText } from '../logic.js';
import { el, mount } from '../dom.js';
import { listProducts } from '../db.js';
import { nameMatcher, searchText } from '../product-name.js';
import { isSearchable, loadProductDb, otherProducts, searchDb, MIN_QUERY } from '../product-db.js';
import { openDbProduct } from './barcode-flow.js';
import { openMealForm } from './meal-form.js';
import { openProductForm } from './product-form.js';
import { tr, LANG } from '../i18n.js';

let filter = '';

const TYPING_PAUSE_MS = 120;

// Das Suchfeld wird nur einmal angelegt; beim Tippen wird nur die Liste neu gezeichnet.
// Sonst bricht die Tastatur-Komposition (Hangul/Gboard) ab. Gesucht wird auch währenddessen:
// Android-Tastaturen halten jedes Wort bis zum Leerzeichen in Komposition.
export async function renderProducts() {
  const root = document.getElementById('view-products');
  const list = el('div');
  const fromDb = el('div');
  let round = 0; // nur die Antwort auf die letzte Eingabe wird gezeigt
  const search = el('input', { type: 'search', placeholder: tr('Produkt oder Marke suchen …'), 'aria-label': tr('Produkte suchen'), value: filter });
  search.addEventListener('input', () => { filter = search.value; drawList(); });

  async function drawList() {
    round += 1;
    const mine = round;
    const all = await listProducts();
    if (mine !== round) return;
    const match = nameMatcher(filter);
    const shown = all
      .filter((p) => match(searchText(p.name)) >= 0)
      .sort((a, b) => a.name.localeCompare(b.name, LANG));
    list.replaceChildren(shown.length
      ? el('div', { class: 'group' }, ...shown.map(productCard))
      : el('div', { class: 'card muted' }, all.length ? tr('Nichts davon in deinen Produkten.') : tr('Noch keine eigenen Produkte. Sie erscheinen hier, sobald du eine Mahlzeit speicherst.')));
    await drawDb(all, mine);
  }

  // Treffer aus der eingebauten Datenbank, ohne die Produkte, die schon oben stehen.
  async function drawDb(own, mine) {
    const head = el('h2', {}, tr('Produktdatenbank'));
    const say = (text) => fromDb.replaceChildren(head, el('div', { class: 'card muted' }, text));
    if (!isSearchable(filter)) return say(tr`Tippe oben mindestens ${MIN_QUERY} Zeichen, zum Beispiel „Haribo Gold“. Dann erscheinen hier passende Produkte aus Deutschland.`);
    await new Promise((r) => { setTimeout(r, TYPING_PAUSE_MS); }); // nicht bei jedem Buchstaben 20.000 Namen durchsuchen
    if (mine !== round) return undefined;
    const slow = setTimeout(() => { if (mine === round) say(tr('Die Produktdatenbank wird geladen …')); }, 200);
    const db = await loadProductDb();
    clearTimeout(slow);
    if (mine !== round) return undefined;
    if (!db) return say(tr('Die Produktdatenbank ist gerade nicht da. Beim ersten Mal brauchst du dafür Internet.'));
    const { hits, more } = otherProducts(searchDb(db, filter), own);
    if (!hits.length) return say(more ? tr('Tippe noch ein Wort dazu.') : tr('Nichts gefunden. Trage das Produkt mit einem Foto der Nährwerttabelle ein.'));
    fromDb.replaceChildren(head,
      el('div', { class: 'group' }, ...hits.map(dbCard)),
      el('div', { class: 'muted', style: 'margin:8px 4px 0' }, tr`${more ? tr`${more} weitere Treffer. Tippe noch ein Wort dazu. ` : ''}Quelle: Open Food Facts. Prüfe die Werte mit der Packung.`));
    return undefined;
  }

  mount(root,
    el('h1', {}, tr('Produkte')),
    el('div', { class: 'search' }, search),
    el('div', { class: 'muted', style: 'margin:0 4px 12px' }, tr('Antippen trägt eine Mahlzeit mit diesem Produkt ein. Mit ✎ benennst du ein Produkt um, korrigierst Werte oder löschst es. Bereits gespeicherte Mahlzeiten ändern sich dadurch nicht.')),
    list,
    fromDb);
  await drawList();
}

const macros = (p) => tr`P ${gramText(p.protein)} · KH ${gramText(p.carbs)} · F ${gramText(p.fat)}`;

function dbCard(p) {
  return el('div', { class: 'prow' },
    el('button', { class: 'main', onClick: () => openDbProduct(p) },
      el('div', {}, el('strong', {}, p.name), el('div', { class: 'muted' }, tr`pro 100 g · ${macros(p)}`)),
      el('div', { class: 'num kc' }, String(p.kcal))));
}

function productCard(p) {
  const basis = p.basis === 'per100g' ? tr('pro 100 g') : tr('pro Portion');
  return el('div', { class: 'prow' },
    el('button', { class: 'main', onClick: () => openMealForm({ ...p, productId: p.id }) },
      el('div', {},
        el('strong', {}, p.name),
        el('div', { class: 'muted' }, `${p.estimated ? tr('~ geschätzt · ') : ''}${p.barcode ? tr('Strichcode · ') : ''}${basis} · ${macros(p)}`)),
      el('div', { class: 'num kc' }, String(p.kcal))),
    el('button', { class: 'edit', 'aria-label': tr`${p.name} bearbeiten`, onClick: () => openProductForm(p) }, '✎'));
}
