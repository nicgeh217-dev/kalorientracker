# Übersicht Etappe 5: Mails Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Die Übersicht zeigt die Gmail-Benachrichtigungen, die gerade auf dem Handy stehen (Absender, Betreff, Zeit), und ein Tipp öffnet genau diese Mail.

**Architecture:** Ein `NotificationListenerService` (`GmailListener`) hält einen statischen Verweis auf sich selbst und speichert nichts. Das Plugin `Mail` liest bei Anfrage `getActiveNotifications()`, filtert Gmail, gibt rohe Felder zurück und kann eine Benachrichtigung öffnen. JS formt daraus Zeilen (reine Funktionen in `src/mail.js`), der Adapter `src/native-mail.js` wirft nie, der Block steht in der Übersicht unter "Aufgaben".

**Tech Stack:** Vanilla JS ES-Module, IndexedDB, Node-Testrunner (`npm test`), Capacitor 8 Android (minSdk 26, targetSdk 36), Java nur in GitHub Actions übersetzt.

**Spec:** `docs/superpowers/specs/2026-12-09-uebersicht-ausbau-design.md`, Abschnitt "3. Mails (Etappe 5)"

## Global Constraints

- Nur in der Android-App (lokal auf `localhost` zum Testen im Browser). Ohne Verbindung, ohne Zugriff, ohne Gmail oder im Browser fehlt der Block, ohne Fehlermeldung.
- Gespeichert wird nur `settings.mail = { connected }`. Gerätezustand: nicht in der Sicherungsdatei, beim Einspielen behalten (wie `calendar`).
- Mails kommen nicht ins Widget und nicht in die Sicherung. Der Dienst speichert nichts.
- Paket: `com.google.android.gm`. Gruppen-Zusammenfassungen (`FLAG_GROUP_SUMMARY`) fallen weg.
- Block: höchstens 5 Zeilen, neueste zuerst, Absender fett, Betreff darunter, Zeit rechts ("08:14"; nicht von heute: "gestern" oder "7.12."). Mehr: "und N weitere".
- Texte neutral, ohne Ausrufezeichen. `sw.js`: neue Dateien in ASSETS, CACHE hochzählen (`kalorientracker-v54`).
- Statischer Verweis leer (gleich nach dem Erlauben, nach Neustart) = "kein Block", nicht "keine Mails".

## Review Focus

1. Benachrichtigung ohne `EXTRA_TEXT` oder mit `EXTRA_BIG_TEXT`/mehrzeiligem Text: Betreff ist die erste nicht leere Zeile, sonst "(kein Betreff)".
2. Mehrere Mails in einer Gmail-Gruppe (Konto mit 3 neuen Mails): die Einzel-Benachrichtigungen erscheinen, die Zusammenfassung nicht, keine Doppelten.
3. Tipp auf eine Zeile, deren Benachrichtigung inzwischen weg ist (`CanceledException` oder Schlüssel unbekannt): Gmail öffnet sich, kein Absturz.
4. Zugriff in Android entzogen, während `settings.mail.connected` true ist: Block fehlt, Einstellungen zeigen wieder den Schritt zum Erlauben.
5. Zwei Konten in Gmail: Zeilen beider Konten, nach Zeit sortiert.

---

### Task 1: Mail-Zeilen und Gerätezustand

**Files:**
- Create: `src/mail.js`
- Modify: `src/backup.js:5` (`mail` mit abziehen), `src/db.js:255` (`kept.mail` behalten)
- Test: `tests/mail.test.js`, `tests/backup.test.js`

**Interfaces:**
- Produces: `mailRows(raw: Array<{key, title, text, bigText, when, summary}>, now: number) -> {rows: Array<{key, from, subject, time}>, more: number}`; `mailTime(when: number, now: number) -> string`.

- [ ] **Step 1: Tests schreiben** (`tests/mail.test.js`)
  - `mailRows: Gruppen-Zusammenfassung fällt weg` — Eingabe mit `summary: true` taucht nicht auf.
  - `mailRows: Betreff ist erste nicht leere Zeile` — `text: '\nRechnung März\nHallo'` → `subject: 'Rechnung März'`; `bigText` hat Vorrang vor `text`, wenn `text` leer.
  - `mailRows: ohne Betreff` — `'(kein Betreff)'`; ohne Titel `from: '(unbekannt)'`.
  - `mailRows: neueste zuerst, höchstens 5, Rest in more` — 7 Einträge → 5 Zeilen, `more: 2`.
  - `mailRows: gleicher key nur einmal`.
  - `mailTime` — heute 08:14 → `'08:14'`; gestern → `'gestern'`; 7.12. → `'7.12.'` (Ortszeit).
  - In `tests/backup.test.js`: `buildBackup` enthält kein `settings.mail`; `replaceAll` behält `mail` (wie der vorhandene `calendar`-Test).
