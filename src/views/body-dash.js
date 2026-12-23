import { el, openSheet, closeSheet } from '../dom.js';
import { formatSleep } from '../vitals.js';
import { typicalRange, phaseBar } from '../vitals-view.js';
import { daySeries, rollingMean, sleepStack, pickText, meanStat } from '../vitals-chart.js';
import { metricChart } from './metric-chart.js';
import { tr, percent, LOCALE } from '../i18n.js';

// Detailfenster der Körperwerte (Schlaf, Bewegung, Herz): Diagramm über 7, 30 oder 90 Tage, Wert beim Antippen,
// 7-Tage-Mittel und dein üblicher Bereich. Nur Zahlen, die graue Spanne sagt nie gut oder schlecht.

const fmt = (n, digits = 0) => n.toLocaleString(LOCALE, { minimumFractionDigits: digits, maximumFractionDigits: digits });
const has = (v) => Number.isFinite(v);
const burned = (d) => d.totalKcal ?? d.activeKcal;
const pos = (v) => (v > 0 ? v : undefined);

// Ein Wert: Name, Zahl je Tag (value), Anzeige (show), Art des Diagramms (kind), Einheit an der Achse (unit).
export const V = {
  sleep: { id: 'sleep', label: tr('Schlaf'), value: (d) => pos(d.sleepMin), show: formatSleep, kind: 'sleep', stacked: true },
  deep: { id: 'sleep', label: tr('Tiefschlaf'), value: (d) => pos(d.sleepDeep), show: formatSleep, kind: 'sleep' },
  rem: { id: 'sleep', label: 'REM', value: (d) => pos(d.sleepRem), show: formatSleep, kind: 'sleep' },
  steps: { id: 'steps', label: tr('Schritte'), value: (d) => d.steps, show: (v) => fmt(v), kind: 'bars', unit: tr('Schritte') },
  distance: { id: 'distance', label: tr('Strecke'), value: (d) => (has(d.distanceM) ? d.distanceM / 1000 : undefined), show: (v) => `${fmt(v, 1)} km`, kind: 'bars', unit: 'km' },
  floors: { id: 'floors', label: tr('Stockwerke'), value: (d) => d.floors, show: (v) => fmt(v), kind: 'bars', unit: tr('Stockwerke') },
  kcal: { id: 'kcal', label: tr('Verbrannt'), value: burned, show: (v) => `${fmt(v)} kcal`, kind: 'bars', unit: 'kcal' },
  restingHr: { id: 'restingHr', label: tr('Ruhepuls'), value: (d) => d.restingHr, show: (v) => `${fmt(v)} bpm`, kind: 'dots', unit: 'bpm' },
  hr: { id: 'hr', label: tr('Puls Ø'), value: (d) => d.hrAvg, show: (v) => `${fmt(v)} bpm`, kind: 'dots', unit: 'bpm' },
  hrv: { id: 'hrv', label: 'HRV', value: (d) => d.hrv, show: (v) => `${fmt(v)} ms`, kind: 'dots', unit: 'ms' },
  spo2: { id: 'spo2', label: tr('Sauerstoff'), value: (d) => d.spo2, show: (v) => percent(fmt(v)), kind: 'dots', unit: '%', max: 100 },
  respRate: { id: 'respRate', label: tr('Atmung'), value: (d) => d.respRate, show: (v) => `${fmt(v, 1)} /min`, kind: 'dots', unit: '/min' },
};

const GROUPS = {
  sleep: ['sleep', 'deep', 'rem'],
  move: ['steps', 'distance', 'floors', 'kcal'],
  heart: ['restingHr', 'hr', 'hrv', 'spo2', 'respRate'],
};
const TITLE = { sleep: tr('Schlaf'), move: tr('Bewegung'), heart: tr('Herz') };
const ACCENT = { sleep: 'var(--c-sleep)', move: 'var(--c-move)', heart: 'var(--c-heart)' };
const SPANS = [7, 30, 90];
let span = 30; // bleibt beim nächsten Öffnen gleich

function phaseBlock(day) {
  const bar = phaseBar(day);
  if (!bar) return null;
  return el('div', { style: 'margin:0 0 12px' },
    el('div', { class: 'phasebar', 'aria-hidden': 'true' }, ...bar.map((p) => el('i', { class: `ph-${p.key}`, style: `flex:${p.frac}` }))),
    el('div', { class: 'phaselegend' }, ...bar.map((p) => el('span', {}, el('i', { class: `ph-${p.key}` }), `${p.label} ${formatSleep(p.min)}`))));
}

