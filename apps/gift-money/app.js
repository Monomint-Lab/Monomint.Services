/* MonoMint · 경조사비·명절 용돈 가이드 — screen (v1.0.0)
   Reads the choices, runs calc.js, writes the amount, tips, greetings,
   envelope, share card and table. Nothing is stored and nothing leaves
   the page; GA4 gets only the event names gm_calc, gm_copy and gm_share
   with app_id. */
(function () {
  'use strict';
  var APP_ID = 'gift-money';
  var URL = 'https://monomint-lab.github.io/Monomint.Services/apps/gift-money/';
  var G = window.GiftMoney;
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

  var DEFAULTS = { occasion: 'wedding', rel: 'coworker', kidRel: 'elem', close: 1, people: 1, attend: true };
  var st = { occasion: DEFAULTS.occasion, rel: DEFAULTS.rel, close: DEFAULTS.close, people: DEFAULTS.people, attend: DEFAULTS.attend };
  var last = null;
  var touched = false;

  /* ---------- amounts (만원 in, text out) ---------- */
  function amt(m) {
    if (en()) return '₩' + (m * 10000).toLocaleString('en-US');
    return m.toLocaleString('ko-KR') + '만원';
  }
  function range(lo, hi) {
    if (lo === hi) return amt(lo);
    if (en()) return amt(lo) + '–' + amt(hi);
    return lo.toLocaleString('ko-KR') + '만~' + hi.toLocaleString('ko-KR') + '만원';
  }

  /* ---------- controls ---------- */
  function fillRel() {
    var rels = G.relsOf(st.occasion);
    if (rels.indexOf(st.rel) < 0) st.rel = G.kindOf(st.occasion) === 'holiday' ? DEFAULTS.kidRel : DEFAULTS.rel;
    $('relSel').innerHTML = rels.map(function (r) {
      return '<option value="' + r + '"' + (r === st.rel ? ' selected' : '') + '>' + esc(t('rel.' + r)) + '</option>';
    }).join('');
    $('relSel').value = st.rel;
  }
  function sync() {
    var kind = G.kindOf(st.occasion);
    all('.occ button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-occ') === st.occasion)); });
    all('#closeSeg button').forEach(function (b) { b.setAttribute('aria-pressed', String(Number(b.getAttribute('data-close')) === st.close)); });
    $('attendYes').setAttribute('aria-pressed', String(st.attend));
    $('attendNo').setAttribute('aria-pressed', String(!st.attend));
    var meal = kind === 'wedding' || kind === 'dol';
    $('attendRow').hidden = !meal;
    $('peopleRow').hidden = kind === 'funeral' || (meal && !st.attend);
    var kid = kind === 'holiday';
    var rl = $('relLbl'); rl.setAttribute('data-i18n', kid ? 'in.relKid' : 'in.rel'); rl.textContent = t(kid ? 'in.relKid' : 'in.rel');
    var pl = $('peopleLbl'); pl.setAttribute('data-i18n', kid ? 'in.peopleKid' : 'in.people'); pl.textContent = t(kid ? 'in.peopleKid' : 'in.people');
    $('peopleIn').value = String(st.people);
    fillRel();
  }

  /* ---------- render ---------- */
  function greetings() {
    return [1, 2, 3].map(function (i) { return t('greet.' + st.occasion + '.' + i); });
  }
  function render() {
    var r = G.calc(st);
    last = r;
    var kid = r.kind === 'holiday';
    $('outLabel').textContent = t(kid && r.people > 1 ? 'out.labelKid' : 'out.label');
    $('outRange').textContent = range(r.lo, r.hi);
    r.rangeText = range(r.lo, r.hi);
    r.pickText = kid && r.people > 1
      ? t('out.pickKid', { each: amt(r.eachPick), n: r.people, amount: amt(r.pick) })
      : t('out.pick', { amount: amt(r.pick) });
    $('outPick').textContent = r.pickText;

    var note = '';
    if (r.kind === 'funeral') note = t('out.funeral');
    else if ((r.kind === 'wedding' || r.kind === 'dol') && !r.attend) note = t('out.envOnly');
    else if ((r.kind === 'wedding' || r.kind === 'dol') && r.people > 1) note = t('out.extra', { n: r.people - 1 });
    else if (kid && r.people > 1) note = t('out.perKid', { range: range(r.each[0], r.each[1]) });
    $('outNote').hidden = !note;
    $('outNote').textContent = note;

    var tk = 'tip.' + r.kind + '.';
    $('tips').innerHTML = [1, 2, 3].map(function (i) { return '<li>' + esc(t(tk + i)) + '</li>'; }).join('');

    var gs = greetings();
    $('greets').innerHTML = gs.map(function (g, i) {
      return '<li><p>' + esc(g) + '</p><button class="btn-sm" type="button" data-greet="' + i + '">' + esc(t('greet.copy')) + '</button></li>';
    }).join('');

    var ek = 'env.' + st.occasion + '.';
    $('envFront').textContent = t(ek + 'front');
    $('envRead').textContent = t(ek + 'read');
    $('envName').textContent = t('env.backSample');
    $('envTips').innerHTML = '<li>' + esc(t(ek + 'alt')) + '</li><li>' + esc(t(kid ? 'env.backKid' : 'env.back')) + '</li>';

    $('scOcc').textContent = shareHead();
    $('scAmt').textContent = r.rangeText;
    $('scPick').textContent = r.pickText;
    $('scGreet').textContent = '“' + gs[0] + '”';

    renderTable();
  }
  function shareHead() {
    return t('occ.' + st.occasion) + ' · ' + t('rel.' + st.rel) + ' · ' + t('close.' + st.close);
  }

  function renderTable() {
    var kind = G.kindOf(st.occasion);
    var rels = G.relsOf(st.occasion);
    $('tblLede').textContent = t('tbl.lede', { occ: t('occ.' + st.occasion) });
    var h = '<thead><tr><th scope="col">' + esc(t('tbl.rel')) + '</th>';
    for (var c = 0; c < 3; c++) h += '<th scope="col">' + esc(t('close.' + c)) + '</th>';
    h += '</tr></thead><tbody>';
    rels.forEach(function (rel) {
      h += '<tr><th scope="row">' + esc(t('rel.' + rel)) + '</th>';
      for (var c = 0; c < 3; c++) {
        var cell = G.TABLE[kind][rel][c];
        var mine = rel === st.rel && c === st.close;
        h += '<td' + (mine ? ' class="mine"' : '') + '>' + esc(range(cell[0], cell[1])) + '</td>';
      }
      h += '</tr>';
    });
    $('relTable').innerHTML = h + '</tbody>';
  }

  function shareText() {
    return t('share.text', { occ: t('occ.' + st.occasion), rel: t('rel.' + st.rel), close: t('close.' + st.close),
      range: last.rangeText, pick: amt(last.pick), greet: greetings()[0], url: URL });
  }
  function envText() {
    var ek = 'env.' + st.occasion + '.';
    return t(ek + 'front') + ' (' + t(ek + 'read') + ')';
  }

  /* ---------- actions ---------- */
  function change() {
    if (!touched) { touched = true; track('gm_calc'); }
    sync();
    render();
  }
  function setPeople(n) {
    st.people = Math.max(1, Math.min(20, Math.floor(Number(n) || 1)));
  }
  function toast(msg) {
    var el = $('toast');
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toast.timer);
    toast.timer = setTimeout(function () { el.hidden = true; }, 1800);
  }
  function copy(text, ev) {
    track(ev || 'gm_copy');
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
  function share() {
    var text = shareText();
    if (navigator.share) {
      track('gm_share');
      navigator.share({ title: t('share.kicker'), text: text }).then(function () { toast(t('toast.shared')); }, function () {});
    } else {
      copy(text, 'gm_share');
    }
  }
  function reset() {
    st.occasion = DEFAULTS.occasion; st.rel = DEFAULTS.rel; st.close = DEFAULTS.close;
    st.people = DEFAULTS.people; st.attend = DEFAULTS.attend;
    sync();
    render();
  }

  function boot() {
    all('.occ button').forEach(function (b) {
      b.addEventListener('click', function () {
        var o = b.getAttribute('data-occ');
        if (o !== st.occasion) st.people = 1;
        st.occasion = o;
        change();
      });
    });
    all('#closeSeg button').forEach(function (b) {
      b.addEventListener('click', function () { st.close = Number(b.getAttribute('data-close')); change(); });
    });
    $('relSel').addEventListener('change', function () { st.rel = $('relSel').value; change(); });
    $('attendYes').addEventListener('click', function () { st.attend = true; change(); });
    $('attendNo').addEventListener('click', function () { st.attend = false; change(); });
    $('peopleIn').addEventListener('input', function () {
      var raw = String($('peopleIn').value || '').replace(/[^\d]/g, '');
      if (raw === '') return;
      setPeople(raw);
      if (!touched) { touched = true; track('gm_calc'); }
      render();
    });
    $('peopleMinus').addEventListener('click', function () { setPeople(st.people - 1); change(); });
    $('peoplePlus').addEventListener('click', function () { setPeople(st.people + 1); change(); });
    $('greets').addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[data-greet]') : null;
      if (b) copy(greetings()[Number(b.getAttribute('data-greet'))]);
    });
    $('envCopy').addEventListener('click', function () { copy(envText()); });
    $('shareBtn').addEventListener('click', share);
    $('shareCopy').addEventListener('click', function () { copy(shareText()); });
    $('resetBtn').addEventListener('click', reset);
    I.onChange(function () { sync(); render(); });
    sync();
    render();
  }

  window.GiftApp = {
    result: function () { return last ? JSON.parse(JSON.stringify(last)) : null; },
    shareText: function () { return shareText(); },
    envText: function () { return envText(); }
  };

  boot();
})();
