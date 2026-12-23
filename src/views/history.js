import { el, mount } from '../dom.js';
import { dayTotals, localDateKey } from '../logic.js';
import { addDays, weekSummary } from '../overview.js';
import { yearGrid } from '../calendar.js';
import { shiftWeek, weekReview, weekTitle } from '../week.js';
import { trackingDays, streak } from '../pet.js';
import { mealsForDate, getSettings, listMeals, listDayStatuses, setDayStatus, listWorkouts, listExercises, listWeights, listVitals } from '../db.js';
import { avgSteps, fitbitTrainingDays } from '../vitals.js';
import { bodyLine, bodyCharts, accentFor } from './body-card.js';
import { typicalRange } from '../vitals-view.js';
import { enabledMetrics } from '../health-metrics.js';
import { insightsCard } from './insights-card.js';
import { MUSCLES, personalRecords, muscleDistribution, weeklySetSeries, progressCurve, daysSinceMuscle } from '../training.js';
import { curveBlock, miniLine } from './curve-chart.js';
import { metricChart } from './metric-chart.js';
import { daySeries, rollingMean, CHART_KIND } from '../vitals-chart.js';
import { openWorkout } from './workout.js';
import { showView } from '../nav.js';
import { setViewedDateKey, dayLabel, dayHeading } from '../state.js';
import { weekStrip } from './week-strip.js';
import { tr, trExercise, trTitle, decimal, dayMonth, percent, LOCALE, numberText } from '../i18n.js';

const BAR_AREA = 80; // px Höhe für Balken in der Wochenansicht

let selected = null; // im Verlauf gewählter Tag; null = heute
let curveExercise = null; // gewählte Übung im Kraft-Diagramm
let bodyMetric = null; // gewählte Kurve in der Karte "Körper"
let tab = 'tag'; // gewählter Reiter im Verlauf

const TABS = [['tag', tr('Tag')], ['woche', tr('Woche')], ['training', 'Training'], ['koerper', tr('Körper')]];
function tabBar() {
  return el('div', { class: 'tabs', role: 'tablist' }, ...TABS.map(([id, label]) => el('button', {
    type: 'button', role: 'tab', class: id === tab ? 'on' : '', 'aria-selected': id === tab ? 'true' : 'false',
    onClick: () => { tab = id; renderHistory(); window.scrollTo({ top: 0 }); },
  }, label)));
}

// Springt zu einem Tag auf "Heute".
function openDay(dateKey) {
  setViewedDateKey(dateKey);
  showView('today');
  window.scrollTo({ top: 0 });
}

export async function renderHistory() {
  const root = document.getElementById('view-history');
  const todayKey = localDateKey(new Date());
  const weekKeys = Array.from({ length: 7 }, (_, i) => addDays(todayKey, i - 6));
  const [settings, weekMeals, everyMeal, dayStatuses, workouts, exercises, weights, vitals] = await Promise.all([
    getSettings(),
    Promise.all(weekKeys.map((k) => mealsForDate(k))),
    listMeals(),
    listDayStatuses(),
    listWorkouts(),
    listExercises(),
    listWeights(),
    listVitals(),
  ]);
  const days = weekKeys.map((k, i) => ({ dateKey: k, kcal: dayTotals(weekMeals[i]).kcal, meals: weekMeals[i].length }));
  const counts = {};
  for (const m of everyMeal) counts[m.dateKey] = (counts[m.dateKey] ?? 0) + 1;
  const statuses = Object.fromEntries(dayStatuses.map((d) => [d.dateKey, d.status]));
  const sickDays = dayStatuses.filter((d) => d.status === 'sick').map((d) => d.dateKey);
  const day = selected && selected <= todayKey ? selected : todayKey;
  const dayMeals = everyMeal.filter((m) => m.dateKey === day);
  const trackedDays = trackingDays(everyMeal);

  const pick = (key) => { selected = key; renderHistory(); };
  const shift = (n) => { const next = shiftWeek(day, n); pick(next > todayKey ? todayKey : next); };

  // Vier Reiter statt einer langen Seite: Tag, Woche, Training, Körper.
  const content = {
    tag: () => [
      weekStrip({ selected: day, todayKey, counts, statuses, onSelect: pick, onShift: shift }),
      dayCard({ day, meals: dayMeals, status: statuses[day] ?? null, workouts: workouts.filter((w) => w.dateKey === day), vitals: vitals.find((v) => v.dateKey === day), enabled: enabledMetrics(settings) }),
      reviewCard(weekReview({ dateKey: day, meals: everyMeal, workouts, weights, extraTrainingDays: fitbitTrainingDays(vitals, workouts) }), day, vitals)],
    woche: () => [
      el('h2', {}, tr('Letzte 7 Tage')),
      weekCard(days, settings.calorieGoal, day),
      yearCard({ counts, statuses, todayKey, stk: streak(trackedDays, todayKey, sickDays), total: trackedDays.length })],
    training: () => progressCards({ workouts, exercises, weights, todayKey }),
    koerper: () => [
      bodyChartCard(vitals, todayKey, enabledMetrics(settings)) ?? el('div', { class: 'card muted' }, tr('Noch keine Körperwerte. Verbinde Health Connect in den Einstellungen.')),
      insightsCard(settings, { meals: everyMeal, vitals, workouts, days: dayStatuses, todayKey }, renderHistory)],
  }[tab]();
  mount(root,
    el('h1', {}, tr('Verlauf')),
    tabBar(),
    ...content);
  const heat = root.querySelector('.heat-scroll');
  if (heat) heat.scrollLeft = heat.scrollWidth; // neueste Wochen rechts sichtbar
}

