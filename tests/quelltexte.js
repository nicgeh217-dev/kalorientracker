import fs from 'node:fs';

// Liest alle Zeichenketten aus einer JavaScript-Datei (ohne Kommentare). Kleiner Leser statt Paket, reicht für diesen Code.
// Liefert [{ key, line, tr, context }]: key wie in src/i18n.js, also "Noch {0} kcal" für `Noch ${n} kcal`.
const REGEX_BEFORE = /(^|[=(,:;!&|?{}[\n+\-*%<>~^]|=>|\b(?:return|typeof|case|in|of|new))\s*$/;

export function readStrings(src) {
  const out = [];
  const lineAt = (i) => src.slice(0, i).split('\n').length;
  const unescape = (s) => s.replace(/\\(u\{([0-9a-f]+)\}|u([0-9a-f]{4})|[\s\S])/gi, (all, c, a, b) => {
    if (a || b) return String.fromCodePoint(parseInt(a ?? b, 16));
    return { n: '\n', t: '\t', r: '\r' }[c] ?? c;
  });

  // Liest ab i bis zum Ende bzw. bis zur schließenden Klammer eines ${…}.
  function code(i, nested) {
    let depth = 0;
    while (i < src.length) {
      const c = src[i];
      const two = src.slice(i, i + 2);
      if (two === '//') { const e = src.indexOf('\n', i); i = e < 0 ? src.length : e; continue; }
      if (two === '/*') { i = src.indexOf('*/', i) + 2; continue; }
      if (c === "'" || c === '"') {
        let e = i + 1;
        while (src[e] !== c) e += src[e] === '\\' ? 2 : 1;
        const call = /(?:^|[^\w$.])tr\($/.test(src.slice(Math.max(0, i - 4), i));
        const second = call ? /^\s*,\s*'([^']*)'\)/.exec(src.slice(e + 1, e + 60)) : null; // tr('Tag', 'Serie')
        out.push({ key: unescape(src.slice(i + 1, e)), line: lineAt(i), tr: call, context: second?.[1] ?? null });
        i = e + 1 + (second?.[0].length ?? 0);
        continue;
      }
      if (c === '`') { i = template(i); continue; }
      if (c === '/' && REGEX_BEFORE.test(src.slice(Math.max(0, i - 12), i))) {
        let set = false;
        for (i += 1; set || src[i] !== '/'; i += 1) {
          if (src[i] === '\\') i += 1;
          else if (src[i] === '[') set = true;
          else if (src[i] === ']') set = false;
        }
        i += 1;
        continue;
      }
      if (c === '{') depth += 1;
      if (c === '}') { if (nested && depth === 0) return i; depth -= 1; }
      i += 1;
    }
    return i;
  }

  function template(start) {
    const tagged = /(?:^|[^\w$.])tr$/.test(src.slice(Math.max(0, start - 3), start));
    let key = '';
    let n = 0;
    let i = start + 1;
    const at = out.push(null) - 1;
    while (src[i] !== '`') {
      if (src[i] === '\\') { key += src.slice(i, i + 2); i += 2; continue; }
      if (src.slice(i, i + 2) === '${') { key += `{${n}}`; n += 1; i = code(i + 2, true) + 1; continue; }
      key += src[i];
      i += 1;
    }
    out[at] = { key: unescape(key), line: lineAt(start), tr: tagged, context: null };
    return i + 1;
  }

  code(0, false);
  return out;
}

const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${dir}/${e.name}`) : [`${dir}/${e.name}`]));
export const sourceFiles = () => walk('src').filter((f) => f.endsWith('.js') && !/\/(i18n|en)\.js$/.test(f));
