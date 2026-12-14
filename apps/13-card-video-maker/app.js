/* MonoMint · NO.13 카드 영상 메이커 — app (v1.0.0)
   ---------------------------------------------------------------------------
   No server, no login, no external request, no library.
   Saved: localStorage 'monomint.cardvideo.v1' (the draft: cards, shape,
          theme, transition, seconds, watermark).
   Made:  canvas.captureStream + MediaRecorder in this browser → MP4 where the
          browser can, WebM otherwise. Without MediaRecorder: one PNG per card.
   GA4:   cvm_start · cvm_export · cvm_share, each with app_id only — never
          the card text, the file or its size. */
(function () {
  'use strict';

  var CV = window.CardVideo;
  var APP_ID = '13-card-video-maker';
  var STORE = 'monomint.cardvideo.v1';
  var I = window.MonoMintI18n || { lang: 'ko', t: function (k) { return k; }, onChange: function () {}, apply: function () {} };
  function t(k, v) { return I.t(k, v); }
  function lang() { return I.lang === 'en' ? 'en' : 'ko'; }
  function $(id) { return document.getElementById(id); }

  function track(name, params) {
    try { if (typeof window.gtag === 'function') window.gtag('event', name, Object.assign({ app_id: APP_ID }, params || {})); } catch (e) {}
  }

  function examples(l) {
    var d = (window.MM_I18N && window.MM_I18N[l]) || {};
    var out = [];
    for (var i = 1; i <= 5; i++) out.push({ t: d['ex.' + i + '.t'] || '', b: d['ex.' + i + '.b'] || '' });
    return out;
  }
  function sameCards(a, b) {
    if (!a || !b || a.length !== b.length) return false;
    for (var i = 0; i < a.length; i++) if (a[i].t !== b[i].t || a[i].b !== b[i].b) return false;
    return true;
  }

  var DEFAULTS = { ratio: '9:16', theme: 'mint', transition: 'fade', sec: 3, watermark: true };
  var state = load();

  function load() {
    var s = null;
    try { s = JSON.parse(localStorage.getItem(STORE) || 'null'); } catch (e) { s = null; }
    var st = {
      ratio: DEFAULTS.ratio, theme: DEFAULTS.theme, transition: DEFAULTS.transition,
      sec: DEFAULTS.sec, watermark: DEFAULTS.watermark, cards: examples(lang())
    };
    if (s && s.v === 1) {
      if (CV.RATIOS[s.ratio]) st.ratio = s.ratio;
      if (CV.THEMES[s.theme]) st.theme = s.theme;
      if (CV.TRANSITIONS.indexOf(s.transition) >= 0) st.transition = s.transition;
      if (CV.SECONDS.indexOf(s.sec) >= 0) st.sec = s.sec;
      if (typeof s.watermark === 'boolean') st.watermark = s.watermark;
      if (Array.isArray(s.cards) && s.cards.length >= 1 && s.cards.length <= CV.MAX_CARDS) {
        st.cards = s.cards.map(function (c) {
          var tt = String((c && c.t) || ''), bb = String((c && c.b) || '');
          tt = CV.clampField(tt, 0);
          bb = CV.clampField(bb, CV.chars(tt));
          return { t: tt, b: bb };
        });
      }
    }
    return st;
  }
  var saveTimer = null;
  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      try {
        localStorage.setItem(STORE, JSON.stringify({
          v: 1, ratio: state.ratio, theme: state.theme, transition: state.transition,
          sec: state.sec, watermark: state.watermark, cards: state.cards
        }));
      } catch (e) { /* private mode: the draft lives for this visit only */ }
    }, 250);
  }

  /* ---------- toast ---------- */
  var toastTimer = null;
  function toast(msg) {
    var el = $('toast');
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.hidden = true; }, 2400);
  }

  /* ---------- chips (shape, theme, transition, seconds) ---------- */
  function chip(group, value, label) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'chip';
    b.setAttribute('data-' + group, value);
    b.textContent = label;
    return b;
  }
  function renderChips() {
    fill('ratioChips', CV.RATIO_ORDER, 'ratio', function (v) { return t('ratio.' + v); });
    fill('themeChips', CV.THEME_ORDER, 'theme', function (v) { return t('theme.' + v); });
    fill('transChips', CV.TRANSITIONS, 'transition', function (v) { return t('trans.' + v); });
    fill('secChips', CV.SECONDS, 'sec', function (v) { return t('sec.n', { n: v }); });
  }
  function fill(id, values, key, label) {
    var box = $(id);
    box.textContent = '';
    values.forEach(function (v) {
      var b = chip(key, String(v), label(v));
      b.setAttribute('aria-pressed', String(state[key] === v));
      b.addEventListener('click', function () {
        if (busy) return;
        state[key] = v;
        save();
        renderChips();
        stopPreview();
        drawStill();
      });
      box.appendChild(b);
    });
  }

  /* ---------- card editor ---------- */
  var activeCard = 0;
  function renderCards() {
    var list = $('cardList');
    list.textContent = '';
    var n = state.cards.length;
    state.cards.forEach(function (c, i) {
      var li = document.createElement('li');
      li.className = 'ce';
      li.setAttribute('data-i', String(i));

      var head = document.createElement('div');
      head.className = 'ce-head';
      var no = document.createElement('b');
      no.className = 'ce-no';
      no.textContent = t('card.n', { n: i + 1 });
      var count = document.createElement('span');
      count.className = 'ce-count';
      var tools = document.createElement('div');
      tools.className = 'ce-tools';
      tools.appendChild(toolBtn('up', '↑', t('card.up', { n: i + 1 }), i === 0));
      tools.appendChild(toolBtn('down', '↓', t('card.down', { n: i + 1 }), i === n - 1));
      tools.appendChild(toolBtn('del', '✕', t('card.del', { n: i + 1 }), false));
      head.appendChild(no); head.appendChild(count); head.appendChild(tools);

      var ti = document.createElement('input');
      ti.type = 'text';
      ti.className = 'ce-title';
      ti.value = c.t;
      ti.placeholder = t('card.title.ph');
      ti.setAttribute('aria-label', t('card.title.aria', { n: i + 1 }));
      ti.setAttribute('autocomplete', 'off');
      var bo = document.createElement('textarea');
      bo.className = 'ce-body';
      bo.rows = 2;
      bo.value = c.b;
      bo.placeholder = t('card.body.ph');
      bo.setAttribute('aria-label', t('card.body.aria', { n: i + 1 }));

      function onInput(field, el) {
        var other = field === 't' ? CV.chars(state.cards[i].b) : CV.chars(state.cards[i].t);
        var v = CV.clampField(el.value, other);
        if (v !== el.value) { el.value = v; toast(t('card.limit')); }
        state.cards[i][field] = v;
        markCard(li, i);
        activeCard = i;
        save();
        stopPreview();
        drawStill();
      }
      ti.addEventListener('input', function () { onInput('t', ti); });
      bo.addEventListener('input', function () { onInput('b', bo); });
      ti.addEventListener('focus', function () { if (activeCard !== i) { activeCard = i; drawStill(); } });
      bo.addEventListener('focus', function () { if (activeCard !== i) { activeCard = i; drawStill(); } });

      li.appendChild(head); li.appendChild(ti); li.appendChild(bo);
      list.appendChild(li);
      markCard(li, i);
    });
    $('addBtn').disabled = n >= CV.MAX_CARDS;
    updateLen();
  }
  function toolBtn(act, glyph, label, disabled) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'ce-btn' + (act === 'del' ? ' ce-btn--del' : '');
    b.setAttribute('data-act', act);
    b.setAttribute('aria-label', label);
    b.title = label;
    b.textContent = glyph;
    b.disabled = !!disabled;
    return b;
  }
  function markCard(li, i) {
    var c = state.cards[i];
    var used = CV.cardChars(c);
    var cnt = li.querySelector('.ce-count');
    cnt.textContent = used + '/' + CV.MAX_CHARS;
    cnt.classList.toggle('is-full', used >= CV.MAX_CHARS);
    li.classList.remove('is-bad');
    li.querySelector('.ce-title').removeAttribute('aria-invalid');
  }
  function onListClick(e) {
    var b = e.target.closest ? e.target.closest('.ce-btn') : null;
    if (!b || busy) return;
    var li = b.closest('.ce');
    var i = Number(li.getAttribute('data-i'));
    var act = b.getAttribute('data-act');
    var c = state.cards;
    var focusSel = null;
    if (act === 'up' && i > 0) { c.splice(i - 1, 0, c.splice(i, 1)[0]); activeCard = i - 1; focusSel = [i - 1, 'up']; }
    else if (act === 'down' && i < c.length - 1) { c.splice(i + 1, 0, c.splice(i, 1)[0]); activeCard = i + 1; focusSel = [i + 1, 'down']; }
    else if (act === 'del') {
      if (c.length <= CV.MIN_CARDS) { toast(t('card.min')); return; }
      c.splice(i, 1);
      activeCard = Math.min(i, c.length - 1);
    } else return;
    clearMsg();
    save();
    renderCards();
    stopPreview();
    drawStill();
    if (focusSel) {
      var target = document.querySelector('.ce[data-i="' + focusSel[0] + '"] .ce-btn[data-act="' + focusSel[1] + '"]');
      if (target && !target.disabled) target.focus();
      else { var any = document.querySelector('.ce[data-i="' + focusSel[0] + '"] .ce-title'); if (any) any.focus(); }
    }
  }
  function addCard() {
    if (busy) return;
    if (state.cards.length >= CV.MAX_CARDS) { toast(t('card.max')); return; }
    state.cards.push({ t: '', b: '' });
    activeCard = state.cards.length - 1;
    save();
    renderCards();
    var el = document.querySelector('.ce[data-i="' + activeCard + '"] .ce-title');
    if (el) el.focus();
    stopPreview();
    drawStill();
  }

  /* ---------- preview ---------- */
  var stage = null, ctx = null;
  function opts() {
    var r = CV.RATIOS[state.ratio];
    return { w: r.w, h: r.h, cards: state.cards, theme: state.theme, transition: state.transition,
             sec: state.sec, watermark: state.watermark };
  }
  function sizeStage(o) {
    if (stage.width !== o.w) stage.width = o.w;
    if (stage.height !== o.h) stage.height = o.h;
    stage.setAttribute('data-ratio', state.ratio);
  }
  function drawStill() {
    if (!ctx || busy) return;
    var o = opts();
    sizeStage(o);
    var idx = Math.max(0, Math.min(activeCard, o.cards.length - 1));
    CV.drawFrame(ctx, o, CV.restTime(idx, o.sec));
  }
  function updateLen() {
    $('lenTxt').textContent = t('len', { s: CV.total(state.cards.length, state.sec), n: state.cards.length });
  }

  var playRaf = 0, playStart = 0;
  function playPreview() {
    if (busy) return;
    if (playRaf) { stopPreview(); drawStill(); return; }
    var o = opts();
    sizeStage(o);
    var end = CV.total(o.cards.length, o.sec);
    playStart = performance.now();
    $('playBtn').textContent = t('stop');
    $('playBtn').setAttribute('aria-pressed', 'true');
    var step = function (now) {
      var tt = (now - playStart) / 1000;
      if (tt >= end) { stopPreview(); drawStill(); return; }
      CV.drawFrame(ctx, o, tt);
      playRaf = requestAnimationFrame(step);
    };
    playRaf = requestAnimationFrame(step);
  }
  function stopPreview() {
    if (playRaf) cancelAnimationFrame(playRaf);
    playRaf = 0;
    var b = $('playBtn');
    if (b) { b.textContent = t('play'); b.setAttribute('aria-pressed', 'false'); }
  }

  /* ---------- recording ---------- */
  function canRecord() {
    return typeof window.MediaRecorder === 'function' &&
      typeof HTMLCanvasElement !== 'undefined' &&
      typeof HTMLCanvasElement.prototype.captureStream === 'function';
  }

  /* Records o on the stage canvas in real time. Resolves { blob, mime, ext, ms }. */
  function record(o, onProgress) {
    return new Promise(function (resolve, reject) {
      sizeStage(o);
      var mime = CV.pickMime(function (m) { return window.MediaRecorder.isTypeSupported(m); });
      var stream, rec;
      try {
        stream = stage.captureStream(30);
        rec = mime ? new window.MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 6000000 })
                   : new window.MediaRecorder(stream);
      } catch (e) { reject(e); return; }
      var chunks = [];
      var end = CV.total(o.cards.length, o.sec);
      var t0 = 0, done = false, raf = 0, iv = 0, guard = 0;
      var started = performance.now();
      rec.ondataavailable = function (ev) { if (ev.data && ev.data.size) chunks.push(ev.data); };
      rec.onerror = function (ev) { finish(); reject(ev && ev.error ? ev.error : new Error('recorder error')); };
      rec.onstop = function () {
        clearTimeout(guard);
        try { stream.getTracks().forEach(function (tr) { tr.stop(); }); } catch (e) {}
        var type = rec.mimeType || mime || 'video/webm';
        var blob = new Blob(chunks, { type: type.split(';')[0] });
        if (!blob.size) { reject(new Error('empty recording')); return; }
        resolve({ blob: blob, mime: type, ext: CV.extFor(type), ms: Math.round(performance.now() - started) });
      };
      function finish() { done = true; cancelAnimationFrame(raf); clearInterval(iv); }
      function tick() {
        if (done) return;
        var tt = (performance.now() - t0) / 1000;
        if (tt >= end) {
          CV.drawFrame(ctx, o, end - 0.001);
          finish();
          setTimeout(function () { try { rec.stop(); } catch (e) { reject(e); } }, 150);
          if (onProgress) onProgress(1);
          return;
        }
        CV.drawFrame(ctx, o, tt);
        if (onProgress) onProgress(tt / end);
      }
      function loop() { tick(); if (!done) raf = requestAnimationFrame(loop); }
      CV.drawFrame(ctx, o, 0);
      try { rec.start(500); } catch (e) { reject(e); return; }
      t0 = performance.now();
      raf = requestAnimationFrame(loop);
      /* A hidden tab pauses requestAnimationFrame; the interval keeps the
         timeline moving (throttled, but the file still ends on time). */
      iv = setInterval(tick, 100);
      guard = setTimeout(function () {
        if (rec.state !== 'inactive') { try { rec.stop(); } catch (e) {} }
        reject(new Error('recording timed out'));
      }, (end + 8) * 1000);
    });
  }

  var busy = false;
  var lastUrl = null;
  var lastFile = null;

  function clearMsg() {
    var m = $('makeMsg');
    m.textContent = '';
    m.hidden = true;
  }
  function showMsg(text) {
    var m = $('makeMsg');
    m.textContent = text;
    m.hidden = false;
  }
  function errorText(err) {
    if (err.code === 'few') return t('err.few');
    if (err.code === 'many') return t('err.many');
    if (err.code === 'empty') return t('err.empty', { n: err.index + 1 });
    return t('err.long', { n: err.index + 1 });
  }
  function checkCards() {
    var v = CV.validate(state.cards);
    if (v.ok) { clearMsg(); return true; }
    var first = v.errors[0];
    showMsg(errorText(first));
    if (typeof first.index === 'number') {
      var li = document.querySelector('.ce[data-i="' + first.index + '"]');
      if (li) {
        li.classList.add('is-bad');
        var ti = li.querySelector('.ce-title');
        ti.setAttribute('aria-invalid', 'true');
        ti.focus();
      }
    }
    return false;
  }

  function setBusy(on) {
    busy = on;
    var make = $('makeBtn');
    make.disabled = on;
    $('playBtn').disabled = on;
    $('addBtn').disabled = on || state.cards.length >= CV.MAX_CARDS;
    var ctrls = document.querySelectorAll('.chip, .ce-btn, .ce-title, .ce-body, #wmToggle');
    for (var i = 0; i < ctrls.length; i++) {
      if (on) { ctrls[i].setAttribute('data-was', ctrls[i].disabled ? '1' : '0'); ctrls[i].disabled = true; }
      else { ctrls[i].disabled = ctrls[i].getAttribute('data-was') === '1'; ctrls[i].removeAttribute('data-was'); }
    }
    $('progress').hidden = !on;
  }

  function make() {
    if (busy) return;
    stopPreview();
    if (!checkCards()) return;
    if (!canRecord()) { showFallback(); return; }
    var o = opts();
    track('cvm_start');
    setBusy(true);
    $('result').hidden = true;
    progress(0);
    record(o, progress).then(function (r) {
      setBusy(false);
      showResult(r, o);
      track('cvm_export');
    }, function () {
      setBusy(false);
      $('makeBtn').textContent = t('make');
      showMsg(t('err.fail'));
      showFallback();
      drawStill();
    });
  }
  function progress(p) {
    var pc = Math.max(0, Math.min(100, Math.round(p * 100)));
    $('progFill').style.width = pc + '%';
    $('progress').setAttribute('aria-valuenow', String(pc));
    $('makeBtn').textContent = t('making', { p: pc });
    if (pc >= 100 || !busy) $('makeBtn').textContent = t('make');
  }

  function showResult(r, o) {
    if (lastUrl) { try { URL.revokeObjectURL(lastUrl); } catch (e) {} }
    lastUrl = URL.createObjectURL(r.blob);
    var name = CV.fileName(r.ext);
    lastFile = { blob: r.blob, name: name, type: r.blob.type };
    var v = $('resVideo');
    v.src = lastUrl;
    var a = $('dlLink');
    a.href = lastUrl;
    a.setAttribute('download', name);
    a.setAttribute('data-ext', r.ext);
    var mb = (r.blob.size / 1048576);
    $('resMeta').textContent = t('res.meta', { fmt: r.ext.toUpperCase(), s: CV.total(o.cards.length, o.sec), mb: mb < 0.1 ? '0.1' : mb.toFixed(1) });
    $('resMeta').setAttribute('data-ms', String(r.ms));
    $('resMeta').setAttribute('data-size', String(r.blob.size));
    $('shareBtn').hidden = !canShareFile();
    var res = $('result');
    res.hidden = false;
    try { res.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) { res.scrollIntoView(); }
    $('resTitle').focus({ preventScroll: true });
    drawStill();
  }
  function fileObj() {
    if (!lastFile || typeof File !== 'function') return null;
    try { return new File([lastFile.blob], lastFile.name, { type: lastFile.type }); } catch (e) { return null; }
  }
  function canShareFile() {
    var f = fileObj();
    try { return !!(f && navigator.canShare && navigator.share && navigator.canShare({ files: [f] })); } catch (e) { return false; }
  }
  function share() {
    var f = fileObj();
    if (!f) return;
    navigator.share({ files: [f], title: 'MonoMint' }).then(function () {
      track('cvm_share');
    }, function (e) {
      if (e && e.name === 'AbortError') return;
      toast(t('toast.shareFail'));
    });
  }

  /* ---------- PNG fallback ---------- */
  function showFallback() {
    $('fallback').hidden = false;
  }
  function savePngs() {
    if (busy) return;
    stopPreview();
    if (!checkCards()) return;
    var o = opts();
    sizeStage(o);
    var n = o.cards.length;
    var i = 0;
    track('cvm_start');
    (function next() {
      if (i >= n) { drawStill(); toast(t('toast.png', { n: n })); track('cvm_export'); return; }
      CV.drawFrame(ctx, o, CV.restTime(i, o.sec));
      var url;
      try { url = stage.toDataURL('image/png'); } catch (e) { drawStill(); showMsg(t('err.fail')); return; }
      var a = document.createElement('a');
      a.href = url;
      a.download = 'monomint-card-' + (i + 1 < 10 ? '0' : '') + (i + 1) + '.png';
      document.body.appendChild(a);
      a.click();
      a.remove();
      i++;
      setTimeout(next, 350);
    })();
  }

  /* ---------- language ---------- */
  function onLang() {
    var other = lang() === 'en' ? 'ko' : 'en';
    if (sameCards(state.cards, examples(other))) { state.cards = examples(lang()); save(); }
    renderChips();
    renderCards();
    stopPreview();
    if (!busy) $('makeBtn').textContent = t('make');
    if ($('makeMsg').textContent) clearMsg();
    drawStill();
  }

  /* ---------- boot ---------- */
  function boot() {
    stage = $('stage');
    ctx = stage.getContext('2d');
    renderChips();
    renderCards();
    $('wmToggle').checked = state.watermark;
    $('wmToggle').addEventListener('change', function () {
      state.watermark = $('wmToggle').checked;
      save();
      stopPreview();
      drawStill();
    });
    $('cardList').addEventListener('click', onListClick);
    $('addBtn').addEventListener('click', addCard);
    $('playBtn').addEventListener('click', playPreview);
    $('makeBtn').addEventListener('click', make);
    $('pngBtn').addEventListener('click', savePngs);
    $('shareBtn').addEventListener('click', share);
    $('againBtn').addEventListener('click', function () {
      $('result').hidden = true;
      var s = $('step2');
      try { s.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) { s.scrollIntoView(); }
    });
    $('dlLink').addEventListener('click', function () { toast(t('toast.saved')); });
    if (!canRecord()) showFallback();
    I.onChange(onLang);
    drawStill();
  }

  /* QA hook (tools/qa.py): state, and one export with a given shape and
     transition on three short cards, reporting only sizes and timings. */
  window.CardVideoApp = {
    state: function () { return JSON.parse(JSON.stringify(state)); },
    canRecord: canRecord,
    exportOnce: function (ratio, transition, sec) {
      var r = CV.RATIOS[ratio];
      var o = { w: r.w, h: r.h, cards: state.cards.slice(0, 3), theme: state.theme,
                transition: transition, sec: sec || 2, watermark: true };
      busy = true;
      return record(o).then(function (res) {
        var out = { size: res.blob.size, type: res.blob.type, ms: res.ms, w: stage.width, h: stage.height,
                    total: CV.total(o.cards.length, o.sec) };
        busy = false;
        drawStill();
        return out;
      }, function (e) { busy = false; drawStill(); throw e; });
    }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
