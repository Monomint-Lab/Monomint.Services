/* node --test apps/10-severance-leave/tests/severance.test.js
   NO.10 퇴직금·연차수당 계산기 — 계산 엔진(SevCalc) 단위 테스트.
   index.html 안의 순수 계산 엔진 SevCalc를 그대로 읽어 실행합니다(앱 코드 수정 0).
   고정값은 README·tools/qa.py의 회귀값과 같습니다:
     5년 근속(2021-12-01~2026-11-30, 월 350만·상여 350만·통상 280만)
       → 세전 18,760,273원 · 소득세 250,240원 · 지방소득세 25,020원 · 실수령 18,485,013원
     연차만 정산(2026-03-02~2026-12-31, 통상 250만, 3일 사용)
       → 9일 발생 · 6일 남음 · 574,164원 */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const HTML = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

function loadSevCalc() {
  const m = /var SevCalc = \(function \(\) \{[\s\S]*?\n\}\)\(\);/.exec(HTML);
  assert.ok(m, 'SevCalc engine block not found in apps/10-severance-leave/index.html');
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(m[0] + '\nthis.SevCalc = SevCalc;', ctx);
  return ctx.SevCalc;
}
const S = loadSevCalc();

test('engine exposes the pure API and the 2026 tax year', () => {
  for (const k of ['severance', 'leave', 'parseDate', 'addMonths', 'retirementTax']) {
    assert.equal(typeof S[k], 'function', k);
  }
  assert.equal(S.TAX_YEAR, 2026);
});

test('parseDate: accepts YYYY-MM-DD only, real calendar days, 1950..2100', () => {
  assert.equal(S.parseDate('2026-11-30'), Date.UTC(2026, 10, 30));
  assert.equal(S.parseDate(' 2026-01-01 '), Date.UTC(2026, 0, 1));
  assert.equal(S.parseDate('2024-02-29'), Date.UTC(2024, 1, 29), 'leap day');
  assert.equal(S.parseDate('2026-02-29'), null, 'not a leap year');
  assert.equal(S.parseDate('2026-13-01'), null);
  assert.equal(S.parseDate('2026-00-10'), null);
  assert.equal(S.parseDate('2026-1-1'), null, 'needs 2-digit month/day');
  assert.equal(S.parseDate('20260101'), null);
  assert.equal(S.parseDate('1949-12-31'), null);
  assert.equal(S.parseDate('2101-01-01'), null);
  assert.equal(S.parseDate(''), null);
  assert.equal(S.parseDate(null), null);
});

test('addMonths: end-of-month clamping and year rollover', () => {
  const iso = (t) => new Date(t).toISOString().slice(0, 10);
  assert.equal(iso(S.addMonths(Date.UTC(2026, 0, 31), 1)), '2026-02-28');
  assert.equal(iso(S.addMonths(Date.UTC(2024, 0, 31), 1)), '2024-02-29');
  assert.equal(iso(S.addMonths(Date.UTC(2026, 11, 31), 2)), '2027-02-28');
  assert.equal(iso(S.addMonths(Date.UTC(2024, 1, 29), 12)), '2025-02-28');
  assert.equal(iso(S.addMonths(Date.UTC(2026, 2, 1), -3)), '2025-12-01');
  assert.equal(iso(S.addMonths(Date.UTC(2026, 0, 15), 0)), '2026-01-15');
});

test('severance — 5-year preset regression (qa.py SEV_EXPECT)', () => {
  const r = S.severance({
    hire: '2021-12-01', end: '2026-11-30',
    monthly: 3500000, ordinary: 2800000, bonus: 3500000, leavePay: 0, hours: 8
  });
  assert.equal(r.ok, true);
  assert.equal(r.eligible, true);
  assert.equal(r.days, 1826);
  assert.equal(r.years, 5);
  assert.equal(r.periodStart, '2026-09-01');
  assert.equal(r.periodEnd, '2026-11-30');
  assert.equal(r.periodDays, 91);
  assert.equal(r.wage3, 11375000, '3개월 급여 = 3×350만 + 상여 3/12');
  assert.equal(r.avgDaily, 125000, '1일 평균임금 = 11,375,000 ÷ 91');
  assert.equal(r.ordDaily, 107177);
  assert.equal(r.monthHours, 209);
  assert.equal(r.useOrdinary, false, '평균임금이 통상임금보다 크면 평균임금');
  assert.equal(r.baseDaily, 125000);
  assert.equal(r.gross, 18760273);
  assert.equal(r.tax, 250240);
  assert.equal(r.local, 25020);
  assert.equal(r.net, 18485013);
  assert.equal(r.taxYear, 2026);
  assert.equal(r.taxDetail.serviceDeduction, 5000000);
});

