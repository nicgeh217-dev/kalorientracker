import { addDays } from './overview.js';
import { tr, dayMonth, LOCALE } from './i18n.js';

// Rechnen für die Diagramme der Körperwerte: Tagesreihe mit Lücken, ruhiges 7-Tage-Mittel, runde Achsenwerte.
// Nur Zahlen zum Ansehen, keine Bewertung.

const has = (v) => Number.isFinite(v);

// Welche Art Diagramm zu welchem Wert passt: Mengen als Säulen, Herz- und Körperwerte als Punkte mit Mittel, Schlaf gestapelt.
export const CHART_KIND = {
  steps: 'bars', distance: 'bars', floors: 'bars', kcal: 'bars',
  sleep: 'sleep',
  restingHr: 'dots', hr: 'dots', hrv: 'dots', spo2: 'dots', respRate: 'dots', vo2max: 'dots', bodyFat: 'dots',
};

// Genau `days` Kalendertage bis einschließlich dateKey, älteste zuerst. Tage ohne Wert sind null.
export function daySeries(vitals, value, dateKey, days) {
  const byDay = new Map(vitals.map((d) => [d.dateKey, d]));
  return Array.from({ length: days }, (_, i) => {
    const k = addDays(dateKey, i - (days - 1));
    const d = byDay.get(k);
    const v = d ? value(d) : undefined;
    return { dateKey: k, value: has(v) ? v : null };
  });
}

// Mittel der vorhandenen Werte im Fenster (dieser und die vorigen Tage). null bei weniger als `min` Werten.
export function rollingMean(series, window = 7, min = 3) {
  return series.map((_, i) => {
    const vals = series.slice(Math.max(0, i - window + 1), i + 1).map((p) => p.value).filter(has);
    return vals.length >= min ? vals.reduce((s, v) => s + v, 0) / vals.length : null;
  });
}

// Runde Achsenwerte (1, 2, 5 mal Zehnerpotenz), die lo bis hi einschließen. Gleiche Werte bekommen eine kleine Spanne.
// max: Obergrenze, die die Achse nie überschreitet (Sauerstoff: 100 %).
export function axisTicks(lo, hi, count = 3, max = null) {
  if (lo === hi) {
    const pad = Math.max(Math.abs(hi) * 0.05, 1);
    lo = lo >= 0 ? Math.max(0, lo - pad) : lo - pad;
    hi += pad;
  }
  if (max != null && hi > max) {
    hi = max;
    lo = Math.min(lo, max - 1);
  }
  const raw = (hi - lo) / Math.max(1, count - 1);
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((m) => m * pow).find((s) => s >= raw);
  const start = Math.floor(lo / step) * step;
  const out = [];
  for (let v = start; v < hi + step * 0.999; v += step) out.push(Number(v.toFixed(10)));
  return max == null ? out : out.filter((v) => v <= max);
}

const PHASES = [['deep', 'sleepDeep'], ['rem', 'sleepRem'], ['light', 'sleepLight'], ['awake', 'sleepAwake']];

// Schlafphasen einer Nacht für die gestapelte Säule. null ohne Phasen.
export function sleepStack(day) {
  const parts = PHASES.map(([key, field]) => ({ key, min: day?.[field] })).filter((p) => p.min > 0);
  return parts.length ? parts : null;
}

// Zeile über dem Diagramm für den angetippten Tag, z. B. "Di, 8.12.: 61 bpm".
export function pickText(dateKey, value, format) {
  const [y, m, d] = dateKey.split('-').map(Number);
  const wd = new Date(y, m - 1, d, 12).toLocaleDateString(LOCALE, { weekday: 'short' }).replace('.', '');
  return `${wd}, ${dayMonth(dateKey)}: ${has(value) ? format(value) : tr('kein Wert')}`;
}

// Mittel der 7 Tage vor dateKey (ohne den Tag selbst). null bei weniger als 3 Werten.
export function weekMean(vitals, value, dateKey) {
  const vals = daySeries(vitals, value, addDays(dateKey, -1), 7).map((p) => p.value).filter(has);
  return vals.length >= 3 ? vals.reduce((s, v) => s + v, 0) / vals.length : null;
}

// Zahl "Ø 7 Tage" im Detailfenster. Mit Linie (Punkte): ihr letzter Wert, damit Linie und Zahl übereinstimmen.
// Ohne Linie: die 7 Tage vor dateKey, so benannt. null ohne genug Werte.
export function meanStat({ mean, vitals, value, dateKey }) {
  const last = (mean ?? []).filter(has).at(-1);
  if (last != null) return { value: last, label: tr('Ø 7 Tage') };
  const prev = weekMean(vitals, value, dateKey);
  return prev == null ? null : { value: prev, label: tr('Ø vorige 7 Tage') };
}
