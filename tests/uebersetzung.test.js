import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { readStrings, sourceFiles } from './quelltexte.js';
import { TEXTE, UEBUNGEN, TITEL } from '../src/en.js';
import { EXERCISE_CATALOG } from '../src/exercise-catalog.js';
import { MUSCLES, DEFAULT_EXERCISES } from '../src/training.js';
import { WORKOUT_LABELS } from '../src/vitals.js';

const strings = sourceFiles().flatMap((file) => readStrings(fs.readFileSync(file, 'utf8')).map((s) => ({ ...s, file, where: `${file}:${s.line}` })));
const keysOf = (s) => (s.context ? [`${s.key} [${s.context}]`] : [s.key]);
const slots = (text) => [...new Set(text.match(/\{\w+\}/g) ?? [])].sort().join();

test('der Leser findet Texte, Vorlagen und eingesetzte Werte', () => {
  const found = readStrings("// 'nein'\nconst a = tr('Heute'); const r = /['`]/g; b(tr`Noch ${x ? tr('viel') : `${y} g`} da`, tr('Tag', 'Serie'));\nconst c = 'it\\'s';");
  assert.deepEqual(found.map((s) => [s.key, s.tr, s.context, s.line]), [
    ['Heute', true, null, 2], ['Noch {0} da', true, null, 2], ['viel', true, null, 2], ['{0} g', false, null, 2], ['Tag', true, 'Serie', 2], ["it's", false, null, 3],
  ]);
  assert.ok(strings.filter((s) => s.tr).length > 900, 'liest wirklich den ganzen Code');
});

test('jeder Text hat eine englische Fassung mit denselben Platzhaltern', () => {
  const missing = strings.filter((s) => s.tr).flatMap((s) => keysOf(s).filter((k) => !Object.hasOwn(TEXTE, k)).map((k) => `${s.where} ${k}`));
  assert.deepEqual(missing, [], 'fehlt in src/en.js');
  const wrong = Object.entries(TEXTE).filter(([de, en]) => !en || slots(de) !== slots(en)).map(([de]) => de);
  assert.deepEqual(wrong, [], 'andere Platzhalter als im deutschen Text');
});

test('im Wörterbuch steht nichts, was der Code nicht mehr benutzt', () => {
  const used = new Set(strings.filter((s) => s.tr).flatMap(keysOf));
  // Texte aus index.html übersetzt src/page-text.js beim Start.
  const page = fs.readFileSync('index.html', 'utf8');
  assert.deepEqual(Object.keys(TEXTE).filter((k) => !used.has(k) && !page.includes(k)), []);
});

// Findet deutsche Texte, die jemand ohne tr() einbaut.
const GERMAN = /[äöüßÄÖÜ„“]|z\. B\.|(^|[^\p{L}])(der|die|das|und|oder|nicht|kein|keine|ein|eine|einen|ist|sind|mit|von|für|vom|zum|zur|im|auf|aus|bei|noch|heute|gestern|morgen|öffnen|bearbeiten|bis|pro|Tag|Tage|Woche|Monat|Jahr|Verlauf|Mahlzeit(en)?|Gewicht|Ziel|Schritte|Fehler|erledigt|eingetragen|entfernen|speichern|abbrechen|hinzufügen)(?!\p{L})/iu;
// Gespeicherte Namen (werden beim Anzeigen übersetzt), Suchwörter und die Anweisungen an Gemini.
const ALLOWED = [
  ['src/exercise-catalog.js', () => true],
  ['src/food-icons.js', () => true],
  ['src/training.js', (k) => MUSCLES.includes(k) || DEFAULT_EXERCISES.some((e) => e.name === k)],
  ['src/views/training.js', (k) => MUSCLES.includes(k)],
  ['src/vitals.js', (k) => Object.values(WORKOUT_LABELS).includes(k)],
  ['src/gemini.js', (k) => k.length > 700 || /^(\n*Alle Texte |Ist der Name nicht |(Hinweis des Nutzers|Beschreibung|Strichcode \(JAN\/EAN\)|Ergebnisse):)/.test(k)],
];

test('kein deutscher Text ohne tr()', () => {
  const rest = strings.filter((s) => !s.tr && GERMAN.test(s.key) && !ALLOWED.some(([file, ok]) => s.file === file && ok(s.key)) && !/^[a-z]+$/.test(s.key));
  assert.deepEqual(rest.map((s) => `${s.where} ${s.key.slice(0, 80)}`), []);
});

