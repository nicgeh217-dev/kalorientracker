# Übersicht, Etappe 2: Kalender — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Termine von heute aus dem Android-Kalender im Block "Heute" der Übersicht zeigen, nur lesend.

**Architecture:** Reine Logik in `src/agenda.js` (Zeitfenster, Termine eines Tages, Zeitangabe, Kalenderauswahl). Adapter `src/native-calendar.js` nach dem Muster von `src/native-widget.js` (Capacitor injizierbar, wirft nie). Eigenes Android-Plugin `KalenderPlugin.java` (Name `Kalender`) liest `CalendarContract`. Einstellungen-Karte `src/views/calendar-ui.js`. Die Übersicht liest Termine bei jedem Zeichnen frisch, gespeichert wird nur die Auswahl.

**Tech Stack:** Vanilla-JS-ES-Module, Node-Testrunner, Capacitor 8 (eigenes Plugin, Java, `CalendarContract`).

**Spec:** `docs/superpowers/specs/2026-12-09-uebersicht-design.md` (Abschnitte "Block Heute" und "Kalender-Zugriff (Etappe 2)")

## Global Constraints
- Nur lesen: keine Termine anlegen, ändern oder löschen. Recht nur `android.permission.READ_CALENDAR`.
- Nur in der Android-App (Ruling aus Etappe 1). Im Browser gibt es weder Karte noch Termine; lokal (`localhost`) erscheint die Einstellungen-Karte nicht, weil ohne Android nichts zu lesen ist.
- Termine werden nie gespeichert, nie gesichert und nie ins Netz geschickt. Gespeichert wird nur `settings.calendar = { connected: boolean, hidden: string[] }` (ausgeblendete Kalender-IDs, damit neue Kalender automatisch sichtbar sind). `settings.calendar` ist Gerätezustand: nicht in der Sicherungsdatei und beim Einspielen einer Sicherung behalten (wie `settings.health`).
- Block "Heute": zuerst Termine (Ganztägige oben, dann nach Beginn), darunter die Fristen. Leer nur, wenn beides leer ist: `Heute nichts Festes.`
- Abgesagte Termine und Termine, die ich abgelehnt habe, erscheinen nicht.
- Fehlt das Recht oder klappt das Lesen nicht, zeigt der Block nur die Fristen, ohne Fehlermeldung.
- Texte deutsch, ohne Ausrufezeichen. Commit-Fußzeile: `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Zweig `native`.
- Java kann hier nicht übersetzt werden (kein JDK). Der Bau auf GitHub (`./gradlew assembleDebug`) ist die Übersetzungsprüfung; Nic prüft auf dem Pixel.

## Review Focus
- **Ganztägige Termine und Zeitzone:** Android liefert Beginn/Ende ganztägiger Termine als UTC-Mitternacht. Ein ganztägiger Termin am 9.12. erscheint in Japan (UTC+9) am 9.12., nicht am 8. oder 10. Test in Task 1.
- **Termin über Mitternacht oder über mehrere Tage:** erscheint an jedem berührten Tag, mit `bis 10:00` / `ab 22:00` / `ganztägig`. Test in Task 1.
- **Termin endet genau um 0:00 heute:** gehört nicht zu heute. Test in Task 1.
- **Recht entzogen oder Plugin fehlt (alte App-Version, Browser):** `events` gibt `null`, die Übersicht zeigt nur Fristen, keine Ausnahme. Test in Task 2.
- **Sicherung einspielen:** Kalender-Auswahl dieses Geräts bleibt erhalten und steht nicht in der Datei. Test in Task 4.

---

### Task 1: Termin-Logik `src/agenda.js`

**Files:** Create `src/agenda.js`, `tests/agenda.test.js`; Modify `sw.js` (ASSETS).

**Interfaces — Produces** (Termin `Event = { id: string, title: string, begin: number, end: number, allDay: boolean, calendarId: string }`, Zeiten in ms):
- `dayWindow(todayKey: string): { from: number, to: number }` — Ortszeit-Mitternacht des Vortags bis Ortszeit-Mitternacht des übernächsten Tags (großzügig; genau gefiltert wird in `eventsForDay`).
- `eventsForDay(events: Event[], todayKey: string, hidden: string[] = []): Event[]` — ohne ausgeblendete Kalender; zeitgebundene, wenn `begin < Tagesende && end > Tagesbeginn` (Ortszeit); ganztägige über UTC-Tage: `utcKey(begin) <= todayKey < utcKey(end)` (bei `end <= begin` zählt nur der Starttag). Sortierung: ganztägige zuerst (nach Titel), dann nach `begin`, dann Titel.
- `eventTime(e: Event, todayKey: string): string` — ganztägig oder ganzer Tag überdeckt: `'ganztägig'`; beginnt vor heute und endet heute: `'bis HH:MM'`; beginnt heute und endet nach heute: `'ab HH:MM'`; sonst `'HH:MM–HH:MM'` (Gedankenstrich ohne Leerzeichen, 24 Stunden, führende Null bei Stunden, Ortszeit).

- [ ] **Step 1: Failing tests** (`todayKey = '2026-12-09'`; Zeiten über `new Date(2026, 11, 9, h, m).getTime()` in Ortszeit; ganztägig über `Date.UTC(...)`):
  - `eventsForDay: Ganztägig nach UTC-Tag`: `allDay` mit `begin = Date.UTC(2026,11,9)`, `end = Date.UTC(2026,11,10)` ist drin; derselbe einen Tag früher (`8.→9.`) nicht; zweitägig `9.→11.` drin.
  - `eventsForDay: zeitgebunden, über Mitternacht, endet genau um 0:00`: 14:00–15:00 drin; gestern 22:00–heute 02:00 drin; gestern 20:00–heute 00:00 nicht; heute 23:00–morgen 01:00 drin.
  - `eventsForDay: ausgeblendete Kalender und Reihenfolge`: Kalender `'2'` ausgeblendet fehlt; Reihenfolge ganztägig (A), dann 09:00, dann 14:00.
  - `eventTime`: 14:00–15:30 → `'14:00–15:30'`; 08:05–09:00 → `'08:05–09:00'`; gestern 22:00–heute 02:00 → `'bis 02:00'`; heute 23:00–morgen 01:00 → `'ab 23:00'`; gestern–morgen zeitgebunden → `'ganztägig'`; `allDay` → `'ganztägig'`.
  - `dayWindow`: `from === new Date(2026,11,8).getTime()`, `to === new Date(2026,11,11).getTime()`.
- [ ] **Step 2: Run** `node --test tests/agenda.test.js` — Expected: FAIL (Modul fehlt).
- [ ] **Step 3: Implement** `src/agenda.js`. **Step 4:** ASSETS ergänzen, `npm test` grün. **Step 5: Commit** `feat(native): Termin-Logik für die Übersicht`.

### Task 2: Adapter `src/native-calendar.js`

**Files:** Create `src/native-calendar.js`, `tests/native-calendar.test.js`; Modify `sw.js`.

**Interfaces — Produces:** `calendarClient({ cap = globalThis.Capacitor } = {})` mit
- `available(): boolean` — `cap?.isNativePlatform?.()`.
- `permission(): Promise<'granted' | 'denied' | 'prompt'>` — `nativePromise('Kalender', 'checkPermissions')` → `.calendar`; Fehler oder unbekannt → `'prompt'`; im Browser `'denied'`.
- `requestPermission(): Promise<'granted' | 'denied' | 'prompt'>` — `nativePromise('Kalender', 'requestPermissions', { permissions: ['calendar'] })` → `.calendar`; Fehler → `'denied'`.
- `calendars(): Promise<{ id: string, name: string, account: string, color: string | null }[]>` — `listCalendars` → `.calendars`; Fehler/Browser → `[]`. IDs als String.
- `events(from: number, to: number): Promise<Event[] | null>` — `listEvents({ from, to })` → `.events` mit `id`/`calendarId` als String; Fehler/Browser → `null`.

- [ ] **Step 1: Failing tests** mit `fakeCap` wie in `tests/native-widget.test.js`: Browser (`isNativePlatform` falsch) → `permission()` `'denied'`, `calendars()` `[]`, `events()` `null`, kein Aufruf; `events(1, 2)` ruft `['Kalender', 'listEvents', { from: 1, to: 2 }]` und wandelt `{ id: 7, calendarId: 3, ... }` in Strings; Plugin wirft → `events` `null`, `calendars` `[]`, `permission` `'prompt'`, `requestPermission` `'denied'`; `permission()` gibt `'granted'` aus `{ calendar: 'granted' }`.
- [ ] **Step 2–5:** FAIL sehen, implementieren, ASSETS, `npm test` grün, Commit `feat(native): Kalender-Adapter (nur lesen, wirft nie)`.

### Task 3: Android-Plugin `KalenderPlugin.java`

**Files:** Create `android/app/src/main/java/app/kalorientracker/KalenderPlugin.java`; Modify `MainActivity.java` (`registerPlugin(KalenderPlugin.class)` vor `super.onCreate`), `AndroidManifest.xml` (`READ_CALENDAR` mit Kommentar).

**Interfaces — Produces:** Plugin `@CapacitorPlugin(name = "Kalender", permissions = @Permission(alias = "calendar", strings = { Manifest.permission.READ_CALENDAR }))`. Die Standardmethoden `checkPermissions`/`requestPermissions` liefert Capacitor. Eigene Methoden lehnen ohne Recht mit `call.reject("Kein Kalenderrecht")` ab:
- `listCalendars` → `{ calendars: [{ id, name, account, color }] }` aus `CalendarContract.Calendars` (`_ID`, `CALENDAR_DISPLAY_NAME`, `ACCOUNT_NAME`, `CALENDAR_COLOR` als `#RRGGBB`), nur `VISIBLE = 1`.
- `listEvents({ from, to })` → `{ events: [{ id, title, begin, end, allDay, calendarId }] }` aus `CalendarContract.Instances` (Bereich per `ContentUris.appendId`), ohne `STATUS = STATUS_CANCELED` und ohne `SELF_ATTENDEE_STATUS = ATTENDEE_STATUS_DECLINED`; leerer Titel → `"(ohne Titel)"`; höchstens 200 Einträge.
- Lesen im Hintergrund-Thread nicht nötig (kleine Abfrage); `Cursor` in try-with-resources; jede Ausnahme → `call.reject`.

