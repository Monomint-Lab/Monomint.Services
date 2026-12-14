/* MonoMint · NO.14 데모 녹화 메이커 — app (v1.0.0)
   ---------------------------------------------------------------------------
   No server, no login, no external request, no library, nothing stored.
   Record: navigator.mediaDevices.getDisplayMedia (video only) + MediaRecorder.
           Without it (most phones), a video file from the device instead.
   Make:   the styled frames are drawn on a canvas while the recording plays,
           canvas.captureStream + MediaRecorder → MP4 where the browser can,
           WebM otherwise.
   GA4:    demo_record_start · demo_export, each with app_id only — never the
           video, its name, its length or the caption. */
(function () {
  'use strict';

  var DR = window.DemoRecorder;
  var APP_ID = '14-demo-recorder';
  var MAX_REC = 300;              // seconds of screen recording
  var MAX_SRC = 600;              // seconds of an opened video
  var MAX_BYTES = 1024 * 1024 * 1024;
  var I = window.MonoMintI18n || { lang: 'ko', t: function (k) { return k; }, onChange: function () {}, apply: function () {} };
  function t(k, v) { return I.t(k, v); }
  function $(id) { return document.getElementById(id); }
  function track(name) {
    try { if (typeof window.gtag === 'function') window.gtag('event', name, { app_id: APP_ID }); } catch (e) {}
  }

  var state = {
    ratio: '16:9', bg: 'mint', pad: DR.PAD_DEFAULT, round: true,
    caption: '', capPos: 'bottom', zooms: [], watermark: true
  };
  var src = { url: null, duration: 0, w: 0, h: 0, ready: false };
  var busy = false;

  /* ---------- toast and messages ---------- */
  var toastTimer = null;
  function toast(msg) {
    var el = $('toast');
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.hidden = true; }, 2600);
  }
  function msg(id, text) {
    var m = $(id);
    m.textContent = text || '';
    m.hidden = !text;
  }

  /* ---------- what this browser can do ---------- */
  function canCapture() {
    return !!(navigator.mediaDevices && typeof navigator.mediaDevices.getDisplayMedia === 'function' &&
              typeof window.MediaRecorder === 'function');
  }
  function canMake() {
    return typeof window.MediaRecorder === 'function' &&
      typeof HTMLCanvasElement !== 'undefined' &&
      typeof HTMLCanvasElement.prototype.captureStream === 'function';
  }
  function mimeFor() {
    if (typeof window.MediaRecorder !== 'function') return '';
    return DR.pickMime(function (m) { return window.MediaRecorder.isTypeSupported(m); });
  }

  /* ---------- screen recording ---------- */
  var rec = null, recStream = null, recChunks = [], recT0 = 0, recTimer = 0;
  function startRecording() {
    if (busy || rec) return;
    msg('srcMsg', '');
    if (!canCapture()) { $('mobileNote').hidden = false; return; }
    var p;
    try { p = navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 30 }, audio: false }); }
    catch (e) { msg('srcMsg', t('rec.fail')); return; }
    Promise.resolve(p).then(function (stream) {
      recStream = stream;
      var mime = mimeFor();
      try {
        rec = mime ? new window.MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 8000000 })
                   : new window.MediaRecorder(stream);
      } catch (e) { stopTracks(); rec = null; msg('srcMsg', t('rec.fail')); return; }
      recChunks = [];
      rec.ondataavailable = function (ev) { if (ev.data && ev.data.size) recChunks.push(ev.data); };
      rec.onstop = function () {
        var type = (rec && rec.mimeType) || mime || 'video/webm';
        var ms = Date.now() - recT0;
        rec = null;
        stopTracks();
        setRecUi(false);
        var blob = new Blob(recChunks, { type: type.split(';')[0] });
        recChunks = [];
        if (!blob.size) { msg('srcMsg', t('rec.fail')); return; }
        loadSource(blob, ms / 1000);
      };
      stream.getVideoTracks().forEach(function (tr) { tr.addEventListener('ended', stopRecording); });
      rec.start(1000);
      recT0 = Date.now();
      setRecUi(true);
      track('demo_record_start');
    }, function (err) {
      var name = err && err.name;
      msg('srcMsg', name === 'NotAllowedError' || name === 'AbortError' ? t('rec.denied') : t('rec.fail'));
    });
  }
  function stopTracks() {
    try { if (recStream) recStream.getTracks().forEach(function (tr) { tr.stop(); }); } catch (e) {}
    recStream = null;
  }
  function stopRecording() {
    if (rec && rec.state !== 'inactive') { try { rec.stop(); } catch (e) {} }
  }
  function setRecUi(on) {
    $('recBtn').hidden = on;
    $('stopBtn').hidden = !on;
    $('recLive').hidden = !on;
    $('fileLbl').classList.toggle('is-off', on);
    $('fileIn').disabled = on;
    clearInterval(recTimer);
    if (on) {
      var tick = function () {
        var s = (Date.now() - recT0) / 1000;
        $('recLive').textContent = t('rec.live', { t: DR.fmtTime(s).replace(/\.\d$/, '') });
        if (s >= MAX_REC) { stopRecording(); toast(t('rec.max')); }
      };
      tick();
      recTimer = setInterval(tick, 250);
    }
  }

  /* ---------- opening a video ---------- */
  function onFile() {
    var f = $('fileIn').files && $('fileIn').files[0];
    $('fileIn').value = '';
    if (!f || busy) return;
    msg('srcMsg', '');
    if (f.type && !/^video\//.test(f.type)) { msg('srcMsg', t('src.bad')); return; }
    if (f.size > MAX_BYTES) { msg('srcMsg', t('src.big')); return; }
    track('demo_record_start');
    loadSource(f, 0);
  }

  /* A recording from MediaRecorder reports no duration until the browser has
     looked at its end; seek far ahead once to make it measure. */
  function settleDuration(v, hint) {
    return new Promise(function (resolve) {
      if (isFinite(v.duration) && v.duration > 0) { resolve(v.duration); return; }
      var done = false;
      var finish = function () {
        if (done) return;
        done = true;
        v.removeEventListener('durationchange', check);
        v.removeEventListener('timeupdate', check);
        var d = isFinite(v.duration) && v.duration > 0 ? v.duration : hint;
        try { v.currentTime = 0; } catch (e) {}
        resolve(d);
      };
      var check = function () { if (isFinite(v.duration) && v.duration > 0) finish(); };
      v.addEventListener('durationchange', check);
      v.addEventListener('timeupdate', check);
      try { v.currentTime = 1e9; } catch (e) { finish(); }
      setTimeout(finish, 4000);
    });
  }

  function loadSource(blob, hint) {
    var v = $('srcVideo');
    pause();
    if (src.url) { try { URL.revokeObjectURL(src.url); } catch (e) {} }
    src = { url: URL.createObjectURL(blob), duration: 0, w: 0, h: 0, ready: false };
    var failed = function () {
      src.ready = false;
      showEditor(false);
      msg('srcMsg', t('src.fail'));
    };
    v.onerror = failed;
    v.onloadedmetadata = function () {
      v.onloadedmetadata = null;
      settleDuration(v, hint || 0).then(function (d) {
        if (!(d > 0) || !v.videoWidth) { failed(); return; }
        if (d > MAX_SRC + 0.5) { src.ready = false; showEditor(false); msg('srcMsg', t('src.long')); return; }
        src.duration = d;
        src.w = v.videoWidth;
        src.h = v.videoHeight;
        src.ready = true;
        state.zooms = [];
        $('seek').max = String(Math.round(d * 10) / 10);
        $('seek').value = '0';
        showEditor(true);
        renderZooms();
        var once = function () { v.removeEventListener('seeked', once); draw(); };
        v.addEventListener('seeked', once);
        try { v.currentTime = 0; } catch (e) {}
        draw();
      });
    };
    v.src = src.url;
    v.load();
  }

  function showEditor(on) {
    ['edit', 'zoomSec'].forEach(function (id) { $(id).hidden = !on; });
    $('stageEmpty').hidden = on;
    $('playBtn').disabled = !on;
    $('seek').disabled = !on;
    $('makeBtn').disabled = !on;
    $('srcInfo').hidden = !on;
    if (on) $('srcInfo').textContent = t('src.info', { t: DR.fmtTime(src.duration), w: src.w, h: src.h });
    if (!on) { $('result').hidden = true; }
    updateTime();
  }

  /* ---------- style controls ---------- */
  function chip(group, value, label) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'chip';
    b.setAttribute('data-' + group, value);
    b.setAttribute('aria-pressed', String(state[group] === value));
    b.textContent = label;
    b.addEventListener('click', function () {
      if (busy) return;
      state[group] = value;
      renderChips();
      draw();
    });
    return b;
  }
  function fill(id, values, group, label) {
    var box = $(id);
    box.textContent = '';
    values.forEach(function (v) { box.appendChild(chip(group, v, label(v))); });
  }
  function renderChips() {
    fill('ratioChips', DR.RATIO_ORDER, 'ratio', function (v) { return t('ratio.' + v); });
    fill('bgChips', DR.BG_ORDER, 'bg', function (v) { return t('bg.' + v); });
    fill('capChips', DR.CAP_POS, 'capPos', function (v) { return t('cap.pos.' + v); });
  }
  function onPad() {
    state.pad = DR.snapPad($('padIn').value);
    $('padVal').textContent = t('pad.val', { n: state.pad });
    draw();
  }
  function onCaption() {
    var el = $('capIn');
    var v = DR.clampCaption(el.value);
    if (v !== el.value) { el.value = v; toast(t('cap.limit')); }
    state.caption = v;
    $('capCount').textContent = t('cap.count', { n: DR.chars(v) });
    draw();
  }

  /* ---------- zoom moments ---------- */
  function addZoom() {
    if (busy || !src.ready) return;
    var r = DR.proposeZoom(state.zooms, currentTime(), src.duration, 2);
    if (r.error) { msg('zoomMsg', t('zoom.' + r.error)); return; }
    msg('zoomMsg', '');
    state.zooms.push(r.zoom);
    state.zooms = DR.sortZooms(state.zooms);
    renderZooms();
    draw();
  }
  function select(cls, values, current, label, aria) {
    var s = document.createElement('select');
    s.className = 'zf-in ' + cls;
    s.setAttribute('aria-label', aria);
    values.forEach(function (v) {
      var o = document.createElement('option');
      o.value = String(v);
      o.textContent = label(v);
      if (String(v) === String(current)) o.selected = true;
      s.appendChild(o);
    });
    return s;
  }
  function field(labelText, input) {
    var l = document.createElement('label');
    l.className = 'zf';
    var s = document.createElement('span');
    s.textContent = labelText;
    l.appendChild(s);
    l.appendChild(input);
    return l;
  }
  function renderZooms() {
    var list = $('zoomList');
    list.textContent = '';
    $('zoomEmpty').hidden = state.zooms.length > 0;
    state.zooms.forEach(function (z, i) {
      var li = document.createElement('li');
      li.className = 'zm';
      li.setAttribute('data-i', String(i));
      var head = document.createElement('div');
      head.className = 'zm-head';
      var no = document.createElement('b');
      no.textContent = t('zoom.n', { n: i + 1 });
      var span = document.createElement('span');
      span.className = 'zm-span';
      span.textContent = t('zoom.span', { a: DR.fmtTime(z.start), b: DR.fmtTime(z.end) });
      var del = document.createElement('button');
      del.type = 'button';
      del.className = 'zm-del';
      del.textContent = '✕';
      del.setAttribute('aria-label', t('zoom.del', { n: i + 1 }));
      del.addEventListener('click', function () {
        if (busy) return;
        state.zooms.splice(i, 1);
        msg('zoomMsg', '');
        renderZooms();
        draw();
      });
      head.appendChild(no); head.appendChild(span); head.appendChild(del);

      var start = document.createElement('input');
      start.type = 'number';
      start.className = 'zf-in zf-start';
      start.min = '0';
      start.step = '0.1';
      start.inputMode = 'decimal';
      start.value = String(z.start);
      start.setAttribute('aria-label', t('zoom.n', { n: i + 1 }) + ' ' + t('zoom.start'));
      var len = select('zf-len', DR.ZOOM_LENS, Math.round(z.end - z.start), function (n) { return t('zoom.len.n', { n: n }); },
                       t('zoom.n', { n: i + 1 }) + ' ' + t('zoom.len'));
      var pt = select('zf-pt', DR.POINT_ORDER, z.point, function (p) { return t('pt.' + p); },
                      t('zoom.n', { n: i + 1 }) + ' ' + t('zoom.point'));
      var sc = select('zf-sc', DR.ZOOM_SCALES, z.scale, function (s) { return s + '×'; },
                      t('zoom.n', { n: i + 1 }) + ' ' + t('zoom.scale'));
      var apply = function () {
        if (busy) return;
        var s0 = Math.max(0, Math.round((Number(start.value) || 0) * 10) / 10);
        var L = Number(len.value) || 2;
        z.start = s0;
        z.end = Math.round((s0 + L) * 10) / 10;
        z.point = pt.value;
        z.scale = Number(sc.value);
        span.textContent = t('zoom.span', { a: DR.fmtTime(z.start), b: DR.fmtTime(z.end) });
        markZooms();
        draw();
      };
      start.addEventListener('change', apply);
      len.addEventListener('change', apply);
      pt.addEventListener('change', apply);
      sc.addEventListener('change', apply);
      var grid = document.createElement('div');
      grid.className = 'zm-grid';
      grid.appendChild(field(t('zoom.start'), start));
      grid.appendChild(field(t('zoom.len'), len));
      grid.appendChild(field(t('zoom.point'), pt));
      grid.appendChild(field(t('zoom.scale'), sc));
      li.appendChild(head);
      li.appendChild(grid);
      list.appendChild(li);
    });
    $('zoomAdd').disabled = busy || state.zooms.length >= DR.MAX_ZOOMS;
    markZooms();
  }
  function zoomError(e) {
    if (e.code === 'overlap') return t('err.overlap', { a: e.other + 1, b: e.index + 1 });
    if (e.code === 'range') return t('err.range', { n: e.index + 1 });
    if (e.code === 'short') return t('err.short', { n: e.index + 1 });
    return t('err.many');
  }
  /* Marks the zoom rows that break a rule; returns the first error or null. */
  function markZooms() {
    var v = DR.validateZooms(state.zooms, src.duration);
    var rows = document.querySelectorAll('#zoomList .zm');
    for (var i = 0; i < rows.length; i++) rows[i].classList.remove('is-bad');
    v.errors.forEach(function (e) {
      var li = document.querySelector('#zoomList .zm[data-i="' + e.index + '"]');
      if (li) li.classList.add('is-bad');
    });
    if (v.ok) { if ($('makeMsg').getAttribute('data-kind') === 'zoom') { msg('makeMsg', ''); $('makeMsg').removeAttribute('data-kind'); } return null; }
    return v.errors[0];
  }

  /* ---------- preview ---------- */
  var stage = null, ctx = null;
  function opts(over) {
    var r = DR.RATIOS[state.ratio];
    var o = { w: r.w, h: r.h, bg: state.bg, pad: state.pad, round: state.round, caption: state.caption,
              capPos: state.capPos, zooms: DR.sortZooms(state.zooms), watermark: state.watermark };
    return Object.assign(o, over || {});
  }
  function sizeStage(o) {
    if (stage.width !== o.w) stage.width = o.w;
    if (stage.height !== o.h) stage.height = o.h;
    stage.setAttribute('data-ratio', o.w + ':' + o.h);
  }
  function currentTime() { return src.ready ? $('srcVideo').currentTime || 0 : 0; }
  function draw() {
    if (!ctx || busy) return;
    var o = opts();
    sizeStage(o);
    DR.drawFrame(ctx, o, src.ready ? $('srcVideo') : null, currentTime(), src.w, src.h);
    updateTime();
  }
  function updateTime() {
    var tt = currentTime();
    $('timeTxt').textContent = DR.fmtTime(tt) + ' / ' + DR.fmtTime(src.duration);
    if (!seeking) $('seek').value = String(Math.round(tt * 10) / 10);
  }

  var playRaf = 0, seeking = false;
  function play() {
    if (busy || !src.ready) return;
    var v = $('srcVideo');
    if (!v.paused) { pause(); return; }
    if (v.currentTime >= src.duration - 0.05) { try { v.currentTime = 0; } catch (e) {} }
    var p = v.play();
    if (p && p.catch) p.catch(function () {});
    $('playBtn').textContent = t('pause');
    $('playBtn').setAttribute('aria-pressed', 'true');
    var step = function () {
      draw();
      if (v.paused || v.ended) { pause(); return; }
      playRaf = requestAnimationFrame(step);
    };
    playRaf = requestAnimationFrame(step);
  }
  function pause() {
    var v = $('srcVideo');
    if (v && !v.paused && !busy) { try { v.pause(); } catch (e) {} }
    if (playRaf) cancelAnimationFrame(playRaf);
    playRaf = 0;
    var b = $('playBtn');
    if (b) { b.textContent = t('play'); b.setAttribute('aria-pressed', 'false'); }
    if (!busy && ctx) draw();
  }
  function onSeek() {
    if (busy || !src.ready) return;
    pause();
    seeking = true;
    var v = $('srcVideo');
    var once = function () { v.removeEventListener('seeked', once); seeking = false; draw(); };
    v.addEventListener('seeked', once);
    try { v.currentTime = Number($('seek').value) || 0; } catch (e) { seeking = false; }
    $('timeTxt').textContent = DR.fmtTime(Number($('seek').value) || 0) + ' / ' + DR.fmtTime(src.duration);
  }

  /* ---------- making the video ---------- */
  function seekTo(v, sec) {
    return new Promise(function (resolve) {
      if (Math.abs(v.currentTime - sec) < 0.01 && v.readyState >= 2) { resolve(); return; }
      var done = false;
      var fin = function () { if (done) return; done = true; v.removeEventListener('seeked', fin); resolve(); };
      v.addEventListener('seeked', fin);
      try { v.currentTime = sec; } catch (e) { fin(); }
      setTimeout(fin, 2000);
    });
  }

  /* Plays the source once on the stage with o's style and records it.
     Resolves { blob, mime, ext, ms, w, h }. */
  function record(o, onProgress) {
    var v = $('srcVideo');
    sizeStage(o);
    return seekTo(v, 0).then(function () {
      return new Promise(function (resolve, reject) {
        var mime = mimeFor();
        var stream, mr;
        try {
          stream = stage.captureStream(30);
          mr = mime ? new window.MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 8000000 })
                    : new window.MediaRecorder(stream);
        } catch (e) { reject(e); return; }
        var chunks = [], done = false, raf = 0, iv = 0, guard = 0;
        var started = performance.now();
        var dur = src.duration;
        mr.ondataavailable = function (ev) { if (ev.data && ev.data.size) chunks.push(ev.data); };
        mr.onerror = function (ev) { finish(); reject(ev && ev.error ? ev.error : new Error('recorder error')); };
        mr.onstop = function () {
          clearTimeout(guard);
          try { stream.getTracks().forEach(function (tr) { tr.stop(); }); } catch (e) {}
          var type = mr.mimeType || mime || 'video/webm';
          var blob = new Blob(chunks, { type: type.split(';')[0] });
          if (!blob.size) { reject(new Error('empty recording')); return; }
          resolve({ blob: blob, mime: type, ext: DR.extFor(type), ms: Math.round(performance.now() - started),
                    w: stage.width, h: stage.height });
        };
        function frame() { DR.drawFrame(ctx, o, v, v.currentTime, src.w, src.h); }
        function finish() {
          done = true;
          cancelAnimationFrame(raf);
          clearInterval(iv);
          v.removeEventListener('ended', end);
          try { v.pause(); } catch (e) {}
        }
        function end() {
          if (done) return;
          frame();
          finish();
          if (onProgress) onProgress(1);
          setTimeout(function () { try { mr.stop(); } catch (e) { reject(e); } }, 150);
        }
        function tick() {
          if (done) return;
          if (v.ended || v.currentTime >= dur - 0.02) { end(); return; }
          frame();
          if (onProgress) onProgress(v.currentTime / dur);
        }
        function loop() { tick(); if (!done) raf = requestAnimationFrame(loop); }
        v.addEventListener('ended', end);
        frame();
        try { mr.start(500); } catch (e) { reject(e); return; }
        v.muted = true;
        var p = v.play();
        if (p && p.catch) p.catch(function (e) { if (!done) { finish(); try { mr.stop(); } catch (x) {} reject(e); } });
        raf = requestAnimationFrame(loop);
        /* A hidden tab pauses requestAnimationFrame; the interval keeps frames coming. */
        iv = setInterval(tick, 100);
        guard = setTimeout(function () {
          if (!done) { finish(); try { mr.stop(); } catch (e) {} }
          reject(new Error('timed out'));
        }, (dur + 12) * 1000);
      });
    });
  }

  function setBusy(on) {
    busy = on;
    var ctrls = document.querySelectorAll('#edit .chip, #edit input, #zoomSec input, #zoomSec select, #zoomSec button, #playBtn, #seek, #makeBtn, #recBtn, #fileIn');
    for (var i = 0; i < ctrls.length; i++) {
      if (on) { ctrls[i].setAttribute('data-was', ctrls[i].disabled ? '1' : '0'); ctrls[i].disabled = true; }
      else { ctrls[i].disabled = ctrls[i].getAttribute('data-was') === '1'; ctrls[i].removeAttribute('data-was'); }
    }
    $('progress').hidden = !on;
  }
  function progress(p) {
    var pc = Math.max(0, Math.min(100, Math.round(p * 100)));
    $('progFill').style.width = pc + '%';
    $('progress').setAttribute('aria-valuenow', String(pc));
    $('makeBtn').textContent = busy && pc < 100 ? t('making', { p: pc }) : t('make');
  }

  var lastUrl = null;
  function make() {
    if (busy || !src.ready) return;
    pause();
    msg('makeMsg', '');
    var bad = markZooms();
    if (bad) {
      msg('makeMsg', zoomError(bad));
      $('makeMsg').setAttribute('data-kind', 'zoom');
      var li = document.querySelector('#zoomList .zm[data-i="' + bad.index + '"] .zf-start');
      if (li) li.focus();
      return;
    }
    if (!canMake()) { msg('makeMsg', t('err.norec')); return; }
    var o = opts();
    setBusy(true);
    $('result').hidden = true;
    progress(0);
    record(o, progress).then(function (r) {
      setBusy(false);
      progress(1);
      showResult(r);
      track('demo_export');
      draw();
    }, function () {
      setBusy(false);
      progress(1);
      msg('makeMsg', t('err.fail'));
      draw();
    });
  }

  function showResult(r) {
    if (lastUrl) { try { URL.revokeObjectURL(lastUrl); } catch (e) {} }
    lastUrl = URL.createObjectURL(r.blob);
    var name = DR.fileName(r.ext);
    $('resVideo').src = lastUrl;
    var a = $('dlLink');
    a.href = lastUrl;
    a.setAttribute('download', name);
    var mb = r.blob.size / 1048576;
    var m = $('resMeta');
    m.textContent = t('res.meta', { fmt: r.ext.toUpperCase(), s: Math.round(src.duration * 10) / 10,
                                    mb: mb < 0.1 ? '0.1' : mb.toFixed(1), w: r.w, h: r.h });
    m.setAttribute('data-ms', String(r.ms));
    m.setAttribute('data-size', String(r.blob.size));
    var res = $('result');
    res.hidden = false;
    try { res.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) { res.scrollIntoView(); }
    $('resTitle').focus({ preventScroll: true });
  }

  /* ---------- language ---------- */
  function onLang() {
    renderChips();
    renderZooms();
    $('padVal').textContent = t('pad.val', { n: state.pad });
    $('capCount').textContent = t('cap.count', { n: DR.chars(state.caption) });
    if (!busy) $('makeBtn').textContent = t('make');
    var pb = $('playBtn');
    pb.textContent = pb.getAttribute('aria-pressed') === 'true' ? t('pause') : t('play');
    if (src.ready) $('srcInfo').textContent = t('src.info', { t: DR.fmtTime(src.duration), w: src.w, h: src.h });
    ['srcMsg', 'zoomMsg', 'makeMsg'].forEach(function (id) { msg(id, ''); });
    draw();
  }

  /* ---------- boot ---------- */
  function boot() {
    stage = $('stage');
    ctx = stage.getContext('2d');
    renderChips();
    renderZooms();
    $('padIn').value = String(state.pad);
    $('padVal').textContent = t('pad.val', { n: state.pad });
    $('roundToggle').checked = state.round;
    $('wmToggle').checked = state.watermark;
    $('capCount').textContent = t('cap.count', { n: 0 });
    $('mobileNote').hidden = canCapture();
    $('recBtn').hidden = !canCapture();
    $('recBtn').addEventListener('click', startRecording);
    $('stopBtn').addEventListener('click', stopRecording);
    $('fileIn').addEventListener('change', onFile);
    $('padIn').addEventListener('input', onPad);
    $('roundToggle').addEventListener('change', function () { state.round = $('roundToggle').checked; draw(); });
    $('wmToggle').addEventListener('change', function () { state.watermark = $('wmToggle').checked; draw(); });
    $('capIn').addEventListener('input', onCaption);
    $('zoomAdd').addEventListener('click', addZoom);
    $('playBtn').addEventListener('click', play);
    $('seek').addEventListener('input', onSeek);
    $('makeBtn').addEventListener('click', make);
    $('againBtn').addEventListener('click', function () {
      $('result').hidden = true;
      var s = $('edit');
      try { s.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) { s.scrollIntoView(); }
    });
    $('dlLink').addEventListener('click', function () { toast(t('toast.saved')); });
    $('srcVideo').addEventListener('timeupdate', function () { if (!busy && $('srcVideo').paused) updateTime(); });
    showEditor(false);
    I.onChange(onLang);
    draw();
  }

  /* QA hook (tools/qa.py): the state, and one export with a given shape and
     background of the loaded video, reporting only sizes and timings. */
  window.DemoApp = {
    state: function () { return JSON.parse(JSON.stringify(state)); },
    source: function () { return { ready: src.ready, duration: src.duration, w: src.w, h: src.h }; },
    canCapture: canCapture,
    canMake: canMake,
    exportOnce: function (ratio, bg) {
      if (!src.ready) return Promise.reject(new Error('no source'));
      var r = DR.RATIOS[ratio];
      busy = true;
      return record(opts({ w: r.w, h: r.h, bg: bg })).then(function (res) {
        busy = false;
        draw();
        return { size: res.blob.size, type: res.blob.type, ms: res.ms, w: res.w, h: res.h, total: src.duration };
      }, function (e) { busy = false; draw(); throw e; });
    }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
