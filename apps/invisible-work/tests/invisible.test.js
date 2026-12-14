/* Invisible Work Receipt — data and counting tests.
   Run: node --test apps/invisible-work/tests/   (Node's built-in runner only) */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

globalThis.window = globalThis;
require('../tasks.js');
const I = require('../audit.js');
const D = globalThis.InvisibleData;

test('36 tasks: 6 areas x 6, unique ids, bilingual, a standard card each', () => {
  assert.equal(D.TASKS.length, 36);
  assert.equal(D.AREAS.length, 6);
  const ids = new Set();
  for (const ar of D.AREAS) {
    assert.equal(D.TASKS.filter(t => t.area === ar).length, 6, ar);
    assert.ok(D.AREA_LABEL[ar].ko && D.AREA_LABEL[ar].en);
  }
  for (const t of D.TASKS) {
    assert.ok(!ids.has(t.id), 'duplicate ' + t.id);
    ids.add(t.id);
    assert.ok(t.ko && t.en && t.done.ko && t.done.en, t.id);
    assert.ok(!/[가-힣]/.test(t.en + t.done.en), t.id + ' EN has Hangul');
    assert.ok(I.stepsOf(t).length >= 2, t.id + ' needs at least two stages');
  }
  assert.equal(D.STARTERS.length, 3);
});

test('toggles only set the stages a task has, and toggle back off', () => {
  let m = I.empty();
  const idx = D.TASKS.findIndex(t => t.id === 'plan-01'); // notice + plan, no do
  m = I.toggle(m, idx, 'do');
  assert.equal(m[idx], 0);
  m = I.toggle(m, idx, 'notice');
  m = I.toggle(m, idx, 'plan');
  assert.equal(I.counts(m)[idx], 2);
  m = I.toggle(m, idx, 'plan');
  assert.ok(I.has(m, idx, 'notice') && !I.has(m, idx, 'plan'));
  assert.deepEqual(I.clean(m.map(() => 7)).map((v, i) => v === I.allowedMask(D.TASKS[i])), m.map(() => true));
});

test('compare code round-trips, 13 characters, initials optional', () => {
  for (let seed = 0; seed < 200; seed++) {
    const cnt = D.TASKS.map((t, i) => (seed * 7 + i * 13) % (I.stepsOf(t).length + 1));
    const code = I.encode(cnt);
    assert.equal(code.length, 13);
    assert.match(code, /^1[A-Za-z0-9_-]{12}$/);
    const back = I.decode('https://x.test/apps/invisible-work/?lang=en#p=' + code);
    assert.deepEqual(back.counts, cnt);
    assert.equal(back.initials, '');
  }
  const withInit = I.encode(D.TASKS.map(() => 1), 'j.k!');
  assert.ok(withInit.endsWith('.JK'));
  assert.equal(I.decode(withInit).initials, 'JK');
  assert.equal(I.decode('hello'), null);
  assert.equal(I.decode('1____________'), null, 'counts above a task\'s stages are refused');
});

test('receipt: carried, unowned, overlap, at most one handover per area', () => {
  const full = D.TASKS.map(t => I.stepsOf(t).length);
  const zero = D.TASKS.map(() => 0);
  const r = I.receipt(full, zero);
  assert.equal(r.carried, I.stepTotal());
  assert.equal(r.unowned.length, 0);
  assert.equal(r.overlap.length, 0);
  assert.equal(r.handover.length, 5);
  const areas = r.handover.map(id => I.get(id).area);
  assert.equal(new Set(areas).size, 5);
  assert.ok(r.handover.every(id => I.stepsOf(I.get(id)).length === 3), 'three-stage tasks come first');

  const both = I.receipt(D.TASKS.map(() => 1), D.TASKS.map(() => 1));
  assert.equal(both.overlap.length, 36);
  assert.equal(both.handover.length, 0);

  const none = I.receipt(zero, zero);
  assert.equal(none.unowned.length, 36);
  assert.equal(none.carried, 0);

  const alone = I.receipt(full, null);
  assert.equal(alone.alone, true);
  assert.equal(alone.carriedB, null);
  assert.equal(alone.handover.length, 5);
});

test('no ranking, percent or blame wording on screen or in the data', () => {
  const dir = path.join(__dirname, '..');
  const text = ['tasks.js', 'i18n.js', 'index.html', 'app.js'].map(f => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n');
  const screen = text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  for (const bad of ['더 많이', '불공평', '당신이 더', 'unfair', 'does more', 'you do more', '남편', '아내', '엄마가', '아빠가', 'husband', 'wife']) {
    assert.ok(!screen.toLowerCase().includes(bad.toLowerCase()), 'forbidden wording: ' + bad);
  }
});
