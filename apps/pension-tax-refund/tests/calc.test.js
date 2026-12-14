// node apps/pension-tax-refund/tests/calc.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const P = require(path.join(__dirname, '..', 'calc.js'));
const M = 10000;

test('rate bands at the line', () => {
  assert.equal(P.rateOf('wage', 5500 * M), 0.15);
  assert.equal(P.rateOf('wage', 5500 * M + 1), 0.12);
  assert.equal(P.rateOf('income', 4500 * M), 0.15);
  assert.equal(P.rateOf('income', 4500 * M + 1), 0.12);
});

test('full 900만 in both bands', () => {
  const lo = P.calc({ kind: 'wage', income: 4000 * M, pension: 600 * M, irp: 300 * M });
  assert.equal(lo.eligible, 900 * M);
  assert.equal(lo.national, 1350000);
  assert.equal(lo.local, 135000);
  assert.equal(lo.refund, 1485000);
  assert.equal(lo.totalRate, 0.165);
  const hi = P.calc({ kind: 'wage', income: 8000 * M, pension: 600 * M, irp: 300 * M });
  assert.equal(hi.refund, 1188000);
  assert.equal(hi.totalRate, 0.132);
});

test('연금저축 above 600만 does not count; IRP fills to 900만', () => {
  const r = P.calc({ kind: 'wage', income: 4000 * M, pension: 900 * M, irp: 0 });
  assert.equal(r.pensionEl, 600 * M);
  assert.equal(r.eligible, 600 * M);
  assert.equal(r.pensionOver, 300 * M);
  assert.equal(r.room, 300 * M);
  assert.equal(r.roomRefund, 495000);
  const r2 = P.calc({ kind: 'wage', income: 4000 * M, pension: 200 * M, irp: 1000 * M });
  assert.equal(r2.irpEl, 700 * M);
  assert.equal(r2.notCounted, 300 * M);
  assert.equal(r2.room, 0);
});

test('ISA 전환 adds 10% up to 300만', () => {
  const r = P.calc({ kind: 'wage', income: 4000 * M, pension: 600 * M, irp: 300 * M, isa: 3000 * M });
  assert.equal(r.isaEl, 300 * M);
  assert.equal(r.eligible, 1200 * M);
  assert.equal(r.refund, 1980000);
  const r2 = P.calc({ kind: 'wage', income: 4000 * M, isa: 1000 * M });
  assert.equal(r2.isaEl, 100 * M);
});

test('결정세액 caps the credit', () => {
  const r = P.calc({ kind: 'wage', income: 3000 * M, pension: 600 * M, irp: 300 * M, tax: 500000 });
  assert.equal(r.capped, true);
  assert.equal(r.national, 500000);
  assert.equal(r.refund, 550000);
  assert.equal(r.lost, 1485000 - 550000);
  assert.equal(r.roomRefund, 0);
  const r2 = P.calc({ kind: 'wage', income: 3000 * M, pension: 300 * M, tax: 600000 });
  assert.equal(r2.capped, false);
  assert.equal(r2.national, 450000);
  assert.equal(r2.roomRefund, 165000);
});

test('bad input is zero; band table', () => {
  const r = P.calc({ income: 'abc', pension: -5, irp: null });
  assert.equal(r.refund, 0);
  assert.equal(r.kind, 'wage');
  assert.equal(P.band(600 * M, true), 990000);
  assert.equal(P.band(1200 * M, false), 1188000);
});
