# Übersicht: ein Blick am Tag auf alles Wichtige

Stand: 2026-12-09, Entwurf. Nic hat Weg A gewählt ("In der App"). Alles mit "Meine Entscheidung" ist von Claude gesetzt, nicht von Nic abgesprochen.

## Absicht
Nic will die App **täglich einmal öffnen und reingucken**: Was steht heute an, wie bin ich dran, was ist in der Welt los. Heute sind Essen, Training, Gewicht und die Fitbit-Werte (über Health Connect) schon in der App. Es fehlen Termine, Fristen, Aufgaben und Nachrichten. Ziel: ein Bildschirm, der in Sekunden alles zeigt, ohne dass man suchen muss.

## Ziele
- Neuer Bildschirm "Übersicht" mit vier Blöcken: **Heute** (Termine und Fristen), **Aufgaben**, **Körper** (Schlaf, Schritte, Puls, Kalorien, Training), **Nachrichten** (wenige Schlagzeilen).
- Aufgaben und Fristen direkt in der App anlegen und abhaken.
- Termine aus dem Android-Kalender lesen (Nics Google-Kalender synchronisiert dorthin).
- Nachrichten als Schlagzeilen aus News-Feeds.
- Funktioniert in Etappen: Jede Etappe ist für sich nutzbar.

## Nicht-Ziele
- Keine Termine anlegen oder ändern, nur lesen.
- Keine Anbindung an Google Tasks, Notion, Mail oder andere Konten. Keine Anmeldung irgendwo.
- Keine KI-Zusammenfassung der Nachrichten, kein Artikeltext in der App (Tippen öffnet den Browser).
- Keine wiederkehrenden Aufgaben, keine Unteraufgaben, keine Erinnerungen als Benachrichtigung (erste Version).
- Kein Widget für die Übersicht (erste Version).
- Keine neuen Gesundheitswerte lesen: Die Körper-Kachel nutzt nur, was schon synchronisiert ist.

## Anti-Ziele (wäre ein Fehlschlag, auch wenn es technisch läuft)
- Bewertung: Keine Rotfarben, kein "du bist im Rückstand". Überfällige Aufgaben stehen neutral als "überfällig", ohne Alarm. Gleiche Regel wie in der übrigen App.
- Doomscrolling: Nachrichten sind höchstens fünf Schlagzeilen, keine Endlosliste, keine Zähler für Ungelesenes.
- Die Übersicht ist langsam oder leer, wenn etwas fehlt: Ohne Kalenderrecht, ohne Netz oder ohne Health Connect zeigt jeder Block nur sich selbst als leer oder ausgeblendet, der Rest bleibt.
- Persönliche Daten verlassen das Handy: Kalender und Aufgaben werden nie ins Netz geschickt. Nur die Feed-Adressen werden abgerufen.

## Randbedingungen
- Android-App (Capacitor 8, Zweig `native`), Daten in IndexedDB (`src/db.js`, Version 4, Speicherliste `STORES`). Navigation in `src/nav.js` und `index.html` (vier Einträge plus Plus-Knopf).
- Eigene Android-Brücken gibt es schon als Muster: `KalorienWidgetPlugin.java`, in `MainActivity` registriert, Gegenstück `src/native-widget.js`.
- Termine liegen im Android-Kalender-Provider und brauchen die Berechtigung `READ_CALENDAR`. Die App hat sie noch nicht.
- Feeds von fremden Servern lassen sich aus der Web-Ansicht der App meist nicht per `fetch` laden (CORS). Der native HTTP-Weg von Capacitor umgeht das.
- Alles, was in der App gespeichert wird, muss in die Sicherung (`src/backup.js`, `STORES`) und in die Tests dafür.
- Es kann nichts auf einem echten Gerät getestet werden, bevor Nic den APK installiert. Kalender und Netz-Abruf sind darum mit gefälschten Daten in Tests abgedeckt und werden von Nic auf dem Pixel geprüft.
- Datenschutzseite (`privacypolicy.html`) muss Kalenderzugriff und Feed-Abrufe nennen.

