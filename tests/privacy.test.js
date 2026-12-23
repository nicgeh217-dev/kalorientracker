import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { METRICS } from '../src/health-metrics.js';

// Wächter: Die Datenschutzseite muss zu dem passen, was die App wirklich tut.
const page = fs.readFileSync('privacypolicy.html', 'utf8');
const text = page.replace(/<style>[\s\S]*?<\/style>|<script>[\s\S]*?<\/script>|<[^>]*>/g, ' ').replace(/\s+/g, ' ');

const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
  e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]);

// Jede Adresse, die im Code vorkommt, und das Wort, unter dem sie auf der Seite stehen muss.
const KNOWN_HOSTS = {
  'generativelanguage.googleapis.com': 'Gemini',
  'aistudio.google.com': 'Gemini',
  'world.openfoodfacts.org': 'Open Food Facts',
  'openfoodfacts.org': 'Open Food Facts',
  'opendatacommons.org': 'Open Food Facts', // nur ein Link zur Lizenz der Produktdaten
  'api.github.com': 'GitHub',
  'github.com': 'GitHub',
};

test('Jede Adresse im Code steht auf der Datenschutzseite', () => {
  const hosts = new Set(walk('src').flatMap((f) =>
    [...fs.readFileSync(f, 'utf8').matchAll(/https:\/\/([a-z0-9.-]+)/g)].map((m) => m[1])));
  assert.ok(hosts.size >= 4, 'Es wurden Adressen gefunden');
  for (const host of hosts) {
    assert.ok(KNOWN_HOSTS[host], `Neue Adresse ${host}: Datenschutzseite ergänzen und hier eintragen`);
    assert.ok(text.includes(KNOWN_HOSTS[host]), `${KNOWN_HOSTS[host]} fehlt auf der Datenschutzseite`);
  }
});

test('Jeder Wert aus Health Connect steht auf der Datenschutzseite', () => {
  const missing = METRICS.map((m) => m.label).filter((label) => !text.toLowerCase().includes(label.toLowerCase()));
  assert.deepEqual(missing, []);
});

test('Die Seite behauptet nicht mehr, dass nichts das Handy verlässt', () => {
  assert.doesNotMatch(text, /Nichts geht an Dritte/);
  assert.doesNotMatch(text, /Alle Daten bleiben auf deinem Handy\./);
});

test('Die Seite nennt auch den Strichcode-Scanner und die Android-Sicherung', () => {
  assert.match(text, /ML Kit/);
  assert.match(text, /Android-Sicherung/);
});

test('Der Zurück-Link ist versteckt, bis die Seite aus der App geöffnet wurde (Health Connect zeigt sie ohne App)', () => {
  assert.match(page, /<a id="back"[^>]*\shidden/);
  assert.match(page, /document\.referrer/);
});

test('Die Seite ist offline da und aus den Einstellungen erreichbar', () => {
  assert.ok(fs.readFileSync('sw.js', 'utf8').includes("'./privacypolicy.html'"));
  assert.ok(fs.readFileSync('src/views/settings.js', 'utf8').includes('aboutCard('));
  assert.ok(fs.readFileSync('src/views/about-ui.js', 'utf8').includes("'privacypolicy.html'"));
});
