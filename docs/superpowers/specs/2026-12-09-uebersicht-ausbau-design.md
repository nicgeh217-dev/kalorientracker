# Übersicht, Ausbau: bessere Übersicht, Widget, Mails, Nachrichten

Stand: 2026-12-09, Entwurf. Baut auf `2026-12-09-uebersicht-design.md` auf (Etappe 1 Aufgaben, Etappe 2 Kalender, beide fertig auf `native`). Alles mit "Meine Entscheidung" hat Claude gesetzt, Nic hat es nicht ausdrücklich abgesprochen.

## Absicht
Nic plant den Tag morgens, und zwar auf dem Handy, nicht auf dem Laptop. Eine Morgenseite von Claude am Laptop hat Nic verworfen ("hat nicht genug Nutzen"), weil dort die App-Daten fehlen. Die Übersicht soll darum mehr zeigen: was als Nächstes kommt, was morgen ansteht, wie die Woche lief, welche Mails warten. Ein Widget soll das Wichtigste zeigen, ohne die App zu öffnen.

## Ziele
- Übersicht verbessern: "Gleich" (nächster Termin), "Morgen" am Abend, Wochenblick unter "Körper", offene kleine Fehler aus den Prüfungen.
- Neues Startbildschirm-Widget "Übersicht".
- Ungelesene Gmail-Mails (Absender und Betreff) in der Übersicht, über den Benachrichtigungszugriff von Android.
- Nachrichten wie im ersten Entwurf geplant (bis zu 5 Schlagzeilen).

## Nicht-Ziele
- Kein Mailtext, keine Antworten, kein Archivieren, kein Löschen. Kein Login bei Google, kein Google-Cloud-Projekt, kein App-Passwort. Nic hat ausdrücklich gesagt: "Betreff reicht".
- Keine anderen Mail-Apps als Gmail, keine anderen Benachrichtigungen.
- Kein Wetter (Meine Entscheidung, kann später kommen).
- Keine Laptop-Version, keine Übersicht im Browser (PWA). Alles bleibt nur in der Android-App, wie für Etappe 1 und 2 festgelegt.
- Keine Mails im Widget: Den Startbildschirm sieht jeder, der aufs Handy schaut (Meine Entscheidung).
- Keine Termine anlegen oder ändern.

## Anti-Ziele
- Keine Bewertung: Der Wochenblick zeigt Zahlen ohne Rot, ohne "zu viel" und ohne Pfeile nach unten. Es gilt dieselbe Regel wie im Rest der App.
- Kein Druck durch Mails: Es gibt keinen Zähler mit Badge und keine Zahl im Reiter. Es sind höchstens 5 Zeilen, darunter steht "und 7 weitere" als leiser Text.
- Mails verlassen das Handy nicht und landen nicht in IndexedDB, in der Sicherung oder in der Online-Sicherung.
- Ein fehlender Teil (kein Recht, kein Netz, Gmail nicht installiert) leert nie die ganze Übersicht. Nur dieser Block fehlt.

## Randbedingungen
- Android-App mit Capacitor 8 auf dem Zweig `native`. Die Übersicht steht in `src/views/dashboard.js`, die Termin-Logik in `src/agenda.js`, die Kalender-Brücke in `src/native-calendar.js` und `KalenderPlugin.java`.
- Es gibt schon vier Widgets (`KalorienWidgetProvider`, `NutritionWidgetProvider`, `BodyWidgetProvider`, `QuickWidgetProvider`). Sie lesen ihre Werte aus `WidgetData` (SharedPreferences), die die App über `KalorienWidgetPlugin.update` befüllt (`src/native-widget.js`, `pushToWidget`). `updatePeriodMillis` ist 30 Minuten.
- Hier gibt es kein JDK. Java wird nur in GitHub Actions übersetzt (`./gradlew assembleDebug`). Alles Rechnen gehört darum in reine JS-Funktionen mit Node-Tests, Java bleibt dünn.
- Was gespeichert wird, gehört in die Sicherung, solange es keine Gerätedaten sind. Gerätedaten (wie `calendar`) werden in `buildBackup` entfernt und in `replaceAll` behalten.
- Vor jedem Push fragt Claude Nic.

