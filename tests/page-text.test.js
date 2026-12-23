import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

globalThis.__sprache = { choice: 'en', device: 'fr-FR' };
const { translatePage } = await import('../src/page-text.js');
const { TEXTE } = await import('../src/en.js');

const html = fs.readFileSync('index.html', 'utf8');
const nav = html.slice(html.indexOf('<nav'), html.indexOf('</nav>'));

test('die Menüleiste ist komplett übersetzt', () => {
  const words = [...nav.matchAll(/<\/svg>\s*([^\s<][^<]*?)\s*<\/button>/g), ...nav.matchAll(/aria-label="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(words.length, 7, 'fünf Reiter und zwei Beschriftungen für Vorleser');
  assert.deepEqual(words.filter((w) => !Object.hasOwn(TEXTE, w) && w !== 'Training'), []);
});

test('Sprache der Seite, Menüleiste und Manifest werden umgestellt', () => {
  const button = (label, text) => ({
    attrs: label ? { 'aria-label': label } : {},
    childNodes: [{ nodeType: 3, data: '\n      ' }, { nodeType: 1 }, { nodeType: 3, data: `${text}\n    ` }],
    getAttribute(k) { return this.attrs[k] ?? null; },
    setAttribute(k, v) { this.attrs[k] = v; },
  });
  const buttons = [button('Übersicht', 'Start'), button(null, 'Heute'), button('Eintragen', '')];
  const link = { href: 'manifest.webmanifest' };
  const doc = { documentElement: { lang: 'de' }, querySelector: () => link, querySelectorAll: () => buttons };
  translatePage(doc);
  assert.equal(doc.documentElement.lang, 'en');
  assert.equal(link.href, 'manifest.en.webmanifest');
  assert.equal(buttons[0].attrs['aria-label'], 'Overview');
  assert.match(buttons[0].childNodes[2].data, /^Home\s/);
  assert.match(buttons[1].childNodes[2].data, /^Today\s/);
  assert.equal(buttons[2].attrs['aria-label'], 'Log');
});

test('das englische Manifest unterscheidet sich nur in den Texten', () => {
  const de = JSON.parse(fs.readFileSync('manifest.webmanifest', 'utf8'));
  const en = JSON.parse(fs.readFileSync('manifest.en.webmanifest', 'utf8'));
  const bare = (m) => ({ ...m, lang: null, short_name: null, shortcuts: m.shortcuts.map((s) => ({ ...s, name: null, short_name: null, description: null })) });
  assert.deepEqual(bare(en), bare(de), 'gleiche App: id, Adresse, Symbole, Teilen');
  assert.doesNotMatch(JSON.stringify(en), /[äöüß]|Gewicht|Essen/);
  assert.match(fs.readFileSync('sw.js', 'utf8'), /'\.\/manifest\.en\.webmanifest'/);
  assert.match(fs.readFileSync('scripts/build-web.mjs', 'utf8'), /'manifest\.en\.webmanifest'/);
});