## Approaches
1. **In der App (gewählt von Nic):** alle Gesundheitsdaten sind schon da, läuft offline, ein Ort. Preis: neuer Android-Code für den Kalender, neuer APK.
2. **Seite außerhalb der App (z. B. Claude-Seite):** könnte Kalender, Mail und Nachrichten über Claude-Verbindungen lesen, sähe aber die Gesundheitsdaten nicht live. Verworfen.
3. **Beides (App plus Morgen-Zusammenfassung von Claude):** bequem, aber zwei Orte und mehr Aufwand. Später möglich, jetzt nicht.

Innerhalb von Weg A, Kalender:
- **Eigenes kleines Android-Plugin** (Meine Entscheidung): folgt dem Muster der Widget-Brücke, keine fremde Abhängigkeit, die zu Capacitor 8 passen muss. Liest nur Termine der nächsten Tage.
- Fremdes Kalender-Plugin: weniger eigener Code, aber unklar, ob es zu Capacitor 8 passt und ob es nur liest.

## Wie es sich verhält

### Platz in der App (Meine Entscheidung)
- "Übersicht" wird der erste Eintrag der Leiste und der **Startbildschirm** beim Öffnen. "Heute" bleibt die Ernährungsansicht.
- Fünf Einträge plus Plus-Knopf könnten auf kleinen Bildschirmen eng werden. Passt es nicht, wandert "Verlauf" in "Mehr".
- In Einstellungen lässt sich der Startbildschirm zurück auf "Heute" stellen.

### Block "Heute"
- Termine des heutigen Tages aus dem Kalender, mit Uhrzeit, in zeitlicher Reihenfolge. Ganztägige oben.
- Darunter Fristen: Aufgaben mit Datum in den nächsten 7 Tagen, mit "heute", "morgen" oder Wochentag.
- Etappe 1 zeigt nur die Fristen, der Kalender kommt in Etappe 2 dazu.
- Leer: "Heute nichts Festes."

### Block "Aufgaben"
- Liste offener Aufgaben, zuerst überfällige und heutige, dann die mit späterem Datum, dann ohne Datum. Höchstens 5 sichtbar, "Alle anzeigen" öffnet die ganze Liste in einem Blatt mit ✕ oben.
- Tippen auf den Kreis hakt ab (kurz durchgestrichen, dann weg; "Rückgängig" per Hinweis, wie beim Löschen von Einheiten).
- Neue Aufgabe: Feld "Neue Aufgabe", optional Datum (Heute, Morgen, Datum wählen). Eine Aufgabe ist Titel, optional Datum, optional Notiz. Eine "Frist" ist eine Aufgabe mit Datum, kein eigener Typ.
- Erledigte Aufgaben bleiben 30 Tage in der ganzen Liste unter "Erledigt" und werden dann gelöscht.

### Block "Körper"
- Eine Kachel mit den Werten von heute und letzter Nacht: Schlafdauer (die Nacht, die heute Morgen endete), Schritte, Ruhepuls, gegessene Kalorien gegenüber dem Ziel, Training heute (Einheit aus der App oder Fitbit).
- Alle Werte kommen aus bestehenden Daten (`listVitals`, Mahlzeiten, Trainings). Tippen auf einen Wert öffnet die vorhandene Ansicht (Schlaf-Detail, Heute, Training).
- Fehlt ein Wert, wird er weggelassen, keine Platzhalter mit Strichen. Ohne Health Connect zeigt die Kachel nur Kalorien und Training.

### Block "Nachrichten"
- Fünf Schlagzeilen, neueste zuerst, mit Quelle und Alter ("vor 2 Std."). Tippen öffnet den Artikel im Browser.
- Quellen: eine Liste von Feed-Adressen in den Einstellungen. Voreingestellt ist ein Feed der Tagesschau (Meine Entscheidung, Nic kann ändern und ergänzen). Mehrere Feeds werden zusammengeführt und nach Zeit sortiert.
- Abruf beim Öffnen der Übersicht, höchstens alle 30 Minuten. Der letzte Stand wird gespeichert, damit offline etwas steht ("Stand 08:14").
- Schlägt der Abruf fehl, bleibt der letzte Stand sichtbar und der Block sagt es leise ("Nicht aktualisiert"). Ohne gespeicherten Stand wird der Block ausgeblendet.

