/* MonoMint · NO.12 Before It's Too Late — engine (v1.0.0)
   window.Before: builds a question set, decides when to offer a follow-up or a
   break, and makes the share link, file names and the .ics reminder.
   No DOM, no storage, no network — tests/before.test.js runs it in Node. */
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) {
    /* Node (tests): questions.js has already set globalThis.window.BeforeData. */
    module.exports = factory(root.BeforeData);
  } else {
    root.Before = factory(root.BeforeData);
  }
})(typeof window !== 'undefined' ? window : this, function (D) {
  'use strict';

  var SENSITIVE_MAX = { 5: 1, 12: 2 };
  var FOLLOW_UNDER = 40;   /* a written answer shorter than this gets one follow-up */
  var BREAK_EVERY = 5;     /* a "take a break" card after every fifth question */

  /* Small seeded PRNG (mulberry32): the same setup + seed always gives the
     same set, so "another set" is just seed + 1 and QA can pin a set. */
  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hash(s) {
    var h = 2166136261;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function shuffle(list, rand) {
    var a = list.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(rand() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function validRel(rel) { return D.RELATIONS.indexOf(rel) >= 0 ? rel : 'mother'; }
  function validAge(age) { return D.AGES.indexOf(String(age)) >= 0 ? String(age) : '70'; }
  function validSize(n) { return Number(n) === 5 ? 5 : 12; }

  /* How many questions each theme gets. 12: the relation's quota, nudged by
     age (80+ talks more about legacy than work; the 50s the other way).
     5: one each from the relation's first five themes. */
  function quota(rel, age, size) {
    rel = validRel(rel); age = validAge(age); size = validSize(size);
    var out = {}, t;
    for (t = 0; t < D.THEMES.length; t++) out[D.THEMES[t]] = 0;
    if (size === 5) {
      var five = D.PICK5[rel];
      for (t = 0; t < five.length; t++) out[five[t]] = 1;
      return out;
    }
    var base = D.QUOTA12[rel];
    for (var k in base) out[k] = base[k];
    if (age === '80' && out.work > 0) { out.work -= 1; out.legacy += 1; }
    if (age === '50' && out.legacy > 1) { out.legacy -= 1; out.work += 1; }
    return out;
  }

  function fits(q, rel) { return !q.only || q.only.indexOf(rel) >= 0; }

  /* Gentle first, deep last: theme order, then every sensitive question at
     the end (spec §5-6: at most two, always last). */
  var THEME_ORDER = { childhood: 0, me: 1, love: 2, work: 3, hardship: 4, legacy: 5 };
  function order(ids) {
    var plain = [], deep = [];
    for (var i = 0; i < ids.length; i++) {
      var q = D.BY_ID[ids[i]];
      if (!q) continue;
      (q.sensitive ? deep : plain).push(q);
    }
    function cmp(a, b) {
      var d = THEME_ORDER[a.theme] - THEME_ORDER[b.theme];
      return d !== 0 ? d : (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
    }
    plain.sort(cmp); deep.sort(cmp);
    return plain.concat(deep).map(function (q) { return q.id; });
  }

  function buildSet(opts) {
    opts = opts || {};
    var rel = validRel(opts.rel), age = validAge(opts.age), size = validSize(opts.size);
    var seed = (Number(opts.seed) || 0) >>> 0;
    var rand = rng(hash(rel + '|' + age + '|' + size) ^ Math.imul(seed + 1, 2654435761));
    var need = quota(rel, age, size);
    var cap = SENSITIVE_MAX[size];
    var picked = [], deep = 0;
    for (var t = 0; t < D.THEMES.length; t++) {
      var theme = D.THEMES[t];
      var n = need[theme];
      if (!n) continue;
      var pool = shuffle(D.QUESTIONS.filter(function (q) {
        return q.theme === theme && fits(q, rel);
      }), rand);
      for (var i = 0; i < pool.length && n > 0; i++) {
        if (pool[i].sensitive) {
          if (deep >= cap) continue;
          deep += 1;
        }
        picked.push(pool[i].id);
        n -= 1;
      }
    }
    return order(picked);
  }

  function countSensitive(ids) {
    var n = 0;
    for (var i = 0; i < ids.length; i++) if (D.BY_ID[ids[i]] && D.BY_ID[ids[i]].sensitive) n += 1;
    return n;
  }

  /* Characters as a person counts them (a Korean syllable or an emoji is one). */
  function charCount(text) {
    var s = String(text || '').replace(/\s+/g, ' ').trim();
    return Array.from ? Array.from(s).length : s.length;
  }
  /* One follow-up, only for a short written answer. An empty box means "not
     written" (the answer may be in the recording) — no nudge for that. */
  function needsFollow(text, alreadyShown) {
    if (alreadyShown) return false;
    var n = charCount(text);
    return n > 0 && n < FOLLOW_UNDER;
  }
  /* step is 0-based and already answered; no break after the last question. */
  function breakAfter(step, total) {
    var done = step + 1;
    return done % BREAK_EVERY === 0 && done < total;
  }

  /* ---------- share link: #p=<relation>.<id>.<id>… (questions only) ---------- */
  function encodePack(rel, ids) {
    return 'p=' + [validRel(rel)].concat(ids).join('.');
  }
  function decodePack(hash) {
    var m = /^#?p=([a-z-]+)((?:\.[a-z]+-\d\d){1,12})$/.exec(String(hash || ''));
    if (!m || D.RELATIONS.indexOf(m[1]) < 0) return null;
    var ids = m[2].slice(1).split('.');
    var seen = {};
    for (var i = 0; i < ids.length; i++) {
      if (!D.BY_ID[ids[i]] || seen[ids[i]]) return null;
      seen[ids[i]] = 1;
    }
    return { rel: m[1], ids: order(ids) };
  }

  /* ---------- file names ---------- */
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function ymd(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function fileName(label, date, id, ext) {
    var safe = String(label || 'interview').replace(/[\\/:*?"<>|\s]+/g, '-');
    return safe + '_' + ymd(date) + '_' + id + '.' + (ext || 'webm');
  }

  /* ---------- .ics: next Sunday 19:00 local, weekly, four times ---------- */
  function nextSunday(now) {
    var d = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 19, 0, 0);
    var add = (7 - d.getDay()) % 7;
    if (add === 0 && now >= d) add = 7;
    d.setDate(d.getDate() + add);
    return d;
  }
  function icsText(s) {
    return String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
  }
  function icsStamp(d) {
    return d.getUTCFullYear() + pad(d.getUTCMonth() + 1) + pad(d.getUTCDate()) + 'T' +
           pad(d.getUTCHours()) + pad(d.getUTCMinutes()) + pad(d.getUTCSeconds()) + 'Z';
  }
  function icsLocal(d) {
    return d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + 'T' +
           pad(d.getHours()) + pad(d.getMinutes()) + '00';
  }
  /* RFC 5545: CRLF line ends, lines folded at 75 octets (UTF-8). */
  function fold(line) {
    var out = [], cur = '', bytes = 0;
    for (var i = 0; i < line.length; i++) {
      var ch = line[i];
      var b = ch.charCodeAt(0) < 0x80 ? 1 : ch.charCodeAt(0) < 0x800 ? 2 : 3;
      if (bytes + b > (out.length ? 74 : 75)) { out.push(cur); cur = ''; bytes = 0; }
      cur += ch; bytes += b;
    }
    out.push(cur);
    return out.join('\r\n ');
  }
  function ics(opts) {
    var now = opts.now || new Date();
    var start = nextSunday(now);
    var end = new Date(start.getTime() + 30 * 60000);
    var lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//MonoMint//Before It\'s Too Late 1.0.0//EN',
      'CALSCALE:GREGORIAN',
      'BEGIN:VEVENT',
      'UID:before-' + now.getTime() + '@monomint-lab.github.io',
      'DTSTAMP:' + icsStamp(now),
      'DTSTART:' + icsLocal(start),
      'DTEND:' + icsLocal(end),
      'RRULE:FREQ=WEEKLY;COUNT=4',
      'SUMMARY:' + icsText(opts.title),
      'DESCRIPTION:' + icsText(opts.desc + (opts.url ? '\n' + opts.url : '')),
      'END:VEVENT',
      'END:VCALENDAR'
    ];
    return lines.map(fold).join('\r\n') + '\r\n';
  }

  return {
    VERSION: '1.0.0',
    FOLLOW_UNDER: FOLLOW_UNDER,
    BREAK_EVERY: BREAK_EVERY,
    SENSITIVE_MAX: SENSITIVE_MAX,
    quota: quota,
    buildSet: buildSet,
    order: order,
    countSensitive: countSensitive,
    charCount: charCount,
    needsFollow: needsFollow,
    breakAfter: breakAfter,
    encodePack: encodePack,
    decodePack: decodePack,
    fileName: fileName,
    ymd: ymd,
    nextSunday: nextSunday,
    ics: ics,
    get: function (id) { return D.BY_ID[id] || null; }
  };
});