test('severance — ordinary wage wins when its daily rate is higher', () => {
  const r = S.severance({
    hire: '2025-01-01', end: '2026-12-31',
    monthly: 3000000, ordinary: 5000000, bonus: 0, leavePay: 0, hours: 8
  });
  assert.equal(r.ok, true);
  assert.equal(r.eligible, true);
  assert.equal(r.periodDays, 92);
  assert.equal(r.avgDaily, 97826, '9,000,000 ÷ 92');
  assert.equal(r.ordDaily, 191388, '5,000,000 ÷ 209 × 8');
  assert.equal(r.useOrdinary, true);
  assert.equal(r.baseDaily, r.ordDaily);
  assert.equal(r.gross, Math.floor(r.ordDaily * 30 * r.days / 365));
  assert.ok(r.gross > Math.floor(r.avgDaily * 30 * r.days / 365));
});

test('severance — the 1-year boundary: exactly 1 year is eligible, one day short is not', () => {
  const base = { monthly: 3000000, ordinary: 0, bonus: 0, leavePay: 0, hours: 8 };
  const short = S.severance({ ...base, hire: '2026-01-02', end: '2026-12-31' });
  assert.equal(short.ok, true);
  assert.equal(short.eligible, false);
  assert.equal(short.gross, 0);
  assert.equal(short.tax, 0);
  assert.equal(short.local, 0);
  assert.equal(short.net, 0);
  assert.equal(short.taxDetail, null);

  const exact = S.severance({ ...base, hire: '2026-01-01', end: '2026-12-31' });
  assert.equal(exact.eligible, true);
  assert.equal(exact.years, 1);
  assert.equal(exact.days, 365);
  assert.ok(exact.gross > 0 && exact.net > 0 && exact.net < exact.gross);
});

test('severance — input errors are reported, not thrown', () => {
  /* results come from another VM realm, so copy into this one before deepEqual */
  const out = (x) => ({ ...x });
  assert.deepEqual(out(S.severance({ hire: 'nope', end: '2026-12-31', monthly: 3000000 })), { error: 'date' });
  assert.deepEqual(out(S.severance({ hire: '2026-01-01', end: 'bad', monthly: 3000000 })), { error: 'date' });
  assert.deepEqual(out(S.severance({ hire: '2026-12-31', end: '2026-01-02', monthly: 3000000 })), { error: 'order' });
  assert.deepEqual(out(S.severance({ hire: '2025-01-01', end: '2026-12-31', monthly: 0 })), { error: 'monthly' });
  assert.deepEqual(out(S.severance({ hire: '2025-01-01', end: '2026-12-31', monthly: 'abc' })), { error: 'monthly' });
});

test('severance — retirementTax matches the breakdown inside severance()', () => {
  const t = S.retirementTax(18760273, 5);
  assert.equal(t.tax, 250240);
  assert.equal(t.local, 25020);
  assert.equal(t.serviceDeduction, 5000000);
  assert.ok(t.converted > 0 && t.base > 0 && t.base < t.converted);
});

test('leave — "연차만 정산" preset regression (9 accrued, 3 used, 6 left, 574,164원)', () => {
  const r = S.leave({ hire: '2026-03-02', end: '2026-12-31', ordinary: 2500000, used: 3, hours: 8 });
  assert.equal(r.ok, true);
  assert.equal(r.days, 305);
  assert.equal(r.months, 9);
  assert.equal(r.years, 0);
  assert.equal(r.rule, 'monthly');
  assert.equal(r.accrued, 9);
  assert.equal(r.used, 3);
  assert.equal(r.remain, 6);
  assert.equal(r.ordDaily, 95694);
  assert.equal(r.monthHours, 209);
  assert.equal(r.hours, 8);
  assert.equal(r.pay, 574164);
});

