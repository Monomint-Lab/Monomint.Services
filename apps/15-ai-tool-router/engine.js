/* MonoMint · AI 도구 최저가 추천기 — recommendation engine (v1.0.0)
   Pure functions over data/tools.json. No network, no storage.
   Used by app.js in the browser (window.AiRouter) and by
   tests/engine.test.js in node (module.exports). */
(function (root) {
  'use strict';

  var PRIORITIES = ['price', 'korean', 'limit'];
  var DAY = 86400000;

  /* Monthly cost in won for the paid plan, or null when the price is not known. */
  function paidKrw(tool, fx) {
    var p = tool && tool.paid;
    if (!p || typeof p.price !== 'number') return null;
    var rate = p.currency === 'KRW' ? 1 : (fx && fx[p.currency]);
    if (typeof rate !== 'number') return null;
    return Math.round(p.price * rate);
  }

  function budgetMax(data, id) {
    var list = (data && data.budgets) || [];
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i].max;
    return undefined;
  }

  /* The cheapest way to use a tool within the budget:
     { kind: 'free' | 'paid', krw } or null when it does not fit. */
  function fit(tool, max, fx) {
    if (tool.free && tool.free.has === true) return { kind: 'free', krw: 0 };
    if (max === 0) return null;
    var k = paidKrw(tool, fx);
    if (k === null) return max === null ? { kind: 'paid', krw: null } : null;
    if (max === null || k <= max) return { kind: 'paid', krw: k };
    return null;
  }

  function limitKnown(tool) {
    return !!(tool.free && tool.free.has === true && tool.free.limit && tool.free.limit.ko);
  }

  /* Lower sorts first. */
  function key(tool, f, priority) {
    var cost = f.krw === null ? 1e12 : f.krw;
    var ko = tool.ko === true ? 0 : tool.ko === false ? 2 : 1;
    var lim = limitKnown(tool) ? 0 : 1;
    if (priority === 'korean') return [ko, cost, lim];
    if (priority === 'limit') return [lim, cost, ko];
    return [cost, lim, ko];
  }

  function cmp(a, b) {
    for (var i = 0; i < a.k.length; i++) if (a.k[i] !== b.k[i]) return a.k[i] - b.k[i];
    return a.order - b.order;
  }

  /* All tools that fit, best first: [{ tool, fit, reason }]. */
  function rank(data, purpose, budgetId, priority) {
    var max = budgetMax(data, budgetId);
    if (max === undefined) return [];
    var pr = PRIORITIES.indexOf(priority) >= 0 ? priority : 'price';
    var out = [];
    (data.tools || []).forEach(function (tool, order) {
      if ((tool.purposes || []).indexOf(purpose) < 0) return;
      var f = fit(tool, max, data.fx);
      if (!f) return;
      out.push({ tool: tool, fit: f, k: key(tool, f, pr), order: order });
    });
    out.sort(cmp);
    return out.map(function (r) { return { tool: r.tool, fit: r.fit, reason: reason(r.tool, r.fit, pr) }; });
  }

  function recommend(data, purpose, budgetId, priority, n) {
    return rank(data, purpose, budgetId, priority).slice(0, n || 3);
  }

  /* The key of the one-line reason (i18n: why.*). */
  function reason(tool, f, priority) {
    if (priority === 'korean' && tool.ko === true) return f.kind === 'free' ? 'korean_free' : 'korean_paid';
    if (priority === 'limit' && limitKnown(tool)) return 'limit_known';
    if (f.kind === 'free') return limitKnown(tool) ? 'free_known' : 'free';
    return f.krw === null ? 'paid_unknown' : 'paid';
  }

  function daysOld(checked, today) {
    var d = Date.parse(checked + 'T00:00:00Z');
    var t = Date.parse(today + 'T00:00:00Z');
    if (!isFinite(d) || !isFinite(t)) return null;
    return Math.floor((t - d) / DAY);
  }

  function isStale(tool, today, days) {
    var n = daysOld(tool.checked, today);
    return n === null ? true : n > (days || 60);
  }

  /* Comparison table rows: every tool for the purpose (or all with 'all'),
     sorted by 'price' (known price, then unknown) or 'name'. */
  function table(data, purpose, sort, freeOnly) {
    var rows = [];
    (data.tools || []).forEach(function (tool, order) {
      if (purpose !== 'all' && (tool.purposes || []).indexOf(purpose) < 0) return;
      if (freeOnly && !(tool.free && tool.free.has === true)) return;
      rows.push({ tool: tool, krw: paidKrw(tool, data.fx), order: order });
    });
    rows.sort(function (a, b) {
      if (sort === 'name') return String(a.tool.name).localeCompare(String(b.tool.name), 'ko');
      var fa = a.tool.free && a.tool.free.has === true ? 0 : 1;
      var fb = b.tool.free && b.tool.free.has === true ? 0 : 1;
      if (fa !== fb) return fa - fb;
      var ka = a.krw === null ? 1e12 : a.krw, kb = b.krw === null ? 1e12 : b.krw;
      if (ka !== kb) return ka - kb;
      return a.order - b.order;
    });
    return rows;
  }

  /* Data check used by the tests and by app.js before drawing:
     every tool has a source URL, a checked date and a price/limit field
     that is either a value or null (shown as 미확인), never missing. */
  function validate(data) {
    var errors = [];
    (data.tools || []).forEach(function (t) {
      if (!t.id || !t.name) errors.push((t.id || '?') + ': name');
      if (!/^https:\/\//.test(t.source || '')) errors.push(t.id + ': source');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(t.checked || '')) errors.push(t.id + ': checked');
      if (!t.free || !('has' in t.free) || !t.free.limit || !('ko' in t.free.limit) || !('en' in t.free.limit)) errors.push(t.id + ': free');
      if (t.paid !== null && (!t.paid || !('price' in t.paid) || !t.paid.plan || !t.paid.currency)) errors.push(t.id + ': paid');
      if (!Array.isArray(t.purposes) || !t.purposes.length) errors.push(t.id + ': purposes');
      (t.purposes || []).forEach(function (p) { if ((data.purposes || []).indexOf(p) < 0) errors.push(t.id + ': purpose ' + p); });
    });
    return errors;
  }

  function fmtKrw(n) {
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  var api = {
    PRIORITIES: PRIORITIES,
    paidKrw: paidKrw, budgetMax: budgetMax, fit: fit, limitKnown: limitKnown,
    rank: rank, recommend: recommend, reason: reason,
    daysOld: daysOld, isStale: isStale, table: table, validate: validate, fmtKrw: fmtKrw
  };
  root.AiRouter = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : this);
