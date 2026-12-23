import { tr, LANG } from './i18n.js';

// Feste Texte aus index.html (Menüleiste) in die Sprache der App bringen. Auf Deutsch stehen sie schon da.
export function translatePage(doc = document) {
  if (LANG === 'de') return;
  doc.documentElement.lang = LANG;
  doc.querySelector('link[rel="manifest"]').href = `manifest.${LANG}.webmanifest`;
  for (const button of doc.querySelectorAll('#nav button')) {
    const label = button.getAttribute('aria-label');
    if (label) button.setAttribute('aria-label', tr(label));
    for (const node of button.childNodes) {
      if (node.nodeType === 3 && node.data.trim()) node.data = node.data.replace(node.data.trim(), tr(node.data.trim()));
    }
  }
}
