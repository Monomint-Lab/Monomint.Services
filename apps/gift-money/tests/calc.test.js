/* node apps/gift-money/tests/calc.test.js */
'use strict';
var assert = require('assert');
var G = require('../calc.js');
var n = 0;
function t(name, fn) { fn(); n++; console.log('ok', n, name); }

t('every cell is a sane range', function () {
  Object.keys(G.TABLE).forEach(function (k) {
    Object.keys(G.TABLE[k]).forEach(function (rel) {
      var prev = 0;
      G.TABLE[k][rel].forEach(function (c) {
        assert.ok(c[0] > 0 && c[0] <= c[1], k + rel);
        assert.ok(c[0] >= prev, k + rel + ' rises with closeness');
        prev = c[0];
      });
    });
  });
});
t('pick stays inside and is tidy', function () {
  assert.strictEqual(G.pick(5, 5), 5);
  assert.strictEqual(G.pick(5, 10), 5);
  assert.strictEqual(G.pick(10, 15), 10);
  assert.strictEqual(G.pick(2, 3), 2);
  assert.strictEqual(G.pick(1, 2), 1);
  assert.strictEqual(G.pick(30, 50), 40);
  assert.strictEqual(G.pick(50, 100), 75);
});
t('wedding: coworker, close, attending alone', function () {
  var r = G.calc({ occasion: 'wedding', rel: 'coworker', close: 1, people: 1, attend: true });
  assert.deepStrictEqual([r.lo, r.hi, r.pick], [10, 10, 10]);
});
t('wedding: friend, close, with 2 people', function () {
  var r = G.calc({ occasion: 'wedding', rel: 'friend', close: 1, people: 2, attend: true });
  assert.deepStrictEqual([r.lo, r.hi], [15, 25]);
  assert.strictEqual(r.pick, 20);
});
t('wedding: not attending drops 5만 but never under 5만', function () {
  var r = G.calc({ occasion: 'wedding', rel: 'coworker', close: 1, people: 3, attend: false });
  assert.deepStrictEqual([r.lo, r.hi, r.people], [5, 5, 1]);
  var a = G.calc({ occasion: 'wedding', rel: 'acq', close: 0, attend: false });
  assert.deepStrictEqual([a.lo, a.hi], [5, 5]);
});
t('funeral ignores head count', function () {
  var r = G.calc({ occasion: 'funeral', rel: 'friend', close: 1, people: 4 });
  assert.deepStrictEqual([r.lo, r.hi, r.pick], [10, 10, 10]);
});
t('holiday totals per child', function () {
  var r = G.calc({ occasion: 'seol', rel: 'elem', close: 1, people: 3 });
  assert.deepStrictEqual(r.each, [3, 5]);
  assert.strictEqual(r.eachPick, 4);
  assert.deepStrictEqual([r.lo, r.hi, r.pick], [9, 15, 12]);
  assert.strictEqual(r.perPerson, true);
});
t('unknown relation falls back to the first', function () {
  var r = G.calc({ occasion: 'chuseok', rel: 'friend' });
  assert.strictEqual(r.rel, 'preschool');
  var w = G.calc({ occasion: 'dol', rel: 'college' });
  assert.strictEqual(w.rel, 'acq');
});
console.log('all', n, 'passed');
