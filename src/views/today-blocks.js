import { el, openSheet, closeSheet } from '../dom.js';
import { NUTRIENTS, ringProgress } from '../nutrients.js';
import { METRICS } from '../health-metrics.js';
import { nutrientTile } from './nutrient-rings.js';
import { openMetricDetail, V } from './body-dash.js';
import { miniChart } from './metric-chart.js';
import { daySeries, weekMean, CHART_KIND } from '../vitals-chart.js';
import { phaseBar } from '../vitals-view.js';
import { lastDays, nightSeries } from '../week-kcal.js';
import { tr, decimal, LOCALE } from '../i18n.js';

// Bausteine für "Heute" in der Android-App (ruhiges Layout): drei Makro-Balken statt fünf Ringe, Körperwerte als Kacheln.

const de = (n) => decimal(Math.round(n * 10) / 10);
const MACROS = ['protein', 'carbs', 'fat'];

// Drei dünne Balken: Protein, Kohlenhydrate, Fett. Antippen öffnet alle Nährstoffe.
export function macroBars({ nutrientValue, targets, onOpen }) {
  return el('button', { type: 'button', class: 'macros2', 'aria-label': tr('Alle Nährstoffe ansehen'), onClick: onOpen },
    ...MACROS.map((id) => {
      const n = NUTRIENTS.find((x) => x.id === id);
      const value = nutrientValue(id) ?? 0;
      const target = targets?.[id] ?? null;
      const pct = Math.round(Math.min(1, ringProgress(value, target)) * 100);
      return el('div', { class: 'macro2', 'data-id': id, style: `--nc:${n.color}` },
        el('div', { class: 'm2label' }, n.short ?? n.label),
        el('div', { class: 'm2value' }, el('span', { class: 'm2n' }, de(value)), `${target ? ` / ${de(target)}` : ''} g`),
        el('div', { class: 'm2bar', 'aria-hidden': 'true' }, el('i', { style: `width:${pct}%` })));
    }),
    el('span', { class: 'm2chev', 'aria-hidden': 'true' }, '›'));
}

// Alle fünf Nährstoffe in einem Fenster (die Ringe, die früher auf Heute standen).
export function openNutrientSheet({ nutrientValue, targets }) {
  openSheet(
    el('h1', {}, tr('Nährstoffe')),
    el('div', { class: 'card' }, el('div', { class: 'ntiles', style: 'margin:0;padding:0;border:0;background:none' },
      ...NUTRIENTS.map((n) => nutrientTile({ nutrient: n, value: nutrientValue(n.id), target: targets?.[n.id] ?? null })))),
    el('div', { class: 'actions' }, el('button', { class: 'primary wide', onClick: closeSheet }, tr('Schließen'))));
}

// Reihenfolge der Kacheln: Schlaf und Schritte zuerst, dann Herz, dann der Rest. Nur Werte mit Daten, höchstens vier.
const TILE_ORDER = ['sleep', 'steps', 'restingHr', 'hrv', 'kcal', 'hr', 'spo2', 'distance', 'floors', 'respRate'];
const GROUP_COLOR = { sleep: 'var(--c-sleep)', steps: 'var(--c-move)', kcal: 'var(--c-move)', distance: 'var(--c-move)', floors: 'var(--c-move)', restingHr: 'var(--c-heart)', hrv: 'var(--c-heart)', hr: 'var(--c-heart)', spo2: 'var(--c-heart)', respRate: 'var(--c-heart)' };
const ICON = {
  sleep: 'M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z',
  steps: 'M8 4c2 0 3 2 3 4s-1 3-3 3-3-1-3-3 1-4 3-4zM16 10c2 0 3 2 3 4s-1 4-3 4-3-1-3-3 1-5 3-5z',
  heart: 'M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z',
  bolt: 'M13 3L5 14h6l-1 7 8-11h-6z',
};
const ICON_OF = { sleep: 'sleep', steps: 'steps', distance: 'steps', floors: 'steps', kcal: 'bolt' };

