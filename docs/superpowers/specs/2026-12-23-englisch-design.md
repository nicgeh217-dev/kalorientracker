# Version 1.1: App auf Deutsch und Englisch

Freigegeben am 2026-12-23 ("Ja, umbauen").

## Warum
Die App soll auch Leute erreichen, die kein Deutsch können (Auslandssemester, GitHub, LinkedIn).

## Ziel
- Eine App, ein Link, eine APK. Sie folgt der Sprache des Handys: Deutsch bleibt Deutsch, **alle anderen Sprachen bekommen Englisch**.
- Umschalter in den Einstellungen: Automatisch, Deutsch, English.
- Übersetzt wird alles, was die App selbst schreibt: Menüs, Fehlermeldungen, Übungen, Fuchs-Sprüche, Widgets, Datenschutzseite.
- Zahlen und Daten passen sich an (5.5 statt 5,5).
- Foto-Erkennung und "Zusammenhänge" antworten in der gewählten Sprache.
- Tests melden, wenn eine Übersetzung fehlt.

## Nicht-Ziele
- Keine weiteren Sprachen, keine zweite App, keine Meilen/Pfund.
- Gespeicherte Mahlzeiten, Produkte und Trainings werden nicht umgeschrieben.
- Die eingebauten 20.000 Produkte behalten ihre deutschen Namen.
- Der App-Name bleibt "Kalorientracker".

## Wege, die in Frage kamen
1. **Eine zweisprachige App (gewählt).** Ein Stand, ein Update für alle. Preis: Jeder Text im Code läuft durch eine Übersetzungsfunktion.
2. Eigene englische App. Weniger Umbau an den Texten, aber jede Änderung müsste zweimal gebaut und veröffentlicht werden, und Daten wandern nicht mit.
3. Nur Readme und Anleitung auf Englisch. Schnell, die App selbst bliebe für andere unlesbar.

## Wie
- `src/i18n.js`: `tr('Heute')` und `` tr`Noch ${n} kcal` ``. Der deutsche Text ist der Schlüssel. Auf Deutsch kommt er unverändert zurück, damit ändert sich für bisherige Nutzer nichts.
- `src/en.js`: Wörterbuch Deutsch → Englisch, Übungsnamen getrennt davon.
- Sprache steht beim Laden sofort fest (localStorage `sprache`, sonst Handysprache). Wechsel lädt die App neu.
- Muskelgruppen, Übungs- und Trainingstitel bleiben als deutsche Werte gespeichert und werden erst beim Anzeigen übersetzt. Alte Daten und Sicherungen passen dadurch in beide Richtungen.
- Zahlen/Daten: `LOCALE` ist `de-DE`, bei englischem Handy dessen eigene Variante, sonst `en-GB`.
- Eingaben nehmen Komma und Punkt an. Auf Englisch gilt "1,200" als 1200.
- Android: Englisch in `values`, Deutsch in `values-de`. Die App gibt ihre Sprache an die Widgets weiter, damit der Umschalter auch dort wirkt.
- Datenschutzseite: eine Datei mit beiden Sprachen, weil Android genau diese Datei öffnet. Ohne JavaScript stehen beide untereinander.

## Prüfung
- Test liest den Quelltext: Jeder `tr`-Text hat einen englischen Eintrag mit denselben Platzhaltern, kein Eintrag ist überflüssig, und deutsche Texte ohne `tr` werden gemeldet.
- Die 595 bestehenden Tests laufen unverändert auf Deutsch.
- App auf Englisch und Deutsch im Browser durchklicken. Java und Widgets lassen sich hier nicht bauen, das zeigt erst GitHub und das Handy.
