import { axisTicks } from '../vitals-chart.js';
import { tr, decimal, dayMonth, LOCALE, numberText } from '../i18n.js';

// Diagramme der Körperwerte: Säulen (Mengen), Punkte mit 7-Tage-Mittel (Herzwerte), gestapelte Säulen (Schlaf).
// Lücken bleiben leer, Linien brechen dort ab. Nur der Verlauf, keine Farbe sagt "gut" oder "schlecht".

const NS = 'http://www.w3.org/2000/svg';
const sv = (tag, attrs = {}, text = null) => {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null) n.setAttribute(k, v);
  if (text != null) n.textContent = text;
  return n;
};
const has = (v) => Number.isFinite(v);
const r1 = (n) => Math.round(n * 10) / 10;

function dayLabel(dateKey, short) {
  if (!short) return dayMonth(dateKey);
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, m - 1, d, 12).toLocaleDateString(LOCALE, { weekday: 'short' }).replace('.', '').slice(0, 2);
}

// Schlaf rechnet das Diagramm in Stunden (Achse "6 h"), alles andere in der Einheit des Werts.
const toUnit = (kind) => (kind === 'sleep' ? (v) => v / 60 : (v) => v);

// series: [{dateKey, value, stack?}] aus daySeries, Schlaf mit stack = [{key, min}].
// format(v): Text für Achse und Auswahl (in der Einheit des Werts, Schlaf in Minuten).
// mean: 7-Tage-Mittel je Tag (nur "dots"), median: Linie für den üblichen Wert (nur "sleep"), range: graue Spanne (nur "dots").
// onPick(index): ein Tag wurde angetippt. selected: vorgewählter Tag.
export function metricChart({ series, kind, accent, format, unit = '', max = null, axisFormat = null, mean = null, median = null, range = null, selected = null, onPick = null, label = tr('Verlauf') }) {
  const W = 340;
  const H = 172;
  const pad = { l: 40, r: 6, t: 20, b: 22 };
  const pw = W - pad.l - pad.r;
  const ph = H - pad.t - pad.b;
  const n = series.length;
  const u = toUnit(kind);
  const values = series.map((p) => (has(p.value) ? u(p.value) : null));
  const present = values.filter(has);
  const extra = [...(mean ?? []).filter(has).map(u), ...(range ? [u(range.lo), u(range.hi)] : []), ...(has(median) ? [u(median)] : [])];
  const all = [...present, ...extra];
  let lo = kind === 'dots' && all.length ? Math.min(...all) : 0;
  let hi = all.length ? Math.max(...all) : 1;
  // Punkte: mindestens 12 % des Werts als Spanne und etwas Rand, damit kleine Schwankungen nicht wie Sprünge wirken.
  if (kind === 'dots' && all.length) {
    const grow = Math.max(0, Math.abs((lo + hi) / 2) * 0.12 - (hi - lo)) / 2 + (hi - lo) * 0.08;
    lo = Math.max(0, lo - grow);
    hi += grow;
  }
  const ticks = axisTicks(lo, hi, 3, max);
  const t0 = ticks[0];
  const t1 = ticks.at(-1);
  const slot = pw / n;
  const cx = (i) => pad.l + slot * (i + 0.5);
  const y = (v) => pad.t + (1 - (v - t0) / (t1 - t0)) * ph;
  // Links nur Zahlen, die Einheit steht einmal oben links.
  const tickText = axisFormat ?? ((v) => (v >= 1000 ? numberText(v) : decimal(r1(v))));
  const unitText = kind === 'sleep' ? tr('Stunden') : unit;

  const svg = sv('svg', { viewBox: `0 0 ${W} ${H}`, class: `mchart k-${kind}`, role: 'img', 'aria-label': label, style: `--accent:${accent}` });
  const selRect = sv('rect', { class: 'msel', y: pad.t, height: ph, width: slot, x: -100, rx: 4 });
  svg.append(selRect);
  if (unitText) svg.append(sv('text', { class: 'mtick', x: 0, y: 10 }, unitText));

  for (const t of ticks) {
    svg.append(sv('line', { class: 'mgrid', x1: pad.l, x2: W - pad.r, y1: y(t), y2: y(t) }),
      sv('text', { class: 'mtick', x: pad.l - 6, y: y(t) + 4, 'text-anchor': 'end' }, tickText(t)));
  }
  if (range && kind === 'dots') {
    svg.append(sv('rect', { class: 'mrange', x: pad.l, width: pw, y: y(u(range.hi)), height: Math.max(2, y(u(range.lo)) - y(u(range.hi))), rx: 3 }));
  }
  if (has(median) && kind === 'sleep') {
    svg.append(sv('line', { class: 'mmedian', x1: pad.l, x2: W - pad.r, y1: y(u(median)), y2: y(u(median)) }));
  }

  const bw = Math.min(18, slot * 0.64);
  values.forEach((v, i) => {
    if (!has(v)) {
      svg.append(sv('line', { class: 'mgap', x1: cx(i) - bw / 3, x2: cx(i) + bw / 3, y1: y(t0), y2: y(t0) }));
      return;
    }
    if (kind === 'dots') {
      svg.append(sv('circle', { class: `mdot${mean ? ' soft' : ''}`, cx: cx(i), cy: y(v), r: n > 40 ? 2.4 : 3.4 }));
      return;
    }
    const today = kind === 'bars' && i === n - 1 ? ' today' : '';
    const stack = kind === 'sleep' ? series[i].stack : null;
    if (stack) {
      let base = 0;
      const total = stack.reduce((s, p) => s + p.min, 0);
      for (const p of stack) {
        const h0 = (base / total) * v;
        const h1 = ((base + p.min) / total) * v;
        svg.append(sv('rect', { class: `mph s-${p.key}`, x: cx(i) - bw / 2, width: bw, y: y(h1), height: Math.max(0.5, y(h0) - y(h1)) }));
        base += p.min;
      }
    } else {
      svg.append(sv('rect', { class: `mcol${today}`, x: cx(i) - bw / 2, width: bw, y: y(v), height: Math.max(2, y(t0) - y(v)), rx: Math.min(4, bw / 3) }));
    }
  });

  if (mean && kind === 'dots') {
    let d = '';
    let open = false;
    mean.forEach((m, i) => {
      if (!has(m)) { open = false; return; }
      d += `${open ? 'L' : 'M'}${r1(cx(i))},${r1(y(u(m)))}`;
      open = true;
    });
    if (d) svg.append(sv('path', { class: 'mmean', d }));
  }

  // Beschriftung unten: 7 Tage mit Wochentag, sonst etwa fünf Daten, das letzte immer.
  const short = n <= 7;
  const every = short ? 1 : Math.ceil(n / 5);
  series.forEach((p, i) => {
    if ((n - 1 - i) % every) return;
    // Das letzte Datum endet bündig rechts, damit es nicht abgeschnitten wird.
    const end = !short && i === n - 1;
    svg.append(sv('text', { class: 'mtick', x: end ? W - pad.r : cx(i), y: H - 6, 'text-anchor': end ? 'end' : 'middle' }, dayLabel(p.dateKey, short)));
  });

  // Unsichtbare Trefferflächen je Tag.
  const pick = (i) => {
    selRect.setAttribute('x', cx(i) - slot / 2);
    onPick?.(i);
  };
  series.forEach((_, i) => {
    const hit = sv('rect', { class: 'mhit', x: pad.l + slot * i, y: 0, width: slot, height: H });
    hit.addEventListener('click', () => pick(i));
    svg.append(hit);
  });
  if (selected != null && selected >= 0) selRect.setAttribute('x', cx(selected) - slot / 2);
  return svg;
}

