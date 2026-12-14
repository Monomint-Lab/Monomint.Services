/* MonoMint · AI 도구 최저가 추천기 — screen (v1.0.0)
   Loads data/tools.json (same folder, no other request), runs engine.js and
   draws the three picks and the comparison table. Nothing is stored; GA4 gets
   only the event names router_result and router_outbound with app_id. */
(function () {
  'use strict';
  var APP_ID = '15-ai-tool-router';
  var URL = 'https://monomint-lab.github.io/Monomint.Services/apps/15-ai-tool-router/';
  var R = window.AiRouter;
  var I = window.MonoMintI18n || { lang: 'ko', t: function (k) { return k; }, onChange: function () {} };
  function t(k, v) { return I.t(k, v); }
  function en() { return I.lang === 'en'; }
  function $(id) { return document.getElementById(id); }
  function all(sel) { return [].slice.call(document.querySelectorAll(sel)); }
  function track(name) {
    try { if (typeof window.gtag === 'function') window.gtag('event', name, { app_id: APP_ID }); } catch (e) {}
  }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function localToday() {
    var d = new Date();
    var p = function (n) { return (n < 10 ? '0' : '') + n; };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }

  var data = null;
  var st = { purpose: null, budget: 'free', priority: 'price', scope: 'this', sort: 'price', freeOnly: false };
  var today = localToday();
  var reported = false;
  var picks = [];

  /* ---------- text helpers ---------- */
  function nameOf(tool) { return en() && tool.name_en ? tool.name_en : tool.name; }
  function price(p) {
    if (!p || typeof p.price !== 'number') return t('unknown');
    var n = p.price % 1 ? p.price.toFixed(2) : String(p.price);
    if (p.currency === 'USD') return '$' + n;
    if (p.currency === 'EUR') return '€' + n;
    return R.fmtKrw(p.price) + (en() ? ' KRW' : '원');
  }
  function limitText(tool) {
    if (tool.free && tool.free.has === false) return (tool.free.limit && tool.free.limit[I.lang]) || t('pick.limitNone');
    var l = tool.free && tool.free.limit && tool.free.limit[en() ? 'en' : 'ko'];
    return l || t('unknown');
  }
  function costText(tool, fit) {
    if (fit.kind === 'free') return t('pick.cost.free');
    if (fit.krw === null) return t('pick.cost.unknown', { plan: tool.paid.plan });
    return t('pick.cost.paid', { plan: tool.paid.plan, price: price(tool.paid) });
  }

  /* ---------- controls ---------- */
  function syncPressed() {
    all('#purposeBtns button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-purpose') === st.purpose)); });
    all('#budgetSeg button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-budget') === st.budget)); });
    all('#prioritySeg button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-priority') === st.priority)); });
    all('#sortSeg button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-sort') === st.sort)); });
    $('scopeSel').value = st.scope;
    $('freeOnly').checked = st.freeOnly;
  }

  /* ---------- picks ---------- */
  function renderPicks() {
    var list = $('picks');
    if (!data || !st.purpose) {
      picks = [];
      list.innerHTML = '';
      $('outEmpty').hidden = false;
      $('outSum').hidden = true;
      $('outFew').hidden = true;
      $('outBasis').hidden = true;
      $('outActions').hidden = true;
      return;
    }
    picks = R.recommend(data, st.purpose, st.budget, st.priority, 3);
    $('outEmpty').hidden = true;
    $('outBasis').hidden = false;
    $('outActions').hidden = false;
    $('outSum').hidden = false;
    $('outSum').textContent = t('out.sum', { purpose: t('p.' + st.purpose), budget: t('b.' + st.budget), priority: t('pr.' + st.priority) });
    $('outFew').hidden = picks.length >= 3;
    $('outFew').textContent = t('out.few', { n: picks.length });
    list.innerHTML = picks.map(function (r, i) {
      var tool = r.tool, f = r.fit;
      var stale = R.isStale(tool, today, data.stale_days);
      var age = R.daysOld(tool.checked, today);
      var krw = f.kind === 'paid' && f.krw !== null && tool.paid.currency !== 'KRW'
        ? '<p class="pk-krw">' + esc(t('pick.krw', { krw: R.fmtKrw(f.krw) })) + '</p>' : '';
      var up = f.kind === 'free' && tool.paid
        ? '<p class="pk-up">' + esc(typeof tool.paid.price === 'number'
            ? t('pick.upgrade', { plan: tool.paid.plan, price: price(tool.paid) })
            : t('pick.cost.unknown', { plan: tool.paid.plan })) + '</p>' : '';
      return '<li class="pick" data-id="' + esc(tool.id) + '">' +
        '<div class="pk-head"><span class="pk-no">' + (i + 1) + '</span>' +
        '<div class="pk-name"><b>' + esc(nameOf(tool)) + '</b><i>' + esc(tool.vendor) + '</i></div></div>' +
        '<p class="pk-cost">' + esc(costText(tool, f)) + '</p>' + krw + up +
        '<dl class="pk-dl"><dt>' + esc(t('pick.limit')) + '</dt><dd class="pk-limit">' + esc(limitText(tool)) + '</dd>' +
        '<dt>' + esc(t('pick.why')) + '</dt><dd class="pk-why">' + esc(t('why.' + r.reason)) + '</dd></dl>' +
        '<p class="pk-date">' + esc(t('pick.checked', { date: tool.checked })) + '</p>' +
        (stale ? '<p class="pk-stale" role="note">' + esc(t('pick.stale', { n: age === null ? '?' : age })) + '</p>' : '') +
        '<a class="btn-sm pk-link" href="' + esc(tool.source) + '" target="_blank" rel="noopener noreferrer" data-out="' + esc(tool.id) + '">' +
        esc(t('pick.link')) + ' <span aria-hidden="true">↗</span></a>' +
        '</li>';
    }).join('');
    if (!reported && picks.length) { reported = true; track('router_result'); }
  }

  /* ---------- comparison table ---------- */
  function renderTable() {
    var tb = $('cmpBody');
    if (!data) { tb.innerHTML = ''; return; }
    var scope = st.scope === 'all' || !st.purpose ? 'all' : st.purpose;
    var rows = R.table(data, scope, st.sort, st.freeOnly);
    $('cmpNone').hidden = rows.length > 0;
    tb.innerHTML = rows.map(function (r) {
      var tool = r.tool;
      var free = tool.free.has === true ? t('cmp.yes') : tool.free.has === false ? t('cmp.no') : t('unknown');
      var paid = !tool.paid ? t('cmp.noPaid') : (typeof tool.paid.price === 'number'
        ? tool.paid.plan + ' ' + price(tool.paid) : tool.paid.plan + ' · ' + t('unknown'));
      var stale = R.isStale(tool, today, data.stale_days);
      return '<tr data-id="' + esc(tool.id) + '">' +
        '<th scope="row"><a href="' + esc(tool.source) + '" target="_blank" rel="noopener noreferrer" data-out="' + esc(tool.id) + '">' + esc(nameOf(tool)) + '</a></th>' +
        '<td class="c-free' + (tool.free.has === true ? ' yes' : '') + '">' + esc(free) + '</td>' +
        '<td>' + esc(paid) + '</td>' +
        '<td class="c-date' + (stale ? ' stale' : '') + '">' + esc(tool.checked.slice(2)) + '</td></tr>';
    }).join('');
  }

  function render() { syncPressed(); renderPicks(); renderTable(); }

  /* ---------- copy / share ---------- */
  function resultText() {
    var lines = [t('share.title') + ' — ' + $('outSum').textContent];
    picks.forEach(function (r, i) {
      lines.push((i + 1) + '. ' + nameOf(r.tool) + ' — ' + costText(r.tool, r.fit) + ' · ' + t('pick.limit') + ': ' + limitText(r.tool) +
                 ' (' + t('pick.checked', { date: r.tool.checked }) + ')');
    });
    lines.push(t('out.basis'));
    lines.push(URL);
    return lines.join('\n');
  }
  function toast(msg) {
    var el = $('toast');
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toast.timer);
    toast.timer = setTimeout(function () { el.hidden = true; }, 1800);
  }
  function fallbackCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); } catch (e) {}
    document.body.removeChild(ta);
  }
  function copy(text) {
    var done = function () { toast(t('toast.copied')); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { fallbackCopy(text); done(); });
    } else { fallbackCopy(text); done(); }
  }
  function share() {
    var text = resultText();
    if (navigator.share) {
      navigator.share({ title: t('share.title'), text: text }).then(function () { toast(t('toast.shared')); }, function () {});
    } else {
      copy(text);
    }
  }

  function boot() {
    all('#purposeBtns button').forEach(function (b) {
      b.addEventListener('click', function () {
        var first = !st.purpose;
        st.purpose = b.getAttribute('data-purpose');
        render();
        if (first) {
          var s = $('result');
          try { s.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) { s.scrollIntoView(); }
        }
      });
    });
    all('#budgetSeg button').forEach(function (b) {
      b.addEventListener('click', function () { st.budget = b.getAttribute('data-budget'); render(); });
    });
    all('#prioritySeg button').forEach(function (b) {
      b.addEventListener('click', function () { st.priority = b.getAttribute('data-priority'); render(); });
    });
    all('#sortSeg button').forEach(function (b) {
      b.addEventListener('click', function () { st.sort = b.getAttribute('data-sort'); render(); });
    });
    $('scopeSel').addEventListener('change', function () { st.scope = $('scopeSel').value; render(); });
    $('freeOnly').addEventListener('change', function () { st.freeOnly = $('freeOnly').checked; render(); });
    document.addEventListener('click', function (e) {
      var a = e.target.closest ? e.target.closest('a[data-out]') : null;
      if (a) track('router_outbound');
    });
    $('copyBtn').addEventListener('click', function () { if (picks.length) copy(resultText()); });
    $('shareBtn').addEventListener('click', function () { if (picks.length) share(); });
    I.onChange(render);
    render();
    fetch('data/tools.json?v=1.0.0', { cache: 'no-cache' }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then(function (d) {
      data = d;
      render();
      document.documentElement.setAttribute('data-ready', '1');
    }, function () {
      toast(t('toast.load'));
      document.documentElement.setAttribute('data-ready', '0');
    });
  }

  /* QA hook (tools/qa.py): the state, the picks as plain data, the copy text
     and a fixed "today" for the stale-date warning. */
  window.RouterApp = {
    state: function () { return JSON.parse(JSON.stringify(st)); },
    picks: function () {
      return picks.map(function (r) { return { id: r.tool.id, kind: r.fit.kind, krw: r.fit.krw, reason: r.reason, checked: r.tool.checked }; });
    },
    text: function () { return resultText(); },
    setToday: function (d) { today = d; render(); },
    data: function () { return data; }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
