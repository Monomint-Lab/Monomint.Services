/* MonoMint · 연금저축·IRP·ISA 절세 환급 계산기 — the arithmetic (v1.0.0)
   No DOM. The page loads it as window.PensionTax; Node tests require it.

   Rules for the 2026 tax year (연말정산 in early 2027). A simulation only:
   - 연금저축 counts up to 6,000,000 won a year.
   - 연금저축 + IRP together count up to 9,000,000 won a year.
   - Money moved from a matured ISA into a pension account adds 10% of the
     amount moved, up to 3,000,000 won, on top of the 9,000,000.
   - Credit rate 15% when 총급여 ≤ 55,000,000 (wage only) or 종합소득금액 ≤
     45,000,000 (other income), otherwise 12%. 지방소득세 adds 10% of the
     credit, so 16.5% / 13.2% in total.
   - The credit can't exceed the tax actually owed (결정세액), when given.
   All amounts are whole won. */
(function (root) {
  'use strict';
  var RULES = {
    year: 2026,
    pensionCap: 6000000,
    totalCap: 9000000,
    isaRate: 0.1,
    isaCap: 3000000,
    lowWage: 55000000,
    lowIncome: 45000000,
    rateLow: 0.15,
    rateHigh: 0.12,
    localRate: 0.1
  };

  function won(v) {
    var n = Math.floor(Number(v));
    return isFinite(n) && n > 0 ? n : 0;
  }
  function isLow(kind, income) {
    return kind === 'income' ? won(income) <= RULES.lowIncome : won(income) <= RULES.lowWage;
  }
  function rateOf(kind, income) {
    return isLow(kind, income) ? RULES.rateLow : RULES.rateHigh;
  }
  /* National credit → total back with 지방소득세, in whole won. */
  function withLocal(national) {
    return national + Math.floor(national * RULES.localRate);
  }

  function calc(o) {
    o = o || {};
    var kind = o.kind === 'income' ? 'income' : 'wage';
    var income = won(o.income), pension = won(o.pension), irp = won(o.irp), isa = won(o.isa);
    var hasTax = o.tax !== null && o.tax !== undefined && o.tax !== '' && isFinite(Number(o.tax));
    var tax = hasTax ? won(o.tax) : null;
    var rate = rateOf(kind, income);

    var pensionEl = Math.min(pension, RULES.pensionCap);
    var baseEl = Math.min(pensionEl + irp, RULES.totalCap);
    var irpEl = baseEl - pensionEl;
    var isaEl = Math.min(Math.floor(isa * RULES.isaRate), RULES.isaCap);
    var eligible = baseEl + isaEl;

    var full = Math.floor(eligible * rate);
    var national = full, capped = false;
    if (tax !== null && national > tax) { national = tax; capped = true; }
    var local = Math.floor(national * RULES.localRate);

    var room = RULES.totalCap - baseEl;               // more 연금저축/IRP that would still count
    var roomRefund = capped ? 0 : withLocal(Math.floor(room * rate));
    if (!capped && tax !== null) roomRefund = Math.min(roomRefund, withLocal(Math.max(0, tax - national)));

    return {
      year: RULES.year,
      kind: kind,
      low: rate === RULES.rateLow,
      rate: rate,
      totalRate: Math.round(rate * (1 + RULES.localRate) * 1000) / 1000,
      pensionEl: pensionEl,
      irpEl: irpEl,
      isaEl: isaEl,
      eligible: eligible,
      pensionOver: pension - pensionEl,                // 연금저축 above 600만, not counted as 연금저축
      notCounted: pension + irp - baseEl,              // paid but above the 900만 line
      national: national,
      local: local,
      refund: national + local,
      capped: capped,
      lost: capped ? withLocal(full) - (national + local) : 0,
      room: room,
      roomRefund: roomRefund
    };
  }

  /* Refund for paying `amount` (연금저축 first up to 600만, the rest to IRP)
     in each income band — the table under the result. */
  function band(amount, low) {
    var a = won(amount);
    var el = Math.min(a, RULES.totalCap);
    return withLocal(Math.floor(el * (low ? RULES.rateLow : RULES.rateHigh)));
  }

  var api = { RULES: RULES, calc: calc, band: band, rateOf: rateOf, isLow: isLow, won: won };
  root.PensionTax = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