## Approaches (Mails)
1. **Gmail-Benachrichtigungen mitlesen (gewählt von Nic):** Android-`NotificationListenerService`. Es braucht kein Konto und kein Passwort, nur einmal den Benachrichtigungszugriff in den Android-Einstellungen. Der Preis: Die App sieht nur, was Gmail gerade als Benachrichtigung zeigt, also meist "Allgemein", und keinen Mailtext.
2. Anmeldung bei Google mit Gmail-Zugriff: echter Posteingang, aber ein eigenes Cloud-Projekt, und ohne Prüfung durch Google läuft die Anmeldung vermutlich alle 7 Tage ab. Verworfen.
3. IMAP mit App-Passwort: läuft dauerhaft, aber das Passwort gibt vollen Zugriff auf das Postfach und liegt auf dem Handy. Verworfen.

## Wie es sich verhält

### 1. Übersicht verbessern (Etappe 3)
- **Gleich:** Steht über "Heute" als eigene Zeile, nur wenn es heute noch einen zeitgebundenen Termin gibt.
  - Läuft ein Termin gerade: "Jetzt: Zahnarzt · bis 15:30".
  - Sonst der nächste, der noch beginnt: "14:00 Zahnarzt · in 40 min". Bei 60 Minuten oder mehr: "in 2 Std. 10 min".
  - Laufen mehrere Termine gleichzeitig, zählt der, der zuerst endet. Ganztägige Termine zählen nie.
  - Der Termin bleibt trotzdem in der Liste unter "Heute".
- **Morgen:** Ab 18:00 Uhr Ortszeit erscheint unter "Aufgaben" der Block "Morgen" mit den Terminen von morgen (gleiche Darstellung wie heute) und den Aufgaben mit Datum morgen. Ist beides leer, fehlt der Block. Das Lesefenster `dayWindow` reicht schon bis übermorgen 0:00, es braucht also keinen zweiten Kalenderaufruf.
- **Wochenblick:** Eine Zeile bzw. kleine Karte unter "Körper" für die letzten 7 Tage ohne heute (Meine Entscheidung: Heute ist noch nicht fertig):
  - Kalorien: Durchschnitt über die Tage mit mindestens einer Mahlzeit, dazu das Ziel, z. B. "Ø 1.950 kcal (Ziel 2.000)". Ohne Ziel steht nur der Durchschnitt. Gibt es keinen Tag mit Mahlzeit, fehlt der Teil.
  - Training: "4 von 7 Tagen trainiert". Ein Tag zählt, wenn es eine Einheit in der App mit Sätzen gab oder ein Fitbit-Training (gleiche Regeln wie `bodySummary`, ohne Doppelte).
  - Schlaf: Durchschnitt der Nächte mit Wert, z. B. "Ø 7 h 10 min". Nur wenn Schlaf in Health Connect eingeschaltet ist und es Werte gibt.
- **Kleinkram:**
  - Der Kalender wird parallel zu den Datenbankabfragen gelesen und höchstens 1,5 s abgewartet. Danach erscheint die Übersicht ohne Termine und zeichnet neu, sobald sie da sind.
  - Nach Mitternacht wird die Übersicht neu gezeichnet, wenn die App offen ist oder wieder in den Vordergrund kommt.
  - Offene kleine Fehler aus den Prüfungen von Etappe 1 und 2, die behoben werden:
    - Steht dieselbe Aufgabe unter "Heute" und unter "Aufgaben" und tippt man beide Kreise schnell an, wird zweimal geschrieben. Lösung: Eine Aufgabe, die gerade abgehakt wird, wird kein zweites Mal abgehakt.
    - Das Durchstreichen vor dem Verschwinden ist kaum zu sehen. Lösung: kurz warten (etwa 400 ms), bevor neu gezeichnet wird.
    - Scheitert das Speichern beim Abhaken, bleibt der Kreis gesperrt und es kommt keine Meldung. Lösung: Kreis wieder freigeben und eine kurze Meldung zeigen.
    - "Datum…" gewählt, aber kein Datum eingetragen: Die Aufgabe wird still ohne Datum gespeichert. Lösung: Speichern geht erst mit Datum, oder die Auswahl springt sichtbar auf "Kein Datum".
    - Die Sicherung prüft `due` nicht als Datum ("morgen" führt zu "undefined.NaN."). Ein fehlendes `createdAt` macht die Sortierung unstabil. Lösung: Beim Einlesen prüfen bzw. ersetzen.
    - Die Notiz hat keine Längengrenze. Lösung: Grenze wie beim Titel, z. B. 2000 Zeichen.
    - Kalender-Einstellungen: Ist das Recht dauerhaft verweigert, zeigt "Erneut erlauben" den Hinweis ein zweites Mal. Lösung: den Hinweis nicht doppeln.
    - `calendarCard` füllt sich ohne `catch`: Bei einem Datenbankfehler bleibt die Karte leer. Lösung: Fehler abfangen und einen kurzen Satz zeigen.
    - Ein Termin ohne Dauer genau um 0:00 heute fehlt. Lösung: Ein Termin mit `end === begin` gehört zu dem Tag, an dem er beginnt, und zeigt nur "HH:MM".

