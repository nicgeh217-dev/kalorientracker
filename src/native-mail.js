// Brücke zu den Gmail-Benachrichtigungen (Gegenstück: android/.../MailPlugin.java). Nur lesen und öffnen.
// Wirft nie: im Browser, ohne Zugriff oder bei Fehlern gibt es leere Antworten, list() dann null (nicht gelesen).
const PLUGIN = 'Mail';

export function mailClient({ cap = globalThis.Capacitor } = {}) {
  const native = Boolean(cap?.isNativePlatform?.());
  const call = (method, options) => cap.nativePromise(PLUGIN, method, options);
  return {
    available: () => native,
    // 'ready' (Zugriff, Dienst läuft, Gmail da), 'waiting' (Zugriff da, Android hat den Dienst noch nicht gebunden),
    // 'noaccess', 'nogmail' oder 'off' (Browser, Fehler).
    async status() {
      if (!native) return 'off';
      try {
        const s = await call('status');
        if (!s?.access) return 'noaccess';
        if (!s.listening) return 'waiting';
        return s.gmail ? 'ready' : 'nogmail';
      } catch { return 'off'; }
    },
    async list() {
      if (!native) return null;
      try {
        const items = (await call('list'))?.items;
        return Array.isArray(items) ? items : null;
      } catch { return null; }
    },
    async open(key) {
      if (!native) return false;
      try { return Boolean((await call('open', { key }))?.opened); } catch { return false; }
    },
    async openAccessSettings() {
      if (!native) return;
      try { await call('openAccessSettings'); } catch { /* still */ }
    },
    async openAppInfo() {
      if (!native) return;
      try { await call('openAppInfo'); } catch { /* still */ }
    },
  };
}
