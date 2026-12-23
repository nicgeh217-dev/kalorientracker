import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { BUILD, VERSION } from '../src/build-info.js';
import { parseRelease } from '../src/update-check.js';

const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
const gradle = fs.readFileSync('android/app/build.gradle', 'utf8');
const workflow = fs.readFileSync('.github/workflows/android.yml', 'utf8');

test('Die App zeigt dieselbe Version wie package.json', () => {
  assert.equal(VERSION, pkg.version);
  assert.equal(BUILD, 0);
});

test('build-web schreibt die Nummer des Laufs in die Kopie und behält die Version', async () => {
  // Eigener Ordner: www/ wird gleichzeitig von anderen Tests gelesen.
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'kalorientracker-www-'));
  let source;
  try {
    execFileSync(process.execPath, ['scripts/build-web.mjs'], { env: { ...process.env, BUILD_NUMBER: '77', WEB_OUT: out } });
    source = fs.readFileSync(path.join(out, 'src/build-info.js'), 'utf8');
  } finally {
    fs.rmSync(out, { recursive: true, force: true });
  }
  const copy = await import(`data:text/javascript,${encodeURIComponent(source)}`);
  assert.equal(copy.BUILD, 77);
  assert.equal(copy.VERSION, pkg.version);
});

test('Android bekommt Version aus package.json und eine steigende Nummer', () => {
  assert.match(gradle, /JsonSlurper\(\)\.parse\(file\('\.\.\/\.\.\/package\.json'\)\)\.version/);
  assert.match(gradle, /versionCode = buildNumber/);
  assert.match(gradle, /versionName = appVersion/);
});

test('Veröffentlicht wird der Release-Bau, mit demselben Schlüssel wie bisher', () => {
  const release = gradle.slice(gradle.indexOf('release {'));
  assert.match(release, /signingConfig = signingConfigs\.debug/);
  assert.match(workflow, /gradlew assembleRelease/);
  assert.match(workflow, /outputs\/apk\/release\/app-release\.apk/);
  assert.doesNotMatch(workflow, /assembleDebug|app-debug\.apk/);
});

test('Vor dem Veröffentlichen wird die Signatur mit der letzten Version verglichen', () => {
  const compare = workflow.indexOf('apksigner');
  assert.ok(compare > 0 && compare < workflow.indexOf('gh release create'));
});

test('Der Update-Hinweis der installierten App erkennt die neuen Releases', () => {
  // Die App liest nur Tags der Form app-<Nummer>. Ein anderer Name (v1.0.0) würde sie stumm machen.
  assert.match(workflow, /TAG="app-\$\{\{ github\.run_number \}\}"/);
  const update = parseRelease({
    tag_name: 'app-33', name: `Version ${pkg.version} (33)`,
    assets: [{ name: 'Kalorientracker.apk', browser_download_url: 'https://github.com/x/y/releases/download/app-33/Kalorientracker.apk' }],
  });
  assert.equal(update.build, 33);
  assert.equal(update.name, `Version ${pkg.version} (33)`);
});