function dayCard({ day, meals, status, workouts, vitals, enabled }) {
  const body = bodyLine(vitals, enabled, 3);
  const kcal = dayTotals(meals).kcal;
  const toggle = (value, label) => el('button', {
    type: 'button', class: `chipbtn${status === value ? ' on' : ''}`, 'aria-pressed': status === value ? 'true' : 'false',
    onClick: async () => { await setDayStatus(day, status === value ? null : value); renderHistory(); },
  }, label);
  return el('div', { class: 'card' },
    el('div', { class: 'row' },
      el('div', {},
        el('b', {}, dayHeading(day)),
        el('div', { class: 'muted' }, meals.length ? `${meals.length === 1 ? tr('1 Eintrag') : tr`${meals.length} Einträge`} · ${kcal} kcal` : tr('Keine Einträge'))),
      el('button', { class: 'small ghost', onClick: () => openDay(day) }, tr('Ansehen'))),
    body ? el('div', { class: 'muted', style: 'margin-top:8px' }, body) : null,
    workouts.length ? el('div', { style: 'margin-top:10px' }, ...workouts.map((w) => el('div', {}, el('b', {}, trTitle(w.title)), el('span', { class: 'muted' }, `${w.durationMin ? ` · ${w.durationMin} min` : ''} · ${w.sets.length} ${w.sets.length === 1 ? tr('Satz') : tr('Sätze')}`)))) : null,
    el('div', { class: 'quick', style: 'margin-top:12px' }, toggle('rest', tr('Ruhetag')), toggle('sick', tr('Krank'))),
    el('button', { class: 'btn', style: 'width:100%;margin-top:8px', onClick: () => openWorkout({ dateKey: day }) }, tr('Training nachtragen')),
    el('div', { class: 'muted', style: 'margin-top:8px' }, tr('Ein Krankheitstag unterbricht deine Serie nicht. Ruhetage betreffen nur das Training.')));
}

// Heatmap: welche Tage hast du eingetragen? Die Farbe zeigt nur die Anzahl der Einträge, nicht Kalorien.
function yearCard({ counts, statuses, todayKey, stk, total }) {
  const g = yearGrid({ counts, statuses, todayKey });
  const cell = (c) => el('i', {
    class: `hcell lv${c.level}${c.status ? ` ${c.status}` : ''}${c.isFuture ? ' future' : ''}${c.isToday ? ' today' : ''}`,
  });
  const stat = (n, label) => el('div', {}, el('div', { class: 'num' }, String(n)), el('div', { class: 'muted' }, label));
  return el('div', { class: 'card' },
    el('h2', { style: 'margin:0 0 10px' }, tr('Dein Jahr')),
    el('div', { class: 'week-stats' }, stat(stk.current, stk.current === 1 ? tr('Tag in Folge') : tr('Tage in Folge')), stat(stk.best, tr('Rekord')), stat(total, tr('Tage insgesamt'))),
    el('div', { class: 'heat-scroll', role: 'img', 'aria-label': tr`Jahresübersicht: ${g.tracked} Tage mit Einträgen` },
      el('div', { class: 'heat' }, ...g.weeks.map((w) => el('div', { class: 'hweek' }, ...w.map(cell))))),
    el('div', { class: 'legend' },
      el('span', {}, tr('Je kräftiger die Farbe, desto mehr Einträge.')),
      el('span', {}, tr('● krank')), el('span', {}, tr('✓ Ruhetag'))));
}