// Kleiner Verlauf ohne Achsen für die Kacheln (letzte 7 Tage). Gleiche Arten wie oben, Schlaf ohne Phasen.
export function miniChart({ series, kind, accent }) {
  const W = 120;
  const H = 34;
  const n = series.length;
  const vals = series.map((p) => p.value);
  const present = vals.filter(has);
  const svg = sv('svg', { viewBox: `0 0 ${W} ${H}`, class: `mmini k-${kind}`, 'aria-hidden': 'true', style: `--accent:${accent}` });
  if (!present.length) return svg;
  const lo = kind === 'dots' ? Math.min(...present) : 0;
  const hi = Math.max(...present);
  const span = hi - lo || 1;
  const slot = W / n;
  const cx = (i) => slot * (i + 0.5);
  const y = (v) => (kind === 'dots' ? 4 + (1 - (v - lo) / span) * (H - 8) : H - 2 - ((v - lo) / span) * (H - 4));
  vals.forEach((v, i) => {
    if (!has(v)) {
      svg.append(sv('rect', { class: 'mgapmini', x: cx(i) - slot * 0.3, width: slot * 0.6, y: H - 2, height: 2, rx: 1 }));
      return;
    }
    if (kind === 'dots') svg.append(sv('circle', { class: 'mdot', cx: cx(i), cy: y(v), r: 2.6 }));
    else svg.append(sv('rect', { class: `mcol${i === n - 1 ? ' last' : ''}`, x: cx(i) - slot * 0.3, width: slot * 0.6, y: y(v), height: Math.max(2, H - 2 - y(v)), rx: 2 }));
  });
  return svg;
}
