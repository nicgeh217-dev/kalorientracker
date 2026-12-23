import { TEXTE, UEBUNGEN, TITEL } from './en.js';

// Sprache der App. Der deutsche Text ist zugleich der Schlüssel: Auf Deutsch kommt er unverändert zurück,
// auf Englisch steht die Übersetzung in en.js. tests/uebersetzung.test.js prüft, dass keine fehlt.
//   tr('Heute')            fester Text
//   tr`Noch ${n} kcal`     Text mit Werten, Schlüssel "Noch {0} kcal"
//   tr('Tag', 'Serie')     dasselbe deutsche Wort mit eigener Übersetzung, Schlüssel "Tag [Serie]"
const STORE_KEY = 'sprache';

// Auswahl aus den Einstellungen, sonst die Sprache des Handys. Deutsch bleibt Deutsch, alle anderen bekommen Englisch.
export function pickLanguage({ choice, device }) {
  if (choice === 'de' || choice === 'en') return choice;
  return !device || /^de\b/i.test(device) ? 'de' : 'en';
}

// Schreibweise von Datum und Uhrzeit. Ein englisches Handy behält seine eigene Variante (z. B. 12/3 in den USA).
export function pickLocale(lang, device) {
  if (lang === 'de') return 'de-DE';
  return /^en\b/i.test(device ?? '') ? device : 'en-GB';
}

function readChoice() {
  try { return localStorage.getItem(STORE_KEY); } catch { return null; }
}

// Steht beim Laden sofort fest, damit auch Texte auf oberster Ebene eines Moduls stimmen.
function detect() {
  if (globalThis.__sprache) return globalThis.__sprache; // nur Tests
  // Node kennt auch ein navigator, dort soll aber nicht die Sprache des Rechners entscheiden.
  if (typeof navigator === 'undefined' || /^Node/.test(navigator.userAgent ?? '')) return { choice: 'de' };
  return { choice: readChoice(), device: navigator.languages?.[0] ?? navigator.language };
}

const found = detect();
export const LANG = pickLanguage(found);
export const LOCALE = pickLocale(LANG, found.device);
const ENGLISH = LANG === 'en';

// 'de', 'en' oder 'auto' (Handysprache).
export const languageChoice = () => (['de', 'en'].includes(found.choice) ? found.choice : 'auto');

// Wirkt nach dem Neuladen. false, wenn der Browser nichts speichern lässt.
export function saveLanguageChoice(choice) {
  try {
    if (choice === 'auto') localStorage.removeItem(STORE_KEY);
    else localStorage.setItem(STORE_KEY, choice);
    return true;
  } catch {
    return false;
  }
}

const lookup = (texts, key) => (Object.hasOwn(texts, key) ? texts[key] : key);

export function translate(texts, key, values) {
  return lookup(texts, key).replace(/\{(\d+)\}/g, (all, i) => (Number(i) < values.length ? String(values[i]) : all));
}

function byContext(text, context) {
  const special = `${text} [${context}]`;
  return context && Object.hasOwn(TEXTE, special) ? TEXTE[special] : lookup(TEXTE, text);
}

export function tr(text, ...values) {
  if (typeof text === 'string') return ENGLISH ? byContext(text, values[0]) : text;
  if (!ENGLISH) return String.raw({ raw: text }, ...values);
  return translate(TEXTE, text.reduce((all, part, i) => `${all}{${i - 1}}${part}`), values);
}

// Gespeichert sind immer die deutschen Namen. Übersetzt wird nur beim Anzeigen, damit alte Daten und Sicherungen
// in beiden Sprachen passen. Eigene Übungen bleiben, wie sie heißen.
export const trExercise = (name) => (ENGLISH ? lookup(UEBUNGEN, name) : name);

// Muskelgruppen, Trainingstitel ("Brust + Rücken") und Trainingsarten aus Health Connect.
export const trTitle = (title) => (ENGLISH ? String(title).split(' + ').map((part) => lookup(TITEL, part)).join(' + ') : title);

// 2412 -> "2.412" bzw. "2,412". Bewusst nicht nach der Region des Handys: "English (Germany)" schriebe sonst "2.412",
// was auf Englisch wie 2,4 aussieht und nicht zu decimal() und plainNumber() passt.
export const numberText = (n, options) => n.toLocaleString(ENGLISH ? 'en-US' : 'de-DE', options);

// 5.5 -> "5,5" bzw. "5.5"
export const decimal = (n) => (ENGLISH ? String(n) : String(n).replace('.', ','));

// Eingetippte Zahl für Number(): Komma und Punkt gelten als Dezimalzeichen. Auf Englisch ist "1,200" aber 1200
// und nicht 1,2. "72,5" bleibt auch dort 72,5, viele kennen es so.
export const plainNumber = (text) => (ENGLISH && /^[1-9]\d{0,2}(,\d{3})+(\.\d+)?$/.test(text) ? text.replaceAll(',', '') : text.replace(',', '.'));

// '2026-12-03' -> "3.12." bzw. "12/3" oder "03/12"
export function dayMonth(dateKey) {
  const [y, m, d] = dateKey.split('-').map(Number);
  return ENGLISH ? new Date(y, m - 1, d, 12).toLocaleDateString(LOCALE, { day: 'numeric', month: 'numeric' }) : `${d}.${m}.`;
}

// '2026-12-03' -> "03.12.2026" bzw. "12/3/2026"
export function fullDate(dateKey) {
  const [y, m, d] = dateKey.split('-');
  return ENGLISH ? new Date(y, m - 1, d, 12).toLocaleDateString(LOCALE) : `${d}.${m}.${y}`;
}

// 36 -> "36 %" bzw. "36%"
export const percent = (n) => (ENGLISH ? `${n}%` : `${n} %`);

// Uhrzeit ohne Sekunden: "07:05" bzw. "7:05 AM"
export function clock(date) {
  return date.toLocaleTimeString(LOCALE, { hour: ENGLISH ? 'numeric' : '2-digit', minute: '2-digit' });
}
