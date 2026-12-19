/* MonoMint · SNS 글 점검기 (Post Pre-check) — screen (v1.1.1)
   Reads the channel, title, post and tags, runs score.js on every input and
   writes the score, the five items, one fix per deduction, the notes and
   three rewrites (topic: the optional 주제 box, else the first hashtag).
   A Threads post over 500 also gets 긴 글 자동 나누기: numbered parts, each
   with its own counter and copy button (score.js split()).
   Nothing is stored and the text never leaves the page;
   GA4 gets only the event names pp_score and pp_copy with app_id. */
(function () {
  'use strict';
  var APP_ID = '16-post-precheck';
  var URL = 'https://monomint-lab.github.io/Monomint.Services/apps/16-post-precheck/';
  var P = window.PostScore;
  var I = window.MonoMintI18n || { lang: 'ko', t: function (k) { return k; }, onChange: function () {} };
  function t(k, v) { return I.t(k, v); }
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
  function num(n) { return Number(n).toLocaleString(I.lang === 'en' ? 'en-US' : 'ko-KR'); }

  var st = { channel: 'threads' };
  var last = null;
  var lastAlts = [];
  var lastParts = [];
  var scored = false;

  function input() {
    return { channel: st.channel, title: $('titleIn').value, body: $('bodyIn').value, tags: $('tagsIn').value, topic: $('topicIn').value };
  }

  /* ---------- counters ---------- */
  function charLine(n, max, known) {
    if (max) {
      return n > max ? t('cnt.charsOver', { n: num(n), max: num(max), over: num(n - max) })
        : t('cnt.charsMax', { n: num(n), max: num(max), left: num(max - n) });
    }
    return t(known ? 'cnt.charsFree' : 'cnt.chars', { n: num(n) });
  }
  function setCnt(el, text, over) {
    el.textContent = text;
    el.classList.toggle('over', !!over);
  }
  function counters(r) {
    var c = r.counts;
    /* blog and YouTube titles: blog has no number we could confirm */
    setCnt($('titleCnt'), charLine(c.title, c.titleMax, false), c.titleMax && c.title > c.titleMax);
    var bodyText = charLine(c.body, c.bodyMax, false);
    if (st.channel === 'threads') bodyText += ' · ' + t('cnt.thEmoji');
    setCnt($('bodyCnt'), bodyText, c.bodyMax && c.body > c.bodyMax);
    var tagText = c.tagMax ? t('cnt.tagsMax', { n: c.tags, max: c.tagMax })
      : c.tagHint ? t('cnt.tagsHint', { n: c.tags, max: c.tagHint })
      : t('cnt.tags', { n: c.tags });
    setCnt($('tagsCnt'), tagText, c.tagMax && c.tags > c.tagMax);
  }

  /* ---------- render ---------- */
  function badge(basis) {
    return '<span class="basis basis--' + basis + '">' + esc(t('basis.' + basis)) + '</span>';
  }
  function srcLink(src) {
    /* Google help pages get an explicit language (v1.1.1). */
    if (src && src.indexOf('https://support.google.com/') === 0 && src.indexOf('?') < 0) src += '?hl=' + (I.lang === 'en' ? 'en' : 'ko');
    return src ? ' <a class="src" href="' + esc(src) + '" target="_blank" rel="noopener">' + esc(t('src.link')) + '</a>' : '';
  }
  function fixText(d) { return t('fix.' + d.code, d.vars); }
  function noteText(n) { return t('note.' + n.code, n.vars); }

  function sync() {
    all('.chs button').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-ch') === st.channel));
    });
    var hasTitle = P.CHANNELS[st.channel].title;
    $('titleRow').hidden = !hasTitle;
    var bl = $('bodyLbl');
    bl.setAttribute('data-i18n', 'in.body.' + st.channel);
    bl.textContent = t('in.body.' + st.channel);
    var at = $('altTitle');
    at.setAttribute('data-i18n', hasTitle ? 'alt.titleT' : 'alt.titleL');
    at.textContent = t(hasTitle ? 'alt.titleT' : 'alt.titleL');
  }

  function render() {
    var inp = input();
    var r = P.check(inp);
    last = r;
    counters(r);
    $('outEmpty').hidden = !r.empty;
    $('outBody').hidden = r.empty;
    $('outTotal').textContent = r.empty ? '–' : String(r.total);
    if (r.empty) { lastAlts = []; lastParts = []; $('splitBox').hidden = true; return; }

    $('items').innerHTML = r.items.map(function (it) {
      var pct = Math.round(it.score / it.max * 100);
      return '<li class="item" data-item="' + it.id + '">' +
        '<div class="item-top"><b>' + esc(t('item.' + it.id)) + '</b>' + badge(it.basis) +
        '<span class="item-pts">' + it.score + '<small>/' + it.max + '</small></span></div>' +
        '<span class="bar" aria-hidden="true"><i style="width:' + pct + '%"></i></span></li>';
    }).join('');

    $('fixes').innerHTML = r.deductions.length
      ? r.deductions.map(function (d) {
          return '<li data-code="' + d.code + '">' + badge(d.basis) +
            '<span class="fix-t">' + esc(fixText(d)) + ' <em>−' + d.pts + '</em>' + srcLink(d.src) + '</span></li>';
        }).join('')
      : '<li class="fix-none">' + esc(t('fix.none')) + '</li>';

    lastParts = P.split(inp.body, st.channel);
    $('splitBox').hidden = !lastParts.length;
    var max = P.CHANNELS[st.channel].bodyMax;
    $('splitLede').textContent = lastParts.length ? t('split.lede', { max: num(max), n: lastParts.length }) : '';
    $('splits').innerHTML = lastParts.map(function (p, i) {
      return '<li><div><p>' + esc(p) + '</p><span class="split-cnt">' +
        esc(t('split.cnt', { n: num(P.count(p, st.channel)), max: num(max) })) + '</span></div>' +
        '<button class="btn-sm" type="button" data-split="' + i + '" aria-label="' + esc(t('split.copyAria', { i: i + 1, n: lastParts.length })) + '">' +
        esc(t('alt.copy')) + '</button></li>';
    }).join('');

    $('notesBox').hidden = !r.notes.length;
    $('notes').innerHTML = r.notes.map(function (n) {
      return '<li data-code="' + n.code + '">' + badge(n.basis) + '<span class="fix-t">' + esc(noteText(n)) + srcLink(n.src) + '</span></li>';
    }).join('');

    lastAlts = P.alternatives(inp, I.lang);
    var hasTitle = P.CHANNELS[st.channel].title;
    $('altHint').hidden = !!P.topicOf({ topic: inp.topic, title: hasTitle ? inp.title : '', body: inp.body, tags: inp.tags });
    $('alts').innerHTML = lastAlts.map(function (a, i) {
      return '<li><p>' + esc(a) + '</p><button class="btn-sm" type="button" data-alt="' + i + '">' + esc(t('alt.copy')) + '</button></li>';
    }).join('');
  }

  function resultText() {
    if (!last || last.empty) return '';
    var lines = [t('copy.head', { ch: t('ch.' + last.channel), total: last.total })];
    last.items.forEach(function (it) {
      lines.push('- ' + t('item.' + it.id) + ' ' + it.score + '/' + it.max + ' (' + t('basis.' + it.basis) + ')');
    });
    lines.push('', t('copy.fixes'));
    if (last.deductions.length) {
      last.deductions.forEach(function (d) { lines.push('- [' + t('basis.' + d.basis) + '] ' + fixText(d)); });
    } else {
      lines.push('- ' + t('fix.none'));
    }
    last.notes.forEach(function (n) { lines.push('- [' + t('basis.' + n.basis) + '] ' + noteText(n)); });
    lines.push('', t('copy.alts'));
    lastAlts.forEach(function (a, i) { lines.push((i + 1) + '. ' + a); });
    lines.push('', URL);
    return lines.join('\n');
  }

  /* ---------- actions ---------- */
  function change() {
    if (!scored && !P.check(input()).empty) { scored = true; track('pp_score'); }
    sync();
    render();
  }
  function toast(msg) {
    var el = $('toast');
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toast.timer);
    toast.timer = setTimeout(function () { el.hidden = true; }, 1800);
  }
  function fallbackCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    document.body.removeChild(ta);
    return ok;
  }
  function copy(text) {
    if (!text) return;
    track('pp_copy');
    var done = function () { toast(t('toast.copied')); };
    var fail = function () { toast(fallbackCopy(text) ? t('toast.copied') : t('toast.fail')); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, fail);
    } else { fail(); }
  }
  function example() {
    var c = st.channel;
    $('titleIn').value = P.CHANNELS[c].title ? t('ex.' + c + '.title') : '';
    $('bodyIn').value = t('ex.' + c + '.body');
    $('tagsIn').value = t('ex.' + c + '.tags');
    change();
  }
  function clear() {
    $('titleIn').value = '';
    $('bodyIn').value = '';
    $('tagsIn').value = '';
    $('topicIn').value = '';
    change();
  }

  function boot() {
    all('.chs button').forEach(function (b) {
      b.addEventListener('click', function () { st.channel = b.getAttribute('data-ch'); change(); });
    });
    ['titleIn', 'bodyIn', 'tagsIn', 'topicIn'].forEach(function (id) { $(id).addEventListener('input', change); });
    $('exampleBtn').addEventListener('click', example);
    $('clearBtn').addEventListener('click', clear);
    $('copyBtn').addEventListener('click', function () { copy(resultText()); });
    $('alts').addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[data-alt]') : null;
      if (b) copy(lastAlts[Number(b.getAttribute('data-alt'))]);
    });
    $('splits').addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[data-split]') : null;
      if (b) copy(lastParts[Number(b.getAttribute('data-split'))]);
    });
    I.onChange(function () { sync(); render(); });
    sync();
    render();
  }

  window.PostApp = {
    result: function () { return last ? JSON.parse(JSON.stringify(last)) : null; },
    alternatives: function () { return lastAlts.slice(); },
    parts: function () { return lastParts.slice(); },
    resultText: function () { return resultText(); }
  };

  boot();
})();
