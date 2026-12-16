/* MonoMint · 연말정산 서류 챙김이 — screen (v1.0.0)
   Buttons only: child stage, kinds of academy, situations. Every press
   re-runs docs.js and redraws the verdicts and the document cards. Nothing
   is stored or sent; GA4 sees the page view only (no custom events). */
(function () {
  'use strict';
  var D = window.YearEndDocs;
  var URL = 'https://monomint-lab.github.io/Monomint.Services/apps/18-yearend-docs/';
  var st = { stage: 'none', academies: [], situations: [] };
  var last = null;

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function toggle(list, id) {
    var i = list.indexOf(id);
    if (i >= 0) list.splice(i, 1); else list.push(id);
  }
  var STATUS = { yes: '대상이 될 수 있어요', no: '대상 아님', check: '국세청 확인' };

  function buttons() {
    $('stageBtns').innerHTML = D.STAGES.map(function (s) {
      return '<button type="button" data-stage="' + s.id + '" aria-pressed="false">' + esc(s.label) + '</button>';
    }).join('');
    $('acadBtns').innerHTML = D.ACADEMIES.map(function (a) {
      return '<button type="button" data-acad="' + a.id + '" aria-pressed="false"><b>' + esc(a.label) + '</b>' +
        (a.hint ? '<small>' + esc(a.hint) + '</small>' : '') + '</button>';
    }).join('');
    $('sitBtns').innerHTML = D.SITUATIONS.map(function (s) {
      return '<button type="button" data-sit="' + s.id + '" aria-pressed="false">' + esc(s.label) + '</button>';
    }).join('');
  }

  function render() {
    var r = D.check(st);
    last = r;
    [].forEach.call(document.querySelectorAll('[data-stage]'), function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-stage') === r.stage)); });
    [].forEach.call(document.querySelectorAll('[data-acad]'), function (b) { b.setAttribute('aria-pressed', String(st.academies.indexOf(b.getAttribute('data-acad')) >= 0)); });
    [].forEach.call(document.querySelectorAll('[data-sit]'), function (b) { b.setAttribute('aria-pressed', String(st.situations.indexOf(b.getAttribute('data-sit')) >= 0)); });
    $('acadRow').hidden = r.stage === 'none';

    $('verdicts').innerHTML = r.verdicts.map(function (v) {
      var a = D.ACADEMIES.filter(function (x) { return x.id === v.kind; })[0];
      return '<li class="verdict verdict--' + v.status + '" data-kind="' + v.kind + '" data-status="' + v.status + '">' +
        '<div class="v-top"><b>' + esc(a.label) + '</b><span class="v-badge">' + esc(STATUS[v.status]) + '</span></div>' +
        '<p>' + esc(v.text) + '</p></li>';
    }).join('');

    $('outCount').textContent = String(r.docs.length);
    $('outEmpty').hidden = !r.empty;
    $('docs').innerHTML = r.docs.map(function (d) {
      return '<li class="doc" data-doc="' + d.id + '"><h3>' + esc(d.title) + '</h3><dl>' +
        '<div><dt>발급처</dt><dd>' + esc(d.where) + '</dd></div>' +
        '<div><dt>서류</dt><dd>' + esc(d.paper) + '</dd></div>' +
        '<div><dt>기한</dt><dd>' + esc(d.due) + '</dd></div></dl>' +
        (d.more ? '<p class="doc-more">' + esc(d.more) + '</p>' : '') + '</li>';
    }).join('');
    $('notes').innerHTML = r.notes.map(function (n) { return '<li>' + esc(n) + '</li>'; }).join('');
    $('copyBtn').disabled = r.empty;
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
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    document.body.removeChild(ta);
    return ok;
  }
  function copy(text) {
    var done = function () { toast('복사했어요'); };
    var fail = function () { toast(fallbackCopy(text) ? '복사했어요' : '복사가 막혔어요. 잠시 뒤 다시 눌러 주세요'); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, fail);
    else fail();
  }

  function boot() {
    buttons();
    $('checkLine').textContent = D.CHECK_LINE;
    $('dupLine').textContent = D.DUP_LINE;
    $('schedLine').textContent = D.SCHEDULE;
    $('disclaimer').textContent = D.DISCLAIMER;
    $('stageBtns').addEventListener('click', function (e) {
      var b = e.target.closest('[data-stage]');
      if (!b) return;
      st.stage = b.getAttribute('data-stage');
      if (st.stage === 'none') st.academies = [];
      render();
    });
    $('acadBtns').addEventListener('click', function (e) {
      var b = e.target.closest('[data-acad]');
      if (b) { toggle(st.academies, b.getAttribute('data-acad')); render(); }
    });
    $('sitBtns').addEventListener('click', function (e) {
      var b = e.target.closest('[data-sit]');
      if (b) { toggle(st.situations, b.getAttribute('data-sit')); render(); }
    });
    $('resetBtn').addEventListener('click', function () {
      st = { stage: 'none', academies: [], situations: [] };
      render();
    });
    $('copyBtn').addEventListener('click', function () {
      if (last && !last.empty) copy(D.listText(last) + '\n\n' + URL);
    });
    render();
  }

  window.YearEndApp = {
    result: function () { return last ? JSON.parse(JSON.stringify(last)) : null; },
    text: function () { return last ? D.listText(last) : ''; }
  };

  boot();
})();
