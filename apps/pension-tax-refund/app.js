/* MonoMint · 연금저축·IRP·ISA 절세 환급 계산기 — screen (v1.0.0)
   Reads the inputs (만원), runs calc.js, writes the result, the tips and the
   band table. Nothing is stored and nothing leaves the page; GA4 gets only
   the event names ptr_calc and ptr_copy with app_id. */
(function () {
  'use strict';
  var APP_ID = 'pension-tax-refund';
  var P = window.PensionTax;
  var I = window.MonoMintI18n || { lang: 'ko', t: function (k) { return k; }, onChange: function () {} };
  function t(k, v) { return I.t(k, v); }
  function lang() { return I.lang === 'en' ? 'en' : 'ko'; }
  function $(id) { return document.getElementById(id); }
  function track(name) {
    try { if (typeof window.gtag === 'function') window.gtag('event', name, { app_id: APP_ID }); } catch (e) {}
  }

  var MAN = 10000;
  var DEFAULTS = { kind: 'wage', income: '4800', pension: '400', irp: '0', isa: '', tax: '' };
  var kind = 'wage';
  var last = null;
  var touched = false;

  /* ---------- formatting ---------- */
  function won(n) {
    n = Math.max(0, Math.round(n));
    return lang() === 'en' ? '₩' + n.toLocaleString('en-US') : n.toLocaleString('ko-KR') + '원';
  }
  function man(n) {
    if (lang() === 'en' || !n || n % MAN) return won(n);
    return (n / MAN).toLocaleString('ko-KR') + '만원';
  }
  function pct(r) { return (Math.round(r * 1000) / 10).toFixed(1) + '%'; }

  /* "4,800" / "4800.5" / "" → won, or null when blank. */
  function read(id) {
    var raw = String($(id).value || '').replace(/[,\s]/g, '');
    if (raw === '') return null;
    var v = parseFloat(raw);
    if (!isFinite(v) || v < 0) return 0;
    return Math.round(v * MAN);
  }

  /* ---------- render ---------- */
  function setKind(k) {
    kind = k === 'income' ? 'income' : 'wage';
    $('kindWage').setAttribute('aria-pressed', String(kind === 'wage'));
    $('kindIncome').setAttribute('aria-pressed', String(kind === 'income'));
    var lbl = $('incomeLbl'), help = $('incomeHelp');
    lbl.setAttribute('data-i18n', kind === 'wage' ? 'in.incomeWage' : 'in.incomeAll');
    help.setAttribute('data-i18n', kind === 'wage' ? 'in.incomeHelpWage' : 'in.incomeHelpAll');
    lbl.textContent = t(kind === 'wage' ? 'in.incomeWage' : 'in.incomeAll');
    help.textContent = t(kind === 'wage' ? 'in.incomeHelpWage' : 'in.incomeHelpAll');
  }

  function row(dt, dd, sum) {
    var c = sum ? ' class="sum"' : '';
    return '<dt' + c + '>' + esc(dt) + '</dt><dd' + c + '>' + esc(dd) + '</dd>';
  }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function render() {
    var income = read('incomeIn'), pension = read('pensionIn') || 0, irp = read('irpIn') || 0;
    var isa = read('isaIn') || 0, tax = read('taxIn');
    var r = P.calc({ kind: kind, income: income || 0, pension: pension, irp: irp, isa: isa, tax: tax });
    r.input = { kind: kind, income: income || 0, pension: pension, irp: irp, isa: isa, tax: tax };
    last = r;

    $('outLabel').textContent = t('out.label', { year: r.year });
    $('outNum').textContent = won(r.refund);
    var bandKey = 'out.band.' + (r.low ? 'low' : 'high') + (kind === 'income' ? 'All' : '');
    $('outBand').textContent = t(bandKey);
    var empty = r.eligible === 0;
    $('outEmpty').hidden = !empty;

    var h = '';
    h += row(t('row.pension'), won(r.pensionEl));
    h += row(t('row.irp'), won(r.irpEl));
    if (r.isaEl) h += row(t('row.isa'), won(r.isaEl));
    h += row(t('row.eligible'), won(r.eligible), true);
    h += row(t('row.national') + ' (' + pct(r.rate) + ')', won(r.national));
    h += row(t('row.local'), won(r.local));
    h += row(t('row.refund'), won(r.refund), true);
    $('rows').innerHTML = h;

    var tips = [];
    if (r.capped) tips.push(t('tip.capped', { lost: won(r.lost) }));
    else if (r.room > 0) tips.push(t('tip.room', { room: man(r.room), extra: won(r.roomRefund) }));
    else tips.push(t('tip.full'));
    if (r.pensionOver > 0 && r.room === 0 && r.notCounted > 0) tips.push(t('tip.over900', { over: man(r.notCounted) }));
    else if (r.pensionOver > 0) tips.push(t('tip.over600', { over: man(r.pensionOver) }));
    else if (r.notCounted > 0) tips.push(t('tip.over900', { over: man(r.notCounted) }));
    if (!r.isaEl) tips.push(t('tip.isa'));
    tips.push(t('tip.deadline'));
    $('tips').innerHTML = tips.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('');

    renderTable(r.low);
  }

  function renderTable(low) {
    var pays = [100, 300, 600, 900];
    var lo = low ? ' class="mine"' : '', hi = low ? '' : ' class="mine"';
    var h = '<thead><tr><th scope="col">' + esc(t('tbl.pay')) + '</th><th scope="col"' + lo + '>' + esc(t('tbl.low')) +
            '</th><th scope="col"' + hi + '>' + esc(t('tbl.high')) + '</th></tr></thead><tbody>';
    for (var i = 0; i < pays.length; i++) {
      var a = pays[i] * MAN;
      h += '<tr><td>' + esc(man(a)) + '</td><td' + lo + '>' + esc(won(P.band(a, true))) + '</td><td' + hi + '>' +
           esc(won(P.band(a, false))) + '</td></tr>';
    }
    var isaLow = P.calc({ kind: 'wage', income: 0, pension: 600 * MAN, irp: 300 * MAN, isa: 3000 * MAN }).refund;
    var isaHigh = P.calc({ kind: 'wage', income: 1e12, pension: 600 * MAN, irp: 300 * MAN, isa: 3000 * MAN }).refund;
    h += '<tr class="isa"><td>' + esc(t('tbl.isa')) + '</td><td' + lo + '>' + esc(won(isaLow)) + '</td><td' + hi + '>' +
         esc(won(isaHigh)) + '</td></tr></tbody>';
    $('bandTable').innerHTML = h;
  }

  function onInput() {
    if (!touched) { touched = true; track('ptr_calc'); }
    render();
  }

  function reset() {
    $('incomeIn').value = DEFAULTS.income;
    $('pensionIn').value = DEFAULTS.pension;
    $('irpIn').value = DEFAULTS.irp;
    $('isaIn').value = DEFAULTS.isa;
    $('taxIn').value = DEFAULTS.tax;
    setKind(DEFAULTS.kind);
    render();
  }

  function toast(msg) {
    var el = $('toast');
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toast.timer);
    toast.timer = setTimeout(function () { el.hidden = true; }, 1800);
  }
  function copyText() {
    var r = last;
    return t('copy.text', { year: r.year, pension: man(r.input.pension), irp: man(r.input.irp),
                            refund: won(r.refund), rate: pct(r.totalRate) });
  }
  function copy() {
    var text = copyText();
    track('ptr_copy');
    var done = function () { toast(t('toast.copied')); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { fallbackCopy(text); done(); });
    } else { fallbackCopy(text); done(); }
  }
  function fallbackCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); } catch (e) {}
    document.body.removeChild(ta);
  }

  function boot() {
    ['incomeIn', 'pensionIn', 'irpIn', 'isaIn', 'taxIn'].forEach(function (id) {
      $(id).addEventListener('input', onInput);
    });
    $('kindWage').addEventListener('click', function () { setKind('wage'); onInput(); });
    $('kindIncome').addEventListener('click', function () { setKind('income'); onInput(); });
    $('resetBtn').addEventListener('click', reset);
    $('copyBtn').addEventListener('click', copy);
    I.onChange(function () { setKind(kind); render(); });
    setKind('wage');
    render();
  }

  window.PensionApp = {
    result: function () { return last ? JSON.parse(JSON.stringify(last)) : null; },
    copyText: function () { return copyText(); }
  };

  boot();
})();