### 2. Widget "Übersicht" (Etappe 4)
- Neues Widget mit 4×2 Feldern, in der Größe veränderbar, Stil wie die vorhandenen. Inhalt von oben nach unten:
  1. Wochentag und Datum.
  2. Bis zu 3 Termine von heute, die noch nicht vorbei sind, nur mit Titel, ohne Uhrzeit (Nic: "Uhrzeiten brauche ich im Widget nicht"). Reihenfolge wie in der App (ganztägige zuerst, dann nach Beginn). Sind es mehr: "+2 weitere". Keine Termine: die Zeile fehlt. Titel stehen auf dem Startbildschirm, das hat Nic so gewählt.
  3. Fristen heute: "2 Fristen heute: Abgabe Hausarbeit, …" (erster Titel, abgeschnitten). Überfällige zählen mit. Keine: die Zeile fehlt.
  4. "1.240 von 2.000 kcal", der Wert, den die App schon heute an die Widgets gibt.
  5. Gibt es weder Termine noch Fristen, steht über der Kalorienzeile "Heute nichts Festes." Die Kalorienzeile steht immer da (Meine Entscheidung).
- Antippen öffnet die App in der Übersicht, auch wenn als Startbildschirm "Heute" eingestellt ist.
- **Termine im Widget** liest der Widget-Provider selbst aus dem Kalender-Provider, damit sie ohne geöffnete App stimmen. Dafür schreibt die App bei jeder Änderung `calendar.connected` und `calendar.hidden` über `pushToWidget` in `WidgetData`. Ohne Verbindung oder ohne Recht zeigt das Widget keine Termine. Die Regeln für "heute" müssen dieselben sein wie in `src/agenda.js` (ganztägig nach UTC-Tag, 0:00-Ende gehört nicht zu heute). Uhrzeit-Texte braucht das Widget nicht. Weil Java hier nicht testbar ist, hält der Plan diese Regeln im Java-Code so klein wie möglich und nennt sie Punkt für Punkt.
- **Fristen im Widget** kommen von der App (Anzahl und erster Titel). Die App schickt sie bei jeder Änderung an Aufgaben und beim Öffnen, jeweils für heute **und für morgen** mit Datum. So kann das Widget nach Mitternacht auf die Werte von morgen umschalten, ohne dass die App geöffnet wurde. Überfällige zählen in beiden mit (Meine Entscheidung).
- **Aktualisieren:** alle 30 Minuten (`updatePeriodMillis`), wenn die App Daten schickt, und kurz nach Mitternacht (ungefährer Alarm, Meine Entscheidung: auf die Minute kommt es nicht an).

