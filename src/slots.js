import { tr } from './i18n.js';

export const SLOTS = [
  { id: 'breakfast', label: tr('Frühstück') },
  { id: 'lunch', label: tr('Mittagessen') },
  { id: 'dinner', label: tr('Abendessen') },
  { id: 'snack', label: 'Snacks' },
];

// Ortszeit: 5–10 Uhr Frühstück, 11–14 Mittag, 17–21 Abend, sonst Snack.
export function slotForTime(isoTimestamp) {
  const h = new Date(isoTimestamp).getHours();
  if (h >= 5 && h <= 10) return 'breakfast';
  if (h >= 11 && h <= 14) return 'lunch';
  if (h >= 17 && h <= 21) return 'dinner';
  return 'snack';
}

export function groupBySlot(meals) {
  const known = new Set(SLOTS.map((s) => s.id));
  const slotOf = (m) => (known.has(m.slot) ? m.slot : slotForTime(m.timestamp)); // unbekannter Wert (z. B. aus fremder Datei) fällt auf die Uhrzeit zurück
  return SLOTS.map(({ id, label }) => {
    const list = meals.filter((m) => slotOf(m) === id);
    return { slot: id, label, meals: list, kcal: Math.round(list.reduce((sum, m) => sum + (m.kcal ?? 0), 0)) };
  });
}
