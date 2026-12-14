/* node --test apps/15-ai-tool-router/tests/engine.test.js */
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const R = require('../engine.js');
const data = require(path.join(__dirname, '..', 'data', 'tools.json'));
const ids = (list) => list.map((r) => r.tool.id);

test('tools.json: every tool has a source, a checked date, a price and a limit field', () => {
  assert.deepStrictEqual(R.validate(data), []);
  assert.ok(data.tools.length >= 12);
});

test('every purpose x budget gives at least one recommendation', () => {
  for (const p of data.purposes) {
    for (const b of data.budgets) {
      for (const pr of R.PRIORITIES) {
        assert.ok(R.recommend(data, p, b.id, pr).length >= 1, p + ' ' + b.id + ' ' + pr);
      }
    }
  }
});

test('writing at 0 won: three free tools, no paid one', () => {
  const r = R.recommend(data, 'write', 'free', 'price');
  assert.strictEqual(r.length, 3);
  assert.deepStrictEqual(ids(r), ['claude', 'gemini', 'chatgpt']);
  r.forEach((x) => assert.deepStrictEqual(x.fit, { kind: 'free', krw: 0 }));
});

test('budget 0 never shows a tool without a free plan', () => {
  for (const p of data.purposes) {
    for (const pr of R.PRIORITIES) {
      R.rank(data, p, 'free', pr).forEach((x) => {
        assert.strictEqual(x.tool.free.has, true, x.tool.id);
        assert.strictEqual(x.fit.krw, 0);
      });
    }
  }
});

test('paid plans count only when they fit the budget', () => {
  const fx = data.fx;
  assert.strictEqual(R.paidKrw(data.tools.find((t) => t.id === 'midjourney'), fx), 14500);
  const img10 = ids(R.rank(data, 'image', '10k', 'price'));
  assert.ok(img10.indexOf('midjourney') < 0);
  assert.ok(img10.indexOf('ideogram') < 0);
  const img30 = ids(R.rank(data, 'image', '30k', 'price'));
  assert.ok(img30.indexOf('midjourney') >= 0);
  assert.ok(img30.indexOf('ideogram') >= 0);
  const imgAny = ids(R.rank(data, 'image', 'any', 'price'));
  assert.deepStrictEqual(imgAny.slice(0, 2), ['gemini', 'canva']);
});

test('an unknown price only shows when the budget does not matter', () => {
  const otter = data.tools.find((t) => t.id === 'otter');
  assert.strictEqual(R.fit(otter, 30000, data.fx), null);
  assert.deepStrictEqual(R.fit(otter, null, data.fx), { kind: 'paid', krw: null });
  assert.ok(ids(R.rank(data, 'meeting', 'any', 'price')).indexOf('otter') >= 0);
  assert.ok(ids(R.rank(data, 'meeting', '30k', 'price')).indexOf('otter') < 0);
});

test('priority changes the order', () => {
  assert.strictEqual(R.recommend(data, 'translate', 'free', 'korean')[0].reason, 'korean_free');
  const lim = R.recommend(data, 'meeting', 'free', 'limit');
  assert.strictEqual(lim[0].tool.id, 'gemini-notebook');
  assert.strictEqual(lim[0].reason, 'limit_known');
  const code = ids(R.rank(data, 'code', 'any', 'limit'));
  assert.ok(code.indexOf('copilot') < code.indexOf('gemini-code-assist'));
});

test('stale dates: more than 60 days is stale', () => {
  assert.strictEqual(R.daysOld('2026-10-27', '2026-12-14'), 48);
  assert.strictEqual(R.isStale({ checked: '2026-10-27' }, '2026-12-14', 60), false);
  assert.strictEqual(R.isStale({ checked: '2026-10-27' }, '2026-12-27', 60), true);
  assert.strictEqual(R.isStale({ checked: 'x' }, '2026-12-14', 60), true);
});

test('comparison table: free first, then by price; free-only filter', () => {
  const rows = R.table(data, 'image', 'price', false);
  assert.deepStrictEqual(rows.map((r) => r.tool.id), ['gemini', 'canva', 'midjourney', 'ideogram']);
  const free = R.table(data, 'all', 'price', true);
  free.forEach((r) => assert.strictEqual(r.tool.free.has, true));
  assert.strictEqual(R.table(data, 'all', 'name', false).length, data.tools.length);
});

test('won formatting', () => {
  assert.strictEqual(R.fmtKrw(7236), '7,236');
  assert.strictEqual(R.fmtKrw(29000), '29,000');
});
