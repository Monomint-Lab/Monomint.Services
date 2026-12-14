/* MonoMint · Invisible Work Receipt — counting, codes and the receipt data (v1.0.0)
   No DOM. Loaded after tasks.js; Node tests require it directly.

   A person's answers are an array of 36 numbers, one per task, each a 3-bit
   mask of the stages they marked: notice = 1, plan = 2, do = 4. Only the
   stages a task really has can be set (tasks.js steps).

   Compare code (#p=): 36 tasks x 2 bits = 72 bits = 9 bytes → base64url (12
   characters), prefixed with "1" (format version). The 2 bits carry how many
   stages that person marked (0–3): enough to count carried, unowned, overlap
   and "does every stage", and nothing about which stage. Initials are an
   optional ".AB" tail, off by default.

   Spec §7-6: no percentages, no ranking, no "more" wording — counts and the
   spread across areas only. */
(function (root) {
  'use strict';
  var D = root.InvisibleData;
  var BIT = { notice: 1, plan: 2, do: 4 };
  var N = D.TASKS.length;

  function stepsOf(task) {
    var out = [];
    for (var i = 0; i < D.STEPS.length; i++) if (task.steps[D.STEPS[i]]) out.push(D.STEPS[i]);
    return out;
  }
  function allowedMask(task) {
    var m = 0, s = stepsOf(task);
    for (var i = 0; i < s.length; i++) m |= BIT[s[i]];
    return m;
  }
  function popcount(m) { return (m & 1) + ((m >> 1) & 1) + ((m >> 2) & 1); }
  function empty() { var a = []; for (var i = 0; i < N; i++) a.push(0); return a; }
  function clean(masks) {
    var out = empty();
    if (!Array.isArray(masks)) return out;
    for (var i = 0; i < N; i++) out[i] = (Number(masks[i]) | 0) & allowedMask(D.TASKS[i]);
    return out;
  }
  function toggle(masks, idx, step) {
    var t = D.TASKS[idx];
    if (!t || !t.steps[step]) return masks;
    var next = masks.slice();
    next[idx] = (next[idx] ^ BIT[step]) & allowedMask(t);
    return next;
  }
  function has(masks, idx, step) { return !!(masks[idx] & BIT[step]); }
  /* masks → per-task counts 0..3 (what travels in the code). */
  function counts(masks) {
    var out = [];
    for (var i = 0; i < N; i++) out.push(popcount(masks[i] | 0));
    return out;
  }
  function touched(masks) {
    var n = 0;
    for (var i = 0; i < N; i++) if (masks[i]) n++;
    return n;
  }

  /* ---------- the compare code ---------- */
  var B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  function encode(cnts, initials) {
    var bytes = [];
    for (var b = 0; b < 9; b++) bytes.push(0);
    for (var i = 0; i < N; i++) {
      var v = Math.max(0, Math.min(3, cnts[i] | 0));
      var bit = i * 2;
      bytes[bit >> 3] |= v << (6 - (bit & 7));
    }
    var s = '';
    for (var k = 0; k < 9; k += 3) {
      var n = (bytes[k] << 16) | (bytes[k + 1] << 8) | bytes[k + 2];
      s += B64[(n >> 18) & 63] + B64[(n >> 12) & 63] + B64[(n >> 6) & 63] + B64[n & 63];
    }
    var tail = cleanInitials(initials);
    return '1' + s + (tail ? '.' + tail : '');
  }
  function cleanInitials(v) {
    if (!v) return '';
    return String(v).replace(/[^A-Za-z]/g, '').slice(0, 2).toUpperCase();
  }
  /* Accepts a bare code, "#p=<code>" or a whole link. null when it is not ours. */
  function decode(input) {
    if (!input) return null;
    var str = String(input).trim();
    var m = str.match(/(?:#p=)?(1[A-Za-z0-9_-]{12})(?:\.([A-Za-z]{1,2}))?\s*$/);
    if (!m) return null;
    var body = m[1].slice(1), bytes = [];
    for (var k = 0; k < 12; k += 4) {
      var n = 0;
      for (var j = 0; j < 4; j++) {
        var c = B64.indexOf(body[k + j]);
        if (c < 0) return null;
        n = (n << 6) | c;
      }
      bytes.push((n >> 16) & 255, (n >> 8) & 255, n & 255);
    }
    var out = [];
    for (var i = 0; i < N; i++) {
      var bit = i * 2;
      var v = (bytes[bit >> 3] >> (6 - (bit & 7))) & 3;
      if (v > popcount(allowedMask(D.TASKS[i]))) return null;
      out.push(v);
    }
    return { counts: out, initials: m[2] ? m[2].toUpperCase() : '' };
  }

  /* ---------- the receipt ---------- */
  function stepTotal() {
    var n = 0;
    for (var i = 0; i < N; i++) n += popcount(allowedMask(D.TASKS[i]));
    return n;
  }
  /* a = this device's counts, b = the other person's counts or null (alone). */
  function receipt(a, b) {
    var areas = {}, i, ar;
    for (i = 0; i < D.AREAS.length; i++) {
      ar = D.AREAS[i];
      areas[ar] = { a: 0, b: 0, max: 0, unowned: 0 };
    }
    var carriedA = 0, carriedB = 0, unowned = [], overlap = [], open = [];
    for (i = 0; i < N; i++) {
      var t = D.TASKS[i], ca = a[i] | 0, cb = b ? (b[i] | 0) : 0;
      var row = areas[t.area];
      row.a += ca; row.b += cb; row.max += popcount(allowedMask(t));
      carriedA += ca; carriedB += cb;
      if (ca === 0 && cb === 0) { unowned.push(t.id); row.unowned++; }
      if (b && ca >= 1 && cb >= 1) overlap.push(t.id);
      if (!b && ca === 0) open.push(t.id);
    }
    return {
      alone: !b,
      carried: carriedA + carriedB,
      carriedA: carriedA,
      carriedB: b ? carriedB : null,
      unowned: unowned,
      overlap: overlap,
      areas: areas,
      handover: handover(a, b),
      stepTotal: stepTotal()
    };
  }
  /* Up to five tasks the other person does not touch at all while this device
     does every stage, at most one per area. More stages first, then list order.
     Alone: the tasks this person carries whole — the candidates to hand over. */
  function handover(a, b) {
    var pool = [];
    for (var i = 0; i < N; i++) {
      var t = D.TASKS[i], full = popcount(allowedMask(t));
      if ((a[i] | 0) === full && (!b || (b[i] | 0) === 0)) pool.push({ i: i, w: full });
    }
    pool.sort(function (x, y) { return y.w - x.w || x.i - y.i; });
    var used = {}, out = [];
    for (var k = 0; k < pool.length && out.length < 5; k++) {
      var area = D.TASKS[pool[k].i].area;
      if (used[area]) continue;
      used[area] = true;
      out.push(D.TASKS[pool[k].i].id);
    }
    return out;
  }
  function get(id) {
    for (var i = 0; i < N; i++) if (D.TASKS[i].id === id) return D.TASKS[i];
    return null;
  }

  var api = {
    BIT: BIT, N: N,
    stepsOf: stepsOf, allowedMask: allowedMask, popcount: popcount,
    empty: empty, clean: clean, toggle: toggle, has: has, counts: counts, touched: touched,
    encode: encode, decode: decode, cleanInitials: cleanInitials,
    receipt: receipt, handover: handover, stepTotal: stepTotal, get: get
  };
  root.Invisible = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
