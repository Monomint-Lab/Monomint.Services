/* node apps/cheongyak-score/tests/calc.test.js */
'use strict';
var assert = require('assert');
var C = require('../calc.js');
var n = 0;
function t(name, fn) { fn(); n++; console.log('ok', n, name); }

t('homeless points', function () {
  assert.strictEqual(C.homelessScore({ age: 35, homelessYears: 0.5 }), 2);
  assert.strictEqual(C.homelessScore({ age: 35, homelessYears: 1 }), 4);
  assert.strictEqual(C.homelessScore({ age: 45, homelessYears: 14.9 }), 30);
  assert.strictEqual(C.homelessScore({ age: 50, homelessYears: 20 }), 32);
  assert.strictEqual(C.homelessScore({ age: 28, married: false, homelessYears: 3 }), 0);
  assert.strictEqual(C.homelessScore({ age: 28, married: true, homelessYears: 3 }), 8);
  assert.strictEqual(C.homelessScore({ age: 40, ownsHome: true, homelessYears: 9 }), 0);
});
t('dependents points', function () {
  assert.strictEqual(C.dependentsScore(0), 5);
  assert.strictEqual(C.dependentsScore(3), 20);
  assert.strictEqual(C.dependentsScore(6), 35);
  assert.strictEqual(C.dependentsScore(9), 35);
});
t('account points', function () {
  assert.strictEqual(C.accountScore(5), 1);
  assert.strictEqual(C.accountScore(6), 2);
  assert.strictEqual(C.accountScore(12), 3);
  assert.strictEqual(C.accountScore(14 * 12), 16);
  assert.strictEqual(C.accountScore(15 * 12), 17);
  assert.strictEqual(C.accountScore(30 * 12), 17);
});
t('spouse bonus caps at 3 and total account at 17', function () {
  assert.strictEqual(C.spouseBonus(0), 0);
  assert.strictEqual(C.spouseBonus(24), 2);
  assert.strictEqual(C.spouseBonus(15 * 12), 3);
  var r = C.calc({ married: true, age: 40, homelessYears: 10, dependents: 2, accountMonths: 15 * 12, spouseMonths: 15 * 12 });
  assert.strictEqual(r.account, 17);
  assert.strictEqual(r.spouseUsed, 0);
  var s = C.calc({ married: true, age: 40, homelessYears: 10, dependents: 2, accountMonths: 5 * 12, spouseMonths: 15 * 12 });
  assert.strictEqual(s.account, 10);
  assert.strictEqual(s.spouseUsed, 3);
});
t('full 84', function () {
  var r = C.calc({ married: true, age: 55, homelessYears: 20, dependents: 6, accountMonths: 200 });
  assert.strictEqual(r.total, 84);
  assert.strictEqual(r.band, 'top');
  assert.strictEqual(r.gain, 0);
});
t('typical: 36, married, 2 kids, 6y homeless, 8y account', function () {
  var r = C.calc({ married: true, age: 36, homelessYears: 6, dependents: 3, accountMonths: 96 });
  assert.strictEqual(r.homeless, 14);
  assert.strictEqual(r.dependents, 20);
  assert.strictEqual(r.account, 10);
  assert.strictEqual(r.total, 44);
  assert.strictEqual(r.band, 'low');
  assert.strictEqual(r.gain, 3);
});
t('single under 30', function () {
  var r = C.calc({ married: false, age: 27, homelessYears: 0, dependents: 0, accountMonths: 30 });
  assert.strictEqual(r.total, 0 + 5 + 4);
  assert.strictEqual(r.homelessZero, 'young');
  assert.strictEqual(r.band, 'start');
});
console.log('all', n, 'passed');
