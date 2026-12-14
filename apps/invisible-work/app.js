/* invisible-work v1.0.0 — no server, no login, no upload.
   Saved: localStorage 'monomint.invisible.v1' (mode, this device's 36 checks,
          the other person's decoded counts, whether the receipt is open,
          the optional initials). Nothing else.
   Shared: location.hash '#p=<code>' — per-task stage counts only (audit.js).
   GA4 events carry an event name and app_id only (iw_start, iw_compare,
   receipt_share, pack_click): never a check, a code or initials (spec §2-4). */
(function () {
  'use strict';
  var STORE_KEY = 'monomint.invisible.v1';
  var APP_ID = 'invisible-work';
  /* The printable pack's checkout link (spec §7-4). Empty = the button stays
     hidden; Carpe.diem sets it once the product and account exist. */
  var PRICE_URL = '';
  var D = window.InvisibleData, V = window.Invisible;
  var $ = function (id) { return document.getElementById(id); };
  var I = window.MonoMintI18n || { lang: 'ko', t: function (k) { return k; }, onChange: function () {} };
  function t(k, v) { return I.t(k, v); }
  function lang() { return I.lang === 'en' ? 'en' : 'ko'; }
  function track(name) {
    try { if (typeof window.gtag === 'function') window.gtag('event', name, { app_id: APP_ID }); } catch (e) {}
  }

  var state = { mode: null, mine: V.empty(), partner: null, partnerInit: '', compared: false, initOn: false, initials: '' };
  var started = false;
  var lastReceipt = null;
  var drawn = [];

  /* ---------- storage ---------- */
  function save() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify({
        v: 1, mode: state.mode, mine: state.mine, partner: state.partner, partnerInit: state.partnerInit,
        compared: state.compared, initOn: state.initOn, initials: state.initials
      }));
    } catch (e) {}
  }
  function load() {
    try {
      var s = JSON.parse(localStorage.getItem(STORE_KEY) || 'null');
      if (!s || s.v !== 1) return;
      state.mode = s.mode === 'two' || s.mode === 'alone' ? s.mode : null;
      state.mine = V.clean(s.mine);
      state.partner = Array.isArray(s.partner) && s.partner.length === V.N ? s.partner.map(function (x) { return Math.max(0, Math.min(3, x | 0)); }) : null;
      state.partnerInit = V.cleanInitials(s.partnerInit);
      state.compared = !!s.compared;
      state.initOn = !!s.initOn;
      state.initials = V.cleanInitials(s.initials);
    } catch (e) {}
  }

  /* ---------- helpers ---------- */
  var toastTimer = null;
  function toast(msg) {
    var el = $('toast');
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.hidden = true; }, 2600);
  }
  function msg(key) {
    var el = $('cmpMsg');
    if (!key) { el.hidden = true; el.textContent = ''; return; }
    el.textContent = t(key);
    el.hidden = false;
  }
  function scrollTo(el) {
    try { el.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) {}
  }
  function areaName(ar) { return D.AREA_LABEL[ar][lang()]; }
  function labelA() {
    if (state.initOn && state.initials) return state.initials;
    return state.partner ? t('rc.a') : t('rc.me');
  }
  function labelB() {
    return (state.initOn && state.partnerInit) ? state.partnerInit : t('rc.b');
  }
  function myCode() {
    return V.encode(V.counts(state.mine), state.initOn ? state.initials : '');
  }
  function shareUrl() {
    var base = location.origin + location.pathname;
    return base + (lang() === 'en' ? '?lang=en' : '') + '#p=' + myCode();
  }

  /* ---------- who ---------- */
  function setMode(mode) {
    state.mode = mode;
    if (!started) { started = true; track('iw_start'); }
    save();
    renderMode();
  }
  function renderMode() {
    var two = state.mode === 'two', alone = state.mode === 'alone';
    $('modeTwo').setAttribute('aria-pressed', two ? 'true' : 'false');
    $('modeAlone').setAttribute('aria-pressed', alone ? 'true' : 'false');
    var note = $('modeNote');
    note.hidden = !state.mode;
    note.textContent = two ? t('who.twoNote') : (alone ? t('who.aloneNote') : '');
    $('check').hidden = !state.mode;
    $('compare').hidden = !state.mode;
    $('twoBox').hidden = !two;
    $('compareBtn').textContent = two ? t('cmp.go') : t('cmp.alone');
  }

  /* ---------- check ---------- */
  function renderTasks() {
    var box = $('areas');
    var html = '';
    for (var a = 0; a < D.AREAS.length; a++) {
      var ar = D.AREAS[a];
      html += '<fieldset class="area" data-area="' + ar + '"><legend>' + esc(areaName(ar)) + '</legend>';
      for (var i = 0; i < D.TASKS.length; i++) {
        var tk = D.TASKS[i];
        if (tk.area !== ar) continue;
        html += '<div class="task"><p id="tk-' + i + '">' + esc(tk[lang()]) + '</p><div class="steps" role="group" aria-labelledby="tk-' + i + '">';
        for (var s = 0; s < D.STEPS.length; s++) {
          var st = D.STEPS[s];
          if (tk.steps[st]) {
            html += '<button class="stp" type="button" data-i="' + i + '" data-s="' + st + '" aria-pressed="' +
              (V.has(state.mine, i, st) ? 'true' : 'false') + '">' + esc(t('step.' + st)) + '</button>';
          } else {
            html += '<span class="stp-none" aria-hidden="true">—</span>';
          }
        }
        html += '</div></div>';
      }
      html += '</fieldset>';
    }
    box.innerHTML = html;
    renderProgress();
  }
  function renderProgress() {
    var n = V.touched(state.mine);
    $('doneNum').textContent = n;
    $('doneFill').style.width = (n / V.N * 100) + '%';
    $('doneBar').setAttribute('aria-valuenow', String(n));
    $('myCode').value = myCode();
  }
  function onToggle(e) {
    var b = e.target.closest ? e.target.closest('.stp') : null;
    if (!b) return;
    var i = Number(b.getAttribute('data-i')), st = b.getAttribute('data-s');
    state.mine = V.toggle(state.mine, i, st);
    b.setAttribute('aria-pressed', V.has(state.mine, i, st) ? 'true' : 'false');
    if (!started) { started = true; track('iw_start'); }
    save();
    renderProgress();
    if (state.compared) renderReceipt();
  }

  /* ---------- compare ---------- */
  function readTheirs() {
    var raw = $('theirCode').value.trim();
    if (!raw) return null;
    return V.decode(raw);
  }
  function compare() {
    msg(null);
    if (!V.touched(state.mine)) { msg('cmp.empty'); return false; }
    var raw = $('theirCode').value.trim();
    if (state.mode === 'two' || raw) {
      var got = readTheirs();
      if (!got) { msg('cmp.bad'); return false; }
      state.partner = got.counts;
      state.partnerInit = got.initials;
    } else {
      state.partner = null;
      state.partnerInit = '';
    }
    state.compared = true;
    save();
    track('iw_compare');
    renderReceipt();
    scrollTo($('receipt'));
    try { $('receipt').focus({ preventScroll: true }); } catch (e2) {}
    return true;
  }

  /* ---------- receipt ---------- */
  function renderReceipt() {
    var open = state.compared;
    $('receiptBtn').disabled = !open;
    $('receiptHint').hidden = open;
    $('receipt').hidden = !open;
    $('handover').hidden = !open;
    if (!open) return;
    var a = V.counts(state.mine);
    var r = V.receipt(a, state.partner);
    lastReceipt = r;

    var tot = '';
    tot += box(r.carried, t('rc.carried'), 'CARRIED');
    if (r.alone) {
      tot += box(36 - V.touched(state.mine), t('rc.open'), 'OPEN');
      tot += box(r.handover.length, t('rc.whole'), 'WHOLE');
    } else {
      tot += box(r.unowned.length, t('rc.unowned'), 'UNOWNED');
      tot += box(r.overlap.length, t('rc.overlap'), 'OVERLAP');
    }
    $('totals').innerHTML = tot;

    var bars = '';
    for (var k = 0; k < D.AREAS.length; k++) {
      var ar = D.AREAS[k], row = r.areas[ar];
      bars += '<div class="ab-row"><span>' + esc(areaName(ar)) + '</span><div class="ab-bars">' +
        bar(labelA(), row.a, row.max, '') + (r.alone ? '' : bar(labelB(), row.b, row.max, ' is-b')) + '</div></div>';
    }
    $('areaBars').innerHTML = bars;

    var ids = r.alone ? openIds() : r.unowned;
    $('listTitle').textContent = r.alone ? t('rc.openList') : t('rc.unownedList');
    var li = '';
    for (var u = 0; u < ids.length; u++) li += '<li>' + esc(V.get(ids[u])[lang()]) + '</li>';
    $('unownedList').innerHTML = li || '<li>' + esc(t('rc.unownedNone')) + '</li>';

    renderHandover(r);
    drawReceipt(r);
    buildSheet(r);
  }
  function openIds() {
    var out = [];
    for (var i = 0; i < V.N; i++) if (!state.mine[i]) out.push(D.TASKS[i].id);
    return out;
  }
  function box(n, label, token) {
    return '<div><b>' + n + '</b><span>' + esc(label) + '</span><small>' + token + '</small></div>';
  }
  function bar(who, n, max, cls) {
    var w = max ? Math.round(n / max * 100) : 0;
    return '<div class="ab-bar' + cls + '"><span>' + esc(who) + '</span><i><b style="width:' + w + '%"></b></i><em>' + n + '</em></div>';
  }
  function renderHandover(r) {
    $('hoLede').textContent = r.alone ? t('ho.ledeAlone') : t('ho.lede');
    var html = '';
    for (var i = 0; i < r.handover.length; i++) {
      var tk = V.get(r.handover[i]);
      html += '<li><span class="ar">' + esc(areaName(tk.area)) + '</span><b>' + esc(tk[lang()]) + '</b>' +
        '<p class="std"><small>' + esc(t('ho.standard')) + '</small>' + esc(tk.done[lang()]) + '</p></li>';
    }
    $('hoList').innerHTML = html || '<li><b>' + esc(t('ho.none')) + '</b></li>';
    var st = '';
    for (var s = 0; s < D.STARTERS.length; s++) st += '<li>' + esc(D.STARTERS[s][lang()]) + '</li>';
    $('starters').innerHTML = st;
  }

  /* The 1080x1350 receipt: a paper strip on the dark brand ground. Everything
     drawn goes through text() so the QA can read back what the image says. */
  function drawReceipt(r) {
    var cv = $('receiptCanvas');
    var c = cv.getContext && cv.getContext('2d');
    if (!c) return;
    drawn = [];
    var W = cv.width, H = cv.height, L = 170, R = 910;
    var MONO = 'ui-monospace, "SFMono-Regular", Menlo, Consolas, "Noto Sans KR", "Apple SD Gothic Neo", monospace';
    c.fillStyle = '#060809';
    c.fillRect(0, 0, W, H);
    /* paper with a torn bottom edge */
    c.fillStyle = '#f4f1ea';
    c.beginPath();
    c.moveTo(130, 60); c.lineTo(950, 60); c.lineTo(950, 1270);
    for (var x = 950; x > 130; x -= 20) c.lineTo(x - 10, 1290), c.lineTo(x - 20, 1270);
    c.closePath();
    c.fill();

    function text(s, x, y, size, weight, align, color) {
      s = String(s);
      c.font = (weight || 'normal') + ' ' + size + 'px ' + MONO;
      c.textAlign = align || 'left';
      c.fillStyle = color || '#1d2422';
      c.textBaseline = 'alphabetic';
      var maxW = R - L;
      while (s.length > 1 && c.measureText(s).width > maxW) s = s.slice(0, -2) + '…';
      c.fillText(s, x, y);
      drawn.push(s);
    }
    function dash(y) {
      c.strokeStyle = '#8d918c';
      c.lineWidth = 2;
      c.setLineDash([10, 8]);
      c.beginPath(); c.moveTo(L, y); c.lineTo(R, y); c.stroke();
      c.setLineDash([]);
    }
    function row(token, label, n, y) {
      text(token, L, y, 34, 'bold', 'left');
      text(n, R, y, 40, 'bold', 'right');
      text(label, L, y + 30, 22, 'normal', 'left', '#56605c');
    }

    text('MONOMINT', W / 2, 130, 26, 'bold', 'center', '#17a184');
    text(t('rc.head'), W / 2, 180, 36, 'bold', 'center');
    text(t('rc.sub'), W / 2, 220, 24, 'normal', 'center', '#56605c');
    dash(250);
    row('CARRIED', t('rc.carried'), r.carried, 300);
    if (r.alone) {
      row('OPEN', t('rc.open'), 36 - V.touched(state.mine), 375);
      row('WHOLE', t('rc.whole'), r.handover.length, 450);
    } else {
      row('UNOWNED', t('rc.unowned'), r.unowned.length, 375);
      row('OVERLAP', t('rc.overlap'), r.overlap.length, 450);
    }
    dash(505);

    var y = 550, barX = 440, barW = 380;
    text(t('rc.areas'), L, y, 24, 'bold', 'left');
    y += 44;
    for (var k = 0; k < D.AREAS.length; k++) {
      var ar = D.AREAS[k], rw = r.areas[ar];
      text(areaName(ar), L, y + 8, 24, 'normal', 'left');
      var rows = r.alone ? [[labelA(), rw.a, '#17a184']] : [[labelA(), rw.a, '#17a184'], [labelB(), rw.b, '#7d8683']];
      for (var q = 0; q < rows.length; q++) {
        var by = y - 14 + q * 20 + (r.alone ? 6 : 0);
        c.fillStyle = '#dcd8cf';
        c.fillRect(barX, by, barW, 12);
        c.fillStyle = rows[q][2];
        c.fillRect(barX, by, rw.max ? Math.round(barW * rows[q][1] / rw.max) : 0, 12);
        text(rows[q][0], barX - 14, by + 12, 18, 'bold', 'right', '#56605c');
        text(rows[q][1], R, by + 12, 20, 'bold', 'right');
      }
      y += 64;
    }
    dash(y - 14);
    y += 26;
    var ids = r.alone ? openIds() : r.unowned;
    text(r.alone ? t('rc.openList') : t('rc.unownedList'), L, y, 24, 'bold', 'left');
    y += 38;
    if (!ids.length) { text(t('rc.unownedNone'), L, y, 22, 'normal', 'left', '#56605c'); y += 34; }
    for (var u = 0; u < Math.min(3, ids.length); u++) {
      text('· ' + V.get(ids[u])[lang()], L, y, 22, 'normal', 'left');
      y += 34;
    }
    text(t('rc.foot'), W / 2, 1200, 24, 'bold', 'center');
    /* a decorative barcode: fixed stripes, not data */
    c.fillStyle = '#1d2422';
    var bx = 380;
    var pat = [3, 1, 2, 1, 1, 3, 2, 1, 3, 1, 1, 2, 3, 1, 2, 2, 1, 3, 1, 1, 2, 3, 1, 2, 1, 3, 2, 1, 1, 2];
    for (var p = 0; p < pat.length; p++) { if (p % 2 === 0) c.fillRect(bx, 1220, pat[p] * 4, 34); bx += pat[p] * 4 + 3; }
    text('monomint-lab.github.io', W / 2, 1320, 20, 'normal', 'center', '#7d8683');
  }

  function canvasBlob(cb) {
    var cv = $('receiptCanvas');
    if (cv.toBlob) cv.toBlob(cb, 'image/png');
    else cb(null);
  }
  function savePng() {
    var cv = $('receiptCanvas');
    var a = document.createElement('a');
    a.href = cv.toDataURL('image/png');
    a.download = 'monomint-invisible-work-receipt.png';
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { a.remove(); }, 0);
    track('receipt_share');
    toast(t('rc.saved'));
  }
  function sharePng() {
    canvasBlob(function (blob) {
      if (!blob) { savePng(); return; }
      var file = new File([blob], 'monomint-invisible-work-receipt.png', { type: 'image/png' });
      track('receipt_share');
      navigator.share({ files: [file], title: t('rc.title') }).catch(function () {});
    });
  }
  function canShareFiles() {
    try {
      if (!navigator.canShare || typeof File !== 'function') return false;
      return navigator.canShare({ files: [new File([''], 'x.png', { type: 'image/png' })] });
    } catch (e) { return false; }
  }

  /* ---------- print sheet ---------- */
  function buildSheet(r) {
    var h = '<div class="ps-rc"><h1>' + esc(t('rc.head')) + '</h1><p class="ps-sub">' + esc(t('rc.sub')) + '</p><hr>';
    h += line('CARRIED · ' + t('rc.carried'), r.carried);
    if (r.alone) {
      h += line('OPEN · ' + t('rc.open'), 36 - V.touched(state.mine));
    } else {
      h += line('UNOWNED · ' + t('rc.unowned'), r.unowned.length);
      h += line('OVERLAP · ' + t('rc.overlap'), r.overlap.length);
    }
    h += '<hr>';
    for (var k = 0; k < D.AREAS.length; k++) {
      var ar = D.AREAS[k], rw = r.areas[ar];
      h += line(areaName(ar), r.alone ? (labelA() + ' ' + rw.a) : (labelA() + ' ' + rw.a + ' · ' + labelB() + ' ' + rw.b));
    }
    h += '<hr><b>' + esc(r.alone ? t('rc.openList') : t('rc.unownedList')) + '</b><ul class="ps-list">';
    var ids = r.alone ? openIds() : r.unowned;
    if (!ids.length) h += '<li>' + esc(t('rc.unownedNone')) + '</li>';
    for (var u = 0; u < ids.length; u++) h += '<li>' + esc(V.get(ids[u])[lang()]) + '</li>';
    h += '</ul><hr><p class="ps-foot">' + esc(t('rc.foot')) + '</p></div>';
    h += '<div class="ps-cards">';
    for (var i = 0; i < r.handover.length; i++) {
      var tk = V.get(r.handover[i]);
      h += '<div class="ps-card"><b>' + (i + 1) + '. ' + esc(tk[lang()]) + '</b>' + esc(tk.done[lang()]) +
        '<small>' + esc(areaName(tk.area)) + '</small></div>';
    }
    h += '<div class="ps-card ps-starters"><b>' + esc(t('ho.starters')) + '</b>';
    for (var s = 0; s < D.STARTERS.length; s++) h += '<div>· ' + esc(D.STARTERS[s][lang()]) + '</div>';
    h += '</div></div>';
    $('printSheet').innerHTML = h;
  }
  function line(a, b) {
    return '<div class="ps-line"><span>' + esc(a) + '</span><b>' + esc(String(b)) + '</b></div>';
  }
  function preparePrint(kind) {
    document.body.classList.remove('print-a4', 'print-80');
    document.body.classList.add(kind === '80' ? 'print-80' : 'print-a4');
    var rule = $('pageRule');
    if (!rule) {
      rule = document.createElement('style');
      rule.id = 'pageRule';
      document.head.appendChild(rule);
    }
    rule.textContent = kind === '80' ? '@page { size: 80mm 297mm; margin: 3mm; }' : '@page { size: A4; margin: 12mm; }';
  }
  function doPrint(kind) {
    if (lastReceipt) buildSheet(lastReceipt);
    preparePrint(kind);
    setTimeout(function () { window.print(); }, 30);
  }
  window.addEventListener('afterprint', function () {
    document.body.classList.remove('print-a4', 'print-80');
  });

  /* ---------- misc ---------- */
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function copyLink() {
    var url = shareUrl();
    function done() { toast(t('cmp.copied')); }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(done, function () { fallbackCopy(url); done(); });
    } else { fallbackCopy(url); done(); }
  }
  function fallbackCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); } catch (e) {}
    ta.remove();
  }
  function wipe() {
    state.mine = V.empty();
    state.partner = null;
    state.partnerInit = '';
    state.compared = false;
    save();
    renderTasks();
    renderReceipt();
    toast(t('check.wiped'));
  }
  function readHash() {
    var m = (location.hash || '').match(/^#p=(.+)$/);
    if (!m) return;
    var raw = decodeURIComponent(m[1]);
    if (!V.decode(raw)) return;
    $('theirCode').value = raw;
    $('packIn').hidden = false;
    if (!state.mode) state.mode = 'two';
  }

  function renderAll() {
    renderMode();
    renderTasks();
    $('initOn').checked = state.initOn;
    $('initBox').hidden = !state.initOn;
    $('initIn').value = state.initials;
    renderReceipt();
  }

  function boot() {
    load();
    readHash();
    $('modeTwo').addEventListener('click', function () { setMode('two'); });
    $('modeAlone').addEventListener('click', function () { setMode('alone'); });
    $('areas').addEventListener('click', onToggle);
    $('wipeBtn').addEventListener('click', wipe);
    $('copyBtn').addEventListener('click', copyLink);
    $('compareBtn').addEventListener('click', compare);
    $('receiptBtn').addEventListener('click', function () {
      if (!state.compared) return;
      scrollTo($('receipt'));
    });
    $('initOn').addEventListener('change', function () {
      state.initOn = this.checked;
      $('initBox').hidden = !state.initOn;
      save();
      renderProgress();
      if (state.compared) renderReceipt();
    });
    $('initIn').addEventListener('input', function () {
      state.initials = V.cleanInitials(this.value);
      save();
      renderProgress();
      if (state.compared) renderReceipt();
    });
    $('saveBtn').addEventListener('click', savePng);
    if (canShareFiles()) {
      $('shareBtn').hidden = false;
      $('shareBtn').addEventListener('click', sharePng);
    }
    $('printA4').addEventListener('click', function () { doPrint('a4'); });
    $('print80').addEventListener('click', function () { doPrint('80'); });
    var pack = $('packBtn');
    if (PRICE_URL) {
      pack.href = PRICE_URL;
      pack.hidden = false;
      pack.addEventListener('click', function () { track('pack_click'); });
    }
    I.onChange(renderAll);
    renderAll();
  }

  window.InvisibleApp = {
    state: function () { return JSON.parse(JSON.stringify(state)); },
    code: myCode,
    shareUrl: shareUrl,
    receipt: function () { return lastReceipt; },
    drawnText: function () { return drawn.slice(); },
    preparePrint: preparePrint
  };

  boot();
})();
