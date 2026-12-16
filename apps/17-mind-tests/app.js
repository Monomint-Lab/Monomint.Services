/* MonoMint · 3분 심리테스트 — screen (v1.0.0)
   Pick a test → 8 questions → result, card, share. No server, no login, no
   external API. Nothing is stored: answers live in this page until it closes.
   Shared: location.hash '#t=talk&a=0.1.2.3.0.1.2.3' (test id + answer numbers).
   The 1080x1080 card is drawn on a <canvas> in this browser and never uploaded.
   GA4 gets event names with app_id and the test id only — never an answer or
   the result type. Card, copy and link code follow NO.11 (copied, not shared). */
(function () {
  'use strict';
  var APP_ID = '17-mind-tests';
  var M = window.MindTests;
  var I = window.MonoMintI18n || { lang: 'ko', t: function (k) { return k; }, onChange: function () {} };
  function t(k, v) { return I.t(k, v); }
  function $(id) { return document.getElementById(id); }
  function track(name, params) {
    try { if (typeof window.gtag === 'function') window.gtag('event', name, Object.assign({ app_id: APP_ID }, params || {})); } catch (e) {}
  }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* view: 'pick' | 'quiz' | 'result' */
  var st = { view: 'pick', test: null, step: 0, answers: [], type: null, shared: false };

  function qCount() { return M.TESTS[st.test].picks.length; }

  function show(view) {
    st.view = view;
    $('pick').hidden = view !== 'pick';
    $('quiz').hidden = view !== 'quiz';
    $('result').hidden = view !== 'result';
  }
  function scrollTo(id) {
    try { $(id).scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) {}
  }
  function clearHash() {
    try { history.replaceState(history.state, '', window.location.pathname + window.location.search); } catch (e) {}
  }
  function shareUrl() {
    var url = new URL(window.location.href);
    url.hash = M.encode(st.test, st.answers);
    return url.toString();
  }

  /* ---------- toast ---------- */
  var toastTimer = null;
  function toast(msg) {
    var el = $('toast');
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.hidden = true; }, 2400);
  }

  /* ---------- quiz ---------- */
  function start(testId, via) {
    if (!M.TESTS[testId]) return;
    st.test = testId; st.step = 0; st.answers = []; st.type = null; st.shared = false;
    clearHash();
    show('quiz');
    renderQuestion();
    scrollTo('quiz');
    try { $('qTitle').focus({ preventScroll: true }); } catch (e) {}
    track('mind_start', { test: testId, via: via || 'pick' });
  }

  function renderQuestion() {
    var total = qCount(), n = st.step + 1, key = st.test + '.q' + n;
    $('qTest').textContent = t('test.' + st.test);
    $('qNum').textContent = String(n);
    $('qTotal').textContent = String(total);
    $('qFill').style.width = Math.round(n / total * 100) + '%';
    $('qBar').setAttribute('aria-valuenow', String(n));
    $('qBar').setAttribute('aria-valuemax', String(total));
    $('qTitle').textContent = t(key + '.t');
    $('backBtn').hidden = st.step === 0;
    var html = '';
    for (var i = 0; i < M.OPTIONS; i++) {
      html += '<button class="opt" type="button" data-opt="' + i + '" aria-pressed="' +
        (st.answers[st.step] === i ? 'true' : 'false') + '">' +
        '<span class="k" aria-hidden="true">' + 'ABCD'.charAt(i) + '</span>' +
        '<span class="txt">' + esc(t(key + '.o' + i)) + '</span></button>';
    }
    $('opts').innerHTML = html;
  }

  function choose(i) {
    st.answers[st.step] = i;
    st.answers.length = st.step + 1;
    if (st.step < qCount() - 1) {
      st.step += 1;
      renderQuestion();
      try { $('qTitle').focus({ preventScroll: true }); } catch (e) {}
      return;
    }
    finish(false);
  }

  function finish(shared) {
    var r = M.score(st.test, st.answers);
    if (!r) return;
    st.type = r.type;
    st.shared = !!shared;
    show('result');
    renderResult();
    if (!shared) {
      scrollTo('result');
      try { $('result').focus({ preventScroll: true }); } catch (e) {}
    }
    track('mind_result', { test: st.test, via: shared ? 'share' : 'quiz' });
  }

  /* ---------- result ---------- */
  function resultKey(part) { return st.test + '.' + st.type + '.' + part; }
  function accent() { return M.TESTS[st.test].types[st.type].color; }

  function renderResult() {
    var ty = M.TESTS[st.test].types[st.type];
    var name = t(resultKey('name'));
    var others = M.ORDER.filter(function (id) { return id !== st.test; });
    var more = others.map(function (id) {
      return '<button class="row-link" type="button" data-start="' + id + '">' +
        '<span class="t"><b>' + esc(t('test.' + id)) + '</b><span>' + esc(t('test.' + id + '.desc')) + '</span></span>' +
        '<span class="go" aria-hidden="true">→</span></button>';
    }).join('');

    var html =
      (st.shared
        ? '<div class="res-shared"><p>' + esc(t('res.shared')) + '</p>' +
          '<button class="mm-btn" type="button" data-start="' + st.test + '" id="tryBtn">' + esc(t('btn.try')) + '</button></div>'
        : '') +
      '<p class="fun" id="resFun">' + esc(t('fun')) + '</p>' +
      '<p class="res-eyebrow">' + esc(t('res.eyebrow')) + '</p>' +
      '<p class="res-test">' + esc(t('test.' + st.test)) + '</p>' +
      '<h2 class="res-name" id="resName">' + esc(name) + '</h2>' +
      '<p class="res-tag">' + esc(t(resultKey('tag'))) + '</p>' +
      '<p class="res-desc">' + esc(t(resultKey('desc'))) + '</p>' +
      '<div class="tip"><h3>' + esc(t('res.tip')) + '</h3><p>' + esc(t(resultKey('tip'))) + '</p></div>' +
      '<div class="preview"><canvas id="shareCard" width="1080" height="1080" role="img" aria-label="' +
        esc(name + ' — ' + t('test.' + st.test)) + '"></canvas>' +
        '<p>' + esc(t('res.preview')) + '</p></div>' +
      '<div class="res-actions">' +
        '<button class="mm-btn" id="saveBtn" type="button">' + esc(t('btn.card')) + '</button>' +
        '<button class="mm-btn mm-btn--ghost mm-btn--mint" id="copyBtn" type="button">' + esc(t('btn.copy')) + '</button>' +
        '<button class="mm-btn mm-btn--ghost" id="linkBtn" type="button">' + esc(t('btn.link')) + '</button>' +
        '<button class="mm-btn mm-btn--ghost" id="retakeBtn" type="button">' + esc(t('btn.retake')) + '</button>' +
      '</div>' +
      '<h3 class="res-h3">' + esc(t('res.tool')) + '</h3>' +
      '<a class="row-link" id="toolLink" href="' + M.TOOLS[ty.tool] + '">' +
        '<span class="t"><b>' + esc(t('tool.' + ty.tool)) + '</b><span>' + esc(t('tool.' + ty.tool + '.why')) + '</span></span>' +
        '<span class="go" aria-hidden="true">→</span></a>' +
      '<h3 class="res-h3">' + esc(t('res.more')) + '</h3>' + more;

    var res = $('result');
    res.style.setProperty('--accent', accent());
    res.innerHTML = html;
    drawCard();
  }

  function shareText() {
    return [
      t('share.line', { name: t(resultKey('name')), test: t('test.' + st.test) }),
      t('share.cta'),
      shareUrl()
    ].join('\n');
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text);
    return new Promise(function (resolve, reject) {
      try {
        var ta = document.createElement('textarea');
        ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select();
        var ok = document.execCommand('copy'); document.body.removeChild(ta);
        if (ok) resolve(); else reject(new Error('copy'));
      } catch (e) { reject(e); }
    });
  }

  /* ---------- 1080x1080 share card: one accent colour + one big title ---------- */
  var FONT = '"Noto Sans KR", -apple-system, BlinkMacSystemFont, "Segoe UI", "Malgun Gothic", sans-serif';

  /* Wraps by words, and by characters when one word is wider than the line. */
  function wrap(ctx, text, maxWidth, maxLines) {
    var words = String(text).split(' '), lines = [], line = '';
    function push(l) { if (lines.length < maxLines) lines.push(l); }
    for (var i = 0; i < words.length && lines.length < maxLines; i++) {
      var w = words[i];
      var test = line ? line + ' ' + w : w;
      if (ctx.measureText(test).width <= maxWidth) { line = test; continue; }
      if (line) { push(line); line = ''; }
      while (ctx.measureText(w).width > maxWidth && w.length > 1 && lines.length < maxLines) {
        var cut = w.length;
        while (cut > 1 && ctx.measureText(w.slice(0, cut)).width > maxWidth) cut--;
        push(w.slice(0, cut));
        w = w.slice(cut);
      }
      line = w;
    }
    if (line) push(line);
    var used = lines.join(' ').replace(/\s/g, '').length;
    if (used < String(text).replace(/\s/g, '').length && lines.length) {
      var last = lines[lines.length - 1];
      while (ctx.measureText(last + '…').width > maxWidth && last.length > 1) last = last.slice(0, -1);
      lines[lines.length - 1] = last + '…';
    }
    return lines;
  }

  function drawCard() {
    var cv = $('shareCard');
    if (!cv || !cv.getContext) return null;
    var ctx = cv.getContext('2d');
    if (!ctx) return null;
    var W = 1080, H = 1080, pad = 84, col = accent(), i;
    var name = t(resultKey('name'));

    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#060809';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = col;
    ctx.globalAlpha = 0.14;
    ctx.beginPath();
    ctx.arc(W - 150, 170, 300, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = col;
    ctx.lineWidth = 4;
    ctx.strokeRect(28, 28, W - 56, H - 56);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = col;
    ctx.font = '800 30px ' + FONT;
    ctx.fillText('MonoMint', pad, 128);
    ctx.fillStyle = '#a9b4b1';
    ctx.font = '700 28px ' + FONT;
    ctx.fillText(t('card.kicker', { test: t('test.' + st.test) }), pad, 172);

    /* the one big line */
    var size = 120;
    ctx.font = '800 ' + size + 'px ' + FONT;
    while (size > 72 && ctx.measureText(name).width > W - pad * 2) {
      size -= 6;
      ctx.font = '800 ' + size + 'px ' + FONT;
    }
    var nameLines = wrap(ctx, name, W - pad * 2, 2);
    ctx.fillStyle = col;
    var y = 380;
    for (i = 0; i < nameLines.length; i++) { ctx.fillText(nameLines[i], pad, y); y += size * 1.14; }

    ctx.fillStyle = '#f0f4f2';
    ctx.font = '700 40px ' + FONT;
    var tagLines = wrap(ctx, t(resultKey('tag')), W - pad * 2, 3);
    y += 20;
    for (i = 0; i < tagLines.length; i++) { ctx.fillText(tagLines[i], pad, y); y += 58; }

    ctx.fillStyle = '#c3cdca';
    ctx.font = '600 30px ' + FONT;
    var tipLines = wrap(ctx, t(resultKey('tip')), W - pad * 2, 3);
    y = Math.max(y + 30, 700);
    for (i = 0; i < tipLines.length; i++) { ctx.fillText(tipLines[i], pad, y); y += 44; }

    ctx.strokeStyle = 'rgba(255, 255, 255, .16)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(pad, H - 190);
    ctx.lineTo(W - pad, H - 190);
    ctx.stroke();
    ctx.fillStyle = '#8e9997';
    ctx.font = '600 24px ' + FONT;
    ctx.fillText(t('card.fun'), pad, H - 142);
    ctx.fillStyle = '#f0f4f2';
    ctx.font = '700 26px ' + FONT;
    ctx.fillText(t('card.cta'), pad, H - 98);
    ctx.fillStyle = col;
    ctx.font = '700 24px ' + FONT;
    ctx.fillText('monomint-lab.github.io/Monomint.Services', pad, H - 60);
    return cv;
  }

  function cardDataUrl() {
    var cv = drawCard();
    if (!cv) return '';
    try { return cv.toDataURL('image/png'); } catch (e) { return ''; }
  }

  function saveCard() {
    var url = cardDataUrl();
    if (!url) { toast(t('toast.cardFail')); return; }
    var a = document.createElement('a');
    a.href = url;
    a.download = 'monomint-mind-' + st.test + '.png';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    toast(t('toast.saved'));
    track('mind_card', { test: st.test });
  }

  function shareLink() {
    var url = shareUrl();
    try { history.replaceState(history.state, '', url); } catch (e) {}
    if (navigator.share) {
      navigator.share({ title: t('share.title'), text: t('share.line', { name: t(resultKey('name')), test: t('test.' + st.test) }), url: url })
        .then(function () { track('mind_link', { test: st.test, method: 'os' }); }, function () {});
      return;
    }
    copyText(url).then(function () { toast(t('toast.linkCopied')); track('mind_link', { test: st.test, method: 'clipboard' }); },
                       function () { toast(t('toast.copyFail')); });
  }

  /* ---------- wiring ---------- */
  function wire() {
    $('tests').addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[data-test]') : null;
      if (b) start(b.getAttribute('data-test'), 'pick');
    });
    $('opts').addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[data-opt]') : null;
      if (b) choose(+b.getAttribute('data-opt'));
    });
    $('backBtn').addEventListener('click', function () {
      if (st.step === 0) return;
      st.step -= 1;
      renderQuestion();
      try { $('qTitle').focus({ preventScroll: true }); } catch (e) {}
    });
    $('quitBtn').addEventListener('click', function () { show('pick'); scrollTo('pick'); });
    $('result').addEventListener('click', function (e) {
      var el = e.target.closest ? e.target.closest('button') : null;
      if (!el) return;
      if (el.hasAttribute('data-start')) { start(el.getAttribute('data-start'), el.id === 'tryBtn' ? 'share' : 'more'); return; }
      if (el.id === 'saveBtn') saveCard();
      else if (el.id === 'copyBtn') {
        copyText(shareText()).then(function () { toast(t('toast.copied')); track('mind_copy', { test: st.test }); },
                                   function () { toast(t('toast.copyFail')); });
      } else if (el.id === 'linkBtn') shareLink();
      else if (el.id === 'retakeBtn') start(st.test, 'retake');
    });
    I.onChange(function () {
      if (st.view === 'quiz') renderQuestion();
      else if (st.view === 'result') renderResult();
    });
    window.addEventListener('hashchange', function () {
      var s = M.decode(window.location.hash);
      if (s && (s.test !== st.test || s.answers.join('.') !== st.answers.join('.'))) openShared(s);
    });
  }

  function openShared(s) {
    st.test = s.test; st.answers = s.answers; st.step = s.answers.length - 1;
    finish(true);
  }

  function boot() {
    wire();
    var s = M.decode(window.location.hash);
    if (s) { openShared(s); return; }
    show('pick');
  }

  window.MindApp = {
    start: start, choose: choose, cardDataUrl: cardDataUrl, shareText: shareText, shareUrl: shareUrl,
    get state() { return { view: st.view, test: st.test, step: st.step, answers: st.answers.slice(), type: st.type, shared: st.shared }; }
  };
  boot();
})();
