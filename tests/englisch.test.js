import { test } from 'node:test';
import assert from 'node:assert/strict';

// Die App auf einem englischen Handy (USA). Eigene Datei, weil die Sprache beim Laden feststeht.
globalThis.__sprache = { choice: null, device: 'en-US' };
const load = (f) => import(`../src/${f}.js`);
const [{ parseNum }, gemini, insights, barcode, catalog, icons, week, state, tasks, agenda, mail, training, metrics, nutrients, vitalsChart, logic, i18n, goals] = await Promise.all(
  ['dom', 'gemini', 'insights', 'barcode', 'exercise-catalog', 'food-icons', 'week', 'state', 'tasks', 'agenda', 'mail', 'training', 'health-metrics', 'nutrients', 'vitals-chart', 'logic', 'i18n', 'goals'].map(load));

test('Zahlen eingeben: Komma ist Tausendertrennung, sonst wie bisher', () => {
  assert.equal(parseNum('1,200'), 1200);
  assert.equal(parseNum('12,345.5'), 12345.5);
  assert.equal(parseNum('72.5'), 72.5);
  assert.equal(parseNum('72,5'), 72.5, 'Gewohnheit aus Europa');
  assert.equal(parseNum('0,125'), 0.125);
  assert.equal(parseNum(''), null);
  assert.deepEqual(goals.parseIntGoal('2,000'), { ok: true, value: 2000 });
  assert.deepEqual(goals.parseIntGoal('2000'), { ok: true, value: 2000 });
  assert.deepEqual(goals.parseIntGoal('72,5'), { ok: false });
});

test('Gemini: Name und Notiz auf Englisch, Werte wie bisher', () => {
  const label = JSON.stringify(gemini.buildRequestBody([], ''));
  assert.match(label, /englische Übersetzung/);
  assert.match(label, /englische Sätze/);
  assert.match(label, /Tuna kimbap/);
  assert.doesNotMatch(label, /deutsche|Thunfisch/);
  assert.match(label, /Alle Texte \(name, note\) auf Englisch/);
  assert.match(JSON.stringify(gemini.lookupRequestBody({ query: 'onigiri' })), /kurzer englischer Name/);
  const hints = gemini.insightsRequestBody([]).contents[0].parts;
  assert.match(hints[0].text, /in English/);
  assert.match(hints[1].text, /^Results:/);
});

test('Zusammenhänge: englische Verbotswörter und englische Zahlen', () => {
  const allowed = new Set([2412, 7.5, 9]);
  assert.equal(insights.checkHint('You eat around 2,412 kcal after 7.5 h of sleep.', allowed), true);
  assert.equal(insights.checkHint('Maybe try eating before 9 pm.', allowed), true);
  assert.equal(insights.checkHint('You eat around 3,000 kcal.', allowed), false, 'erfundene Zahl');
  const late = { a: { mean: 7, n: 8 }, b: { mean: 8, n: 9 }, diff: 1, pct: 14, thresholds: [21] };
  assert.ok(insights.allowedNumbers([late]).has(9), '21 Uhr heißt auf Englisch 9 pm');
  for (const bad of ['You should sleep more.', 'You must rest.', 'You eat too much.', 'That is bad for you.', 'This helps you lose weight.', 'Avoid snacks.', 'Try a calorie deficit.', 'You need to stop.'])
    assert.equal(insights.checkHint(bad, allowed), false, bad);
  assert.equal(insights.checkHint('Your badminton days look great.', allowed), true, '"bad" nur als ganzes Wort');
});

test('Zusammenhänge: Sätze ohne Gemini', () => {
  const f = { text: 'Calories eaten on weekends', unit: 'kcal', a: { label: 'Saturday and Sunday', mean: 2412, n: 8 }, b: { label: 'Monday to Friday', mean: 2010, n: 20 } };
  assert.deepEqual(insights.fallbackSentences([f]), ['Calories eaten on weekends: Saturday and Sunday avg 2,412 kcal, Monday to Friday avg 2,010 kcal (8 and 20 days).']);
});

test('Strichcode: englischer Produktname zuerst', async () => {
  const product = { product_name: 'Haferflocken', product_name_de: 'Haferflocken', product_name_en: 'Rolled oats', nutriments: { 'energy-kcal_100g': 370 } };
  assert.equal(barcode.parseOpenFoodFacts({ status: 1, product }).name, 'Rolled oats');
  assert.equal(barcode.parseOpenFoodFacts({ status: 1, product: { ...product, product_name_en: '' } }).name, 'Haferflocken');
  let url = '';
  await barcode.lookupOpenFoodFacts('4006381333931', async (u) => { url = u; return { ok: true, status: 200, json: async () => ({ status: 0 }) }; });
  assert.match(url, /product_name_en/);
});