function icon(id) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS(ns, 'path');
  p.setAttribute('d', ICON[ICON_OF[id] ?? 'heart']);
  svg.append(p);
  return svg;
}

// Schmale Säulen, jede im Verhältnis zur höchsten. Nur Höhe, keine Farbe für gut oder schlecht.
function miniBars(values, labels = []) {
  const max = Math.max(...values, 1);
  return el('div', { class: 'minibars', 'aria-hidden': 'true' }, ...values.map((v, i) =>
    el('div', { class: 'mb' }, el('i', { class: v > 0 ? 'on' : '', style: `height:${v > 0 ? Math.max(6, Math.round((v / max) * 100)) : 6}%` }), labels[i] ? el('span', {}, labels[i]) : null)));
}

// Letzte 7 Tage als Säulen mit Durchschnitt. Ein Tipp öffnet den Verlauf.
export function weekBars({ meals, dateKey, onOpen }) {
  const days = lastDays(meals, dateKey);
  const wd = (k) => new Date(`${k}T12:00:00`).toLocaleDateString(LOCALE, { weekday: 'short' }).replace('.', '').slice(0, 2);
  return el('button', { type: 'button', class: 'card weekbars', 'aria-label': tr('Verlauf öffnen'), onClick: onOpen },
    el('div', { class: 'wtop' },
      el('div', {}, el('div', { class: 'bvalue' }, days.avg == null ? '–' : String(days.avg), el('small', {}, 'kcal')), el('div', { class: 'wlabel' }, tr('Ø pro Tag mit Einträgen'))),
      el('span', { class: 'bchev', 'aria-hidden': 'true' }, '›')),
    miniBars(days.map((d) => d.kcal), days.map((d) => wd(d.dateKey))));
}

// Schlaf-Kachel: Phasenleiste der Nacht und die letzten sieben Nächte.
function sleepExtra(day, vitals, dateKey) {
  const phases = phaseBar(day);
  return el('div', { class: 'sleepextra' },
    phases ? el('div', { class: 'phasebar', 'aria-hidden': 'true' }, ...phases.map((p) => el('i', { class: `ph-${p.key}`, style: `flex:${p.frac}` }))) : null,
    miniBars(nightSeries(vitals, dateKey)));
}

export function bodyTiles({ day, vitals, enabled, dateKey }) {
  if (!day) return null;
  const tiles = TILE_ORDER
    .filter((id) => enabled.includes(id))
    .map((id) => ({ id, t: METRICS.find((m) => m.id === id)?.tile(day) }))
    .filter((x) => x.t)
    .slice(0, 4);
  if (!tiles.length) return null;
  return el('div', { class: 'bodytiles' }, ...tiles.map(({ id, t }) => el('button', {
    type: 'button', class: 'bodytile', style: `--accent:${GROUP_COLOR[id]}`, 'aria-label': tr`${t.label} öffnen`,
    onClick: () => openMetricDetail({ metricId: id, day, vitals, dateKey }),
  },
    el('div', { class: 'btop' }, el('span', { class: 'bicon' }, icon(id)), el('span', { class: 'blabel' }, t.label), el('span', { class: 'bchev', 'aria-hidden': 'true' }, '›')),
    el('div', { class: 'bvalue' }, t.value, t.unit ? el('small', {}, t.unit) : null),
    id === 'sleep' ? sleepExtra(day, vitals, dateKey) : miniChart({ series: daySeries(vitals, V[id].value, dateKey, 7), kind: CHART_KIND[id], accent: GROUP_COLOR[id] }),
    meanLine(id, vitals, dateKey))));
}

// "Ø vorige 7 Tage 61 bpm": Mittel der sieben Tage vor heute (heute ist noch nicht vorbei). Fehlt unter drei Werten.
function meanLine(id, vitals, dateKey) {
  const v = V[id];
  const avg = v ? weekMean(vitals, v.value, dateKey) : null;
  return avg == null ? null : el('div', { class: 'bmean' }, tr`Ø vorige 7 Tage ${v.show(avg)}`);
}
