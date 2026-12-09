# Körperwerte klarer anzeigen Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Schlaf, Puls, Schritte und die anderen Werte als ruhige, lesbare Diagramme mit Zeitraumwahl, Wert beim Antippen und Mini-Verlauf in den Kacheln.

**Architecture:** Reine Rechenfunktionen in `src/vitals-chart.js` (Reihe mit Lücken, 7-Tage-Mittel, Achsenwerte, Art je Wert). Ein SVG-Baustein `src/views/metric-chart.js` zeichnet drei Arten. `body-dash.js` (Detailfenster), `today-blocks.js` (Kacheln) und `history.js` (Karte "Körper") nutzen ihn.

**Tech Stack:** Vanilla JS ES-Module, SVG, Node-Testrunner.

**Spec:** `docs/superpowers/specs/2026-12-09-koerperwerte-anzeige-design.md`

## Global Constraints
- Keine Bewertung durch Farbe; Akzentfarben `--c-sleep`, `--c-heart`, `--c-move`.
- Zahlen deutsch formatiert (`toLocaleString('de-DE')`), Schlaf als "6 h 52 min".
- `sw.js`: neue Dateien in ASSETS, CACHE hochzählen.

## Review Focus
1. Nur ein oder zwei Tage mit Wert: Diagramm zeichnet ohne NaN, Mittel-Linie fehlt.
2. Alle Werte gleich (z. B. Sauerstoff immer 96): Achse hat drei verschiedene, sinnvolle Werte.
3. Lücke im 7-Tage-Fenster: Mittel nur aus vorhandenen Tagen (mindestens 3), sonst Lücke in der Linie.
4. Schlaf ohne Phasen (nur Gesamtdauer): Säule einfarbig.
5. Zeitumstellung (Ende März/Oktober) im Zeitraum: jeder Kalendertag genau einmal.

---

### Task 1: Rechenteil `src/vitals-chart.js`
**Interfaces (Produces):**
- `daySeries(vitals, value, dateKey, days) -> Array<{dateKey, value: number|null}>` — genau `days` Kalendertage bis einschließlich `dateKey`, älteste zuerst.
- `rollingMean(series, window = 7, min = 3) -> Array<number|null>` — Mittel der vorhandenen Werte im Fenster (aktueller und vorige Tage), `null` bei weniger als `min`.
- `axisTicks(lo, hi, count = 3) -> number[]` — "runde" Werte (1, 2, 5 × 10ⁿ), die `lo..hi` einschließen, aufsteigend, mindestens 2 verschiedene; bei `lo === hi` Spanne um den Wert.
- `CHART_KIND: {steps:'bars', distance:'bars', floors:'bars', kcal:'bars', sleep:'sleep', restingHr:'dots', hr:'dots', hrv:'dots', spo2:'dots', respRate:'dots', vo2max:'dots', bodyFat:'dots'}`.
- `sleepStack(day) -> Array<{key, min}>|null` — Phasen in Reihenfolge Tief, REM, Leicht, Wach; `null` ohne Phasen.

- [ ] Tests `tests/vitals-chart.test.js` zuerst (Review Focus 1–5 abdecken: Lücken als `null`, Zeitumstellung 2026-03-29, Mittel mit Lücke, gleiche Werte, Schlaf ohne Phasen), RED sehen, umsetzen, `npm test` grün, Commit `feat: Rechenteil für klarere Diagramme der Körperwerte`.

### Task 2: SVG-Baustein `src/views/metric-chart.js`
**Interfaces (Produces):** `metricChart({ series, kind, accent, format, mean, median, range, onPick }) -> SVGElement`.
- `series` aus `daySeries` (Schlaf: Objekte mit `value` = Minuten und `stack`), `format(v)` für Achse und Anzeige, `mean` aus `rollingMean` (nur `dots`), `median` (Linie, nur `sleep`), `range` graue Spanne (nur `dots`).
- Säulen/Punkte pro Tag; Lücken leer; Mittel-Linie bricht an `null`; drei Hilfslinien mit Beschriftung links; unten bis zu 7 Beschriftungen (7 Tage: Wochentag "Mo"; sonst "7.12.").
- Jeder Tag hat eine unsichtbare Trefferfläche; Antippen ruft `onPick(index)`, der gewählte Tag wird hervorgehoben (`.on`).
- [ ] Test im Node-Lauf nicht möglich ohne DOM → Rechenteil liegt in Task 1; hier Browserprüfung. Umsetzen, CSS in `styles.css` (`.mchart`), Commit `feat: neues Diagramm für Körperwerte`.

### Task 3: Detailfenster und Verlauf
- `body-dash.js`: `openDetail` mit Chips für Werte (wie bisher), Zeitraum-Schalter 7/30/90 (Standard 30), Zeile "Di, 8.12.: 6 h 12 min" (letzter Tag mit Wert vorgewählt), darunter Diagramm, darunter "Ø 7 Tage …" und "Dein üblicher Bereich …". Ungenutzte `bodyDash`-Karten entfernen.
- `history.js` Karte "Körper": `metricChart` statt `curveChart` (56 Tage, ohne Zeitraum-Schalter).
- [ ] Ein Hilfstest für Text der Auswahlzeile (`pickText(dateKey, value, format)` in `vitals-chart.js`) zuerst; `npm test` grün; Commit `feat: Detailfenster der Körperwerte mit Zeitraum und Wert beim Antippen`.

### Task 4: Kacheln
- `today-blocks.js`: jede Kachel bekommt unter dem Wert einen Mini-Verlauf der letzten 7 Tage (Säulen oder Punkte je Art, Schlaf wie bisher mit Phasenleiste) und die Zeile "Ø 7 Tage 61 bpm" aus `weekMean(vitals, value, dateKey)` (in `vitals-chart.js`, Mittel der 7 Tage vor heute, `null` unter 3 Werten → Zeile fehlt).
- [ ] Test für `weekMean` zuerst; `npm test` grün; `sw.js` ASSETS/CACHE; Commit `feat: Kacheln der Körperwerte mit Verlauf der letzten 7 Tage`.

### Abschluss
Browserprüfung in Handygröße mit 40 Testtagen (mit Lücken): Kacheln, Detail Schlaf/Herz/Bewegung, 7/30/90, Antippen; Verlauf-Karte. Danach abschließende Prüfung durch einen frischen Prüfer.
