import { tr } from './i18n.js';

// Brücke zum Android-Kalender (Gegenstück: android/.../KalenderPlugin.java). Nur lesen.
// Wirft nie: Ohne Recht, im Browser oder bei Fehlern gibt es leere Antworten, events() dann null (nicht gelesen).
const PLUGIN = 'Kalender';

export function calendarClient({ cap = globalThis.Capacitor } = {}) {
  const native = Boolean(cap?.isNativePlatform?.());
  const call = (method, options) => cap.nativePromise(PLUGIN, method, options);
  return {
    available: () => native,
    async permission() {
      if (!native) return 'denied';
      try { return (await call('checkPermissions'))?.calendar ?? 'prompt'; } catch { return 'prompt'; }
    },
    async requestPermission() {
      if (!native) return 'denied';
      try { return (await call('requestPermissions', { permissions: ['calendar'] }))?.calendar ?? 'denied'; } catch { return 'denied'; }
    },
    async calendars() {
      if (!native) return [];
      try {
        return ((await call('listCalendars'))?.calendars ?? []).map((c) => ({ id: String(c.id), name: c.name ?? '', account: c.account ?? '', color: c.color ?? null }));
      } catch { return []; }
    },
    async events(from, to) {
      if (!native) return null;
      try {
        return ((await call('listEvents', { from, to }))?.events ?? []).map((e) => ({
          id: String(e.id), title: e.title || tr('(ohne Titel)'), begin: Number(e.begin), end: Number(e.end), allDay: Boolean(e.allDay), calendarId: String(e.calendarId),
        }));
      } catch { return null; }
    },
  };
}
