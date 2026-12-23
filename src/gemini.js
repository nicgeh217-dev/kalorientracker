import { parseLabelResponse, parseLookupResponse } from './gemini-parse.js';
import { runWithFallback } from './gemini-retry.js';
import { tr, LANG } from './i18n.js';

// Auswählbare Modelle (Stand 2026-10 laut Gemini-Doku). Der Nutzer wählt in den Einstellungen.
export const MODELS = [
  { id: 'gemini-3.5-flash-lite', label: tr('Schnell – gemini-3.5-flash-lite') },
  { id: 'gemini-3.8-flash', label: tr('Genau – gemini-3.8-flash') },
];
export const DEFAULT_MODEL = 'gemini-3.8-flash';
export const MAX_PHOTOS = 4;
const endpoint = (model) => `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

// Die Anweisung selbst bleibt deutsch, nur die Sprache von name und note richtet sich nach der App.
const EN = LANG === 'en';

export const PROMPT = `Du bekommst ein oder mehrere Fotos und/oder eine kurze Beschreibung von Essen. Alle Fotos gehören zum selben Produkt bzw. Gericht (z. B. Vorderseite und Nährwerttabelle). Gib ausschließlich JSON zurück.

Fall A – in mindestens einem Foto ist eine Nährwerttabelle lesbar. Oft koreanisch (영양정보, 열량=kcal, 탄수화물=Kohlenhydrate, 단백질=Protein, 지방=Fett, 식이섬유=Ballaststoffe, 당류=Zucker) oder japanisch (栄養成分表示, エネルギー=kcal, たんぱく質=Protein, 脂質=Fett, 炭水化物=Kohlenhydrate, 食物繊維=Ballaststoffe, 糖類=Zucker).
Japanische Etiketten:
- 糖質 ist nicht Zucker, sondern Kohlenhydrate ohne Ballaststoffe. Zucker ist nur 糖類; steht kein 糖類 da, ist sugar = null.
- Fehlt 炭水化物 und stehen nur 糖質 und 食物繊維 da, ist carbs = 糖質 + 食物繊維.
- 1個当たり, 1包装当たり, 1食当たり, 1本当たり und 1袋当たり bedeuten pro Portion bzw. Packung (basis = "perServing"); 100g当たり bzw. 100ml当たり bedeutet per100g. 内容量 ist der Packungsinhalt.
- 食塩相当量 (Salz) und ナトリウム (Natrium) werden nicht erfasst.
Chinesische Etiketten (营养成分表, auf Chinesisch, auch traditionell 營養標示):
- 能量 bzw. 热量 / 熱量 = Energie, 蛋白质 / 蛋白質 = Protein, 脂肪 = Fett, 碳水化合物 = Kohlenhydrate, 膳食纤维 = Ballaststoffe, 糖 = Zucker (steht keine Zuckerzeile da, ist sugar = null).
- 反式脂肪, 饱和脂肪, 胆固醇 und 钠 / 鈉 (Natrium) werden nicht erfasst. Die Spalte NRV% bzw. 营养素参考值 ist nur ein Prozentwert, niemals als Menge übernehmen.
- 每100克 / 每100g und 每100毫升 bedeuten per100g. 每份, 每包装, 每瓶 und 每一份量 bedeuten pro Portion bzw. Packung (perServing). 净含量 ist der Packungsinhalt.
- 大卡 und 千卡 sind kcal. 千焦 ist kJ.
- source = "label". Lies die Werte exakt ab, schätze nichts und rechne nichts um.
- Energie: Steht sie in kJ (kJ oder 千焦), trag diese Zahl in kj ein und rechne sie nicht um, die App rechnet selbst. Steht nur kJ da, ist kcal = null. Steht auch kcal (大卡, 千卡) da, trag beide Zahlen ein. Eine kJ-Zahl gehört nie in kcal.
- basis = "per100g", wenn die Werte für 100 g bzw. 100 ml gelten, "perServing", wenn sie für eine Portion/Packung gelten, sonst null.
- servingGrams = Gramm (oder ml) einer Portion bzw. Packung, falls angegeben. Steht keine Portion, aber der Gesamtinhalt der Packung auf dem Etikett (z. B. 총 내용량, Nettofüllmenge), nimm diesen. Sonst null.
- kcal, protein, carbs, fat, fiber, sugar = Zahlen für diese Bezugsgröße (fiber = Ballaststoffe, sugar = Zucker bzw. davon Zucker). Nicht lesbare oder nicht angegebene Werte = null.
- name = Produktname von der Verpackung, falls sichtbar, sonst null. ${EN
    ? 'Ist der Name nicht englisch (z. B. Deutsch, Koreanisch/Hangul, Japanisch oder Chinesisch), gib ihn als kurze englische Übersetzung mit dem Originalnamen in Klammern an, z. B. "Tuna kimbap (삼각김밥 참치마요)".'
    : 'Ist der Name nicht deutsch (z. B. Koreanisch/Hangul, Japanisch oder Chinesisch), gib ihn als kurze deutsche Übersetzung mit dem Originalnamen in Klammern an, z. B. "Thunfisch-Kimbap (삼각김밥 참치마요)".'} Höchstens 60 Zeichen.
