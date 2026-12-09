# Körperwerte klarer anzeigen (kurze Vorgabe)

## Absicht
Nic findet die Anzeige von Schlaf, Puls und den anderen Werten aus Google Health (über Health Connect) unruhig: Die Kurven sagen wenig aus. Ziel: Auf einen Blick sehen, wie ein Wert sich entwickelt und wo heute steht.

## Befund
- Der Abruf ist nicht das Problem: Die App holt beim Öffnen und bei jeder Rückkehr höchstens alle 5 Minuten neu und liest die letzten 3 Tage nach. Bleibt so.
- Die Kurve verbindet jeden Tageswert mit dem nächsten (zackig), überbrückt fehlende Tage, hat nur zwei Zahlen ohne Einheit an der Seite und nur Anfangs- und Enddatum.
- Die Kacheln zeigen bei Schritten, Ruhepuls, HRV nur eine Zahl.

## Ziele (von Nic bestätigt: "Ja, zuerst umbauen")
- Schlaf: eine Säule pro Nacht, Phasen gestapelt (Tief, REM, Leicht, Wach), Linie für den üblichen Wert (Median der letzten 30 Tage).
- Puls Ø, Ruhepuls, HRV, Sauerstoff, Atmung: Punkte pro Tag, darüber eine ruhige Linie mit dem Mittel der letzten 7 Tage.
- Schritte, Strecke, Stockwerke, verbrannte Kalorien: Säulen pro Tag.
- Fehlende Tage bleiben sichtbar leer, Linien brechen dort ab.
- Achsen: unten Wochentage (7 Tage) oder Daten (30, 90 Tage), links drei Werte mit Einheit, dezente Hilfslinien.
- Zeitraum umschaltbar: 7, 30, 90 Tage (Standard 30).
- Antippen eines Tages zeigt Datum und Wert in einer Zeile über dem Diagramm.
- Jede Kachel: Mini-Verlauf der letzten 7 Tage und eine Zeile "Ø 7 Tage …".

## Nicht-Ziele / Anti-Ziele
- Keine Bewertung (keine Farben für gut/schlecht, keine Ziele für Puls oder Schlaf). Die graue Spanne bleibt "dein üblicher Bereich".
- Kein häufigerer Abruf, keine neuen Health-Connect-Rechte.

## Approaches
1. **Eigenes Diagramm je Art (gewählt):** ein SVG-Baustein mit drei Arten (Säulen, Punkte mit Mittel, Schlaf gestapelt). Passt zum bestehenden Stil ohne Bibliothek.
2. Bibliothek (z. B. Chart.js): mehr Funktionen, aber fremde Optik, größere App, Offline-Cache. Verworfen.
3. Nur die bestehende Kurve glätten: billig, löst Lücken, Achsen und Schlafphasen nicht. Verworfen.

## Dem Bauenden überlassen
Genaue Maße, Farben aus den vorhandenen Variablen (`--c-sleep`, `--c-heart`, `--c-move`), Texte neutral. Die Verlauf-Ansicht (`history.js`, Karte "Körper") bekommt dasselbe Diagramm. Die nicht mehr genutzten Karten in `body-dash.js` (`bodyDash` und Hilfsfunktionen) dürfen weg.
