// Kopiert die Web-App unverändert in den Ordner `www`, den Capacitor in die Android-App packt.
// Die Quelle bleibt der Repo-Wurzel-Ordner: Die PWA und die App teilen sich denselben Code.
// Nicht kopiert: sw.js (die App braucht keinen Service Worker, sie liefert die Dateien selbst), Tests, Doku.
import { cpSync, rmSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const OUT = process.env.WEB_OUT || 'www'; // WEB_OUT: anderer Ordner für die Tests
// privacypolicy.html: Datenschutzseite, die Health Connect im Erlaubnis-Dialog anzeigt.
const ITEMS = ['index.html', 'styles.css', 'styles-app.css', 'themes.css', 'manifest.webmanifest', 'manifest.en.webmanifest', 'src', 'fonts', 'icons', 'data', 'privacypolicy.html'];

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
for (const item of ITEMS) cpSync(item, `${OUT}/${item}`, { recursive: true });
// Auf GitHub gesetzt (Nummer des Laufs): Die Kopie der App kennt ihre Versionsnummer für den Update-Hinweis.
const build = Number(process.env.BUILD_NUMBER);
if (Number.isInteger(build) && build > 0) {
  const file = `${OUT}/src/build-info.js`;
  const source = readFileSync(file, 'utf8');
  if (!source.includes('BUILD = 0;')) throw new Error('src/build-info.js: "BUILD = 0;" nicht gefunden.');
  writeFileSync(file, source.replace('BUILD = 0;', `BUILD = ${build};`));
}
console.log(`Web-App nach ${OUT}/ kopiert (${ITEMS.join(', ')}).`);