- uncertain = Liste der Felder, die du NICHT sicher lesen konntest (Feldnamen: basis, servingGrams, kcal, protein, carbs, fat, fiber, sugar), z. B. weil das Foto unscharf, verdeckt, spiegelnd, abgeschnitten oder widersprüchlich ist. Sicher gelesene Werte gehören nicht hinein. Leere Liste, wenn alles klar lesbar ist.
- labelPhotoIndex = Nummer des Fotos (das erste Foto ist 0), auf dem die Nährwerttabelle am besten lesbar ist.
- confidence, note, kcalMin, kcalMax = null.

Fall B – keine lesbare Nährwerttabelle (Restaurantgericht, Bäckerware, Obst, Verpackung ohne Tabelle) oder nur eine Textbeschreibung:
- source = "estimate". Schätze das GANZE gezeigte Gericht bzw. die beschriebene Portion.
- basis = "perServing". servingGrams = geschätztes Gesamtgewicht in Gramm.
- kcal, protein, carbs, fat, fiber, sugar = geschätzte Werte für die gesamte Portion. kcalMin und kcalMax = realistische Spanne der Kalorien.
- name = kurzer ${EN ? 'englischer' : 'deutscher'} Name des Gerichts.
- confidence = "high" nur bei klar erkennbarem, standardisiertem Essen; "medium" bei üblichen Gerichten mit unklarer Portion; "low" bei unscharfem Foto, verdeckten Zutaten, viel Soße oder Öl.
- note = höchstens zwei kurze ${EN ? 'englische' : 'deutsche'} Sätze: was du siehst und welche Annahmen du getroffen hast (Menge, Zutaten, Öl/Soße).
- In Japan, Korea und China (Konbini, Imbiss, Restaurant) gelten dort übliche Portionsgrößen, z. B. ein Onigiri oder 饭团 etwa 100 bis 120 g, eine Schale Reis etwa 150 g, ein gefüllter Dampfbrötchen-包子 etwa 80 bis 100 g, eine chinesische Menü-Box 盒饭 etwa 400 bis 500 g.
- Bei chinesischen Gerichten an Öl und Soße denken und das in note erwähnen. name bei chinesischen Gerichten oder Produkten: ${EN ? 'englisch' : 'deutsch'} mit den chinesischen Zeichen in Klammern.
- Ein Hinweis des Nutzers hat Vorrang vor deiner eigenen Annahme.${EN ? '\n\nAlle Texte (name, note) auf Englisch schreiben, auch wenn diese Anweisung deutsch ist.' : ''}`;

const NUM = { type: 'NUMBER', nullable: true };
const SCHEMA = {
  type: 'OBJECT',
  properties: {
    name: { type: 'STRING', nullable: true },
    source: { type: 'STRING', enum: ['label', 'estimate'] },
    basis: { type: 'STRING', nullable: true, enum: ['per100g', 'perServing'] },
    servingGrams: NUM,
    kcal: NUM,
    kj: NUM,
    protein: NUM,
    carbs: NUM,
    fat: NUM,
    fiber: NUM,
    sugar: NUM,
    confidence: { type: 'STRING', nullable: true, enum: ['low', 'medium', 'high'] },
    note: { type: 'STRING', nullable: true },
    kcalMin: NUM,
    kcalMax: NUM,
    uncertain: { type: 'ARRAY', items: { type: 'STRING' }, nullable: true },
    labelPhotoIndex: { type: 'INTEGER', nullable: true },
  },
  required: ['source'],
};

// Nachschlagen im Netz: Gemini sucht mit Google nach den veröffentlichten Nährwerten (Hersteller, Konbini, Restaurantkette).
// Ohne festes Antwortschema, weil sich das nicht mit der Google-Suche kombinieren lässt. Das JSON steht dann im Text.
const LOOKUP_PROMPT = `Suche im Internet die Nährwerte für dieses Lebensmittel und gib ausschließlich ein JSON-Objekt zurück, ohne weiteren Text.
Bevorzuge offizielle Angaben des Herstellers, der Konbini-Kette (z. B. 7-Eleven, Lawson, FamilyMart; in China auch 全家, 罗森, 便利蜂, 美宜佳) oder der Restaurantkette (z. B. 瑞幸, 喜茶, KFC China). Bei chinesischen Produkten auch auf Chinesisch suchen. Erfinde nichts.
Format: {"found": true, "name": string, "basis": "per100g" oder "perServing", "servingGrams": Zahl oder null, "kcal": Zahl oder null, "kj": Zahl oder null, "protein": Zahl oder null, "carbs": Zahl oder null, "fat": Zahl oder null, "fiber": Zahl oder null, "sugar": Zahl oder null}
Findest du das konkrete Produkt bzw. Gericht nicht sicher, antworte {"found": false}.
- Gibt es die Energie nur in kJ, trag sie in kj ein und rechne sie nicht um.
- Die Werte gelten für die Bezugsgröße in "basis". servingGrams = Gramm einer Portion bzw. Packung, falls bekannt.
- Japanisch: 糖質 ist nicht Zucker. Zucker ist nur 糖類. Fehlt 炭水化物, ist carbs = 糖質 + 食物繊維.
- name = kurzer ${EN ? 'englischer' : 'deutscher'} Name, bei fremdsprachigen Produkten mit dem Originalnamen in Klammern, höchstens 60 Zeichen.`;

export function lookupRequestBody({ barcode = null, query = '' }) {
  const what = [barcode ? `Strichcode (JAN/EAN): ${barcode}` : null, query.trim() ? `Beschreibung: ${query.trim()}` : null].filter(Boolean).join('\n');
  return {
    contents: [{ parts: [{ text: LOOKUP_PROMPT }, { text: what }] }],
    tools: [{ google_search: {} }],
    generationConfig: { temperature: 0 },
  };
}

function lookupError(status) {
  if (status === 400) return tr('Nachschlagen im Netz ist mit diesem Gemini-Key oder Modell nicht möglich. Fotografiere stattdessen die Nährwerttabelle.');
  if (status === 429) return tr('Das Gemini-Limit für die Suche ist erreicht. Fotografiere stattdessen die Nährwerttabelle oder versuche es später.');
  return httpError(status);
}

// Wirft nie: liefert {ok, label, sources, model, seconds} oder {ok:false, error, notFound?}.
export async function lookupOnline({ barcode = null, query = '' }, apiKey, model = DEFAULT_MODEL) {
  if (!apiKey) return { ok: false, error: tr('Kein Gemini-Key hinterlegt.') };
  if (!barcode && query.trim().length < 3) return { ok: false, error: tr('Schreib dazu, was du suchst, z. B. „Lawson Lachs-Onigiri“.') };
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return { ok: false, error: tr('Du bist offline. Nachschlagen braucht Internet.') };
  const started = performance.now();
  const primary = model || DEFAULT_MODEL;
  const body = JSON.stringify(lookupRequestBody({ barcode, query }));
  let blocked = false;
  try {
    const call = async (m) => {
      const res = await fetch(endpoint(m), { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey }, body });
      blocked = await isRegionBlock(res);
      return { status: res.status, json: res.ok ? await res.json() : undefined };
    };
    const r = await runWithFallback([primary, fallbackFor(primary)], call);
    if (!r.ok) return { ok: false, error: blocked ? REGION_ERROR : lookupError(r.status) };
    const parsed = parseLookupResponse(r.json);
    return parsed.ok ? { ...parsed, model: r.model, seconds: (performance.now() - started) / 1000 } : parsed;
  } catch {
    return { ok: false, error: tr('Das Nachschlagen ist fehlgeschlagen (Netzwerk). Bitte erneut versuchen.') };
  }
}

// Zusammenhänge freundlich formulieren. Gemini bekommt nur die Ergebnisse der App (insights.js), keine Tageswerte.
const INSIGHTS_PROMPT_DE = `Du formulierst für eine private Ernährungs- und Trainings-App Hinweise auf Deutsch, in der du-Form.
Du bekommst Ergebnisse, die die App aus den letzten Wochen berechnet hat: je zwei Gruppen von Tagen mit Mittelwert, Zahl der Tage, Unterschied und Schwellen.
Schreibe daraus bis zu 3 Beobachtungen (kurzer Titel und ein bis zwei Sätze) und bis zu 3 Vorschläge (je ein Satz).
Regeln:
- Sei freundlich, warm und ohne Druck. Vorschläge sind Einladungen, z. B. "Wenn du magst, …" oder "Vielleicht hilft es, …".
- Nie "solltest", "musst", "zu viel", "zu wenig", "schlecht", keine Verbote, keine Diätsprache.
- Keine Aussagen über Gewicht oder Körperform. Keine medizinischen Aussagen oder Diagnosen.
- Ein Zusammenhang ist keine Ursache: formuliere vorsichtig ("fällt auf", "hängt bei dir oft zusammen") und erwähne das bei Bedarf.
- Verwende nur Zahlen aus den gelieferten Ergebnissen (gerundet ist in Ordnung). Erfinde keine Zahlen, keine Daten, keine Uhrzeiten.
- Keine Emojis, keine Ausrufezeichen.`;

const INSIGHTS_PROMPT_EN = `You write short notes for a private nutrition and training app, in English, addressing the user as "you".
You get results the app calculated from the last weeks: two groups of days each, with average, number of days, difference and thresholds.
Turn them into up to 3 observations (a short title and one or two sentences) and up to 3 suggestions (one sentence each).
Rules:
- Be friendly, warm and without pressure. Suggestions are invitations, e.g. "If you like, …" or "It might help to …".
- Never use "should", "must", "need to", "have to", "too much", "too little", "bad", no prohibitions, no diet language.
- Say nothing about weight or body shape. No medical statements or diagnoses.
- A connection is not a cause: phrase it carefully ("stands out", "often go together for you") and mention this where it helps.
- Only use numbers from the results (rounding is fine), written like 2,412 or 7.5. Do not invent numbers, dates or times.
- No emojis, no exclamation marks.`;

export const INSIGHTS_PROMPT = EN ? INSIGHTS_PROMPT_EN : INSIGHTS_PROMPT_DE;

const INSIGHTS_SCHEMA = {
  type: 'OBJECT',
  properties: {
    observations: { type: 'ARRAY', items: { type: 'OBJECT', properties: { title: { type: 'STRING' }, text: { type: 'STRING' } }, required: ['title', 'text'] } },
    suggestions: { type: 'ARRAY', items: { type: 'OBJECT', properties: { text: { type: 'STRING' } }, required: ['text'] } },
  },
  required: ['observations', 'suggestions'],
};

export function insightsRequestBody(findings) {
  const data = findings.map(({ id, text, unit, thresholds, a, b, diff, pct }) => ({ id, text, unit, thresholds, a, b, diff, pct }));
  return {
    contents: [{ parts: [{ text: INSIGHTS_PROMPT }, { text: `${EN ? 'Results' : 'Ergebnisse'}:\n${JSON.stringify(data)}` }] }],
    generationConfig: { responseMimeType: 'application/json', responseSchema: INSIGHTS_SCHEMA, temperature: 0.4 },
  };
}

const MAX_HINTS = 3;
const clean = (s) => (typeof s === 'string' ? s.trim() : '');

export function parseInsightsResponse(apiJson) {
  if (apiJson?.promptFeedback?.blockReason) return { ok: false, error: tr('Gemini hat die Anfrage blockiert.') };
  const text = apiJson?.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '';
  let obj;
  try { obj = JSON.parse(text); } catch { return { ok: false, error: tr('Die Antwort von Gemini konnte nicht gelesen werden.') }; }
  const observations = (Array.isArray(obj?.observations) ? obj.observations : [])
    .map((o) => ({ title: clean(o?.title), text: clean(o?.text) })).filter((o) => o.text).slice(0, MAX_HINTS);
  const suggestions = (Array.isArray(obj?.suggestions) ? obj.suggestions : [])
    .map((s) => ({ text: clean(s?.text) })).filter((s) => s.text).slice(0, MAX_HINTS);
  return { ok: true, observations, suggestions };
}

// Wirft nie: {ok, observations, suggestions} oder {ok:false, error}.
export async function askInsights(findings, apiKey, model = DEFAULT_MODEL) {
  if (!apiKey) return { ok: false, error: tr('Kein Gemini-Key hinterlegt.') };
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return { ok: false, error: tr('Du bist offline.') };
  const primary = model || DEFAULT_MODEL;
  const body = JSON.stringify(insightsRequestBody(findings));
  try {
    const call = async (m) => {
      const res = await fetch(endpoint(m), { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey }, body });
      return { status: res.status, json: res.ok ? await res.json() : undefined };
    };
    const r = await runWithFallback([primary, fallbackFor(primary)], call);
    if (!r.ok) return { ok: false, error: httpError(r.status, r.model) };
    return parseInsightsResponse(r.json);
  } catch {
    return { ok: false, error: tr('Gemini war nicht erreichbar.') };
  }
}

export async function resizeImage(file, maxEdge = 1600, quality = 0.85) {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, maxEdge / Math.max(bmp.width, bmp.height));
  const w = Math.round(bmp.width * scale);
  const h = Math.round(bmp.height * scale);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  canvas.getContext('2d').drawImage(bmp, 0, 0, w, h);
  bmp.close?.();
  return new Promise((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error(tr('Bild konnte nicht verkleinert werden.')))), 'image/jpeg', quality);
  });
}

function toBase64(blob) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(',')[1]);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
}

function httpError(status, model) {
  if (status === 403) return tr('Der Gemini-Key ist ungültig oder nicht freigeschaltet. Bitte in den Einstellungen prüfen.');
  if (status === 400) return tr('Gemini hat die Anfrage abgelehnt: Der Key ist ungültig, oder die Fotos sind zu groß. Bitte Key prüfen oder weniger Fotos verwenden.');
  if (status === 404) return tr`Das Modell "${model}" gibt es nicht (mehr). Bitte in den Einstellungen ein anderes Modell wählen.`;
  if (status === 429) return tr('Das Gemini-Limit ist erreicht. Bitte später erneut versuchen oder manuell eintragen.');
  if (status >= 500) return tr`Gemini ist gerade überlastet (HTTP ${status}). Ich habe es mehrfach und mit einem zweiten Modell versucht. Bitte in ein paar Minuten nochmal scannen oder manuell eintragen.`;
  return tr`Gemini-Fehler (HTTP ${status}).`;
}

// Gemini antwortet aus manchen Ländern (u. a. Festland-China und Hongkong) mit 400 "User location is not supported".
const REGION_ERROR = tr('Gemini ist in diesem Land bzw. dieser Region nicht verfügbar. Mit einer VPN-Verbindung in ein unterstütztes Land geht es, oder du speicherst den Eintrag für später. Strichcodes und gespeicherte Produkte funktionieren trotzdem.');
async function isRegionBlock(res) {
  if (res.status !== 400) return false;
  const body = await res.json?.().catch(() => null);
  return /location is not supported/i.test(body?.error?.message ?? '');
}

// Zweites Modell als Ausweichlösung, falls das gewählte überlastet oder abgeschaltet ist.
function fallbackFor(model) {
  return MODELS.find((m) => m.id !== model)?.id;
}

// Anfrage an Gemini: Anweisung, Fotos (Base64, JPEG) und der Hinweis aus dem Textfeld.
export function buildRequestBody(photos, hint) {
  const parts = [{ text: PROMPT }, ...photos.map((data) => ({ inlineData: { mimeType: 'image/jpeg', data } }))];
  if (hint) parts.push({ text: `Hinweis des Nutzers: ${hint}` });
  return {
    contents: [{ parts }],
    generationConfig: { responseMimeType: 'application/json', responseSchema: SCHEMA, temperature: 0 },
  };
}

// input: { files: File[] (0..MAX_PHOTOS), hint: string }
// Wirft nie: liefert immer {ok, label, model, seconds} oder {ok:false, error, reason?}.
// reason: 'offline' | 'network' | 'overloaded' | 'other' – die ersten drei lassen sich später wiederholen.
export async function analyzeFood({ files = [], hint = '' }, apiKey, model = DEFAULT_MODEL) {
  if (!apiKey) return { ok: false, error: tr('Kein Gemini-Key hinterlegt.') };
  const text = hint.trim();
  if (!files.length && text.length < 3) return { ok: false, error: tr('Bitte ein Foto hinzufügen oder das Essen beschreiben.') };
  if (files.length > MAX_PHOTOS) return { ok: false, error: tr`Maximal ${MAX_PHOTOS} Fotos pro Eintrag.` };
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { ok: false, reason: 'offline', error: tr('Du bist offline. Die Auswertung braucht Internet.') };
  }
  const started = performance.now();
  const primary = model || DEFAULT_MODEL;
  try {
    const photos = [];
    for (const file of files) photos.push(await toBase64(await resizeImage(file)));
    const body = JSON.stringify(buildRequestBody(photos, text));
    let blocked = false;
    const call = async (m) => {
      const res = await fetch(endpoint(m), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        body,
      });
      blocked = await isRegionBlock(res);
      return { status: res.status, json: res.ok ? await res.json() : undefined };
    };
    const r = await runWithFallback([primary, fallbackFor(primary)], call);
    if (!r.ok && blocked) return { ok: false, reason: 'region', error: REGION_ERROR };
    if (!r.ok) return { ok: false, reason: r.status >= 500 ? 'overloaded' : 'other', error: httpError(r.status, r.model) };
    const parsed = parseLabelResponse(r.json);
    return parsed.ok ? { ...parsed, model: r.model, seconds: (performance.now() - started) / 1000 } : parsed;
  } catch (e) {
    return { ok: false, reason: 'network', error: tr('Die Auswertung ist fehlgeschlagen (Netzwerk oder Bild). Bitte erneut versuchen.') };
  }
}