test('leave — accrual ladder: monthly under 1 year, 15 days at 1yr, +1 every 2 years, cap 25', () => {
  const common = { ordinary: 2500000, used: 0, hours: 8 };
  const at = (hire, end) => S.leave({ ...common, hire, end });

  assert.equal(at('2026-12-01', '2026-12-31').accrued, 0, 'no anniversary yet');
  assert.equal(at('2026-01-15', '2026-12-14').accrued, 10, '11 months');
  assert.equal(at('2026-01-15', '2026-12-15').accrued, 11, '12th month accrues on the day');
  assert.equal(at('2026-01-15', '2026-12-31').accrued, 11, 'monthly accrual caps at 11');

  const y1 = at('2025-01-01', '2026-01-01');
  assert.equal(y1.years, 1);
  assert.equal(y1.accrued, 15);
  assert.equal(y1.rule, 'base');

  const y2 = at('2025-01-01', '2027-01-01');
  assert.equal(y2.years, 2);
  assert.equal(y2.accrued, 15);

  const y3 = at('2023-01-01', '2026-01-01');
  assert.equal(y3.years, 3);
  assert.equal(y3.accrued, 16);
  assert.equal(y3.rule, 'bonus');

  assert.equal(at('2021-01-01', '2026-01-01').accrued, 17, '5 years');
  assert.equal(at('2016-01-01', '2026-01-01').accrued, 19, '10 years');
  assert.equal(at('2006-01-01', '2026-01-01').accrued, 24, '20 years');
  assert.equal(at('2005-01-01', '2026-01-01').accrued, 25, '21 years hits the cap');
  assert.equal(at('1995-01-01', '2026-01-01').accrued, 25, 'never above 25');
});

test('leave — use, over-use, negative use and errors', () => {
  const base = { hire: '2025-01-01', end: '2026-01-01', ordinary: 2500000, hours: 8 };
  assert.equal(S.leave({ ...base, used: 15 }).remain, 0, 'cannot use more than accrued');
  assert.equal(S.leave({ ...base, used: 99 }).pay, 0);
  assert.equal(S.leave({ ...base, used: -3 }).remain, 15, 'negative use counts as 0');
  assert.equal(S.leave({ ...base, used: 0 }).pay, 15 * 95694);

  const out = (x) => ({ ...x });
  assert.deepEqual(out(S.leave({ hire: 'x', end: '2026-01-01', ordinary: 2500000 })), { error: 'date' });
  assert.deepEqual(out(S.leave({ hire: '2026-02-01', end: '2026-01-01', ordinary: 2500000 })), { error: 'order' });
  assert.deepEqual(out(S.leave({ hire: '2025-01-01', end: '2026-01-01', ordinary: 0 })), { error: 'ordinary' });
});

test('daily wage: weekly-hours formula (8h → 209h, 4h → 104h, 0 or 12h clamps to 8h)', () => {
  const base = { hire: '2026-03-02', end: '2026-12-31', ordinary: 2500000, used: 0 };
  const h8 = S.leave({ ...base, hours: 8 });
  const h4 = S.leave({ ...base, hours: 4 });
  const h0 = S.leave({ ...base, hours: 0 });
  const h12 = S.leave({ ...base, hours: 12 });
  assert.equal(h8.monthHours, 209);
  assert.equal(h4.monthHours, 104);
  assert.equal(h4.hours, 4);
  assert.equal(h4.ordDaily, Math.round(2500000 / 104 * 4));
  assert.equal(h0.monthHours, 209, '0 hours falls back to 8');
  assert.equal(h0.hours, 8);
  assert.equal(h12.monthHours, 209, '12 hours clamps to 8');
  assert.equal(h12.hours, 8);
});
