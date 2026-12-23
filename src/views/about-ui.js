import { el } from '../dom.js';
import { VERSION } from '../build-info.js';

const REPO_URL = 'https://github.com/nicgeh217-dev/kalorientracker';

// Abschnitt "Über die App" am Ende der Einstellungen (Web-App und Android-App).
export function aboutCard() {
  const out = (href, text) => el('a', { href, target: '_blank', rel: 'noopener' }, text);
  return el('div', { class: 'card' },
    el('h2', { style: 'margin:0 0 6px' }, 'Über die App'),
    el('div', {}, `Kalorientracker ${VERSION}. Freies Projekt ohne Konto und ohne Werbung. Kein Ersatz für ärztliche Beratung.`),
    // Gleiches Fenster: In der Android-App könnte der Systembrowser die Seite aus dem App-Paket nicht öffnen.
    el('div', { style: 'margin-top:10px' }, el('a', { href: 'privacypolicy.html' }, 'Datenschutz')),
    el('div', { style: 'margin-top:10px' }, out(REPO_URL, 'Quelltext und Lizenz auf GitHub')),
    el('div', { class: 'muted', style: 'margin-top:10px' }, 'Produktdatenbank: enthält Daten von ', out('https://openfoodfacts.org', 'Open Food Facts'), ', verfügbar unter der ', out('https://opendatacommons.org/licenses/odbl/1-0/', 'Open Database License (ODbL)'), '.'));
}