- [ ] **Step 2:** `node --test tests/mail.test.js tests/backup.test.js` — Expected: FAIL (Modul fehlt, `mail` in Sicherung).
- [ ] **Step 3:** `src/mail.js` schreiben, `mail` in `backup.js` und `db.js` ergänzen.
- [ ] **Step 4:** `npm test` — Expected: alles grün.
- [ ] **Step 5: Commit** `feat(native): Mail-Zeilen aus Gmail-Benachrichtigungen, Mails bleiben Gerätezustand`

### Task 2: Adapter `src/native-mail.js`

**Files:**
- Create: `src/native-mail.js`
- Test: `tests/native-mail.test.js` (Aufbau wie `tests/native-calendar.test.js`)

**Interfaces:**
- Consumes: Plugin `Mail` (Task 3): `status() -> {access: boolean, listening: boolean, gmail: boolean}`, `list() -> {items: [...]}` (Felder wie `mailRows`-Eingabe), `open({key}) -> {opened: boolean}`, `openAccessSettings()`, `openAppInfo()`.
- Produces: `mailClient({cap}) -> { available(): boolean, status(): Promise<'ready'|'waiting'|'noaccess'|'nogmail'|'off'>, list(): Promise<Array|null>, open(key): Promise<boolean>, openAccessSettings(): Promise<void>, openAppInfo(): Promise<void> }`. `'waiting'` = Zugriff da, Dienst noch nicht gebunden. `list()` gibt `null` bei Fehler, ohne Zugriff oder ohne gebundenen Dienst.

- [ ] **Step 1: Tests** — im Browser (`isNativePlatform` false): `status()` `'off'`, `list()` `null`, `open()` `false`; Plugin wirft: nie eine Ausnahme, `list()` `null`; `{access:true, listening:false}` → `'waiting'`; `{access:false}` → `'noaccess'`; `{access:true,listening:true,gmail:false}` → `'nogmail'`; `list()` reicht `items` durch.
- [ ] **Step 2:** `node --test tests/native-mail.test.js` — Expected: FAIL.
- [ ] **Step 3:** Adapter schreiben.
- [ ] **Step 4:** `npm test` — Expected: grün.
- [ ] **Step 5: Commit** `feat(native): Adapter für Gmail-Benachrichtigungen, der nie wirft`

### Task 3: Android-Dienst und Plugin

**Files:**
- Create: `android/app/src/main/java/app/kalorientracker/GmailListener.java`, `MailPlugin.java`
- Modify: `AndroidManifest.xml` (`<service>` mit `android:permission="android.permission.BIND_NOTIFICATION_LISTENER_SERVICE"`, Intent-Filter `android.service.notification.NotificationListenerService`, `exported="true"`; `<queries><package android:name="com.google.android.gm" /></queries>`), `MainActivity.java` (`registerPlugin(MailPlugin.class)`)
- Test: `tests/android-mail.test.js` (Quelltext-Prüfung wie `tests/android-widget.test.js`)

**Interfaces:**
- Produces: `@CapacitorPlugin(name = "Mail")` mit den Methoden aus Task 2. `GmailListener.instance` (static volatile), gesetzt in `onListenerConnected`, geleert in `onListenerDisconnected`/`onDestroy`.