- [ ] **Step 1:** Datei schreiben, registrieren, Recht eintragen. **Step 2:** Sorgfältig gegenlesen (Imports: `android.Manifest`, `android.content.ContentUris`, `android.database.Cursor`, `android.net.Uri`, `android.provider.CalendarContract`, `com.getcapacitor.*`, `com.getcapacitor.annotation.CapacitorPlugin`, `com.getcapacitor.annotation.Permission`, `com.getcapacitor.PermissionState`). **Step 3:** `npm test` grün (unverändert). **Step 4: Commit** `feat(native): Android-Plugin liest den Kalender (nur lesen)`. Übersetzt wird es beim Bau auf GitHub.

### Task 4: Einstellungen, Sicherung, Datenschutz

**Files:** Create `src/views/calendar-ui.js`; Modify `src/views/settings.js`, `src/backup.js`, `src/db.js` (`replaceAll` behält `kept.calendar`), `privacypolicy.html`, `sw.js`; Test `tests/backup.test.js`.

**Interfaces — Consumes:** `calendarClient` (Task 2). **Produces:** `calendarCard(): Promise<HTMLElement>`.
- Nicht verbunden: Text `Zeigt deine Termine von heute in der Übersicht. Die App liest nur, sie ändert nichts.` und Knopf `Kalender verbinden` → `requestPermission()`; bei `'granted'` `settings.calendar = { connected: true, hidden: [] }`, sonst `div.note.bad`: `Ohne Kalenderrecht zeigt die Übersicht nur deine Fristen. Du kannst es in den Android-Einstellungen der App erlauben.`
- Verbunden: Liste der Kalender als Kontrollkästchen (`label.checkrow` wie in `health-ui.js`, Name und Konto), Haken = sichtbar; Änderung speichert `hidden` sofort. Fehlt das Recht inzwischen (`permission() !== 'granted'`), derselbe Hinweis wie oben und Knopf `Erneut erlauben`. Knopf `Trennen` → `settings.calendar = { connected: false, hidden }`.
- In `settings.js` als Abschnitt `h2 "Kalender"` nur, wenn `isNativeApp()`.
- `buildBackup` entfernt `calendar` aus den Einstellungen; `replaceAll` behält `kept.calendar`.
- `privacypolicy.html`: Abschnitt `Kalender`: Die App liest Termine des heutigen Tages, wenn du sie verbindest, zeigt sie nur an, speichert sie nicht und schickt sie nirgendwohin.

