/* MonoMint · 청약 가점 계산기 — scoring (v1.0.0)
   민영주택 가점제 84점: 무주택기간 32 + 부양가족 35 + 청약통장 가입기간 17.
   Pure functions, no DOM. Browser: window.CheongyakScore. Node: module.exports. */
(function (root) {
  'use strict';

  var RULES = {
    homelessMax: 32,     // 1년 미만 2점, 1년마다 +2점, 15년 이상 32점
    dependentsMax: 35,   // 0명 5점, 1명마다 +5점, 6명 이상 35점
    accountMax: 17,      // 6개월 미만 1점, 6개월~1년 2점, 1년마다 +1점, 15년 이상 17점
    spouseBonusMax: 3,   // 배우자 통장 가입기간 점수의 50%, 최대 3점 (합산 17점 이내)
    total: 84,
    homelessFromAge: 30
  };

  function clampInt(v, lo, hi) {
    v = Math.floor(Number(v) || 0);
    return Math.max(lo, Math.min(hi, v));
  }

  /* years of no-home ownership (counted from age 30 or marriage, whichever is first) */
  function homelessScore(o) {
    if (o.ownsHome) return 0;
    if (!o.married && Number(o.age) < RULES.homelessFromAge) return 0;
    var y = Math.max(0, Number(o.homelessYears) || 0);
    if (y < 1) return 2;
    return Math.min(RULES.homelessMax, 2 + 2 * Math.floor(y));
  }

  function dependentsScore(n) {
    return Math.min(RULES.dependentsMax, 5 + 5 * clampInt(n, 0, 99));
  }

  /* months of account membership → points */
  function accountScore(months) {
    var m = Math.max(0, Math.floor(Number(months) || 0));
    if (m < 6) return 1;
    if (m < 12) return 2;
    return Math.min(RULES.accountMax, Math.floor(m / 12) + 2);
  }

  function spouseBonus(months) {
    var m = Math.max(0, Math.floor(Number(months) || 0));
    if (!m) return 0;
    return Math.min(RULES.spouseBonusMax, Math.floor(accountScore(m) / 2));
  }

  /* points the next year would add, if nothing else changes */
  function nextYear(o, r) {
    var g = 0;
    if (r.homeless > 0 && r.homeless < RULES.homelessMax) g += 2;
    if (r.account < RULES.accountMax) g += 1;
    return g;
  }

  function band(total) {
    if (total >= 70) return 'top';
    if (total >= 60) return 'high';
    if (total >= 45) return 'mid';
    if (total >= 30) return 'low';
    return 'start';
  }

  function calc(o) {
    o = o || {};
    var accountMonths = Math.max(0, Math.floor(Number(o.accountMonths) || 0));
    var r = {
      homeless: homelessScore(o),
      dependents: dependentsScore(o.dependents),
      accountOwn: accountScore(accountMonths),
      spouse: o.married ? spouseBonus(o.spouseMonths) : 0
    };
    r.account = Math.min(RULES.accountMax, r.accountOwn + r.spouse);
    r.spouseUsed = r.account - r.accountOwn;
    r.total = r.homeless + r.dependents + r.account;
    r.band = band(r.total);
    r.gain = nextYear(o, r);
    r.homelessZero = r.homeless === 0 ? (o.ownsHome ? 'owns' : 'young') : '';
    return r;
  }

  var api = { RULES: RULES, calc: calc, homelessScore: homelessScore, dependentsScore: dependentsScore,
    accountScore: accountScore, spouseBonus: spouseBonus, band: band };
  if (root) root.CheongyakScore = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : this);
