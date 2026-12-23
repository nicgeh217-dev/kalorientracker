import { LANG, plainNumber } from './i18n.js';

// Tagesziele (kcal, Protein) als ganze Zahl. Leer = kein Ziel.
export function parseIntGoal(text, { min = 1, max = 9999 } = {}) {
  const typed = String(text ?? '').trim();
  const t = LANG === 'en' ? plainNumber(typed) : typed; // "2,000"
  if (t === '') return { ok: true, value: null };
  if (!/^\d+$/.test(t)) return { ok: false };
  const n = Number(t);
  return n >= min && n <= max ? { ok: true, value: n } : { ok: false };
}