Details:
- `access`: `NotificationManagerCompat.getEnabledListenerPackages(ctx).contains(ctx.getPackageName())`. `gmail`: `getPackageManager().getLaunchIntentForPackage("com.google.android.gm") != null`.
- `list`: nur `sbn.getPackageName().equals("com.google.android.gm")`; je Eintrag `key`, `title` (`EXTRA_TITLE`), `text` (`EXTRA_TEXT`), `bigText` (`EXTRA_BIG_TEXT`), `when` (`sbn.getPostTime()`), `summary` (`(n.flags & Notification.FLAG_GROUP_SUMMARY) != 0`). CharSequence mit `String.valueOf` nur wenn nicht null. Ohne `instance`: Fehler `"not listening"` (Adapter macht `null` daraus).
- `open`: Benachrichtigung per Schlüssel suchen, `contentIntent.send(ctx, 0, null, null, null, null, opts)`; ab API 34 `opts = ActivityOptions.makeBasic().setPendingIntentBackgroundActivityStartMode(ActivityOptions.MODE_BACKGROUND_ACTIVITY_START_ALLOWED).toBundle()`, sonst `null`. Bei fehlendem Eintrag, `null` contentIntent oder `CanceledException`: Gmail über `getLaunchIntentForPackage` starten, `opened: false`.
- `openAccessSettings`: `Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS`. `openAppInfo`: `Settings.ACTION_APPLICATION_DETAILS_SETTINGS` mit `package:`-Uri. Beide `FLAG_ACTIVITY_NEW_TASK`.

- [ ] **Step 1: Test schreiben** — Manifest hat Service mit `BIND_NOTIFICATION_LISTENER_SERVICE` und `<package android:name="com.google.android.gm"`; MainActivity registriert `MailPlugin`; Plugin enthält `FLAG_GROUP_SUMMARY`, `"com.google.android.gm"`, `MODE_BACKGROUND_ACTIVITY_START_ALLOWED`, `CanceledException`, `getEnabledListenerPackages`; jeder `@PluginMethod`-Name aus Task 2 existiert.
- [ ] **Step 2:** `node --test tests/android-mail.test.js` — Expected: FAIL.
- [ ] **Step 3:** Java, Manifest, MainActivity schreiben.
- [ ] **Step 4:** `npm test` — Expected: grün.
- [ ] **Step 5: Commit** `feat(native): Gmail-Benachrichtigungen lesen und öffnen (NotificationListenerService)`

### Task 4: Einstellungen, Block in der Übersicht, Datenschutz

**Files:**
- Create: `src/views/mail-ui.js` (`mailCard(settings, rerender)`, `mailBlock({client, settings})`)
- Modify: `src/views/settings.js` (Karte nach `calendarCard`), `src/views/dashboard.js` (Block nach `tasksBlock`, Liste in der `generation`-Wache wie die Termine), `styles-app.css`, `privacypolicy.html` (Abschnitt "Mails"), `sw.js` (ASSETS, CACHE v54)
- Test: `tests/mail-ui.test.js` falls die Ansicht reine Teile bekommt; sonst Browserprüfung.

Einstellungen (Karte "Mails"): Satz vorab: "Die App liest nur die Gmail-Benachrichtigungen, die gerade auf dem Handy stehen: Absender, Betreff, Zeit. Sie speichert nichts davon." Zustände aus `status()`:
- `noaccess`: Knopf "Gmail-Benachrichtigungen anzeigen" (öffnet Zugriffseinstellung), darunter "Ist der Schalter gesperrt: App-Info → ⋮ → Eingeschränkte Einstellungen zulassen" mit Knopf "App-Info öffnen". Setzt `mail.connected = true` beim Tippen.
- `ready`/`waiting` und `connected`: "Verbunden" und Knopf "Trennen" (`connected = false`), Satz "Den Zugriff selbst nimmst du in Android zurück."
- `nogmail`: "Gmail ist auf diesem Handy nicht installiert."

Block: nur wenn `connected` und `status()` `'ready'` und `list()` nicht `null` und mindestens eine Zeile. Überschrift h2 "Mails", Zeilen als Knöpfe (`client.open(key)`), dann "und N weitere". Die Übersicht lädt die Liste bei jedem Zeichnen und bei Rückkehr in die App (`visibilitychange` zeichnet die Übersicht schon neu, prüfen).

- [ ] **Step 1:** Falls reine Teile entstehen (z. B. Zustand → Texte), Tests zuerst; sonst weiter.
- [ ] **Step 2:** Karte, Block, CSS, Datenschutz, sw.js schreiben.
- [ ] **Step 3:** `npm test` — Expected: grün (sw-Test prüft ASSETS).
- [ ] **Step 4: Browserprüfung** in Handygröße mit nachgestelltem `Capacitor` (Plugin `Mail` liefert 7 Einträge, darunter eine Zusammenfassung und einen ohne Text): Block mit 5 Zeilen und "und 1 weitere"; leere Liste: kein Block; `status` `noaccess`: kein Block, Einstellungen zeigen die Schritte.
- [ ] **Step 5: Commit** `feat(native): Mails in der Übersicht und in den Einstellungen`
