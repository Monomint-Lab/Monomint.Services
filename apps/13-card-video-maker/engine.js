/* MonoMint · NO.13 카드 영상 메이커 — drawing engine (v1.0.0)
   ---------------------------------------------------------------------------
   Pure canvas code: no network, no image files, no libraries. The same
   functions draw the preview, every recorded frame and the PNG fallback, so
   what you see is exactly what the file holds.

   Exposed as window.CardVideo in the browser and as module.exports in Node
   (tests/engine.test.js runs it with a fake 2D context). */
(function (root) {
  'use strict';

  var RATIOS = {
    '9:16': { w: 1080, h: 1920 },
    '1:1': { w: 1080, h: 1080 },
    '4:5': { w: 1080, h: 1350 }
  };
  var RATIO_ORDER = ['9:16', '1:1', '4:5'];

  /* Three themes from the brand palette (assets/brand.css --mm-*). The paper
     theme uses a deeper mint so the accent keeps contrast on a light card. */
  var THEMES = {
    mint:  { bg: '#060809', ink: '#f0f4f2', soft: 'rgba(240,244,242,.78)', accent: '#38f2c7', track: 'rgba(255,255,255,.18)', mark: 'rgba(240,244,242,.55)' },
    paper: { bg: '#f0f4f2', ink: '#060809', soft: 'rgba(6,8,9,.74)',       accent: '#0a7d63', track: 'rgba(6,8,9,.14)',       mark: 'rgba(6,8,9,.5)' },
    coral: { bg: '#0b0f10', ink: '#f0f4f2', soft: 'rgba(240,244,242,.78)', accent: '#ff7a6b', track: 'rgba(255,255,255,.18)', mark: 'rgba(240,244,242,.55)' }
  };
  var THEME_ORDER = ['mint', 'paper', 'coral'];
  var TRANSITIONS = ['fade', 'slide', 'zoom'];
  var SECONDS = [2, 3, 4];

  var MIN_CARDS = 3;
  var MAX_CARDS = 7;
  var MAX_CHARS = 80;      // title + body, per card
  var TRANS = 0.45;        // seconds each card spends entering
  var FONT = 'ui-sans-serif, -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", "Segoe UI", sans-serif';

  function chars(s) { return Array.from(String(s || '')).length; }
  function cardChars(c) { return chars(c && c.t) + chars(c && c.b); }
  function isEmpty(c) { return !String((c && c.t) || '').trim() && !String((c && c.b) || '').trim(); }

  /* Cut a field so the card stays within MAX_CHARS; `other` is the length of
     the card's other field. Returns the (possibly shorter) value. */
  function clampField(value, other) {
    var room = Math.max(0, MAX_CHARS - (other || 0));
    var arr = Array.from(String(value || ''));
    return arr.length > room ? arr.slice(0, room).join('') : String(value || '');
  }

  /* { ok, errors: [{ code: 'few'|'many'|'empty'|'long', index? }] } */
  function validate(cards) {
    var errors = [];
    var list = Array.isArray(cards) ? cards : [];
    if (list.length < MIN_CARDS) errors.push({ code: 'few' });
    if (list.length > MAX_CARDS) errors.push({ code: 'many' });
    for (var i = 0; i < list.length; i++) {
      if (isEmpty(list[i])) errors.push({ code: 'empty', index: i });
      else if (cardChars(list[i]) > MAX_CHARS) errors.push({ code: 'long', index: i });
    }
    return { ok: errors.length === 0, errors: errors };
  }

  function total(n, sec) { return n * sec; }

  /* Where the timeline is at time t: which card, how far into it, and how far
     through its entering transition (p, 0..1). */
  function frameAt(t, n, sec) {
    var end = total(n, sec);
    var tt = Math.min(Math.max(t, 0), end - 1e-6);
    var index = Math.min(n - 1, Math.floor(tt / sec));
    var local = tt - index * sec;
    return { index: index, local: local, p: Math.min(1, local / TRANS), end: end };
  }

  function ease(p) { return 1 - Math.pow(1 - p, 3); }

  function font(weight, px) { return weight + ' ' + Math.round(px) + 'px ' + FONT; }

  /* Word wrap that also breaks a single word longer than the line (URLs,
     long Korean compounds without spaces). */
  function wrap(ctx, text, maxW) {
    var out = [];
    var paras = String(text || '').split(/\n/);
    for (var p = 0; p < paras.length; p++) {
      var words = paras[p].split(/\s+/).filter(Boolean);
      var line = '';
      for (var i = 0; i < words.length; i++) {
        var w = words[i];
        var test = line ? line + ' ' + w : w;
        if (ctx.measureText(test).width <= maxW) { line = test; continue; }
        if (line) { out.push(line); line = ''; }
        if (ctx.measureText(w).width <= maxW) { line = w; continue; }
        var piece = '';
        var cs = Array.from(w);
        for (var k = 0; k < cs.length; k++) {
          if (ctx.measureText(piece + cs[k]).width > maxW && piece) { out.push(piece); piece = ''; }
          piece += cs[k];
        }
        line = piece;
      }
      if (line) out.push(line);
    }
    return out;
  }

  /* Text block of one card, fitted: the title shrinks until it fits in four
     lines, the body until it fits in five. */
  function layout(ctx, card, w, h) {
    var pad = w * 0.09;
    var maxW = w - pad * 2;
    var ts = w * 0.082, bs = w * 0.048;
    var tl = [], bl = [];
    var title = String((card && card.t) || '').trim();
    var body = String((card && card.b) || '').trim();
    for (var a = 0; a < 8; a++) {
      ctx.font = font(800, ts);
      tl = title ? wrap(ctx, title, maxW) : [];
      if (tl.length <= 4) break;
      ts *= 0.9;
    }
    for (var b = 0; b < 8; b++) {
      ctx.font = font(500, bs);
      bl = body ? wrap(ctx, body, maxW) : [];
      if (bl.length <= 5) break;
      bs *= 0.9;
    }
    var tlh = ts * 1.22, blh = bs * 1.5;
    var gap = tl.length && bl.length ? w * 0.04 : 0;
    var blockH = tl.length * tlh + gap + bl.length * blh;
    var top = Math.max(pad * 1.9, (h - blockH) / 2);
    return { pad: pad, ts: ts, bs: bs, tl: tl, bl: bl, tlh: tlh, blh: blh, gap: gap, top: top };
  }

  function drawCardText(ctx, card, w, h, th) {
    var L = layout(ctx, card, w, h);
    var y = L.top;
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    /* accent bar above the title */
    ctx.fillStyle = th.accent;
    ctx.fillRect(L.pad, y - w * 0.045, w * 0.07, w * 0.008);
    ctx.fillStyle = th.ink;
    ctx.font = font(800, L.ts);
    for (var i = 0; i < L.tl.length; i++) { ctx.fillText(L.tl[i], L.pad, y); y += L.tlh; }
    y += L.gap;
    ctx.fillStyle = th.soft;
    ctx.font = font(500, L.bs);
    for (var j = 0; j < L.bl.length; j++) { ctx.fillText(L.bl[j], L.pad, y); y += L.blh; }
  }

  /* Story-style progress segments, the "01 / 05" counter and the watermark:
     they stay still while the card content moves. */
  function drawChrome(ctx, o, f, th) {
    var w = o.w, h = o.h, n = o.cards.length;
    var pad = w * 0.09;
    var y = pad * 0.62;
    var gap = w * 0.012;
    var segW = (w - pad * 2 - gap * (n - 1)) / n;
    var segH = Math.max(4, w * 0.006);
    for (var i = 0; i < n; i++) {
      var x = pad + i * (segW + gap);
      ctx.fillStyle = th.track;
      ctx.fillRect(x, y, segW, segH);
      var fill = i < f.index ? 1 : (i === f.index ? Math.min(1, f.local / o.sec) : 0);
      if (fill > 0) { ctx.fillStyle = th.accent; ctx.fillRect(x, y, segW * fill, segH); }
    }
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    ctx.fillStyle = th.accent;
    ctx.font = font(800, w * 0.032);
    ctx.fillText(pad2(f.index + 1) + ' / ' + pad2(n), pad, y + w * 0.035);
    if (o.watermark) {
      ctx.textAlign = 'right';
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = th.mark;
      ctx.font = font(700, w * 0.03);
      ctx.fillText('monomint', w - pad, h - pad * 0.7);
      ctx.textAlign = 'left';
    }
  }

  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  /* o = { w, h, cards, theme, transition, sec, watermark } */
  function drawFrame(ctx, o, t) {
    var th = THEMES[o.theme] || THEMES.mint;
    var n = o.cards.length;
    var f = frameAt(t, n, o.sec);
    var w = o.w, h = o.h;
    ctx.save();
    ctx.globalAlpha = 1;
    ctx.fillStyle = th.bg;
    ctx.fillRect(0, 0, w, h);
    var cur = o.cards[f.index];
    var prev = f.index > 0 ? o.cards[f.index - 1] : null;
    if (f.p >= 1) {
      drawCardText(ctx, cur, w, h, th);
    } else {
      var e = ease(f.p);
      var kind = TRANSITIONS.indexOf(o.transition) >= 0 ? o.transition : 'fade';
      if (prev) {
        ctx.save();
        ctx.globalAlpha = 1 - e;
        if (kind === 'slide') ctx.translate(-e * w * 0.35, 0);
        if (kind === 'zoom') { ctx.translate(w / 2, h / 2); ctx.scale(1 + 0.06 * e, 1 + 0.06 * e); ctx.translate(-w / 2, -h / 2); }
        drawCardText(ctx, prev, w, h, th);
        ctx.restore();
      }
      ctx.save();
      ctx.globalAlpha = kind === 'slide' ? Math.min(1, 0.35 + e) : e;
      if (kind === 'slide') ctx.translate((1 - e) * w, 0);
      if (kind === 'zoom') { var s = 0.9 + 0.1 * e; ctx.translate(w / 2, h / 2); ctx.scale(s, s); ctx.translate(-w / 2, -h / 2); }
      drawCardText(ctx, cur, w, h, th);
      ctx.restore();
    }
    drawChrome(ctx, o, f, th);
    ctx.restore();
    return f;
  }

  /* The moment a card is fully on screen (used for the still preview and
     the PNG fallback). */
  function restTime(index, sec) { return index * sec + Math.max(TRANS + 0.05, sec * 0.6); }

  function pickMime(isSupported) {
    var list = ['video/mp4;codecs=avc1.42E01E', 'video/mp4;codecs=avc1', 'video/mp4',
                'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
    for (var i = 0; i < list.length; i++) {
      try { if (isSupported(list[i])) return list[i]; } catch (e) { /* try the next one */ }
    }
    return '';
  }
  function extFor(mime) { return /mp4/i.test(mime || '') ? 'mp4' : 'webm'; }

  function fileName(ext, now) {
    var d = now || new Date();
    var ymd = d.getFullYear() + pad2(d.getMonth() + 1) + pad2(d.getDate());
    return 'monomint-card-video-' + ymd + '.' + ext;
  }

  var api = {
    RATIOS: RATIOS, RATIO_ORDER: RATIO_ORDER, THEMES: THEMES, THEME_ORDER: THEME_ORDER,
    TRANSITIONS: TRANSITIONS, SECONDS: SECONDS,
    MIN_CARDS: MIN_CARDS, MAX_CARDS: MAX_CARDS, MAX_CHARS: MAX_CHARS, TRANS: TRANS,
    chars: chars, cardChars: cardChars, isEmpty: isEmpty, clampField: clampField,
    validate: validate, total: total, frameAt: frameAt, wrap: wrap, layout: layout,
    drawFrame: drawFrame, restTime: restTime, pickMime: pickMime, extFor: extFor, fileName: fileName
  };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.CardVideo = api;
})(typeof window !== 'undefined' ? window : this);
