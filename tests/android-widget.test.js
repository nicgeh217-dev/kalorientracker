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
