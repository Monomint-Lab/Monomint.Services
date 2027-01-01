/* 색·대비 공방 — 계산 엔진 (순수 함수, 서버·네트워크 없음)
 * 브라우저: <script src="color-contrast.js"> 후 window.ColorContrast 사용
 * Node:     require('./color-contrast.js')
 *
 * WCAG 2.1 상대 휘도와 대비 비율(2008년 이후 바뀌지 않은 고정 공식)을 계산하고,
 * 기준을 통과하는 "가장 가까운" 글자색·배경색을 찾아 주며, 그라디언트·박스 그림자
 * CSS 문자열을 만듭니다. 색은 #rgb · #rrggbb · rgb(r, g, b) 형식만 읽습니다.
 */
(function (root) {
  'use strict';

  var AA_NORMAL = 4.5;
  var AAA_NORMAL = 7;
  var AA_LARGE = 3;
  var AAA_LARGE = 4.5;
  var AA_UI = 3;

  function clamp(n, lo, hi) { return Math.min(hi, Math.max(lo, n)); }
  function round2(n) { return Math.round(n * 100) / 100; }
  function round1(n) { return Math.round(n * 10) / 10; }

  // ---- 색 읽기 ---------------------------------------------------------------
  // "#38f2c7", "38f2c7", "#3fc", "rgb(56, 242, 199)" 를 {r,g,b} 로. 못 읽으면 null.
  // 투명도(rgba 의 알파)는 대비 계산에 쓸 수 없으므로 1 이 아니면 null.
  function parseColor(input) {
    if (input && typeof input === 'object' && typeof input.r === 'number') {
      if (input.r < 0 || input.r > 255 || input.g < 0 || input.g > 255 || input.b < 0 || input.b > 255) return null;
      return { r: Math.round(input.r), g: Math.round(input.g), b: Math.round(input.b) };
    }
    var s = String(input == null ? '' : input).trim();
    if (!s) return null;
    if (s.charAt(0) !== '#' && /^[0-9a-f]{3}$/i.test(s)) s = '#' + s;
    else if (s.charAt(0) !== '#' && /^[0-9a-f]{6}$/i.test(s)) s = '#' + s;
    var m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(s);
    if (m) {
      var h = m[1];
      if (h.length === 3) h = h.charAt(0) + h.charAt(0) + h.charAt(1) + h.charAt(1) + h.charAt(2) + h.charAt(2);
      return {
        r: parseInt(h.slice(0, 2), 16),
        g: parseInt(h.slice(2, 4), 16),
        b: parseInt(h.slice(4, 6), 16)
      };
    }
    m = /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*(?:,\s*([0-9.]+)\s*)?\)$/i.exec(s);
    if (m) {
      var r = parseInt(m[1], 10), g = parseInt(m[2], 10), b = parseInt(m[3], 10);
      if (r > 255 || g > 255 || b > 255) return null;
      if (m[4] !== undefined && Number(m[4]) !== 1) return null;
      return { r: r, g: g, b: b };
    }
    return null;
  }

  function toHex(rgb) {
    var c = parseColor(rgb);
    if (!c) return null;
    function h(v) { var s = v.toString(16); return s.length < 2 ? '0' + s : s; }
    return '#' + h(c.r) + h(c.g) + h(c.b);
  }

  function toRgbString(rgb) {
    var c = parseColor(rgb);
    if (!c) return null;
    return 'rgb(' + c.r + ', ' + c.g + ', ' + c.b + ')';
  }

  // ---- WCAG 2.1 상대 휘도와 대비 비율 ----------------------------------------
  function channel(v) {
    var s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  }

  function relativeLuminance(rgb) {
    var c = parseColor(rgb);
    if (!c) return null;
    return 0.2126 * channel(c.r) + 0.7152 * channel(c.g) + 0.0722 * channel(c.b);
  }

  // 반올림 전 원래 비율 (기준 통과 판정에 사용)
  function contrast(a, b) {
    var ca = parseColor(a), cb = parseColor(b);
    if (!ca || !cb) return null;
    var la = relativeLuminance(ca), lb = relativeLuminance(cb);
    var hi = Math.max(la, lb), lo = Math.min(la, lb);
    return (hi + 0.05) / (lo + 0.05);
  }

  // 화면에 보여 주는 비율 (소수 둘째 자리까지)
  function contrastRatio(a, b) {
    var raw = contrast(a, b);
    return raw === null ? null : round2(raw);
  }

  // WCAG 2.1 AA/AAA 판정: 일반 글자(4.5 / 7), 큰 글자(3 / 4.5), UI·그래픽(3)
  function evaluate(fgInput, bgInput) {
    var fg = parseColor(fgInput), bg = parseColor(bgInput);
    if (!fg) return { ok: false, error: 'fg' };
    if (!bg) return { ok: false, error: 'bg' };
    var raw = contrast(fg, bg);
    return {
      ok: true,
      fg: fg, bg: bg,
      fgHex: toHex(fg), bgHex: toHex(bg),
      ratio: round2(raw),
      raw: raw,
      normalAA: raw >= AA_NORMAL,
      normalAAA: raw >= AAA_NORMAL,
      largeAA: raw >= AA_LARGE,
      largeAAA: raw >= AAA_LARGE,
      uiAA: raw >= AA_UI,
      thresholds: { normalAA: AA_NORMAL, normalAAA: AAA_NORMAL, largeAA: AA_LARGE, largeAAA: AAA_LARGE, uiAA: AA_UI }
    };
  }

  // ---- HSL (밝기만 바꿔 가장 가까운 색 찾기) --------------------------------
  function rgbToHsl(c) {
    var r = c.r / 255, g = c.g / 255, b = c.b / 255;
    var max = Math.max(r, g, b), min = Math.min(r, g, b);
    var h = 0, s = 0, l = (max + min) / 2;
    if (max !== min) {
      var d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
      else if (max === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h *= 60;
    }
    return { h: h, s: s, l: l };
  }

  function hue2rgb(p, q, t) {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  }

  function hslToRgb(h, s, l) {
    var r, g, b;
    if (s === 0) {
      r = g = b = l;
    } else {
      var q = l < 0.5 ? l * (1 + s) : l + s - l * s;
      var p = 2 * l - q;
      var hk = (((h % 360) + 360) % 360) / 360;
      r = hue2rgb(p, q, hk + 1 / 3);
      g = hue2rgb(p, q, hk);
      b = hue2rgb(p, q, hk - 1 / 3);
    }
    return {
      r: Math.round(clamp(r * 255, 0, 255)),
      g: Math.round(clamp(g * 255, 0, 255)),
      b: Math.round(clamp(b * 255, 0, 255))
    };
  }

  // 같은 색상(h)·채도(s)를 두고 밝기(l)만 한 방향으로 조금씩 옮겨
  // 처음으로 target 이상이 되는 색을 찾습니다.
  function searchLightness(hsl, dir, bg, target) {
    var l0 = hsl.l * 100;
    var step = 0.25;
    for (var k = 1; k <= 400; k++) {
      var delta = k * step;
      var nl = dir === 'up' ? l0 + delta : l0 - delta;
      var last = false;
      if (nl >= 100) { nl = 100; last = true; }
      if (nl <= 0) { nl = 0; last = true; }
      var rgb = hslToRgb(hsl.h, hsl.s, nl / 100);
      var raw = contrast(rgb, bg);
      if (raw >= target) {
        return {
          rgb: rgb, hex: toHex(rgb), ratio: round2(raw), raw: raw,
          deltaL: round1(Math.abs(nl - l0)), direction: dir
        };
      }
      if (last) break;
    }
    return null;
  }

  // 지금 색(adjust)과 기준 색(against)의 대비가 target 이상이 되도록
  // adjust 색을 "색상은 그대로, 밝기만 가장 조금" 바꾼 추천색.
  //   - 이미 target 이상이면 {ok:true, already:true, hex: 지금 색, ...}
  //   - 어떤 색으로도 target 을 못 넘으면 {ok:false, unreachable:true, max: 최대 비율}
  function suggest(adjustInput, againstInput, target) {
    var adjust = parseColor(adjustInput), against = parseColor(againstInput);
    if (!adjust) return { ok: false, error: 'color' };
    if (!against) return { ok: false, error: 'color' };
    target = Number(target) || AA_NORMAL;
    var curRaw = contrast(adjust, against);
    if (curRaw >= target) {
      return { ok: true, already: true, hex: toHex(adjust), rgb: adjust, ratio: round2(curRaw), raw: curRaw, deltaL: 0, target: target };
    }
    var hsl = rgbToHsl(adjust);
    var la = relativeLuminance(adjust), lb = relativeLuminance(against);
    // 기준 색에서 멀어지는 방향이 가장 짧게 바뀐다 (밝으면 더 밝게, 어두우면 더 어둡게)
    var dirs = la > lb ? ['up', 'down'] : (la < lb ? ['down', 'up'] : ['up', 'down']);
    for (var d = 0; d < dirs.length; d++) {
      var hit = searchLightness(hsl, dirs[d], against, target);
      if (hit) {
        return {
          ok: true, already: false, hex: hit.hex, rgb: hit.rgb, ratio: hit.ratio, raw: hit.raw,
          deltaL: hit.deltaL, direction: hit.direction, target: target, currentRatio: round2(curRaw)
        };
      }
    }
    var maxRaw = Math.max(contrast({ r: 0, g: 0, b: 0 }, against), contrast({ r: 255, g: 255, b: 255 }, against));
    return {
      ok: false, unreachable: true, target: target,
      max: round2(maxRaw), currentRatio: round2(curRaw), hex: toHex(adjust), ratio: round2(curRaw)
    };
  }

  // ---- 그라디언트 CSS --------------------------------------------------------
  function gradientValue(o) {
    o = o || {};
    var type = o.type === 'radial' ? 'radial' : 'linear';
    var from = parseColor(o.from), to = parseColor(o.to);
    if (!from || !to) return null;
    var fromHex = toHex(from), toHexv = toHex(to);
    if (type === 'radial') {
      return 'radial-gradient(circle at 50% 50%, ' + fromHex + ' 0%, ' + toHexv + ' 100%)';
    }
    var angle = o.angle == null ? 135 : clamp(Math.round(Number(o.angle) || 0), 0, 360);
    return 'linear-gradient(' + angle + 'deg, ' + fromHex + ' 0%, ' + toHexv + ' 100%)';
  }

  function gradientCss(o) {
    var v = gradientValue(o);
    return v === null ? null : 'background: ' + v + ';';
  }

  // ---- 박스 그림자 CSS -------------------------------------------------------
  function px(n, def) {
    var v = n == null || n === '' ? def : Number(n);
    if (!isFinite(v)) v = def;
    return round1(v);
  }

  function shadowValue(o) {
    o = o || {};
    var c = parseColor(o.color == null ? '#38f2c7' : o.color);
    if (!c) return null;
    var x = px(o.x, 0), y = px(o.y, 8);
    var blur = Math.max(0, px(o.blur, 24));
    var spread = px(o.spread, 0);
    var op = o.opacity == null ? 0.35 : Number(o.opacity);
    if (!isFinite(op)) op = 0.35;
    op = round2(clamp(op, 0, 1));
    return (o.inset ? 'inset ' : '') + x + 'px ' + y + 'px ' + blur + 'px ' + spread +
      'px rgba(' + c.r + ', ' + c.g + ', ' + c.b + ', ' + op + ')';
  }

  function shadowCss(o) {
    var v = shadowValue(o);
    return v === null ? null : 'box-shadow: ' + v + ';';
  }

  // ---- MonoMint 브랜드 프리셋 (#060809 · #38f2c7 · #0d1217 · #1f2a33 · #f1f5f9) ----
  var PALETTE = {
    bg: '#060809',
    panel: '#0d1217',
    line: '#1f2a33',
    text: '#f1f5f9',
    mint: '#38f2c7'
  };

  var GRADIENT_PRESETS = [
    { id: 'mint-deep', from: '#38f2c7', to: '#060809', angle: 135, type: 'linear' },
    { id: 'deep-mint', from: '#060809', to: '#38f2c7', angle: 315, type: 'linear' },
    { id: 'mint-ink', from: '#38f2c7', to: '#0d1217', angle: 160, type: 'linear' },
    { id: 'charcoal-line', from: '#060809', to: '#1f2a33', angle: 180, type: 'linear' }
  ];

  var SHADOW_PRESETS = [
    { id: 'mint-glow', x: 0, y: 0, blur: 18, spread: 0, color: '#38f2c7', opacity: 0.45, inset: false },
    { id: 'card', x: 0, y: 8, blur: 24, spread: 0, color: '#000000', opacity: 0.45, inset: false },
    { id: 'deep', x: 0, y: 14, blur: 32, spread: -4, color: '#060809', opacity: 0.7, inset: false },
    { id: 'inset-line', x: 0, y: 1, blur: 0, spread: 0, color: '#38f2c7', opacity: 0.25, inset: true }
  ];

  var api = {
    parseColor: parseColor,
    toHex: toHex,
    toRgbString: toRgbString,
    relativeLuminance: relativeLuminance,
    contrast: contrast,
    contrastRatio: contrastRatio,
    evaluate: evaluate,
    suggest: suggest,
    gradientValue: gradientValue,
    gradientCss: gradientCss,
    shadowValue: shadowValue,
    shadowCss: shadowCss,
    PALETTE: PALETTE,
    GRADIENT_PRESETS: GRADIENT_PRESETS,
    SHADOW_PRESETS: SHADOW_PRESETS
  };
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.ColorContrast = api;
})(typeof window !== 'undefined' ? window : globalThis);
