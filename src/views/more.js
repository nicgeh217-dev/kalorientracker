import { el, mount } from '../dom.js';
import { showView } from '../nav.js';
import { tr } from '../i18n.js';

export async function renderMore() {
  const root = document.getElementById('view-more');
  const row = (title, sub, onClick) => el('button', { class: 'morerow', onClick },
    el('span', {}, title, el('small', {}, sub)), el('span', { class: 'chev', 'aria-hidden': 'true' }, '›'));
  mount(root,
    el('h1', {}, tr('Mehr')),
    el('div', { class: 'card morelist' },
      row(tr('Gewicht'), tr('Eintragen und Verlauf'), () => showView('weight')),
      row(tr('Gespeicherte Produkte'), tr('Werte ansehen, ändern oder löschen'), () => showView('products')),
      row(tr('Einstellungen'), tr('Ziele, Gemini-Key, Fuchs'), () => showView('settings')),
      row(tr('Sicherung'), tr('Daten sichern oder wiederherstellen'), async () => {
        await showView('settings');
        document.getElementById('backup-card')?.scrollIntoView({ block: 'start' });
      })));
}
