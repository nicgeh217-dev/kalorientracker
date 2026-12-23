// Produktnamen aus Open Food Facts lesbar machen. Gemeinsam genutzt von der eingebauten Datenbank, der Online-Abfrage
// und dem Skript, das die Datenbank erstellt (scripts/build-products.mjs).

const NAME_MAX = 80;
const ENTITIES = { '&quot;': '"', '&#34;': '"', '&#39;': "'", '&apos;': "'", '&lt;': '<', '&gt;': '>', '&nbsp;': ' ', '&amp;': '&' };

export function cleanText(raw) {
  return String(raw ?? '')
    .replace(/&(?:quot|#34|#39|apos|lt|gt|nbsp|amp);/g, (m) => ENTITIES[m])
    .replace(/\(?(?:\d+\s?(?:kg|g|l|ml)\s*=?\s*)?\d+(?:[.,]\d{1,2})?\s*€\)?|(?:\bGTIN\s*)?\b\d{8,14}\b/gi, ' ') // Preise ("1kg 2.19€") und Artikelnummern
    .replace(/[\p{Extended_Pictographic}\ufe0f\u200d]|\\+/gu, ' ') // Emojis, ® und Schrägstriche
    .replace(/[\u0000-\u001f\u007f\s]+/g, ' ')
    .trim();
}

// Vergleichsform: klein, ohne Akzente, Umlautpunkte und Apostrophe, ß als ss, alles andere außer Buchstaben und Ziffern wird ein Leerzeichen.
export function fold(raw) {
  return String(raw ?? '')
    .toLowerCase()
    .replace(/['’‘`´]/g, '')
    .normalize('NFD')
    .replace(/\p{M}+/gu, '')
    .replace(/ß/g, 'ss')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

// Wörter, an denen man eine Firma statt einer Marke erkennt ("Coca-Cola Company").
const FIRM = /\b(gmbh|ag|kg|kgaa|se|nv|bv|sa|spa|inc|ltd|llc|co|corp|corporation|company)\b/;

// "Ritter Sport" + "Marzipan" -> "Ritter Sport Marzipan". Steht eine der Marken schon im Namen, bleibt er, wie er ist.
export function fullName(brands, name) {
  const n = cleanText(name);
  if (!fold(n)) return '';
  const list = cleanText(brands).split(',').map((b) => b.trim()).filter((b) => fold(b));
  const known = ` ${fold(n)} `;
  // Bei Firmen genügt das erste Wort: "Monster Beverage Corporation" steckt schon in "Monster Energy".
  const inName = (b) => known.includes(` ${FIRM.test(fold(b)) ? fold(b).split(' ')[0] : fold(b)} `);
  const brand = list.find((b) => !FIRM.test(fold(b))) ?? list[0];
  return (!brand || list.some(inName) ? n : `${brand} ${n}`).slice(0, NAME_MAX).trim();
}

// Auch "goldbaeren" soll "Goldbären" finden: ae, oe und ue zählen wie ä, ö und ü (aber nicht das ue in "neue" oder "Quelle").
const shorten = (text) => text.replace(/ae/g, 'a').replace(/oe/g, 'o').replace(/([aeq]?)ue/g, (all, before) => (before ? all : 'u'));

// Ein Name, vorbereitet zum Durchsuchen. Die Leerzeichen am Rand machen Wortgrenzen einfach.
export function searchText(name) {
  const text = ` ${fold(name)} `;
  return { name: text, short: shorten(text) };
}

// Liefert eine Funktion, die einen vorbereiteten Namen bewertet: 0 = ganze Wörter, 1 = Wortanfänge, 2 = mitten im Wort, -1 = passt nicht.
// Alle Wörter der Suche müssen vorkommen, die Reihenfolge ist egal.
export function nameMatcher(query) {
  const words = fold(query).split(' ').filter(Boolean).map((w) => ({
    w,
    s: shorten(w),
    // "rittersport" findet auch "Ritter Sport"
    joined: w.length >= 5 ? new RegExp(` ${[...w].join(' ?')}`) : null,
  }));
  const rank = (text, { w, s, joined }) => {
    if (text.name.includes(` ${w} `) || text.short.includes(` ${s} `)) return 0;
    if (text.name.includes(` ${w}`) || text.short.includes(` ${s}`) || joined?.test(text.name)) return 1;
    return w.length >= 3 && (text.name.includes(w) || text.short.includes(s)) ? 2 : -1;
  };
  return (text) => {
    let worst = 0;
    for (const word of words) {
      const r = rank(text, word);
      if (r < 0) return -1;
      if (r > worst) worst = r;
    }
    return worst;
  };
}
