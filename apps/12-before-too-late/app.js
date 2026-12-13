/* 12-before-too-late v1.0.0 — no server, no login, no upload.
   Saved: localStorage 'monomint.before.v1' (setup, question ids, written
          answers, where you stopped, language). Recordings are NOT saved —
          they live in this tab as Blobs until "Save file" downloads them.
   Shared: location.hash '#p=<relation>.<id>.<id>…' — question ids only.
   GA4 events carry an event name and app_id only: never a question id,
   an answer, a file name or a recording (spec §10). */
(function () {
  'use strict';
  var STORE_KEY = 'monomint.before.v1';
  var APP_ID = '12-before-too-late';
  var D = window.BeforeData, B = window.Before, R = window.BeforeRecorder;
  var $ = function (id) { return document.getElementById(id); };
  var I = window.MonoMintI18n || { lang: 'ko', t: function (k) { return k; }, onChange: function () {} };
  function t(k, v) { return I.t(k, v); }
  function lang() { return I.lang === 'en' ? 'en' : 'ko'; }
  function track(name) {
    try { if (typeof window.gtag === 'function') window.gtag('event', name, { app_id: APP_ID }); } catch (e) {}
  }

  var state = {
    rel: 'mother', age: '70', size: 12, seed: 0,
    ids: [], answers: {}, follow: {}, step: 0, phase: 'setup', pack: false
  };
  var recs = {};            /* id -> { url, name, ms, saved } — memory only */
  var micBlocked = null;    /* null | 'denied' | 'unsupported' | 'insecure' | 'error' */
  var recorder = null, recTimer = null, countdownTimer = null, recFor = null;

  /* ---------- storage ---------- */
  var saveTimer = null;
  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveNow, 250);
  }
  function saveNow() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify({
        v: 1, rel: state.rel, age: state.age, size: state.size, seed: state.seed,
        ids: state.ids, answers: state.answers, follow: state.follow,
        step: state.step, phase: state.phase, lang: lang()
      }));
    } catch (e) {}
  }
  function load() {
    try {
      var s = JSON.parse(localStorage.getItem(STORE_KEY) || 'null');
      if (!s || s.v !== 1 || !Array.isArray(s.ids) || !s.ids.length) return null;
      for (var i = 0; i < s.ids.length; i++) if (!B.get(s.ids[i])) return null;
      return s;
    } catch (e) { return null; }
  }

  /* ---------- helpers ---------- */
  function qOf(id) { return B.get(id); }
  function qText(q) { return q[lang()]; }
  function relLabel() { return t('rel.' + state.rel); }
  function current() { return state.ids[state.step]; }
  function fmtTime(ms) {
    var s = Math.floor(ms / 1000);
    return Math.floor(s / 60) + ':' + (s % 60 < 10 ? '0' : '') + (s % 60);
  }
  var toastTimer = null;
  function toast(msg) {
    var el = $('toast');
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.hidden = true; }, 2600);
  }
  function scrollTo(el) {
    try { el.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) {}
  }
  function download(href, name) {
    var a = document.createElement('a');
    a.href = href;
    a.download = name;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { a.remove(); }, 0);
  }
  function show(phase) {
    state.phase = phase;
    $('deck').hidden = phase !== 'deck';
    $('rest').hidden = phase !== 'rest';
    $('done').hidden = phase !== 'done';
    $('setup').hidden = phase === 'deck' || phase === 'rest';
  }

  /* ---------- setup ---------- */
  function chipRow(el, values, current, labelKey, attr) {
    var html = '';
    for (var i = 0; i < values.length; i++) {
      var v = values[i];
      html += '<button class="chip" type="button" data-' + attr + '="' + v + '" aria-pressed="' +
              (String(current) === String(v) ? 'true' : 'false') + '"></button>';
    }
    el.innerHTML = html;
    var btns = el.querySelectorAll('button');
    for (var j = 0; j < btns.length; j++) btns[j].textContent = t(labelKey(values[j]));
  }
  function rebuild() {
    state.ids = B.buildSet({ rel: state.rel, age: state.age, size: state.size, seed: state.seed });
    state.pack = false;
    state.answers = {};
    state.follow = {};
    state.step = 0;
    if (state.phase !== 'setup') show('setup');
  }
  function renderSetup() {
    chipRow($('relChips'), D.RELATIONS, state.rel, function (v) { return 'rel.' + v; }, 'rel');
    chipRow($('ageChips'), D.AGES, state.age, function (v) { return 'age.' + v; }, 'age');
    chipRow($('sizeChips'), [5, 12], state.pack ? -1 : state.size, function (v) { return 'setup.size' + v; }, 'size');
    $('packBanner').hidden = !state.pack;
    if (state.pack) $('packText').textContent = t('pack.banner', { n: state.ids.length });
    $('ageField').hidden = state.pack;
    $('sizeField').hidden = state.pack;
    $('shuffleBtn').hidden = state.pack;

    $('listTitle').textContent = t('setup.list', { n: state.ids.length });
    var list = $('qList');
    list.innerHTML = '';
    for (var i = 0; i < state.ids.length; i++) {
      var q = qOf(state.ids[i]);
      var li = document.createElement('li');
      var txt = document.createElement('span');
      txt.textContent = qText(q);
      var th = document.createElement('span');
      th.className = 'th' + (q.sensitive ? ' deep' : '');
      th.textContent = t('theme.' + q.theme) + (q.sensitive ? ' · ' + t('setup.deep') : '');
      li.appendChild(txt);
      li.appendChild(th);
      list.appendChild(li);
    }
    $('deepNote').textContent = t('setup.deepNote', { n: B.SENSITIVE_MAX[state.size === 5 ? 5 : 12] });
    var answered = state.step > 0 && (state.phase === 'deck' || state.phase === 'rest' || state.resume);
    $('resumeBtn').hidden = !answered;
    if (answered) $('resumeBtn').textContent = t('setup.resume', { n: state.step + 1, t: state.ids.length });
    renderCardPick();
  }
  function onSetupClick(e) {
    var b = e.target.closest('button.chip');
    if (!b) return;
    if (b.hasAttribute('data-rel')) state.rel = b.getAttribute('data-rel');
    else if (b.hasAttribute('data-age')) state.age = b.getAttribute('data-age');
    else if (b.hasAttribute('data-size')) state.size = Number(b.getAttribute('data-size'));
    else return;
    if (state.pack && b.hasAttribute('data-rel')) {
      /* A received pack keeps its questions; only the label (file names, book title) changes. */
      renderSetup(); save(); return;
    }
    state.seed = 0;
    rebuild();
    renderSetup();
    save();
  }

  /* ---------- deck ---------- */
  function hasAnswer(id) {
    return !!((state.answers[id] || '').trim() || recs[id]);
  }
  function updateNext() {
    var id = current();
    var busy = !!recorder || !!countdownTimer;
    $('nextBtn').disabled = busy || !hasAnswer(id);
    $('prevBtn').disabled = busy || state.step === 0;
    $('skipBtn').disabled = busy;
    $('recBtn').disabled = busy;
    $('nextHint').hidden = hasAnswer(id);
  }
  function renderFollow(auto) {
    var id = current();
    var q = qOf(id);
    var on = !!state.follow[id];
    $('followBox').hidden = !on;
    if (on) {
      $('followLead').textContent = t(auto ? 'deck.followAuto' : 'deck.followTitle');
      $('followQ').textContent = q.follow[lang()];
    }
  }
  function renderRecDone() {
    var r = recs[current()];
    $('recDone').hidden = !r;
    if (r) {
      $('recDoneText').textContent = t('rec.saved', { t: fmtTime(r.ms) });
      $('recDoneLink').href = r.url;
      $('recDoneLink').setAttribute('download', r.name);
    }
    $('recBtn').textContent = t(r ? 'deck.recAgain' : 'deck.rec');
    $('recBtn').classList.toggle('is-rec', !!r);
    $('recBtn').hidden = micBlocked === 'denied';
  }
  function renderDeck(focus) {
    var id = current();
    var q = qOf(id);
    var total = state.ids.length;
    $('dNum').textContent = String(state.step + 1);
    $('dTotal').textContent = String(total);
    $('dFill').style.width = Math.round((state.step + 1) / total * 100) + '%';
    $('dBar').setAttribute('aria-valuenow', String(state.step + 1));
    $('dBar').setAttribute('aria-valuemax', String(total));
    var th = $('dTheme');
    th.textContent = t('theme.' + q.theme) + (q.sensitive ? ' · ' + t('setup.deep') : '');
    th.classList.toggle('is-deep', q.sensitive);
    $('dQ').textContent = qText(q);
    var why = $('dWhy');
    why.innerHTML = '';
    var b = document.createElement('b');
    b.textContent = t('deck.why') + ' ';
    why.appendChild(b);
    why.appendChild(document.createTextNode(q.why[lang()]));
    $('answer').value = state.answers[id] || '';
    $('nextBtn').textContent = t(state.step === total - 1 ? 'deck.finish' : 'deck.next');
    renderFollow(false);
    renderRecDone();
    showMicMsg();
    updateNext();
    if (focus) {
      try { $('dQ').focus({ preventScroll: true }); } catch (e) {}
    }
  }
  function enterDeck() {
    show('deck');
    renderDeck(true);
    track('question_shown');
    save();
    scrollTo($('deck'));
  }
  function start() {
    state.answers = {};
    state.follow = {};
    state.step = 0;
    state.resume = false;
    track('before_start');
    enterDeck();
  }
  function advance() {
    var total = state.ids.length;
    if (state.step >= total - 1) { finish(); return; }
    var wasBreak = B.breakAfter(state.step, total);
    state.step += 1;
    if (wasBreak) { showRest(); return; }
    renderDeck(true);
    track('question_shown');
    save();
    scrollTo($('deck'));
  }
  function onNext() {
    var id = current();
    if (B.needsFollow(state.answers[id], state.follow[id])) {
      state.follow[id] = true;
      renderFollow(true);
      save();
      try { $('answer').focus({ preventScroll: true }); } catch (e) {}
      return;
    }
    advance();
  }
  function onPrev() {
    if (state.step === 0) return;
    state.step -= 1;
    renderDeck(true);
    save();
  }
  function showRest() {
    show('rest');
    $('restBody').textContent = t('break.body', { n: state.step });
    save();
    scrollTo($('rest'));
    try { $('restTitle').focus({ preventScroll: true }); } catch (e) {}
  }

  /* ---------- recorder ---------- */
  function showMicMsg() {
    var el = $('recMsg');
    if (!micBlocked) { el.hidden = true; return; }
    el.textContent = t('rec.' + micBlocked);
    el.hidden = false;
  }
  function blockMic(kind) {
    micBlocked = kind;
    showMicMsg();
    renderRecDone();
    updateNext();
  }
  function onRec() {
    var sup = R.support();
    if (sup !== 'ok') { blockMic(sup); return; }
    if (recorder || countdownTimer) return;
    recFor = current();
    $('recPanel').hidden = false;
    $('recLive').hidden = true;
    $('recBig').hidden = true;
    var n = 3;
    var cd = $('recCount');
    cd.hidden = false;
    cd.textContent = t('rec.countdown', { n: n });
    countdownTimer = setInterval(function () {
      n -= 1;
      if (n > 0) { cd.textContent = t('rec.countdown', { n: n }); return; }
      clearInterval(countdownTimer);
      countdownTimer = null;
      cd.hidden = true;
      beginRecording();
    }, 1000);
    updateNext();
  }
  function beginRecording() {
    recorder = R.create();
    updateNext();
    recorder.start().then(function () {
      $('recLive').hidden = false;
      recTimer = setInterval(tick, 200);
      tick();
    }, function (err) {
      recorder = null;
      $('recPanel').hidden = true;
      var name = err && err.name;
      blockMic(name === 'NotAllowedError' || name === 'SecurityError' ? 'denied' : 'error');
    });
  }
  function tick() {
    if (!recorder) return;
    var ms = recorder.elapsed();
    $('recTime').textContent = fmtTime(ms);
    $('recMeter').style.width = Math.round(recorder.level() * 100) + '%';
    if (ms >= 5 * 60 * 1000) {
      var big = $('recBig');
      big.hidden = false;
      big.textContent = t('rec.big', { mb: Math.max(1, Math.round(recorder.size() / 1048576)) });
    }
  }
  function endRecording(keep) {
    if (countdownTimer) {
      clearInterval(countdownTimer);
      countdownTimer = null;
      $('recPanel').hidden = true;
      $('recCount').hidden = true;
      updateNext();
      return;
    }
    if (!recorder) return;
    clearInterval(recTimer);
    recTimer = null;
    var r = recorder;
    var id = recFor;
    if (!keep) {
      r.cancel();
      recorder = null;
      $('recPanel').hidden = true;
      updateNext();
      return;
    }
    r.stop().then(function (res) {
      recorder = null;
      $('recPanel').hidden = true;
      if (res && res.blob && res.blob.size) {
        if (recs[id]) { try { URL.revokeObjectURL(recs[id].url); } catch (e) {} }
        recs[id] = {
          url: URL.createObjectURL(res.blob),
          name: B.fileName(t('file.' + state.rel), new Date(), id, res.ext),
          ms: res.ms,
          saved: false
        };
        track('record_saved');
      }
      if (current() === id && state.phase === 'deck') renderRecDone();
      updateNext();
    });
  }
  function unsavedRecs() {
    for (var id in recs) if (recs[id] && !recs[id].saved) return true;
    return false;
  }

  /* ---------- done + book ---------- */
  function finish() {
    if (recorder || countdownTimer) endRecording(true);
    state.resume = false;
    show('done');
    renderDone();
    save();
    scrollTo($('done'));
    try { $('done').focus({ preventScroll: true }); } catch (e) {}
  }
  function countAnswers() {
    var n = 0;
    for (var i = 0; i < state.ids.length; i++) if ((state.answers[state.ids[i]] || '').trim()) n += 1;
    return n;
  }
  function recIds() {
    return state.ids.filter(function (id) { return !!recs[id]; });
  }
  function renderDone() {
    var rids = recIds();
    $('doneSum').textContent = t('done.sum', { n: state.ids.length, a: countAnswers(), r: rids.length });
    var list = $('recList');
    list.innerHTML = '';
    if (!rids.length) {
      var li0 = document.createElement('li');
      li0.textContent = t('done.recNone');
      list.appendChild(li0);
    }
    rids.forEach(function (id) {
      var r = recs[id];
      var li = document.createElement('li');
      var s = document.createElement('span');
      s.textContent = r.name + ' · ' + fmtTime(r.ms);
      var a = document.createElement('a');
      a.className = 'btn-sm';
      a.href = r.url;
      a.setAttribute('download', r.name);
      a.setAttribute('data-rec', id);
      a.textContent = t('rec.download');
      li.appendChild(s);
      li.appendChild(a);
      list.appendChild(li);
    });
    $('saveAllRow').hidden = rids.length < 2;

    var prev = $('bookPrev');
    prev.innerHTML = '';
    var shown = Math.min(3, state.ids.length);
    for (var i = 0; i < shown; i++) {
      var id = state.ids[i];
      var pg = document.createElement('div');
      pg.className = 'pg';
      var b = document.createElement('b');
      b.textContent = (i + 1) + '. ' + qText(qOf(id));
      var sp = document.createElement('span');
      sp.textContent = answerForBook(id);
      pg.appendChild(b);
      pg.appendChild(sp);
      prev.appendChild(pg);
    }
    if (state.ids.length > shown) {
      var more = document.createElement('p');
      more.className = 'more';
      more.textContent = '+ ' + (state.ids.length - shown);
      prev.appendChild(more);
    }
    var kit = $('kitBtn');
    kit.hidden = !D.KIT_URL;
    if (D.KIT_URL) kit.href = D.KIT_URL;
    var partner = $('partnerBtn');
    partner.hidden = !D.PARTNER_URL;
    if (D.PARTNER_URL) partner.href = D.PARTNER_URL;
  }
  function answerForBook(id) {
    var a = (state.answers[id] || '').trim();
    if (a) return a;
    return recs[id] ? t('book.recOnly') : t('book.empty');
  }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function buildBook() {
    var book = $('book');
    book.innerHTML = '';
    book.setAttribute('lang', lang());
    var total = state.ids.length;
    var cover = el('section', 'bk-page bk-cover');
    cover.appendChild(el('h1', null, t('book.title', { who: relLabel() })));
    var now = new Date();
    var date = lang() === 'en'
      ? now.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })
      : now.getFullYear() + '년 ' + (now.getMonth() + 1) + '월 ' + now.getDate() + '일';
    cover.appendChild(el('p', null, t('book.sub', { date: date, n: total })));
    book.appendChild(cover);
    for (var i = 0; i < total; i++) {
      var id = state.ids[i];
      var q = qOf(id);
      var pg = el('section', 'bk-page');
      pg.appendChild(el('p', 'bk-no', 'Q ' + (i + 1) + ' / ' + total + ' · ' + t('theme.' + q.theme)));
      pg.appendChild(el('h2', 'bk-q', qText(q)));
      if (state.follow[id]) pg.appendChild(el('p', 'bk-f', '— ' + q.follow[lang()]));
      var a = (state.answers[id] || '').trim();
      if (a) pg.appendChild(el('div', 'bk-a', a));
      else {
        if (recs[id]) pg.appendChild(el('p', 'bk-f', t('book.recOnly')));
        pg.appendChild(el('div', 'bk-lines'));
      }
      pg.appendChild(el('p', 'bk-foot', t('book.foot') + ' · ' + (i + 1) + '/' + total));
      book.appendChild(pg);
    }
    return book;
  }
  function onPrint() {
    buildBook();
    track('book_print');
    window.print();
  }
  function onWipe() {
    if (!window.confirm(t('done.wipeAsk'))) return;
    state.answers = {};
    state.follow = {};
    state.step = 0;
    try { localStorage.removeItem(STORE_KEY); } catch (e) {}
    renderDone();
    toast(t('done.wiped'));
  }

  /* ---------- 9:16 question card ---------- */
  var FONT = 'ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
  function renderCardPick() {
    var sel = $('cardPick');
    var keep = sel.value;
    sel.innerHTML = '';
    for (var i = 0; i < state.ids.length; i++) {
      var o = document.createElement('option');
      var txt = qText(qOf(state.ids[i]));
      o.value = state.ids[i];
      o.textContent = (i + 1) + '. ' + (txt.length > 34 ? txt.slice(0, 33) + '…' : txt);
      sel.appendChild(o);
    }
    if (keep && state.ids.indexOf(keep) >= 0) sel.value = keep;
    drawCard();
  }
  function wrap(ctx, text, max) {
    var words = String(text).split(/\s+/), lines = [], line = '';
    function push(w) {
      var test = line ? line + ' ' + w : w;
      if (ctx.measureText(test).width <= max) { line = test; return; }
      if (line) lines.push(line);
      if (ctx.measureText(w).width <= max) { line = w; return; }
      /* a single word wider than the card: break it by characters */
      line = '';
      var chars = Array.from(w);
      for (var i = 0; i < chars.length; i++) {
        if (ctx.measureText(line + chars[i]).width > max && line) { lines.push(line); line = ''; }
        line += chars[i];
      }
    }
    for (var i = 0; i < words.length; i++) if (words[i]) push(words[i]);
    if (line) lines.push(line);
    return lines;
  }
  function drawCard() {
    var cv = $('cardCanvas');
    if (!cv || !cv.getContext) return;
    var ctx = cv.getContext('2d');
    var W = 1080, H = 1920;
    var id = $('cardPick').value || state.ids[0];
    var q = qOf(id);
    if (!q) return;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#060809';
    ctx.fillRect(0, 0, W, H);
    var g = ctx.createRadialGradient(W / 2, 360, 40, W / 2, 360, 900);
    g.addColorStop(0, 'rgba(56,242,199,0.22)');
    g.addColorStop(1, 'rgba(56,242,199,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    var g2 = ctx.createLinearGradient(0, H * 0.55, 0, H);
    g2.addColorStop(0, 'rgba(6,8,9,0)');
    g2.addColorStop(1, 'rgba(23,161,132,0.16)');
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(56,242,199,0.32)';
    ctx.lineWidth = 3;
    roundRect(ctx, 54, 54, W - 108, H - 108, 44);
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#38f2c7';
    ctx.font = '800 44px ' + FONT;
    ctx.fillText(t('card.kicker'), W / 2, 260);
    ctx.fillStyle = 'rgba(56,242,199,0.6)';
    ctx.fillRect(W / 2 - 40, 300, 80, 5);

    var max = W - 220, size = 100, lines, lh;
    for (; size >= 56; size -= 4) {
      ctx.font = '800 ' + size + 'px ' + FONT;
      lines = wrap(ctx, qText(q), max);
      lh = Math.round(size * 1.34);
      if (lines.length * lh <= 860 && lines.length <= 7) break;
    }
    var withWhy = $('cardWhy').checked;
    var whyLines = [];
    if (withWhy) {
      ctx.font = '600 40px ' + FONT;
      whyLines = wrap(ctx, q.why[lang()], max - 40).slice(0, 3);
    }
    var block = lines.length * lh + (withWhy ? 60 + whyLines.length * 58 : 0);
    var y = Math.max(420, 960 - block / 2) + size;
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 ' + size + 'px ' + FONT;
    for (var i = 0; i < lines.length; i++) { ctx.fillText(lines[i], W / 2, y); y += lh; }
    if (withWhy) {
      y += 30;
      ctx.fillStyle = '#b6c1be';
      ctx.font = '600 40px ' + FONT;
      for (var j = 0; j < whyLines.length; j++) { ctx.fillText(whyLines[j], W / 2, y); y += 58; }
    }

    /* wordmark: the M mark (same path as the site logo) + name + hashtag */
    ctx.save();
    ctx.translate(W / 2 - 230, 1626);
    ctx.scale(2, 2);
    ctx.strokeStyle = '#38f2c7';
    ctx.lineWidth = 3.4;
    roundRect(ctx, 4, 4, 40, 40, 6);
    ctx.stroke();
    if (typeof Path2D === 'function') {
      ctx.strokeStyle = '#f1f5f9';
      ctx.lineWidth = 4.2;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke(new Path2D('M12.6 33.4V15L24 27.1 35.4 15v18.4'));
    }
    ctx.restore();
    ctx.textAlign = 'left';
    ctx.font = '800 54px ' + FONT;
    ctx.fillStyle = '#f0f4f2';
    ctx.fillText('Mono', W / 2 - 120, 1694);
    var mw = ctx.measureText('Mono').width;
    ctx.fillStyle = '#38f2c7';
    ctx.fillText('Mint', W / 2 - 120 + mw, 1694);
    ctx.textAlign = 'center';
    ctx.font = '700 38px ' + FONT;
    ctx.fillStyle = '#7f8a87';
    ctx.fillText(t('card.tag'), W / 2, 1790);
  }
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function cardName() { return 'before-question-' + ($('cardPick').value || 'card') + '.png'; }
  function onCardSave() {
    drawCard();
    var cv = $('cardCanvas');
    track('card_share');
    if (cv.toBlob) {
      cv.toBlob(function (blob) {
        if (!blob) return;
        var url = URL.createObjectURL(blob);
        download(url, cardName());
        setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
        toast(t('toast.cardSaved'));
      }, 'image/png');
    } else {
      download(cv.toDataURL('image/png'), cardName());
      toast(t('toast.cardSaved'));
    }
  }
  function canShareFiles() {
    try {
      return !!(navigator.canShare && typeof File === 'function' &&
        navigator.canShare({ files: [new File([''], 'x.png', { type: 'image/png' })] }));
    } catch (e) { return false; }
  }
  function onCardShare() {
    drawCard();
    track('card_share');
    $('cardCanvas').toBlob(function (blob) {
      if (!blob) return;
      var file = new File([blob], cardName(), { type: 'image/png' });
      navigator.share({ files: [file], text: t('card.tag') }).catch(function () {});
    }, 'image/png');
  }

  /* ---------- reminder + link ---------- */
  function packUrl() {
    var url = new URL(window.location.href);
    url.hash = B.encodePack(state.rel, state.ids);
    return url.toString();
  }
  function onIcs() {
    var txt = B.ics({ now: new Date(), title: t('remind.title'), desc: t('remind.desc'), url: packUrl() });
    var url = URL.createObjectURL(new Blob([txt], { type: 'text/calendar;charset=utf-8' }));
    download(url, 'before-reminder.ics');
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
    toast(t('toast.ics'));
  }
  function shareText() {
    return t('pack.text', { n: state.ids.length }) + '\n' + packUrl();
  }
  function onPack() {
    var text = shareText();
    track('share_result');
    var done = function () { toast(t('pack.copied')); };
    var fail = function () { toast(t('toast.copyFail')); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, fail);
    } else {
      try {
        var ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        var ok = document.execCommand('copy');
        ta.remove();
        (ok ? done : fail)();
      } catch (e) { fail(); }
    }
  }

  /* ---------- wiring ---------- */
  function renderAll() {
    renderSetup();
    if (state.phase === 'deck') renderDeck(false);
    if (state.phase === 'rest') $('restBody').textContent = t('break.body', { n: state.step });
    if (state.phase === 'done') renderDone();
    $('cardShare').hidden = !canShareFiles();
  }
  function bind() {
    $('setup').addEventListener('click', onSetupClick);
    $('shuffleBtn').addEventListener('click', function () {
      state.seed += 1;
      rebuild();
      renderSetup();
      save();
    });
    $('packClear').addEventListener('click', function () {
      state.seed = 0;
      state.size = 12;
      rebuild();
      try { history.replaceState(history.state, '', location.pathname + location.search); } catch (e) {}
      renderSetup();
      save();
    });
    $('startBtn').addEventListener('click', start);
    $('resumeBtn').addEventListener('click', function () { state.resume = false; enterDeck(); });
    $('answer').addEventListener('input', function () {
      state.answers[current()] = $('answer').value;
      updateNext();
      save();
    });
    $('nextBtn').addEventListener('click', onNext);
    $('prevBtn').addEventListener('click', onPrev);
    $('skipBtn').addEventListener('click', advance);
    $('followBtn').addEventListener('click', function () {
      state.follow[current()] = true;
      renderFollow(false);
      save();
    });
    $('recBtn').addEventListener('click', onRec);
    $('recStop').addEventListener('click', function () { endRecording(true); });
    $('recCancel').addEventListener('click', function () { endRecording(false); });
    $('contBtn').addEventListener('click', enterDeck);
    $('stopBtn').addEventListener('click', finish);
    $('printBtn').addEventListener('click', onPrint);
    $('againBtn').addEventListener('click', function () {
      state.seed += 1;
      rebuild();
      renderSetup();
      save();
      scrollTo($('setup'));
    });
    $('wipeBtn').addEventListener('click', onWipe);
    $('saveAllBtn').addEventListener('click', function () {
      recIds().forEach(function (id, i) {
        setTimeout(function () { download(recs[id].url, recs[id].name); recs[id].saved = true; }, i * 400);
      });
    });
    document.addEventListener('click', function (e) {
      var a = e.target.closest('a[download]');
      if (!a) return;
      var id = a.getAttribute('data-rec') || (a.id === 'recDoneLink' ? current() : null);
      if (id && recs[id]) recs[id].saved = true;
    });
    $('kitBtn').addEventListener('click', function () { track('kit_click'); });
    $('partnerBtn').addEventListener('click', function () { track('kit_click'); });
    $('cardPick').addEventListener('change', drawCard);
    $('cardWhy').addEventListener('change', drawCard);
    $('cardSave').addEventListener('click', onCardSave);
    $('cardShare').addEventListener('click', onCardShare);
    $('icsBtn').addEventListener('click', onIcs);
    $('packBtn').addEventListener('click', onPack);
    window.addEventListener('beforeprint', buildBook);
    /* The save is debounced; never lose the last step to a quick reload or close. */
    window.addEventListener('pagehide', function () { clearTimeout(saveTimer); saveNow(); });
    window.addEventListener('beforeunload', function (e) {
      if (!unsavedRecs() && !recorder) return;
      e.preventDefault();
      e.returnValue = t('rec.leave');
      return e.returnValue;
    });
    I.onChange(function () { renderAll(); save(); });
  }

  function boot() {
    var pack = B.decodePack(window.location.hash);
    var saved = load();
    if (pack) {
      state.rel = pack.rel;
      state.ids = pack.ids;
      state.size = pack.ids.length;
      state.pack = true;
    } else if (saved) {
      state.rel = D.RELATIONS.indexOf(saved.rel) >= 0 ? saved.rel : 'mother';
      state.age = D.AGES.indexOf(String(saved.age)) >= 0 ? String(saved.age) : '70';
      state.size = saved.size === 5 ? 5 : 12;
      state.seed = Number(saved.seed) || 0;
      state.ids = saved.ids;
      state.answers = saved.answers && typeof saved.answers === 'object' ? saved.answers : {};
      state.follow = saved.follow && typeof saved.follow === 'object' ? saved.follow : {};
      state.step = Math.min(Math.max(0, Number(saved.step) || 0), state.ids.length - 1);
      /* Mid-interview: come back to setup with a "Resume" button, not straight
         into a question with no context. */
      state.resume = saved.phase === 'deck' || saved.phase === 'rest';
      state.phase = saved.phase === 'done' ? 'done' : 'setup';
    } else {
      state.ids = B.buildSet({ rel: state.rel, age: state.age, size: state.size, seed: 0 });
    }
    show(state.phase);
    bind();
    renderAll();
  }

  /* Hooks for tools/qa.py — read-only views plus the share text. */
  window.BeforeApp = {
    state: function () { return JSON.parse(JSON.stringify(state)); },
    shareText: shareText,
    packUrl: packUrl,
    buildBook: function () { return buildBook().children.length; },
    icsText: function () { return B.ics({ now: new Date(), title: t('remind.title'), desc: t('remind.desc'), url: packUrl() }); }
  };

  boot();
})();
