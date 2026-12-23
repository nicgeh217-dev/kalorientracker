# Kalorientracker

**Deutsch** · [English](README.en.md)

Nährwerttabelle fotografieren, fertig. Die App liest die Werte aus, auch auf koreanischen, japanischen und chinesischen Packungen, und zählt Kalorien und Nährstoffe für dich zusammen. Dazu kommen Training, Gewicht und ein kleiner Fuchs, der sich über jeden Eintrag freut und dein Essen nie bewertet.

Es gibt kein Konto, keine Werbung und keinen Server der App. Deine Einträge liegen auf deinem Gerät.

Die App spricht Deutsch und Englisch. Sie richtet sich nach der Sprache deines Handys, und du kannst sie in den Einstellungen umstellen.

**[Web-App öffnen](https://nicgeh217-dev.github.io/kalorientracker/)** · **[Android-App laden (APK)](https://github.com/nicgeh217-dev/kalorientracker/releases/latest)** · [Anleitung](docs/anleitung.md)

| Etikett gescannt | Heute | Training |
|:---:|:---:|:---:|
| <img src="docs/bilder/web-scan.png" width="230" alt="Ergebnis eines Scans: Thunfisch-Kimbap mit 205 kcal, Menge wählbar"> | <img src="docs/bilder/web-heute.png" width="230" alt="Tagesansicht mit übrigen Kalorien, Nährstoffen und Wochenübersicht"> | <img src="docs/bilder/web-training.png" width="230" alt="Trainingsverlauf mit Rekorden und Muskelverteilung"> |

Alle Bilder zeigen erfundene Daten.

## Was die App kann

- **Etikett oder Essen fotografieren:** Ist eine Nährwerttabelle zu sehen, werden die Werte abgelesen. Ohne Tabelle schätzt die KI, und der Eintrag wird als Schätzung markiert. Vor dem Speichern prüfst du alles selbst.
- **Deutsche Produktdatenbank:** 20.000 der in Deutschland meistgescannten Produkte sind eingebaut. Du findest sie nach Namen oder Marke, auch offline. Die Android-App erkennt sie außerdem am Strichcode.
- **Tag im Blick:** Kalorien, Eiweiß, Kohlenhydrate, Fett, Ballaststoffe und Zucker, sortiert nach Mahlzeiten.
- **Training:** Einheiten mit Sätzen, Gewichten, Pausen-Timer, Rekorden und Verlauf je Übung.
- **Gewicht und Ziele:** Verlauf, grobe Prognose und ein Kalorienrechner mit Schutzgrenzen.
- **Zusammenhänge:** Die App vergleicht deine letzten Wochen und zeigt, was oft zusammen auftritt. Nur, wenn du darauf tippst.
- **Offline:** Eintragen geht ohne Internet. Fotos kannst du speichern und später auswerten.
- **Sicherung:** als Datei oder automatisch und verschlüsselt in deinem eigenen GitHub-Gist.

## Web-App oder Android-App?

Beide haben denselben Kern: Essen, Training, Gewicht, Verlauf und Sicherung. Der Unterschied liegt darin, worin sie laufen.

- Die **Web-App** ist eine Internetseite, die sich wie eine App verhält. Du öffnest einen Link und kannst sie auf den Startbildschirm legen. Sie läuft auch auf dem iPhone und am Computer. Dafür darf sie nur, was der Browser erlaubt.
- Die **Android-App** wird als Datei (APK) auf dem Handy installiert. Sie darf, wenn du zustimmst, mit dem Handy zusammenarbeiten: Widgets, Kalender, Gesundheitsdaten und Benachrichtigungen.

| | Web-App | Android-App |
|---|---|---|
| Läuft auf | Android, iPhone, Computer | Android 8 oder neuer |
| Installieren | Link öffnen, fertig | APK laden und erlauben |
| Updates | kommen von selbst | Hinweis in der App, dann neue APK installieren |
| Foto-Scan, Training, Gewicht, Verlauf, Sicherung | ✓ | ✓ |
| Offline nutzbar | ✓ | ✓ |
| Produktdatenbank mit Namenssuche | ✓ (lädt bei der ersten Suche) | ✓ (von Anfang an dabei) |
| Fotos aus der Galerie in die App teilen, Kurzbefehle auf dem Icon | ✓ (nur Android) | – |
| Tagesübersicht mit Aufgaben, Kalender und Gmail-Betreffzeilen | – | ✓ |
| Schlaf, Schritte, Puls und mehr aus Health Connect | – | ✓ |
| Fünf Widgets für den Startbildschirm | – | ✓ |
| Strichcode-Scanner | – | ✓ |
| Pausen-Timer meldet sich bei gesperrtem Handy | – | ✓ |
| Vier Designs | – | ✓ |
| Speicherort | im Browser. Löschst du die Websitedaten, sind die Einträge weg | in der App. Deinstallierst du sie, sind die Einträge weg |

**Welche passt zu dir?** Zum Ausprobieren, für das iPhone und am Computer die Web-App. Wenn du ein Android-Handy hast und alles an einem Ort willst, die Android-App.

**Wichtig:** Beide speichern getrennt und gleichen sich nicht ab. Zum Umziehen in der einen App „Sicherung teilen“ und in der anderen „Sicherung importieren“ wählen. Der Import ersetzt, was dort schon eingetragen ist.

| Übersicht | Heute | Schlaf |
|:---:|:---:|:---:|
| <img src="docs/bilder/app-uebersicht.png" width="230" alt="Android-App: Übersicht mit Terminen, Fristen und Aufgaben"> | <img src="docs/bilder/app-heute.png" width="230" alt="Android-App: Tagesansicht mit Kalorien, Schlaf und Schritten"> | <img src="docs/bilder/app-schlaf.png" width="230" alt="Android-App: Schlafphasen der letzten 30 Tage"> |

Diese drei Ansichten stammen aus der Android-App.

## Installieren

**Web-App auf Android:** [Link](https://nicgeh217-dev.github.io/kalorientracker/) in Chrome öffnen, Menü ⋮, „Zum Startbildschirm hinzufügen“.

**Web-App auf dem iPhone:** Link in Safari öffnen, Teilen-Symbol, „Zum Home-Bildschirm“.

**Android-App:**
1. [Neueste Version](https://github.com/nicgeh217-dev/kalorientracker/releases/latest) öffnen und `Kalorientracker.apk` laden.
2. Die Datei öffnen. Android fragt, ob dein Browser Apps installieren darf. Das erlaubst du für diesen Schritt.
3. Kalender, Health Connect und Mails schaltest du später einzeln in den Einstellungen ein, wenn du sie möchtest.

Die App steht nicht im Play Store. Android warnt deshalb beim Installieren.

## Foto-Erkennung einrichten

Zum Lesen der Fotos nutzt die App Google Gemini. Dafür brauchst du einen eigenen Schlüssel, den es bei [Google AI Studio](https://aistudio.google.com/apikey) auch kostenlos gibt. Die App führt dich in drei Schritten durch die Einrichtung. Google erlaubt die Nutzung ab 18 Jahren. Ohne Schlüssel trägst du die Werte selbst ein.

## Deine Daten

Einträge bleiben auf deinem Gerät. Diese Funktionen schicken etwas an andere Dienste:

- **Foto-Scan und Nachschlagen:** Fotos, Beschreibung oder Strichcode gehen mit deinem Schlüssel an Google Gemini.
- **Zusammenhänge:** Durchschnittswerte, zum Beispiel zu Essen, Schlaf und Puls, gehen an Google Gemini. Beim ersten Mal zeigt dir die App vorher, welche.
- **Unbekannter Strichcode:** Steht er nicht in der eingebauten Datenbank, geht die Nummer an Open Food Facts.
- **Online-Sicherung:** liegt verschlüsselt in deinem GitHub-Konto.

Termine und Mails werden nur angezeigt, nicht gespeichert und nicht verschickt. Alles Weitere steht auf der [Datenschutzseite](https://nicgeh217-dev.github.io/kalorientracker/privacypolicy.html).

## Technik

- JavaScript ohne Framework und ohne Build-Schritt, Speicherung in IndexedDB, Service Worker für offline
- Android-Hülle mit [Capacitor](https://capacitorjs.com), dazu eigener Java-Code für Widgets, Kalender und Gmail-Benachrichtigungen
- Über 600 automatische Tests mit dem eingebauten Test-Werkzeug von Node.js. Bei jedem Push laufen sie auf GitHub, danach wird die APK gebaut.
- Entwickelt zusammen mit [Claude Code](https://claude.com/claude-code)

```bash
npm test                     # alle Tests, ohne Installation von Paketen
python -m http.server 8080   # lokal öffnen: http://localhost:8080
```

- `main` ist die veröffentlichte Web-App, aus `native` wird die Android-App gebaut.
- Bei jeder Änderung an der Web-App die Zahl in `CACHE` in `sw.js` erhöhen und neue Dateien in `ASSETS` eintragen. Sonst bemerkt die App das Update nicht.
- Die Version steht in `package.json` und in `src/build-info.js`.
- Texte stehen auf Deutsch im Code und in `tr()`. Die englische Fassung steht in `src/en.js`, ein Test meldet, was fehlt.
- Produktdatenbank erneuern: `scripts/products-fetch.py`, dann `scripts/build-products.mjs`. Beide erklären ihren Aufruf am Anfang der Datei.
- Entwürfe und Pläne liegen in `docs/superpowers/`.

## Hinweise und Lizenz

Die App ist ein privates Projekt und kein Medizinprodukt. Geschätzte Nährwerte können 20 bis 40 % danebenliegen. Die Produktdatenbank pflegen Freiwillige, vergleiche die Werte mit der Packung. Bei Erkrankungen, in der Schwangerschaft oder bei einer Essstörung ersetzt sie keine ärztliche Beratung.

Der Code steht unter der [MIT-Lizenz](LICENSE). Die Produktdatenbank in `data/` ist ein Auszug aus [Open Food Facts](https://openfoodfacts.org) und steht unter der [Open Database License](https://opendatacommons.org/licenses/odbl/1-0/). Schriften und Pakete anderer haben [eigene Lizenzen](THIRD-PARTY.md). Fehler und Ideen gern als [Issue](https://github.com/nicgeh217-dev/kalorientracker/issues), bitte ohne persönliche Gesundheitsdaten.
