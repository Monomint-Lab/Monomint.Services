/* MonoMint · 경조사비·명절 용돈 가이드 — amounts (v1.0.0)
   Common ranges, not rules: each cell is [low, high] in 만원 for one
   envelope (or one child), by relationship and how close you are
   (0 보통 · 1 친함 · 2 아주 가까움). Pure functions, no DOM.
   Browser: window.GiftMoney. Node: module.exports. */
(function (root) {
  'use strict';

  var EVENT_RELS = ['acq', 'coworker', 'friend', 'relative', 'family'];
  var KID_RELS = ['preschool', 'elem', 'middle', 'high', 'college', 'parents'];

  var TABLE = {
    wedding: {
      acq:      [[5, 5],   [5, 10],  [10, 10]],
      coworker: [[5, 10],  [10, 10], [10, 15]],
      friend:   [[5, 10],  [10, 15], [15, 20]],
      relative: [[10, 10], [10, 20], [20, 30]],
      family:   [[20, 30], [30, 50], [50, 100]]
    },
    funeral: {
      acq:      [[5, 5],   [5, 10],  [10, 10]],
      coworker: [[5, 5],   [5, 10],  [10, 10]],
      friend:   [[5, 10],  [10, 10], [10, 20]],
      relative: [[10, 10], [10, 20], [20, 30]],
      family:   [[20, 30], [30, 50], [50, 100]]
    },
    dol: {
      acq:      [[5, 5],   [5, 5],   [5, 10]],
      coworker: [[5, 5],   [5, 10],  [10, 10]],
      friend:   [[5, 10],  [10, 10], [10, 20]],
      relative: [[10, 10], [10, 20], [20, 30]],
      family:   [[10, 20], [20, 30], [30, 50]]
    },
    holiday: {
      preschool: [[1, 2],   [2, 3],   [3, 5]],
      elem:      [[2, 3],   [3, 5],   [5, 5]],
      middle:    [[5, 5],   [5, 10],  [10, 10]],
      high:      [[5, 10],  [10, 10], [10, 20]],
      college:   [[10, 10], [10, 20], [20, 30]],
      parents:   [[10, 20], [20, 30], [30, 50]]
    }
  };
  /* each extra person at a meal (wedding, 돌) adds about this much */
  var EXTRA = { wedding: [5, 10], dol: [5, 10] };
  var OCCASIONS = ['seol', 'chuseok', 'wedding', 'funeral', 'dol'];

  function kindOf(occ) { return occ === 'seol' || occ === 'chuseok' ? 'holiday' : occ; }
  function relsOf(occ) { return kindOf(occ) === 'holiday' ? KID_RELS : EVENT_RELS; }

  /* a tidy single amount inside [lo, hi]: 1~5만 by 1만, above by 5만;
     a tie rounds down, so the suggestion stays modest */
  function pick(lo, hi) {
    var mid = (lo + hi) / 2;
    var step = mid <= 5 ? 1 : 5;
    var v = Math.ceil(mid / step - 0.5) * step;
    return Math.max(lo, Math.min(hi, v));
  }

  function calc(o) {
    o = o || {};
    var occ = OCCASIONS.indexOf(o.occasion) >= 0 ? o.occasion : 'wedding';
    var kind = kindOf(occ);
    var rels = relsOf(occ);
    var rel = rels.indexOf(o.rel) >= 0 ? o.rel : rels[0];
    var close = Math.max(0, Math.min(2, Math.floor(Number(o.close) || 0)));
    var people = Math.max(1, Math.min(20, Math.floor(Number(o.people) || 1)));
    var attend = o.attend !== false;
    var cell = TABLE[kind][rel][close];
    var lo = cell[0], hi = cell[1];
    var r = { occasion: occ, kind: kind, rel: rel, close: close, people: people, attend: attend, perPerson: false };

    if (kind === 'holiday') {
      r.perPerson = true;
      r.each = [lo, hi];
      r.eachPick = pick(lo, hi);
      r.lo = lo * people; r.hi = hi * people; r.pick = r.eachPick * people;
    } else {
      if (EXTRA[kind]) {
        if (!attend) { lo = Math.max(5, lo - 5); hi = Math.max(5, hi - 5); people = 1; r.people = 1; }
        else if (people > 1) { lo += EXTRA[kind][0] * (people - 1); hi += EXTRA[kind][1] * (people - 1); }
      }
      r.lo = lo; r.hi = hi; r.pick = pick(lo, hi);
      if (kind === 'funeral') r.odd = r.pick < 10 && r.pick % 2 === 0;
    }
    return r;
  }

  var api = { TABLE: TABLE, EXTRA: EXTRA, OCCASIONS: OCCASIONS, EVENT_RELS: EVENT_RELS, KID_RELS: KID_RELS,
    kindOf: kindOf, relsOf: relsOf, pick: pick, calc: calc };
  if (root) root.GiftMoney = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : this);
