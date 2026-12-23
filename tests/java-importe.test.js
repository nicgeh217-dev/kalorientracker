import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// Kein JDK hier: Ein vergessener Java-Import fiele sonst erst beim Bauen in GitHub Actions auf.
const DIR = 'android/app/src/main/java/app/kalorientracker/';
const files = fs.readdirSync(DIR).filter((f) => f.endsWith('.java')).map((name) => {
  const src = fs.readFileSync(DIR + name, 'utf8');
  const code = src.replace(/^(import|package) .*$/gm, '').replace(/"(?:[^"\\\n]|\\.)*"/g, '""').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
  return { name, code, imports: [...src.matchAll(/^import (?:static )?[\w.]+\.(\w+);/gm)].map((m) => m[1]) };
});
const uses = (code, cls) => new RegExp(`(?<![\\w.])${cls}\\b`).test(code);

test('Java: jede Klasse, die irgendwo importiert wird, ist überall importiert, wo sie vorkommt', () => {
  assert.ok(files.length > 5);
  const known = new Set(files.flatMap((f) => f.imports));
  const missing = files.flatMap((f) => [...known].filter((cls) => !f.imports.includes(cls) && uses(f.code, cls)
    && !new RegExp(`(class|interface|enum) ${cls}\\b`).test(f.code)).map((cls) => `${f.name}: ${cls}`));
  assert.deepEqual(missing, []);
});

test('Java: kein Import bleibt ungenutzt liegen', () => {
  assert.deepEqual(files.flatMap((f) => f.imports.filter((cls) => !uses(f.code, cls)).map((cls) => `${f.name}: ${cls}`)), []);
});