test('englische Texte enthalten kein Deutsch', () => {
  const own = /Haribo Gold|\b(man|die|also|bei|in|an|was|so|hat|am)\b/gi; // Wörter, die es auch im Englischen gibt
  for (const [de, en] of Object.entries({ ...TEXTE, ...UEBUNGEN, ...TITEL })) {
    assert.doesNotMatch(en.replace(own, ''), /[äöüß„]|\b(der|das|und|oder|nicht|kein|eine|ist|mit|von|für|auf|aus|heute|deine?)\b/i, `${de} -> ${en}`);
  }
});

test('alle Übungen, Muskelgruppen und Trainingsarten sind übersetzt oder heißen auf Englisch gleich', () => {
  const same = new Set(['Core', 'Cable Crossover', 'Rack Pulls', 'Hyperextensions', 'Goblet Squats', 'Bulgarian Split Squats', 'Step-ups', 'Hip Thrust', 'Glute Bridge',
    'Arnold Press', 'Face Pulls', 'Shrugs', 'Hammer Curls', 'Incline Hammer Curls', 'Preacher Curls', 'Spider Curls', 'Reverse Curls', 'French Press', 'Skull Crushers',
    'Plank', 'Crunches', 'Sit-ups', 'Russian Twists', 'Ab Wheel', 'Mountain Climbers', 'Dead Bug', 'Pallof Press', 'Burpees', 'Kettlebell Swings', 'Thruster', "Farmer's Walk", 'Turkish Get-up',
    'Yoga', 'Pilates', 'Basketball', 'Badminton', 'Cross-Training']);
  const names = [...EXERCISE_CATALOG, ...DEFAULT_EXERCISES].map((e) => e.name);
  assert.deepEqual(names.filter((n) => !Object.hasOwn(UEBUNGEN, n) && !same.has(n)), []);
  assert.deepEqual([...MUSCLES, ...Object.values(WORKOUT_LABELS)].filter((n) => !Object.hasOwn(TITEL, n) && !same.has(n)), []);
  assert.deepEqual(Object.keys(UEBUNGEN).filter((n) => !names.includes(n)), [], 'Tippfehler im deutschen Namen');
  const english = [...new Set(names)].map((n) => UEBUNGEN[n] ?? n);
  assert.equal(new Set(english).size, english.length, 'zwei Übungen hätten auf Englisch denselben Namen');
});

test('Datum und Prozent kommen überall aus i18n.js, nie fest auf Deutsch gebaut', () => {
  const fixed = [];
  for (const file of sourceFiles()) {
    fs.readFileSync(file, 'utf8').split('\n').forEach((line, i) => {
      if (/^\s*\/\//.test(line)) return;
      if (/reverse\(\)[^;]*join\('\.'\)|slice\(8, 10\) \+ '\.'|\} %`/.test(line) && !/tr`/.test(line)) fixed.push(`${file}:${i + 1}`);
    });
  }
  assert.deepEqual(fixed, []);
});

// Gründlicher als die Wortliste oben: jedes Wort, das im Wörterbuch nur auf der deutschen Seite vorkommt.
test('kein Wort aus dem deutschen Wörterbuch ohne tr(), auch kleingeschrieben', () => {
  const words = (text) => text.toLowerCase().match(/\p{L}{4,}/gu) ?? [];
  const english = new Set(Object.values({ ...TEXTE, ...TITEL }).flatMap(words));
  const german = new Set([...Object.keys({ ...TEXTE, ...TITEL }).flatMap(words), 'pausen'].filter((w) => !english.has(w)));
  // Interne Namen, Dateien und CSS-Klassen, die niemand als Text sieht. "Konbini" heißt das Aussehen in beiden Sprachen.
  const internal = new Set(['Kalender', 'foto.jpg', 'foto-{0}.jpg', 'pause', 'ic_stat_pause', 'data/produkte-de.txt', 'geteilt-{0}.jpg', 'sp-ring', 'klar', 'nacht', 'wald', 'konbini', 'Konbini',
    'woche', 'basis', 'ring{0}', '.ring .center .num', '.ring']);
  const rest = strings.filter((s) => !s.tr && words(s.key).some((w) => german.has(w)) && !internal.has(s.key) && !ALLOWED.some(([file, ok]) => s.file === file && ok(s.key)));
  assert.deepEqual(rest.map((s) => `${s.where} ${s.key.slice(0, 80)}`), []);
});

test('Zahlen schreibt nur i18n.js, Daten dürfen die Region des Handys nutzen', () => {
  const direct = sourceFiles().filter((f) => /toLocaleString\(LOCALE(\)|, \{ (min|max)imum)/.test(fs.readFileSync(f, 'utf8')));
  assert.deepEqual(direct, []);
});