function weekCard(days, goal, selectedDay) {
  const s = weekSummary(days, goal);
  const maxVal = Math.max(goal || 0, ...days.map((d) => d.kcal), 1);
  const bars = el('div', { class: 'bars' },
    goal ? el('div', { class: 'goalline', style: `bottom:${22 + (goal / maxVal) * BAR_AREA}px` }) : null,
    ...days.map((d) => {
      const [y, m, dd] = d.dateKey.split('-').map(Number);
      const wd = new Date(y, m - 1, dd).toLocaleDateString(LOCALE, { weekday: 'short' }).replace('.', '');
      const cls = [d.meals ? 'has' : '', goal && d.kcal > goal ? 'over' : '', d.dateKey === selectedDay ? 'sel' : ''].join(' ').trim();
      return el('button', { class: cls, 'aria-label': `${dayLabel(d.dateKey)}: ${d.kcal} kcal`, onClick: () => openDay(d.dateKey) },
        el('i', { style: `height:${Math.max(4, (d.kcal / maxVal) * BAR_AREA)}px` }), wd);
    }));
  return el('div', { class: 'card' },
    el('div', { class: 'week-stats' },
      el('div', {}, el('div', { class: 'num' }, s.avgKcal == null ? '–' : String(s.avgKcal)), el('div', { class: 'lbl' }, tr('Ø kcal pro Tag'))),
      goal ? el('div', {}, el('div', { class: 'num' }, `${s.daysInGoal}/${s.loggedDays}`), el('div', { class: 'lbl' }, tr('Tage im Ziel'))) : null),
    bars,
    el('div', { class: 'legend' },
      el('span', {}, tr('Der Schnitt zählt nur Tage mit Einträgen.')),
      goal ? el('span', {}, tr('- - Ziel')) : null));
}

// ---------- Fortschritt ----------
const de1 = (n) => decimal(Math.round(n * 10) / 10);
const invite = (text) => el('div', { class: 'muted' }, text);

// Wochenrückblick: nur Zahlen, kein Soll und Ist, keine Farbe für gut oder schlecht.
function reviewCard(r, day, vitals = []) {
  const steps = avgSteps(vitals, r.days);
  const first = r.weights[0];
  const last = r.weights.at(-1);
  return el('div', { class: 'card' },
    el('b', {}, weekTitle(day)),
    el('div', { style: 'margin-top:8px' }, r.loggedDays ? tr`${r.loggedDays === 1 ? tr('1 Tag') : tr`${r.loggedDays} Tage`} eingetragen` : tr('Kein Tag eingetragen')),
    el('div', {}, r.trainingDays ? `${r.trainingDays === 1 ? tr('1 Trainingstag') : tr`${r.trainingDays} Trainingstage`}, ${r.sets === 1 ? tr('1 Satz') : tr`${r.sets} Sätze`}` : tr('Kein Training')),
    first
      ? el('div', { class: 'row', style: 'margin-top:2px' },
          el('span', {}, r.weights.length > 1 ? tr`Gewicht ${de1(first.kg)} → ${de1(last.kg)} kg` : tr`Gewicht ${de1(first.kg)} kg`),
          r.weights.length > 1 ? miniLine(r.weights.map((w) => w.kg)) : null)
      : el('div', { class: 'muted' }, tr('Kein Gewicht in dieser Woche')),
    steps != null ? el('div', {}, tr`Ø ${numberText(steps)} Schritte am Tag`) : null);
}

// Diagramm der letzten 8 Wochen: Mengen und Schlaf (hier schon in Stunden) als Säulen, Herzwerte als Punkte mit 7-Tage-Mittel.
function bodyHistoryChart(vitals, todayKey, metric) {
  const base = metric.id.split(':')[0];
  const kind = base === 'sleep' ? 'bars' : CHART_KIND[base] ?? 'dots';
  const series = daySeries(vitals, metric.value, todayKey, 56);
  const range = kind === 'dots' ? typicalRange(vitals, metric.value, todayKey) : null;
  const num = (v) => decimal(Math.round(v * 10) / 10);
  return metricChart({ series, kind, accent: accentFor(metric.id), format: num, unit: base === 'sleep' ? tr('Stunden') : '', mean: kind === 'dots' ? rollingMean(series) : null, range, label: tr`Verlauf ${metric.label}` });
}

// Werte aus Health Connect über die letzten 8 Wochen. Nur der Verlauf, keine Bewertung. Ohne Werte keine Karte.
function bodyChartCard(vitals, todayKey, enabled) {
  const from = addDays(todayKey, -55);
  const recent = vitals.filter((v) => v.dateKey >= from && v.dateKey <= todayKey);
  const available = bodyCharts(enabled).filter((m) => recent.some((v) => Number.isFinite(m.value(v))));
  if (!available.length) return null;
  const metric = available.find((m) => m.id === bodyMetric) ?? available[0];
  return el('div', { class: 'card' },
    el('b', {}, tr('Körper')),
    el('div', { class: 'chips', style: 'margin:8px -16px 8px' }, ...available.map((m) => el('button', {
      class: m.id === metric.id ? 'on' : '', 'aria-pressed': m.id === metric.id ? 'true' : 'false',
      ...(m.id === metric.id ? { style: `border-color:${accentFor(m.id)};box-shadow:inset 0 0 0 1px ${accentFor(m.id)}` } : {}),
      onClick: () => { bodyMetric = m.id; renderHistory(); },
    }, el('b', {}, m.label)))),
    bodyHistoryChart(vitals, todayKey, metric),
    el('div', { class: 'muted' }, tr`${metric.caption} Aus Health Connect.${CHART_KIND[metric.id.split(':')[0]] === 'dots' ? tr(' Linie: Ø 7 Tage. Graue Spanne: dein üblicher Bereich der letzten 30 Tage.') : ''}`));
}