test('Übungen: Suche und "schon vorhanden" in beiden Sprachen', () => {
  const names = (q, own = []) => catalog.catalogSuggestions(own, q).map((e) => e.name);
  assert.ok(names('bench').includes('Bankdrücken'), 'gespeichert wird der deutsche Name');
  assert.ok(names('bank').includes('Bankdrücken'));
  assert.ok(names('chest').includes('Liegestütze'));
  assert.ok(!names('', [{ name: 'Bench Press', muscle: 'Brust' }]).includes('Bankdrücken'), 'selbst angelegte englische Übung zählt als vorhanden');
  assert.ok(!names('', [{ name: 'Bankdrücken', muscle: 'Brust' }]).includes('Bankdrücken'));
  const chest = names('').slice(0, 14).map(i18n.trExercise);
  assert.deepEqual(chest, [...chest].sort((a, b) => a.localeCompare(b, 'en')), 'nach dem englischen Namen sortiert');
  assert.equal(training.workoutTitle([{ exerciseId: 1 }], [{ id: 1, muscle: 'Brust' }]), 'Brust', 'gespeicherter Titel bleibt deutsch');
});

test('Symbole für englische Essensnamen', () => {
  assert.equal(icons.foodIconFor('Scrambled eggs'), 'egg');
  assert.equal(icons.foodIconFor('Beef steak'), 'drumstick');
  assert.equal(icons.foodIconFor('Spaghetti pasta'), 'ramyun');
  assert.equal(icons.foodIconFor('Vegetable soup'), 'broccoli');
  assert.equal(icons.foodIconFor('Cheesecake'), 'plate');
});

test('Tage, Wochen, Fristen und Termine', () => {
  assert.equal(week.weekTitle('2026-12-23'), 'Week of December 21–27');
  assert.equal(week.weekTitle('2026-12-31'), 'Week of December 28 – January 3');
  assert.equal(tasks.dueLabel('2026-12-24', '2026-12-23'), 'tomorrow');
  assert.equal(tasks.dueLabel('2027-01-15', '2026-12-23'), '1/15');
  const day = logic.localDateKey(new Date());
  assert.match(state.dayHeading(day), /^Today, \w+day, \w+ \d+$/);
  const at = (h, m = 0) => new Date(2026, 11, 23, h, m).getTime();
  assert.equal(agenda.eventTime({ begin: at(14), end: at(15, 30) }, '2026-12-23'), '2:00–3:30\u00a0PM');
  assert.equal(agenda.eventTime({ begin: at(11, 30), end: at(12, 15) }, '2026-12-23'), '11:30\u00a0AM–12:15\u00a0PM');
  assert.equal(agenda.eventTime({ begin: at(0), end: at(24) }, '2026-12-23'), 'all day');
  assert.equal(agenda.untilText(130 * 60000), 'in 2 h 10 min');
  assert.equal(mail.mailTime(at(9) - 86400000, at(9)), 'yesterday');
  assert.equal(vitalsChart.pickText('2026-12-23', null, String), 'Wed, 12/23: no value');
});

test('Werte und Nährstoffe', () => {
  const steps = metrics.METRICS.find((m) => m.id === 'steps');
  assert.equal(steps.text({ steps: 12345 }), '12,345 steps');
  assert.equal(metrics.METRICS.find((m) => m.id === 'spo2').text({ spo2: 97 }), 'Blood oxygen 97%');
  assert.equal(nutrients.NUTRIENTS.find((n) => n.id === 'carbs').short, 'Carbs');
  assert.equal(logic.nutrientsShort({ protein: 5.5, carbs: 20, fat: 1 }), 'P 5.5 · C 20 · F 1');
});

test('Übungen: getippter englischer Katalogname wird deutsch gespeichert, Vorschläge ohne Doppelte', () => {
  assert.equal(catalog.storedExerciseName('Squat'), 'Kniebeugen');
  assert.equal(catalog.storedExerciseName('bench-press'), 'Bankdrücken');
  assert.equal(catalog.storedExerciseName('Dead Bug'), 'Dead Bug');
  assert.equal(catalog.storedExerciseName('dead bug'), 'dead bug', 'heißt in beiden Sprachen gleich: eigene Schreibweise bleibt');
  assert.equal(catalog.storedExerciseName('My machine'), 'My machine');
  const squat = { name: 'Kniebeugen', muscle: 'Beine' };
  assert.deepEqual(catalog.notOwned([{ name: 'Squat', muscle: 'Beine' }], [squat, { name: 'Plank', muscle: 'Core' }]).map((e) => e.name), ['Plank']);
});

test('Hinweise: Verbote und Diätsprache fallen auch auf Englisch durch', () => {
  const none = new Set();
  for (const text of ['Don\'t eat so late.', 'Nice week. Don\u2019t snack at night.', 'You could skip dinner.', 'Try to burn more fat.', 'Try not to eat at night.']) assert.equal(insights.checkHint(text, none), false, text);
  for (const text of ['You sleep longer on days you don\'t train.', 'Maybe go to bed a little earlier.']) assert.equal(insights.checkHint(text, none), true, text);
});

test('verbrannte Kalorien klingen als Kachel und im Satz natürlich', () => {
  const m = metrics.METRICS.find((x) => x.text({ activeKcal: 450 })?.includes('450 kcal'));
  assert.equal(m.text({ activeKcal: 450 }), '450 kcal burned by activity');
});
