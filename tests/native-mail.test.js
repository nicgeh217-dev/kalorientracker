import test from 'node:test';
import assert from 'node:assert/strict';
import { mailClient } from '../src/native-mail.js';

const fakeCap = (answers = {}) => {
  const calls = [];
  return {
    calls,
    cap: {
      isNativePlatform: () => true,
      nativePromise: async (plugin, method, options) => {
        calls.push([plugin, method, options]);
        const a = answers[method];
        if (a instanceof Error) throw a;
        return a ?? {};
      },
    },
  };
};

test('mailClient: im Browser nichts aufrufen, leere Antworten', async () => {
  let called = false;
  const c = mailClient({ cap: { isNativePlatform: () => false, nativePromise: async () => { called = true; return {}; } } });
  assert.equal(c.available(), false);
  assert.equal(await c.status(), 'off');
  assert.equal(await c.list(), null);
  assert.equal(await c.open('k'), false);
  await c.openAccessSettings();
  await c.openAppInfo();
  assert.equal(called, false);
  assert.equal(mailClient({ cap: undefined }).available(), false);
});

test('mailClient: Zustände aus status()', async () => {
  const st = async (answer) => mailClient({ cap: fakeCap({ status: answer }).cap }).status();
  assert.equal(await st({ access: false, listening: false, gmail: true }), 'noaccess');
  assert.equal(await st({ access: true, listening: false, gmail: true }), 'waiting');
  assert.equal(await st({ access: true, listening: true, gmail: false }), 'nogmail');
  assert.equal(await st({ access: true, listening: true, gmail: true }), 'ready');
  assert.equal(await st(new Error('x')), 'off');
});

test('mailClient: list reicht items durch, Fehler wird null', async () => {
  const items = [{ key: 'a', title: 'T', text: 'S', bigText: null, when: 5, summary: false }];
  const f = fakeCap({ list: { items } });
  assert.deepEqual(await mailClient({ cap: f.cap }).list(), items);
  assert.deepEqual(f.calls[0].slice(0, 2), ['Mail', 'list']);
  assert.equal(await mailClient({ cap: fakeCap({ list: new Error('not listening') }).cap }).list(), null);
  assert.equal(await mailClient({ cap: fakeCap({ list: {} }).cap }).list(), null);
});

test('mailClient: open gibt opened zurück, wirft nie', async () => {
  const f = fakeCap({ open: { opened: true } });
  assert.equal(await mailClient({ cap: f.cap }).open('k1'), true);
  assert.deepEqual(f.calls[0], ['Mail', 'open', { key: 'k1' }]);
  assert.equal(await mailClient({ cap: fakeCap({ open: new Error('x') }).cap }).open('k'), false);
  const g = fakeCap({ openAccessSettings: new Error('x'), openAppInfo: new Error('y') });
  await mailClient({ cap: g.cap }).openAccessSettings();
  await mailClient({ cap: g.cap }).openAppInfo();
});
