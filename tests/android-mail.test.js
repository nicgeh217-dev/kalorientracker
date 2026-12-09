import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Kein JDK hier: prüft die Zusammenhänge, die sonst erst beim Übersetzen in GitHub Actions auffielen.
const A = new URL('../android/app/src/main/', import.meta.url);
const read = (p) => readFileSync(new URL(p, A), 'utf8');

test('Mail: Manifest bindet den Dienst nur für Android und darf Gmail sehen', () => {
  const m = read('AndroidManifest.xml');
  assert.match(m, /<service[^>]*android:name="\.GmailListener"[^>]*android:permission="android\.permission\.BIND_NOTIFICATION_LISTENER_SERVICE"/);
  assert.match(m, /android\.service\.notification\.NotificationListenerService/);
  assert.match(m, /<queries>[\s\S]*<package android:name="com\.google\.android\.gm"/);
});

test('Mail: MainActivity registriert das Plugin', () => {
  assert.match(read('java/app/kalorientracker/MainActivity.java'), /registerPlugin\(MailPlugin\.class\)/);
});

test('Mail: Plugin hat alle Methoden des Adapters und die nötigen Sicherungen', () => {
  const p = read('java/app/kalorientracker/MailPlugin.java');
  assert.match(p, /@CapacitorPlugin\(\s*name = "Mail"/);
  for (const m of ['status', 'list', 'open', 'openAccessSettings', 'openAppInfo']) assert.match(p, new RegExp(`@PluginMethod\\s+public void ${m}\\(PluginCall call\\)`), m);
  for (const s of ['FLAG_GROUP_SUMMARY', '"com.google.android.gm"', 'MODE_BACKGROUND_ACTIVITY_START_ALLOWED', 'CanceledException', 'getEnabledListenerPackages', 'EXTRA_BIG_TEXT']) assert.ok(p.includes(s), s);
  const js = readFileSync(new URL('../src/native-mail.js', import.meta.url), 'utf8');
  for (const m of ['status', 'list', 'open', 'openAccessSettings', 'openAppInfo']) assert.match(js, new RegExp(`call\\('${m}'`), m);
});

test('Mail: Dienst merkt sich nur sich selbst und speichert nichts', () => {
  const l = read('java/app/kalorientracker/GmailListener.java');
  assert.match(l, /static volatile GmailListener instance/);
  assert.match(l, /onListenerConnected/);
  assert.match(l, /onListenerDisconnected/);
  assert.doesNotMatch(l, /SharedPreferences|FileOutputStream|SQLite/);
});