// Detailfenster für eine Kachel: der Wert und die anderen seiner Gruppe zum Umschalten.
export function openMetricDetail({ metricId, day, vitals, dateKey }) {
  const group = Object.entries(GROUPS).find(([, ids]) => ids.some((k) => V[k].id === metricId || k === metricId));
  if (!group) return;
  const [name, keys] = group;
  const from = daySeries(vitals, () => 1, dateKey, 90)[0].dateKey;
  const recent = vitals.filter((d) => d.dateKey >= from && d.dateKey <= dateKey);
  const on = keys.filter((k) => recent.some((d) => has(V[k].value(d))));
  if (!on.length) return;
  const start = on.find((k) => V[k].id === metricId || k === metricId) ?? on[0];
  openDetail(name, [start, ...on.filter((k) => k !== start)], vitals, dateKey, name === 'sleep' ? phaseBlock(day) : null);
}

function openDetail(name, keys, vitals, dateKey, extra) {
  const accent = ACCENT[name];
  let current = keys[0];
  const body = el('div');
  const draw = () => {
    const v = V[current];
    const series = daySeries(vitals, v.value, dateKey, span);
    if (v.stacked) {
      const byDay = new Map(vitals.map((d) => [d.dateKey, d]));
      series.forEach((p) => { p.stack = sleepStack(byDay.get(p.dateKey)); });
    }
    const mean = v.kind === 'dots' ? rollingMean(series) : null;
    const range = typicalRange(vitals, v.value, dateKey);
    const last = series.map((p) => has(p.value)).lastIndexOf(true);
    const pick = el('div', { class: 'mpick', 'aria-live': 'polite' }, last >= 0 ? pickText(series[last].dateKey, series[last].value, v.show) : '');
    const avg = meanStat({ mean, vitals, value: v.value, dateKey });
    const legend = v.kind === 'dots'
      ? el('div', { class: 'mlegend', style: `--accent:${accent}` }, el('span', {}, el('i', { class: 'lmean' }), tr('Ø 7 Tage')), range ? el('span', {}, el('i', { class: 'lrange' }), tr('dein üblicher Bereich')) : null)
      : v.stacked && range ? el('div', { class: 'mlegend' }, el('span', {}, el('i', { class: 'lmedian' }), tr('dein üblicher Wert')),
        ...[['deep', tr('Tief')], ['rem', 'REM'], ['light', tr('Leicht')], ['awake', tr('Wach')]].map(([k, t]) => el('span', {}, el('i', { class: `ph-${k}` }), t))) : null;
    // replaceChildren schreibt null als Text "null": leere Teile vorher weglassen.
    body.replaceChildren(...[
      keys.length > 1 ? el('div', { class: 'chips', style: 'margin:8px -16px 8px' }, ...keys.map((k) => el('button', {
        class: k === current ? 'on' : '', 'aria-pressed': k === current ? 'true' : 'false', onClick: () => { current = k; draw(); },
      }, el('b', {}, V[k].label)))) : null,
      el('div', { class: 'seg', role: 'group', 'aria-label': tr('Zeitraum') }, ...SPANS.map((n) => el('button', {
        class: n === span ? 'on' : '', 'aria-pressed': n === span ? 'true' : 'false', onClick: () => { span = n; draw(); },
      }, tr`${n} Tage`))),
      pick,
      series.some((p) => has(p.value))
        ? metricChart({
          series, kind: v.kind, accent, format: v.show, unit: v.unit ?? '', max: v.max ?? null, mean, range: v.kind === 'dots' ? range : null,
          median: v.stacked ? range?.median : null, selected: last, label: tr`Verlauf ${v.label}`,
          onPick: (i) => { pick.textContent = pickText(series[i].dateKey, series[i].value, v.show); },
        })
        : el('div', { class: 'muted' }, tr('In diesem Zeitraum keine Werte.')),
      legend,
      el('div', { class: 'mstats' },
        avg ? el('span', {}, `${avg.label} `, el('b', {}, v.show(avg.value))) : null,
        range ? el('span', {}, tr('üblich '), el('b', {}, tr`${v.show(range.lo)} bis ${v.show(range.hi)}`)) : null),
      el('div', { class: 'muted', style: 'margin-top:8px' }, range ? tr`Üblich: mittlere Hälfte deiner Werte der letzten 30 Tage. Aus Health Connect.` : tr('Dein üblicher Bereich erscheint ab 7 Tagen mit Werten. Aus Health Connect.')),
    ].filter(Boolean));
  };
  draw();
  openSheet(el('h1', { style: `border-left:4px solid ${accent};padding-left:12px` }, TITLE[name]), extra, body,
    el('div', { class: 'actions' }, el('button', { class: 'primary wide', onClick: closeSheet }, tr('Schließen'))));
}
