import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { sourceFiles } from './quelltexte.js';

// Ein vergessener Import fällt sonst erst auf, wenn jemand genau diese Stelle in der App antippt.
const files = [...sourceFiles(), 'src/i18n.js', 'src/en.js'];
const source = new Map(files.map((f) => [f, fs.readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\/|(^|\s)\/\/.*$/gm, '$1')]));
const exportsOf = (src) => [...src.matchAll(/^export (?:async )?(?:function|const|let|class) (\w+)/gm)].map((m) => m[1]);
const importsOf = (src) => [...src.matchAll(/^import \{([^}]+)\} from '([^']+)'/gm)].map((m) => ({ from: m[2], names: m[1].split(',').map((n) => n.trim().split(/ as /)).filter(([n]) => n) }));

test('jeder Import gibt es wirklich', () => {
  const missing = [];
  for (const [file, src] of source) for (const { from, names } of importsOf(src)) {
    const target = path.posix.join(path.posix.dirname(file), from);
    for (const [name] of names) if (!exportsOf(source.get(target) ?? '').includes(name)) missing.push(`${file}: ${name} aus ${from}`);
  }
  assert.deepEqual(missing, []);
});

test('was aus einer anderen Datei benutzt wird, ist auch importiert', () => {
  const shared = new Set([...source.values()].flatMap(exportsOf));
  shared.delete('translate'); // steht als CSS-Funktion in mehreren Dateien, benutzt nur i18n.js selbst
  const missing = [];
  for (const [file, src] of source) {
    const imported = new Set(importsOf(src).flatMap(({ names }) => names.map((n) => n.at(-1))));
    const code = src.replace(/^import .*$/gm, '').replace(/'(?:[^'\\\n]|\\.)*'/g, "''");
    for (const name of shared) {
      if (imported.has(name) || !new RegExp(`(?<![\\w$.])${name}(?=\\(|\\)|,|;|\`)`).test(code)) continue;
      const own = new RegExp(`(?:const|let|function|class) ${name}\\b|(?:const|let) [{[][^=;]*\\b${name}\\b|\\(\\{?[^()]*\\b${name}\\b[^()]*\\}?(?: = \\{\\})?\\) (?:=>|\\{)|\\b${name} =>|\\{[^{}]*\\b${name}\\b[^{}]*\\}\\) =>|(?:^|[{,]\\s*)${name}\\(|import\\(`, 'm');
      if (!own.test(code)) missing.push(`${file}: ${name}`);
    }
  }
  assert.deepEqual(missing, []);
});
