/* MonoMint · 청약 가점 계산기 — screen (v1.0.0)
   Reads the inputs, runs calc.js, writes the score, the three parts, the
   tips and the scale table. Nothing is stored and nothing leaves the page;
   GA4 gets only the event names cys_calc and cys_copy with app_id. */
(function () {
  'use strict';
  var APP_ID = 'cheongyak-score';
  var C = window.CheongyakScore;
  var I = window.MonoMintI18n || { lang: 'ko', t: function (k) { return k; }, onChange: function () {} };
  function t(k, v) { return I.t(k, v); }
  function $(id) { return document.getElementById(id); }
  function track(name) {
    try { if (typeof window.gtag === 'function') window.gtag('event', name, { app_id: APP_ID }); } catch (e) {}
  }

  var DEFAULTS = { married: true, ownsHome: false, age: '36', homeless: '6', dep: '3', accY: '8', accM: '0', spY: '', spM: '' };
  var state = { married: true, ownsHome: false };
  var last = null;
  var touched = false;

  function num(id) {
    var raw = String($(id).value || '').replace(/[,\s]/g, '');
    var v = parseFloat(raw);
    return isFinite(v) && v > 0 ? v : 0;
  }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function pts(n) { return t('out.pts', { n: n }); }

  function setSeg(aId, bId, aOn) {
    $(aId).setAttribute('aria-pressed', String(aOn));
    $(bId).setAttribute('aria-pressed', String(!aOn));
  }
  function syncSegs() {
    setSeg('mMarried', 'mSingle', state.married);
    setSeg('hYes', 'hNo', state.ownsHome);
    $('homelessIn').disabled = state.ownsHome;
    $('spSingle').hidden = state.married;
  }

  function input() {
    return {
      married: state.married,
      ownsHome: state.ownsHome,
      age: num('ageIn'),
      homelessYears: num('homelessIn'),
      dependents: Math.floor(num('depIn')),
      accountMonths: Math.floor(num('accYIn')) * 12 + Math.floor(num('accMIn')),
      spouseMonths: Math.floor(num('spYIn')) * 12 + Math.floor(num('spMIn'))
    };
  }

  function part(label, n, max) {
    var w = Math.round(n / max * 100);
    return '<li><div class="part-top"><span>' + esc(label) + '</span><b>' + esc(t('out.of', { n: n, max: max })) +
      '</b></div><div class="part-bar" aria-hidden="true"><i style="width:' + w + '%"></i></div></li>';
  }

  function render() {
    var o = input();
    var r = C.calc(o);
    r.input = o;
    last = r;
    var R = C.RULES;

    $('outNum').textContent = pts(r.total);
    $('outBand').textContent = t('out.band.' + r.band);
    $('parts').innerHTML = part(t('part.homeless'), r.homeless, R.homelessMax) +
      part(t('part.dependents'), r.dependents, R.dependentsMax) +
      part(t('part.account'), r.account, R.accountMax);
    var sn = $('spouseNote');
    sn.hidden = !r.spouseUsed;
    sn.textContent = r.spouseUsed ? t('part.spouse', { n: r.spouseUsed }) : '';

    var tips = [t('tip.band.' + r.band)];
    if (r.homelessZero === 'young') tips.push(t('tip.young'));
    else if (r.homelessZero === 'owns') tips.push(t('tip.owns'));
    tips.push(r.gain ? t('tip.gain', { gain: r.gain, next: r.total + r.gain }) : t('tip.max'));
    if (r.dependents < R.dependentsMax) tips.push(t('tip.dependents'));
    tips.push(t('tip.cutoff'));
    $('tips').innerHTML = tips.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('');

    renderTable(o);
  }

  /* rows of the scale table and which row is mine */
  var SCALE = [
    { key: 'tbl.lt6m', hm: null, am: 0 },
    { key: 'tbl.lt1', hm: 0, am: 6 },
    { y: 1 }, { y: 3 }, { y: 5 }, { y: 10 }, { key: 'tbl.y15', y: 15 }
  ];
  function renderTable(o) {
    var homeY = o.ownsHome || (!o.married && o.age < C.RULES.homelessFromAge) ? -1 : Math.floor(o.homelessYears);
    var accM = o.accountMonths;
    var h = '<thead><tr><th scope="col">' + esc(t('tbl.period')) + '</th><th scope="col">' + esc(t('tbl.homeless')) +
            '</th><th scope="col">' + esc(t('tbl.account')) + '</th></tr></thead><tbody>';
    var mine = [];
    for (var i = 0; i < SCALE.length; i++) {
      var s = SCALE[i], label, hp, ap, hMine, aMine;
      if (s.y != null) {
        label = s.key ? t(s.key) : t('tbl.years', { n: s.y });
        hp = C.homelessScore({ age: 99, homelessYears: s.y });
        ap = C.accountScore(s.y * 12);
        var nextY = i + 1 < SCALE.length && SCALE[i + 1].y != null ? SCALE[i + 1].y : Infinity;
        hMine = homeY >= s.y && homeY < nextY;
        aMine = accM >= s.y * 12 && accM < nextY * 12;
      } else {
        label = t(s.key);
        hp = s.hm == null ? '' : C.homelessScore({ age: 99, homelessYears: 0 });
        ap = C.accountScore(s.am);
        hMine = s.hm != null && homeY === 0;
        aMine = s.am === 0 ? accM < 6 : accM >= 6 && accM < 12;
      }
      if (hMine || aMine) mine.push(i);
      h += '<tr><td>' + esc(label) + '</td><td' + (hMine ? ' class="mine"' : '') + '>' + (hp === '' ? '–' : esc(pts(hp))) +
           '</td><td' + (aMine ? ' class="mine"' : '') + '>' + esc(pts(ap)) + '</td></tr>';
    }
    $('scaleTable').innerHTML = h + '</tbody>';
    last.mineRows = mine;
  }

  function onInput() {
    if (!touched) { touched = true; track('cys_calc'); }
    render();
  }

  function reset() {
    state.married = DEFAULTS.married;
    state.ownsHome = DEFAULTS.ownsHome;
    $('ageIn').value = DEFAULTS.age;
    $('homelessIn').value = DEFAULTS.homeless;
    $('depIn').value = DEFAULTS.dep;
    $('accYIn').value = DEFAULTS.accY;
    $('accMIn').value = DEFAULTS.accM;
    $('spYIn').value = DEFAULTS.spY;
    $('spMIn').value = DEFAULTS.spM;
    syncSegs();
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
    return t('copy.text', { total: r.total, h: r.homeless, d: r.dependents, a: r.account });
  }
  function copy() {
    var text = copyText();
    track('cys_copy');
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
    ['ageIn', 'homelessIn', 'depIn', 'accYIn', 'accMIn', 'spYIn', 'spMIn'].forEach(function (id) {
      $(id).addEventListener('input', onInput);
    });
    $('mSingle').addEventListener('click', function () { state.married = false; syncSegs(); onInput(); });
    $('mMarried').addEventListener('click', function () { state.married = true; syncSegs(); onInput(); });
    $('hNo').addEventListener('click', function () { state.ownsHome = false; syncSegs(); onInput(); });
    $('hYes').addEventListener('click', function () { state.ownsHome = true; syncSegs(); onInput(); });
    $('resetBtn').addEventListener('click', reset);
    $('copyBtn').addEventListener('click', copy);
    I.onChange(function () { render(); });
    syncSegs();
    render();
  }

  window.CheongyakApp = {
    result: function () { return last ? JSON.parse(JSON.stringify(last)) : null; },
    copyText: function () { return copyText(); }
  };

  boot();
})();