### 3. Mails (Etappe 5)
- **Was der Block ist:** Er zeigt die Gmail-Benachrichtigungen, die gerade auf dem Handy stehen, nicht die ungelesenen Mails des Posteingangs. Öffnet Nic Gmail, sind sie weg. Mails aus Kategorien ohne Benachrichtigung fehlen. Der Block ist darum oft leer, auch bei vollem Posteingang. Claude hat Nic das erklärt, Nic hat nicht widersprochen (Meine Entscheidung: so bauen und auf dem Pixel ausprobieren).
- **Einstellungen → Mails:** "Gmail-Benachrichtigungen anzeigen" öffnet die Android-Seite für den Benachrichtigungszugriff. Ein Satz erklärt vorher, was die App sieht und was nicht. Weil die App nicht aus dem Play Store kommt, sperrt Android den Zugriff erst. Die Einstellungsseite erklärt den Schritt App-Info → ⋮ → "Eingeschränkte Einstellungen zulassen" und hat einen Knopf, der die App-Info öffnet. Danach steht dort "Verbunden" und "Trennen". Trennen schaltet die Anzeige in der App ab. Den Zugriff selbst nimmt man in Android zurück, darauf weist ein Satz hin.
- **Android:** ein `NotificationListenerService`. Er speichert nichts. Android bindet den Dienst, nicht die App. Das Plugin fragt ihn über einen statischen Verweis auf den laufenden Dienst. Ist der Verweis noch leer, etwa direkt nach dem Erlauben oder nach einem Neustart, gilt das als "kein Block" und nicht als "keine Mails". Fragt die App, liefert er aus `getActiveNotifications()` nur die Einträge von `com.google.android.gm`, ohne Gruppen-Zusammenfassungen (`FLAG_GROUP_SUMMARY`): Absender (`EXTRA_TITLE`), Betreff (erste Zeile von `EXTRA_TEXT`), Zeit und einen Schlüssel. Gelesene oder weggewischte Mails sind damit von selbst weg.
- **Übersicht:** Der Block "Mails" steht unter "Aufgaben" (Meine Entscheidung) mit bis zu 5 Zeilen, neueste zuerst: Absender fett, darunter der Betreff, rechts die Zeit ("08:14", ältere als von heute: "gestern" oder Datum). Sind es mehr: "und 7 weitere". Ohne Mails fehlt der Block. Antippen einer Zeile öffnet genau diese Mail (`contentIntent` der Benachrichtigung). Bei Ziel-SDK 36 braucht das beim Senden die Freigabe für den Start aus dem Hintergrund über `ActivityOptions`. Geht das nicht, öffnet sich Gmail; dafür braucht das Manifest einen `<queries>`-Eintrag für `com.google.android.gm`.
- Ohne Verbindung, ohne Zugriff, ohne Gmail oder im Browser fehlt der Block, ohne Fehlermeldung.
- Die Mails kommen nicht ins Widget und nicht in die Sicherung. Gespeichert wird nur `settings.mail = { connected }`, und das ist Gerätezustand (nicht in der Datei, beim Einspielen behalten).
- Die Datenschutzseite bekommt einen Abschnitt "Mails".

### 4. Nachrichten (Etappe 6)
Wie unter "Block Nachrichten" und "Nachrichten-Abruf (Etappe 3)" im ersten Entwurf. Der Block steht ganz unten. Die Etappennummer ändert sich, der Inhalt nicht.

### Reihenfolge in der Übersicht
Gleich · Heute (Termine, Fristen) · Aufgaben · Mails · Morgen (ab 18 Uhr) · Körper (Kacheln, Kalorien und Training, Wochenblick) · Nachrichten.

### Etappen
3. Übersicht verbessern. 4. Widget. 5. Mails. 6. Nachrichten. Jede Etappe bekommt einen eigenen Plan, wird gebaut, geprüft und auf Nachfrage gepusht.

## Prüfung
- Reine Funktionen mit Node-Tests:
  - "Gleich": läuft, beginnt bald, mehrere gleichzeitig, nur ganztägige, alles vorbei.
  - Termine und Fristen von morgen.
  - Wochenblick: Lücken, kein Ziel, Fitbit-Doppelte, Zeitzone.
  - Widget-Paket mit Fristen-Zahl und erstem Titel.
  - Mail-Zeilen aus rohen Benachrichtigungsdaten: Gruppen-Zusammenfassung, fehlender Betreff, mehrzeiliger Text, Sortierung, Zeittext.
  - Adapter für Mails, der nie wirft (wie `native-calendar.js`).
  - Sicherung ohne `mail`.
- Browserprüfung in Handygröße mit nachgestelltem `Capacitor`: Gleich, Morgen nach 18 Uhr, Mails, alles leer.
- Java übersetzt in GitHub Actions. Nic prüft auf dem Pixel: Widget auf dem Startbildschirm, Termine im Widget ohne geöffnete App, Benachrichtigungszugriff und echte Gmail-Mails.

## Dem Bauenden überlassen
- Gestaltung von Blöcken und Widget im bestehenden Stil (vier Design-Systeme; das Widget wie die vorhandenen).
- Genaue Texte, solange sie neutral sind und ohne Ausrufezeichen auskommen.
- Wie die Übersicht von einem Widget-Tipp erfährt, dass sie statt "Heute" öffnen soll (z. B. ein Merker wie bei `takeWidgetCamera`).
