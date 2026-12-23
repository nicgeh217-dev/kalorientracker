import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Kein JDK hier: Diese Tests prüfen die Zusammenhänge, die sonst erst beim Übersetzen in GitHub Actions auffielen.
const A = new URL('../android/app/src/main/', import.meta.url);
const read = (p) => readFileSync(new URL(p, A), 'utf8');

test('Übersicht-Widget: jede R.id im Provider steht im Layout', () => {
  const java = read('java/app/kalorientracker/OverviewWidgetProvider.java');
  const layout = read('res/layout/widget_overview.xml');
  const ids = [...java.matchAll(/R\.id\.(\w+)/g)].map((m) => m[1]);
  assert.ok(ids.length >= 5);
  for (const id of ids) assert.match(layout, new RegExp(`@\\+id/${id}"`), id);
});

test('Übersicht-Widget: Manifest, Info-Datei und Strings passen zusammen', () => {
  const manifest = read('AndroidManifest.xml');
  assert.match(manifest, /android:name="\.OverviewWidgetProvider"[\s\S]*?@xml\/widget_overview_info/);
  const info = read('res/xml/widget_overview_info.xml');
  const strings = read('res/values/strings.xml');
  for (const [, name] of info.matchAll(/@string\/(\w+)/g)) assert.match(strings, new RegExp(`name="${name}"`), name);
  assert.match(info, /@layout\/widget_overview/);
  assert.match(info, /android:updatePeriodMillis="1800000"/);
});

test('Übersicht-Widget: WidgetData speichert die neuen Felder, refreshAll kennt das Widget', () => {
  const data = read('java/app/kalorientracker/WidgetData.java');
  for (const k of ['tomorrowKey', 'dueTodayFirst', 'dueTomorrowFirst', 'calendarHidden', 'dueTodayCount', 'dueTomorrowCount', 'calendarOn']) assert.match(data, new RegExp(`"${k}"`), k);
  assert.match(data, /OverviewWidgetProvider\.class/);
});

test('Übersicht-Widget: liest nur sichtbare, nicht abgesagte, nicht abgelehnte Termine und fängt fehlendes Recht ab', () => {
  const java = read('java/app/kalorientracker/OverviewWidgetProvider.java');
  assert.match(java, /Instances\.VISIBLE \+ " = 1/);
  assert.match(java, /STATUS_CANCELED/);
  assert.match(java, /ATTENDEE_STATUS_DECLINED/);
  assert.match(java, /SecurityException/);
  assert.match(java, /"dashboard"/);
});

test('Übersicht-Widget: Kalorienzeile bleibt sichtbar, jeder Titel einzeilig, "+N weitere" eigene Zeile', () => {
  const layout = read('res/layout/widget_overview.xml');
  // Termine stehen in einem Bereich, der schrumpft (0dp, Gewicht 1); Fristen und Kalorien darunter behalten ihre Höhe.
  assert.match(layout, /android:id="@\+id\/ow_events"[^>]*android:layout_height="0dp"[^>]*android:layout_weight="1"/);
  for (const id of ['ow_ev1', 'ow_ev2', 'ow_ev3', 'ow_more']) assert.match(layout, new RegExp(`android:id="@\\+id/${id}"[^>]*android:maxLines="1"`), id);
  assert.ok(layout.indexOf('ow_kcal') > layout.indexOf('ow_events'));
  assert.doesNotMatch(layout, /<View /);
});

const WIDGETS = { body: 'BodyWidgetProvider', kalorien: 'KalorienWidgetProvider', nutrition: 'NutritionWidgetProvider', overview: 'OverviewWidgetProvider', quick: 'QuickWidgetProvider' };
const strings = (dir) => [...read(`res/${dir}/strings.xml`).matchAll(/<string name="(\w+)"([^>]*)>([^<]*)<\/string>/g)].map(([, name, attrs, text]) => ({ name, fixed: /translatable="false"/.test(attrs), text }));

test('Android-Texte: Englisch ist der Standard, Deutsch vollständig daneben, gleiche Platzhalter', () => {
  const en = strings('values').filter((s) => !s.fixed);
  const de = strings('values-de');
  assert.deepEqual(de.map((s) => s.name).sort(), en.map((s) => s.name).sort());
  const slots = (t) => (t.match(/%\d\$[ds]/g) ?? []).sort().join();
  for (const s of en) assert.equal(slots(de.find((d) => d.name === s.name).text), slots(s.text), s.name);
  for (const s of en) assert.doesNotMatch(s.text, /[äöüß]|\b(Heute|heute|von|weitere|Tipp|Knöpfe)\b/, s.name);
  assert.equal(strings('values').find((s) => s.name === 'app_name').text, 'Kalorientracker');
});

test('Widgets: Texte kommen aus den Android-Texten und folgen der Sprache der App', () => {
  const names = new Set(strings('values').map((s) => s.name));
  for (const [file, cls] of Object.entries(WIDGETS)) {
    const layout = read(`res/layout/widget_${file}.xml`);
    const java = read(`java/app/kalorientracker/${cls}.java`).replace(/\/\/ .*$/gm, ''); // ohne Kommentare
    assert.doesNotMatch(layout, /(?:text|contentDescription)="(?!@string\/|@null)/, `${file}: fester Text im Layout`);
    assert.doesNotMatch(java, /Locale\.GERMANY|"[^"]*(heute|weitere| von |ohne)[^"]*"/i, `${cls}: deutscher Text im Code`);
    for (const [, name] of [...java.matchAll(/R\.string\.(\w+)/g), ...layout.matchAll(/@string\/(\w+)/g)]) assert.ok(names.has(name), `${cls}: ${name}`);
    for (const [, id] of java.matchAll(/R\.id\.(\w+)/g)) assert.match(layout, new RegExp(`@\\+id/${id}"`), `${cls}: ${id}`);
    // Feste Texte im Layout löst der Startbildschirm in der Handysprache auf. Darum setzt das Widget jeden selbst.
    for (const [tag] of layout.matchAll(/<\w+[^>]*(?:text|contentDescription)="@string\/[^>]*>/g)) {
      const id = /@\+id\/(\w+)"/.exec(tag)?.[1];
      assert.ok(id, `${file}: Text ohne id: ${tag.slice(0, 80)}`);
      assert.match(java, new RegExp(`(setTextViewText|setContentDescription|visible|label)\\([^;]*R\\.id\\.${id}\\b`), `${cls} setzt ${id} nicht`);
    }
  }
});

test('Widgets: Sprache wird mitgeschickt, gespeichert und alle Widgets danach neu gezeichnet', () => {
  const data = read('java/app/kalorientracker/WidgetData.java');
  assert.match(data, /TEXT_KEYS = \{[^}]*"lang"/);
  for (const cls of Object.values(WIDGETS)) assert.match(data.slice(data.indexOf('refreshAll')), new RegExp(`${cls}\\.class`), cls);
  assert.match(data, /createConfigurationContext/);
});

test('Widgets: Zahlen auf Englisch immer 2,412, auch bei englischem Handy mit Region Deutschland', () => {
  assert.match(read('java/app/kalorientracker/WidgetData.java'), /static NumberFormat numbers\(Context context\)[\s\S]*?"de"[\s\S]*?Locale\.GERMANY : Locale\.US/);
  for (const f of ['BodyWidgetProvider', 'OverviewWidgetProvider']) {
    const java = read(`java/app/kalorientracker/${f}.java`);
    assert.match(java, /WidgetData\.numbers\(c\)/, f);
    assert.doesNotMatch(java, /NumberFormat\.get/, f);
  }
});