function progressCards({ workouts, exercises, weights, todayKey }) {
  const last = weights.at(-1);
  const records = personalRecords(workouts, exercises).slice(0, 3);
  const dist = muscleDistribution(workouts, exercises, todayKey);
  const since = MUSCLES.map((m) => [m, daysSinceMuscle(workouts, exercises, m, todayKey)]).filter(([, d]) => d != null).sort((a, b) => b[1] - a[1])[0];
  const series = weeklySetSeries(workouts, todayKey);
  const withCurve = exercises.map((e) => ({ e, curve: progressCurve(workouts, e.id) })).filter((x) => x.curve.points.length).sort((a, b) => b.curve.points.length - a.curve.points.length);
  const chosen = withCurve.find((x) => x.e.id === curveExercise) ?? withCurve[0] ?? null;

  return [
    el('div', { class: 'card' },
      el('div', { class: 'row' },
        el('div', {}, el('b', {}, tr('Gewicht')),
          last ? el('div', { class: 'muted' }, tr`${de1(last.kg)} kg am ${new Date(last.date + 'T00:00:00').toLocaleDateString(LOCALE, { day: 'numeric', month: 'short' })}`) : invite(tr('Noch kein Gewicht. Trag dein erstes ein.'))),
        el('button', { class: 'small ghost', onClick: () => showView('weight') }, tr('Eintragen')))),
    el('div', { class: 'card' },
      el('b', {}, tr('Rekorde')),
      records.length
        ? el('div', { style: 'margin-top:8px' }, ...records.map((r) => el('div', { class: 'row', style: 'margin-bottom:6px' },
            el('span', {}, trExercise(r.name), el('span', { class: 'muted' }, ` · ${r.bestKg > 0 ? de1(r.bestKg) : tr('KG')} × ${r.bestReps}`)),
            el('span', { class: 'mk' }, `≈ ${de1(r.best1RM)}`, el('small', {}, 'kg')))))
        : invite(tr('Noch keine Rekorde. Dein erstes Training legt die Basis.'))),
    el('div', { class: 'card' },
      el('b', {}, tr('Muskelverteilung (30 Tage)')),
      dist.length
        ? el('div', { style: 'margin-top:8px' }, ...dist.map((d) => el('div', { class: 'mdist' },
            el('span', {}, trTitle(d.muscle)), el('div', { class: 'mbar' }, el('i', { style: `width:${d.percent}%` })), el('b', {}, percent(d.percent)))),
            since ? el('div', { class: 'muted', style: 'margin-top:6px' }, tr`${trTitle(since[0])} zuletzt ${since[1] === 0 ? tr('heute') : since[1] === 1 ? tr('vor 1 Tag') : tr`vor ${since[1]} Tagen`}`) : null)
        : invite(tr('Sobald du trainierst, siehst du hier, welche Muskeln du bearbeitet hast.'))),
    el('div', { class: 'card' },
      el('b', {}, tr('Sätze pro Woche')),
      series.some((s) => s.sets) ? weeklyBars(series) : invite(tr('Hier erscheinen deine Sätze der letzten 8 Wochen.'))),
    el('div', { class: 'card' },
      el('b', {}, tr('Verlauf pro Übung')),
      chosen
        ? el('div', {},
            el('div', { class: 'chips', style: 'margin:8px -16px 8px' }, ...withCurve.map((x) => el('button', {
              class: x.e.id === chosen.e.id ? 'on' : '', 'aria-pressed': x.e.id === chosen.e.id ? 'true' : 'false', onClick: () => { curveExercise = x.e.id; renderHistory(); },
            }, el('b', {}, trExercise(x.e.name))))),
            curveBlock(chosen.curve))
        : invite(tr('Nach deinen ersten Sätzen siehst du hier die Entwicklung je Übung.'))),
  ];
}

function weeklyBars(series) {
  const max = Math.max(...series.map((s) => s.sets), 1);
  return el('div', { class: 'sbars' }, ...series.map((s) => {
    return el('div', { class: 'sbar', 'aria-label': tr`Woche ab ${dayMonth(s.weekStart)}: ${s.sets} Sätze` },
      el('span', {}, String(s.sets)), el('i', { style: `height:${Math.max(3, (s.sets / max) * 70)}px` }), el('small', {}, dayMonth(s.weekStart)));
  }));
}