- [ ] **Step 1: Failing test** `buildBackup: Kalender-Auswahl bleibt Gerätezustand`: `settings.calendar` fehlt in `buildBackup(...).settings`; Quelltext von `src/db.js` enthält `kept.calendar` (Muster des vorhandenen `kept.health`-Tests).
- [ ] **Step 2–5:** FAIL sehen, umsetzen, `npm test` grün, Commit `feat(native): Kalender in den Einstellungen verbinden und Kalender auswählen`.

### Task 5: Termine in der Übersicht

**Files:** Modify `src/views/dashboard.js`, `styles-app.css`, `sw.js` (`CACHE` → `kalorientracker-v51`).

- `renderDashboard`: wenn `settings.calendar?.connected` und `calendarClient().available()`, `events(dayWindow(todayKey))` mitladen (parallel); `eventsForDay(events ?? [], todayKey, settings.calendar.hidden)`.
- Block "Heute": Karte `div.card.devents` mit Zeilen `div.devent` (`span.etime` mit `eventTime`, `span.etitle`), dann Fristen (`deadlineRows`). Beides leer → `Heute nichts Festes.`
- Styles: `.devent` Zeile mit `.etime` fest 92 px breit, `var(--muted)`, `font-variant-numeric: tabular-nums`.

- [ ] **Step 1:** Umsetzen. **Step 2:** `npm test` grün. **Step 3: Browser-Prüfung** (localhost, Handygröße): nach dem Laden `globalThis.Capacitor` durch ein Fake mit `isNativePlatform: () => true` und `nativePromise` für `Kalender` ersetzen, `settings.calendar = { connected: true, hidden: [] }` setzen, `renderDashboard` aufrufen: Termine in richtiger Reihenfolge und Zeitangabe über den Fristen; Fake wirft → nur Fristen, keine Fehler in der Konsole; ohne Termine und Fristen `Heute nichts Festes.`; Screenshot. Danach Seite neu laden. **Step 4: Commit** `feat(native): Termine von heute in der Übersicht`.
