/* MonoMint · NO.14 데모 녹화 메이커 — drawing engine (v1.0.0)
   ---------------------------------------------------------------------------
   Pure layout and canvas code: no network, no image files, no libraries.
   The same drawFrame paints the preview and every frame of the made video,
   so what you see is what the file holds.

   Zoom is manual: you mark up to five stretches of time and a point on the
   screen. A browser cannot see where you clicked inside a shared screen, so
   nothing is guessed.

   Exposed as window.DemoRecorder in the browser and module.exports in Node
   (tests/engine.test.js runs it with a fake 2D context). */
(function (root) {
  'use strict';

  var RATIOS = {
    '16:9': { w: 1920, h: 1080 },
    '9:16': { w: 1080, h: 1920 },
    '1:1': { w: 1080, h: 1080 }
  };
  var RATIO_ORDER = ['16:9', '9:16', '1:1'];

  /* One plain colour and two gradients, dark enough for white captions. */
  var BGS = {
    ink:  { colors: ['#0b0f10'] },
    mint: { colors: ['#07241f', '#0f6b58'] },
    dusk: { colors: ['#1c1230', '#7a2e3b'] }
  };
  var BG_ORDER = ['ink', 'mint', 'dusk'];

  var PAD_MIN = 0, PAD_MAX = 64, PAD_STEP = 8, PAD_DEFAULT = 32;
  var RADIUS = 24;                 // rounded corners, in 1080-short-side px
  var CAP_POS = ['top', 'bottom', 'none'];
  var CAP_MAX = 40;                // caption characters
  var MAX_ZOOMS = 5;
  var ZOOM_SCALES = [1.5, 2];
  var ZOOM_LENS = [1, 2, 3, 4];    // seconds
  var ZOOM_MIN = 1;
  var RAMP = 0.4;                  // seconds to zoom in and out
  var POINTS = {
    tl: [0.2, 0.2], t: [0.5, 0.2], tr: [0.8, 0.2],
    l: [0.2, 0.5], c: [0.5, 0.5], r: [0.8, 0.5],
    bl: [0.2, 0.8], b: [0.5, 0.8], br: [0.8, 0.8]
  };
  var POINT_ORDER = ['tl', 't', 'tr', 'l', 'c', 'r', 'bl', 'b', 'br'];
  var FONT = 'ui-sans-serif, -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", "Segoe UI", sans-serif';

  function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }
  function round1(v) { return Math.round(v * 10) / 10; }
  function chars(s) { return Array.from(String(s || '')).length; }
  function clampCaption(s) {
    var arr = Array.from(String(s || '').replace(/[\r\n]+/g, ' '));
    return arr.length > CAP_MAX ? arr.slice(0, CAP_MAX).join('') : arr.join('');
  }
  function snapPad(v) {
    var n = Number(v);
    if (!isFinite(n)) n = PAD_DEFAULT;
    return clamp(Math.round(n / PAD_STEP) * PAD_STEP, PAD_MIN, PAD_MAX);
  }
  function hasCaption(o) { return o.capPos !== 'none' && String(o.caption || '').trim() !== ''; }

  /* Where the screen recording sits on the output canvas.
     o = { w, h, pad, round, caption, capPos }; src = recording size. */
  function layout(o, srcW, srcH) {
    var W = o.w, H = o.h;
    var unit = Math.min(W, H) / 1080;
    var pad = snapPad(o.pad) * unit;
    var cap = hasCaption(o);
    var capSize = 46 * unit;
    var capBand = cap ? capSize * 2.6 : 0;
    var bx = pad, by = pad + (cap && o.capPos === 'top' ? capBand : 0);
    var bw = Math.max(1, W - pad * 2);
    var bh = Math.max(1, H - pad * 2 - capBand);
    var sw = srcW > 0 ? srcW : 16, sh = srcH > 0 ? srcH : 9;
    var s = Math.min(bw / sw, bh / sh);
    var vw = sw * s, vh = sh * s;
    var vx = bx + (bw - vw) / 2, vy = by + (bh - vh) / 2;
    var capY = !cap ? 0 : (o.capPos === 'top' ? Math.max(pad, vy - capBand) + capBand / 2
                                              : Math.min(H - pad, vy + vh + capBand) - capBand / 2);
    return {
      unit: unit, pad: pad,
      x: vx, y: vy, w: vw, h: vh,
      radius: o.round ? Math.min(RADIUS * unit, vw / 2, vh / 2) : 0,
      cap: cap, capY: capY, capSize: capSize, capMaxW: W - Math.max(pad, 40 * unit) * 2
    };
  }

  /* Zoom list helpers. A zoom is { start, end, point, scale }. */
  function sortZooms(zooms) {
    return (Array.isArray(zooms) ? zooms.slice() : []).sort(function (a, b) { return a.start - b.start; });
  }

  /* { ok, errors: [{ code: 'many'|'short'|'range'|'overlap', index, other? }] }
     index is the position in the list as given. */
  function validateZooms(zooms, duration) {
    var list = Array.isArray(zooms) ? zooms : [];
    var errors = [];
    if (list.length > MAX_ZOOMS) errors.push({ code: 'many', index: MAX_ZOOMS });
    for (var i = 0; i < list.length; i++) {
      var z = list[i];
      if (!(z.end - z.start >= ZOOM_MIN - 1e-6)) errors.push({ code: 'short', index: i });
      else if (z.start < -1e-6 || (isFinite(duration) && z.end > duration + 0.05)) errors.push({ code: 'range', index: i });
    }
    for (var a = 0; a < list.length; a++) {
      for (var b = a + 1; b < list.length; b++) {
        if (list[a].start < list[b].end - 1e-6 && list[b].start < list[a].end - 1e-6) {
          errors.push({ code: 'overlap', index: b, other: a });
        }
      }
    }
    return { ok: errors.length === 0, errors: errors };
  }

  /* A new zoom starting at `at`: { zoom } or { error: 'many'|'short'|'overlap' }. */
  function proposeZoom(zooms, at, duration, len) {
    var list = Array.isArray(zooms) ? zooms : [];
    if (list.length >= MAX_ZOOMS) return { error: 'many' };
    var d = isFinite(duration) && duration > 0 ? duration : 0;
    var L = ZOOM_LENS.indexOf(len) >= 0 ? len : 2;
    var start = round1(clamp(Number(at) || 0, 0, d));
    var end = round1(Math.min(d, start + L));
    if (end - start < ZOOM_MIN) { start = round1(Math.max(0, end - ZOOM_MIN)); }
    if (end - start < ZOOM_MIN - 1e-6) return { error: 'short' };
    var z = { start: start, end: end, point: 'c', scale: 2 };
    var v = validateZooms(list.concat([z]), d);
    for (var i = 0; i < v.errors.length; i++) if (v.errors[i].code === 'overlap') return { error: 'overlap' };
    return { zoom: z };
  }

  function ease(p) { return p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2; }

  /* The camera at time t: { scale, cx, cy } with cx, cy as fractions. */
  function zoomAt(zooms, t) {
    var list = Array.isArray(zooms) ? zooms : [];
    for (var i = 0; i < list.length; i++) {
      var z = list[i];
      if (t >= z.start && t <= z.end) {
        var p = Math.min(1, (t - z.start) / RAMP, (z.end - t) / RAMP);
        var e = ease(clamp(p, 0, 1));
        var pt = POINTS[z.point] || POINTS.c;
        var sc = ZOOM_SCALES.indexOf(z.scale) >= 0 ? z.scale : 2;
        return { scale: 1 + (sc - 1) * e, cx: 0.5 + (pt[0] - 0.5) * e, cy: 0.5 + (pt[1] - 0.5) * e };
      }
    }
    return { scale: 1, cx: 0.5, cy: 0.5 };
  }

  /* The part of the recording to show for a camera: never past its edges. */
  function sourceRect(srcW, srcH, cam) {
    var sc = Math.max(1, cam.scale || 1);
    var sw = srcW / sc, sh = srcH / sc;
    var sx = clamp(cam.cx * srcW - sw / 2, 0, srcW - sw);
    var sy = clamp(cam.cy * srcH - sh / 2, 0, srcH - sh);
    return { sx: sx, sy: sy, sw: sw, sh: sh };
  }

  function font(weight, px) { return weight + ' ' + Math.round(px) + 'px ' + FONT; }

  function wrap(ctx, text, maxW) {
    var out = [];
    var words = String(text || '').split(/\s+/).filter(Boolean);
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
    return out;
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.arcTo(x + w, y, x + w, y + r, r);
    ctx.lineTo(x + w, y + h - r);
    ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
    ctx.lineTo(x + r, y + h);
    ctx.arcTo(x, y + h, x, y + h - r, r);
    ctx.lineTo(x, y + r);
    ctx.arcTo(x, y, x + r, y, r);
    ctx.closePath();
  }

  function paintBg(ctx, o) {
    var bg = BGS[o.bg] || BGS.ink;
    if (bg.colors.length > 1 && ctx.createLinearGradient) {
      var g = ctx.createLinearGradient(0, 0, o.w, o.h);
      g.addColorStop(0, bg.colors[0]);
      g.addColorStop(1, bg.colors[1]);
      ctx.fillStyle = g;
    } else {
      ctx.fillStyle = bg.colors[0];
    }
    ctx.fillRect(0, 0, o.w, o.h);
  }

  /* o = { w, h, bg, pad, round, caption, capPos, zooms, watermark };
     src = a video or canvas (or null for an empty frame). */
  function drawFrame(ctx, o, src, t, srcW, srcH) {
    var L = layout(o, srcW, srcH);
    var cam = zoomAt(o.zooms, t);
    ctx.save();
    ctx.globalAlpha = 1;
    paintBg(ctx, o);
    ctx.save();
    if (L.radius > 0) { roundRect(ctx, L.x, L.y, L.w, L.h, L.radius); ctx.clip(); }
    ctx.fillStyle = '#121819';
    ctx.fillRect(L.x, L.y, L.w, L.h);
    if (src && srcW > 0 && srcH > 0) {
      var r = sourceRect(srcW, srcH, cam);
      try { ctx.drawImage(src, r.sx, r.sy, r.sw, r.sh, L.x, L.y, L.w, L.h); } catch (e) { /* frame not ready yet */ }
    }
    ctx.restore();
    if (L.cap) {
      ctx.font = font(800, L.capSize);
      var lines = wrap(ctx, o.caption, L.capMaxW).slice(0, 2);
      var lh = L.capSize * 1.25;
      var y0 = L.capY - (lines.length - 1) * lh / 2;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#f0f4f2';
      for (var i = 0; i < lines.length; i++) ctx.fillText(lines[i], o.w / 2, y0 + i * lh);
    }
    if (o.watermark) {
      ctx.textAlign = 'right';
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = 'rgba(240,244,242,.55)';
      ctx.font = font(700, 26 * L.unit);
      var m = Math.max(L.pad, 18 * L.unit);
      ctx.fillText('monomint', o.w - m * 0.9 - 6 * L.unit, o.h - Math.max(m * 0.35, 12 * L.unit));
    }
    ctx.textAlign = 'left';
    ctx.restore();
    return { layout: L, cam: cam };
  }

  function pickMime(isSupported) {
    var list = ['video/mp4;codecs=avc1.42E01E', 'video/mp4;codecs=avc1', 'video/mp4',
                'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
    for (var i = 0; i < list.length; i++) {
      try { if (isSupported(list[i])) return list[i]; } catch (e) { /* try the next one */ }
    }
    return '';
  }
  function extFor(mime) { return /mp4/i.test(mime || '') ? 'mp4' : 'webm'; }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function fileName(ext, now) {
    var d = now || new Date();
    return 'monomint-demo-' + d.getFullYear() + pad2(d.getMonth() + 1) + pad2(d.getDate()) + '.' + ext;
  }
  /* 65.4 -> "1:05.4" */
  function fmtTime(sec) {
    var s = Math.max(0, Number(sec) || 0);
    var tenths = Math.round(s * 10);
    var m = Math.floor(tenths / 600);
    var rest = (tenths - m * 600) / 10;
    var whole = Math.floor(rest);
    return m + ':' + pad2(whole) + '.' + Math.round((rest - whole) * 10);
  }

  var api = {
    RATIOS: RATIOS, RATIO_ORDER: RATIO_ORDER, BGS: BGS, BG_ORDER: BG_ORDER,
    PAD_MIN: PAD_MIN, PAD_MAX: PAD_MAX, PAD_STEP: PAD_STEP, PAD_DEFAULT: PAD_DEFAULT,
    CAP_POS: CAP_POS, CAP_MAX: CAP_MAX, MAX_ZOOMS: MAX_ZOOMS, ZOOM_SCALES: ZOOM_SCALES,
    ZOOM_LENS: ZOOM_LENS, ZOOM_MIN: ZOOM_MIN, RAMP: RAMP, POINTS: POINTS, POINT_ORDER: POINT_ORDER,
    chars: chars, clampCaption: clampCaption, snapPad: snapPad, layout: layout,
    sortZooms: sortZooms, validateZooms: validateZooms, proposeZoom: proposeZoom,
    zoomAt: zoomAt, sourceRect: sourceRect, wrap: wrap, drawFrame: drawFrame,
    pickMime: pickMime, extFor: extFor, fileName: fileName, fmtTime: fmtTime
  };
  root.DemoRecorder = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : this);