### Daten
- Neuer Speicher `tasks` (Datenbank-Version 5): `{ id, title, due: 'YYYY-MM-DD' | null, note?, done: false, doneAt?, createdAt }`.
- Neuer Speicher oder Einstellung für den Nachrichten-Zwischenstand und die Feed-Liste. Feed-Liste und Kalenderauswahl gehören in die Einstellungen (`settings`), der Zwischenstand der Schlagzeilen in `settings` unter eigenem Schlüssel.
- Termine werden nie gespeichert und nie gesichert: Sie werden bei jedem Öffnen frisch aus dem Kalender gelesen.
- `tasks` kommt in `STORES`, in die Sicherung und in deren Tests (Wiederherstellen und Löschen aller Daten eingeschlossen).

### Kalender-Zugriff (Etappe 2)
- In den Einstellungen "Kalender verbinden": fragt die Berechtigung `READ_CALENDAR` an und zeigt die Kalender zur Auswahl (Standard: alle sichtbaren). Ohne Zustimmung bleibt der Block "Heute" bei den Fristen.
- Android-Brücke `KalenderPlugin` (Java, in `MainActivity` registriert) mit zwei Aufrufen: Kalender auflisten, Termine in einem Zeitraum lesen (Titel, Beginn, Ende, ganztägig, Kalendername). Gegenstück in `src/native-calendar.js` nach dem Muster von `native-widget.js`.
- Im Browser (PWA) gibt es den Termin-Teil nicht.

### Nachrichten-Abruf (Etappe 3)
- Abruf über den eingebauten HTTP-Aufruf von Capacitor (nicht über `fetch` der Web-Ansicht), damit Feeds ohne CORS-Freigabe laden. Das Umschalten, das alle `fetch`-Aufrufe der App umleitet, bleibt aus, damit die Foto-Erkennung unverändert läuft.
- RSS und Atom werden mit dem eingebauten Parser der Web-Ansicht gelesen. Titel, Link, Datum und Quelle werden übernommen, Beschreibungstext nicht.
- Nur `https`-Adressen sind erlaubt.
- Im Browser (PWA) ist der Block ausgeblendet.

### Etappen
1. **Übersicht mit Aufgaben, Fristen und Körper-Kachel.** Datenbank-Version 5, Sicherung, neuer Reiter und Startbildschirm. Braucht keine neuen Rechte. Auch in der PWA nutzbar.
2. **Kalender.** `KalenderPlugin`, Berechtigung, Einstellungen, Termine im Block "Heute", Datenschutzseite.
3. **Nachrichten.** Feed-Abruf, Parser, Zwischenspeicher, Feed-Liste in den Einstellungen, Datenschutzseite.

Jede Etappe wird einzeln gebaut, getestet und gepusht.

## Prüfung
- Rechenlogik als reine Funktionen mit Node-Tests (`npm test`): Aufgaben sortieren und nach Datum gruppieren, Fristen der nächsten 7 Tage, Aufräumen erledigter Aufgaben nach 30 Tagen, Termine eines Tages ordnen und Ganztägiges zuerst, RSS und Atom parsen (auch kaputtes XML), Schlagzeilen zusammenführen, Sicherung mit `tasks`.
- Anzeige im Browser in Handygröße, auch leer, ohne Netz und mit sehr langen Titeln.
- Nic prüft auf dem Pixel: Kalenderrecht, echte Termine, Feed-Abruf im Mobilfunk.

## Dem Bauenden überlassen
- Genaue Gestaltung der Blöcke im bestehenden Stil (Karten, vier Design-Systeme: Klar, Nacht, Konbini, Wald).
- Ob ein Zwischenstand für Schlagzeilen in `settings` oder in einem eigenen Speicher liegt, wenn das sauberer ist.
- Zeitzone und Sommerzeit beim Lesen von Terminen (Tage nach lokaler Zeit, wie überall in der App).
