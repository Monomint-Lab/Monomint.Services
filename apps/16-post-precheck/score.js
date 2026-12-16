/* MonoMint · SNS 글 점검기 (Post Pre-check) — scoring (v1.0.0)
   Pure functions, no DOM, no network. Browser: window.PostScore.
   Node: module.exports (tests/score.test.js).

   Five items x 20 points = 100. Each deduction carries its basis:
     'official' — a rule the platform states on its own page (src = that page)
     'assumed'  — our own rule of thumb (가정), no platform rule behind it
   A rule we could not find on an official page (미확인) is never a
   deduction; it only shows up in notes[] as guidance.

   This is a reference score, not a platform score, and it promises no
   reach, views or clicks. */
(function (root) {
  'use strict';

  var SRC = {
    threads: 'https://developers.facebook.com/documentation/threads/posts',
    igRec: 'https://help.instagram.com/313829416281232',
    ytSettings: 'https://support.google.com/youtube/answer/57404',
    ytTags: 'https://support.google.com/youtube/answer/6390658'
  };

  /* Limits per channel. null = no official number we could confirm. */
  var CHANNELS = {
    threads:   { title: false, titleMax: null, bodyMax: 500,  tagMax: 1,    tagLen: 50,   linkMax: 5,    emojiBytes: true },
    instagram: { title: false, titleMax: null, bodyMax: null, tagMax: null, tagLen: null, linkMax: null, tagHint: 5 },
    youtube:   { title: true,  titleMax: 100,  bodyMax: 5000, tagMax: 60,   tagLen: null, linkMax: null, tagShown: 3 },
    blog:      { title: true,  titleMax: null, bodyMax: null, tagMax: null, tagLen: null, linkMax: null }
  };
  var ORDER = ['threads', 'instagram', 'youtube', 'blog'];
  var ITEMS = ['hook', 'comment', 'link', 'read', 'keyword'];
  /* Which items hold a platform rule on which channel. Every item also has
     assumed rules, so an item is 'mixed' (공식+가정) or 'assumed' (가정). */
  var OFFICIAL_ITEMS = {
    threads: ['link', 'read', 'keyword'],
    instagram: ['comment'],
    youtube: ['hook', 'read', 'keyword'],
    blog: []
  };

  /* Assumed thresholds (가정) — one place, so the guide and tests agree. */
  var A = {
    hookMin: 8, hookMax: 40,
    sentAvg: 60, sentMax: 100, paraMax: 250,
    linkMany: 3
  };

  /* ---------- text helpers ---------- */
  function str(v) { return v == null ? '' : String(v); }
  function chars(s) { return Array.from(str(s)); }
  function utf8Len(cp) { return cp < 0x80 ? 1 : cp < 0x800 ? 2 : cp < 0x10000 ? 3 : 4; }
  var EMOJI_RE = /[‍️⃣]|\p{Extended_Pictographic}|\p{Regional_Indicator}|[\u{1f3fb}-\u{1f3ff}]/u;

  /* Characters as the channel counts them. Threads counts an emoji by its
     UTF-8 byte size (Meta's Threads Posts page), everything else is one. */
  function count(s, channel) {
    var list = chars(s);
    if (!(CHANNELS[channel] && CHANNELS[channel].emojiBytes)) return list.length;
    var n = 0;
    for (var i = 0; i < list.length; i++) {
      n += EMOJI_RE.test(list[i]) ? utf8Len(list[i].codePointAt(0)) : 1;
    }
    return n;
  }

  var TAG_RE = /#([\p{L}\p{N}_]+)/gu;
  function tagsIn(s) {
    var out = [], m;
    TAG_RE.lastIndex = 0;
    while ((m = TAG_RE.exec(str(s)))) out.push(m[1]);
    return out;
  }
  /* The tag box takes "#a #b", "a, b" or "a b". */
  function tagsFromField(s) {
    return str(s).split(/[\s,，]+/).map(function (t) { return t.replace(/^#+/, ''); })
      .filter(function (t) { return t.length > 0; });
  }
  function uniqueTags(input) {
    var seen = {}, out = [];
    tagsFromField(input.tags).concat(tagsIn(input.title), tagsIn(input.body)).forEach(function (t) {
      var k = t.toLowerCase();
      if (!seen[k]) { seen[k] = true; out.push(t); }
    });
    return out;
  }

  var LINK_RE = /(?:https?:\/\/|www\.)[^\s<>"']+/gi;
  var SHORT_RE = /^(?:https?:\/\/)?(?:www\.)?(?:bit\.ly|han\.gl|me2\.do|url\.kr|t\.co|goo\.gl|tinyurl\.com|vo\.la|buly\.kr|naver\.me|is\.gd|ow\.ly|rebrand\.ly|cutt\.ly)\//i;
  function linksIn(s) { return str(s).match(LINK_RE) || []; }

  function firstLine(input, channel) {
    if (CHANNELS[channel].title && str(input.title).trim()) return str(input.title).trim();
    if (CHANNELS[channel].title) return '';
    var lines = str(input.body).split(/\r?\n/);
    for (var i = 0; i < lines.length; i++) if (lines[i].trim()) return lines[i].trim();
    return '';
  }

  function sentences(body) {
    return str(body).split(/(?:[.!?。！？…]+(?=\s|$))|\r?\n/)
      .map(function (s) { return s.replace(TAG_RE, '').replace(LINK_RE, '').trim(); })
      .filter(function (s) { return chars(s).length >= 2; });
  }
  function paragraphs(body) {
    return str(body).split(/\r?\n\s*\r?\n/).map(function (p) { return p.trim(); }).filter(Boolean);
  }

  var GREET_RE = /^(?:안녕하세요|안녕|오늘은|여러분|반갑습니다|hello\b|hi\b|hey\b|good (?:morning|evening)\b)/i;
  var HOOK_RE = /[0-9?？]|방법|이유|꿀팁|팁|실수|비교|정리|후기|체크|몰랐|처음|진짜|왜|차이|순서|전후|how\b|why\b|what\b|tips?\b|mistakes?\b|\bvs\b|guide\b|before\b/i;
  var BAIT_RES = [
    /댓글\s*(?:로|에|창에)?\s*["'“‘「]?[^\s"'”’」]{1,10}["'”’」]?\s*(?:이?라고|만)?\s*(?:남겨|달아|적어|써)/,
    /(?:한\s*단어|한\s*글자|숫자|이모지|이모티콘)\s*(?:로|만)?\s*(?:만)?\s*댓글/,
    /(?:좋아요|하트|공감)\s*(?:를|을)?\s*(?:꼭\s*)?(?:누르|눌러)/,
    /(?:친구|지인)\s*\d*\s*명?\s*(?:을|를)?\s*(?:태그|소환)/,
    /댓글\s*(?:달면|남기면|주시면|주면)/,
    /\bcomment\s+["'“]?[A-Za-z0-9]{1,12}["'”]?\s*(?:below|to|and|if|for)\b/i,
    /\btag\s+(?:a|\d+|three|your|two)\s+(?:\w+\s+)?friends?\b/i,
    /\blike\s+(?:this|if)\b/i,
    /\b(?:smash|hit)\s+(?:the\s+)?like\b/i
  ];
  var ASK_RE = /[?？]|(?:나요|까요|가요|어때요|어떠세요|있으신가요|하시나요|생각하세요|궁금해요)(?:\s|$|[.!])/;

  function isBait(text) {
    for (var i = 0; i < BAIT_RES.length; i++) if (BAIT_RES[i].test(text)) return true;
    return false;
  }

  /* ---------- scoring ---------- */
  function check(raw) {
    raw = raw || {};
    var channel = CHANNELS[raw.channel] ? raw.channel : 'threads';
    var C = CHANNELS[channel];
    var input = { channel: channel, title: C.title ? str(raw.title) : '', body: str(raw.body), tags: str(raw.tags) };
    var ded = [];
    var notes = [];
    function cut(item, code, pts, basis, src, vars) {
      ded.push({ item: item, code: code, pts: pts, basis: basis, src: src || null, vars: vars || {} });
    }
    function note(code, basis, src, vars) {
      notes.push({ code: code, basis: basis, src: src || null, vars: vars || {} });
    }

    var fl = firstLine(input, channel);
    var flText = fl.replace(TAG_RE, '').replace(LINK_RE, '').trim();
    var flLen = chars(flText).length;
    var all = [input.title, input.body].join('\n');
    var tags = uniqueTags(input);
    var links = linksIn(all);
    var bodyLen = count(input.body, channel);
    var titleLen = count(input.title, channel);

    /* 1. hook — the first line (title on YouTube / blog) */
    if (!flText) {
      cut('hook', C.title ? 'title_empty' : 'hook_empty', 20, 'assumed');
    } else {
      if (C.titleMax && titleLen > C.titleMax) cut('hook', 'title_over', 10, 'official', SRC.ytSettings, { max: C.titleMax, n: titleLen });
      else if (flLen > A.hookMax) cut('hook', 'hook_long', 6, 'assumed', null, { max: A.hookMax, n: flLen });
      if (flLen < A.hookMin) cut('hook', 'hook_short', 6, 'assumed', null, { min: A.hookMin, n: flLen });
      if (GREET_RE.test(flText)) cut('hook', 'hook_greet', 8, 'assumed');
      if (!HOOK_RE.test(flText)) cut('hook', 'hook_plain', 6, 'assumed');
    }

    /* 2. comment prompt */
    var bait = isBait(all);
    if (bait) {
      if (channel === 'instagram') cut('comment', 'bait', 10, 'official', SRC.igRec);
      else cut('comment', 'bait', 10, 'assumed');
    } else if (!ASK_RE.test(input.body)) {
      cut('comment', 'no_question', 8, 'assumed');
    }

    /* 3. external links */
    if (C.linkMax && links.length > C.linkMax) {
      cut('link', 'link_over', 20, 'official', SRC.threads, { max: C.linkMax, n: links.length });
    } else if (links.length >= A.linkMany) {
      cut('link', 'link_many', 6, 'assumed', null, { n: links.length, max: A.linkMany });
    }
    if (linksIn(fl).length) cut('link', 'link_first', 6, 'assumed');
    if (links.some(function (l) { return SHORT_RE.test(l); })) cut('link', 'link_short', 4, 'assumed');
    if (channel === 'instagram' && links.length) note('ig_link', 'unknown');

    /* 4. readability */
    if (!input.body.trim()) {
      cut('read', 'body_empty', 10, 'assumed');
    } else {
      if (C.bodyMax && bodyLen > C.bodyMax) {
        cut('read', 'body_over', 10, 'official', channel === 'threads' ? SRC.threads : SRC.ytSettings, { max: C.bodyMax, n: bodyLen });
      }
      var ss = sentences(input.body);
      if (ss.length) {
        var lens = ss.map(function (s) { return chars(s).length; });
        var avg = Math.round(lens.reduce(function (a, b) { return a + b; }, 0) / lens.length);
        var max = Math.max.apply(null, lens);
        if (avg > A.sentAvg) cut('read', 'sent_avg', 6, 'assumed', null, { n: avg, max: A.sentAvg });
        if (max > A.sentMax) cut('read', 'sent_max', 4, 'assumed', null, { n: max, max: A.sentMax });
      }
      var longPara = paragraphs(input.body).some(function (p) { return chars(p).length > A.paraMax; });
      if (longPara) cut('read', 'para_long', 6, 'assumed', null, { max: A.paraMax });
    }

    /* 5. keyword amount (tags) */
    if (channel === 'threads') {
      if (tags.length > C.tagMax) cut('keyword', 'th_tags', 8, 'official', SRC.threads, { n: tags.length });
      if (tags.some(function (t) { return chars(t).length > C.tagLen; })) cut('keyword', 'th_taglen', 8, 'official', SRC.threads, { max: C.tagLen });
    }
    if (channel === 'youtube') {
      if (tags.length > C.tagMax) cut('keyword', 'yt_tags', 20, 'official', SRC.ytTags, { n: tags.length, max: C.tagMax });
      else if (tags.length > C.tagShown) note('yt_shown', 'official', SRC.ytTags, { n: C.tagShown });
    }
    if (channel === 'instagram' && tags.length > C.tagHint) note('ig_tags', 'unknown', null, { n: tags.length, max: C.tagHint });
    if (channel === 'blog') { note('naver_repeat', 'unknown'); note('tistory', 'unknown'); }
    if (!tags.length) {
      cut('keyword', 'kw_none', 6, 'assumed');
    } else {
      var plain = all.replace(TAG_RE, ' ').replace(LINK_RE, ' ').toLowerCase();
      var hit = tags.some(function (t) { return plain.indexOf(t.toLowerCase()) >= 0; });
      if (!hit) cut('keyword', 'kw_off', 6, 'assumed');
    }

    /* totals */
    var items = ITEMS.map(function (id) {
      var lost = ded.filter(function (d) { return d.item === id; }).reduce(function (a, d) { return a + d.pts; }, 0);
      return { id: id, score: Math.max(0, 20 - lost), max: 20,
        basis: OFFICIAL_ITEMS[channel].indexOf(id) >= 0 ? 'mixed' : 'assumed' };
    });
    var total = items.reduce(function (a, it) { return a + it.score; }, 0);

    return {
      channel: channel,
      total: total,
      items: items,
      deductions: ded,
      notes: notes,
      firstLine: fl,
      counts: {
        title: titleLen, titleMax: C.titleMax,
        body: bodyLen, bodyMax: C.bodyMax,
        tags: tags.length, tagMax: C.tagMax, tagHint: C.tagHint || null,
        links: links.length, linkMax: C.linkMax
      },
      tags: tags,
      empty: !input.body.trim() && !input.title.trim()
    };
  }

  /* ---------- three rewrites from fixed sentence frames (no AI) ---------- */
  var FRAMES = {
    ko: {
      title: ['{t}, 처음이라면 꼭 알아 둘 3가지', '{t} 하기 전에 제가 놓쳤던 것들', '{t}, 왜 생각만큼 잘 안 될까?'],
      line:  ['{t} 해 보고 알게 된 것 3가지', '{t}, 여러분은 어떻게 하고 계세요?', '{t} 전에 이것부터 확인해 보세요']
    },
    en: {
      title: ['{t}: 3 things to know before you start', 'What I missed before trying {t}', 'Why {t} is harder than it looks'],
      line:  ['3 things I learned from {t}', 'How do you handle {t}?', 'Check this before {t}']
    }
  };
  /* Frames with no topic word, used when the post gives no usable one. */
  var PLAIN = {
    ko: {
      title: ['처음이라면 꼭 알아 둘 3가지', '시작하기 전에 제가 놓쳤던 것들', '생각만큼 잘 안 될 때 확인할 것'],
      line:  ['직접 해 보고 알게 된 것 3가지', '여러분은 이럴 때 어떻게 하세요?', '시작하기 전에 이것부터 확인해 보세요']
    },
    en: {
      title: ['3 things to know before you start', 'What I missed when I first tried this', 'Why this is harder than it looks'],
      line:  ['3 things I learned by trying it', 'How do you handle this?', 'Check this before you start']
    }
  };
  /* A Korean word ending in a particle (조사) or a verb ending (어미) is
     not a topic word: "도시락을", "퇴근하고", "봤어요". We skip such words
     rather than cut the ending off, because cutting by rule guesses wrong
     (퇴근하고 → 퇴근하). Some nouns end in the same letters (고양이) and are
     skipped too; the plain frames are the safe fallback. */
  var KO_TAIL_RE = /(?:은|는|이|가|을|를|의|에|도|로|와|과|만|랑|께|서|고|면|며|게|지|죠|네|다|요|니다|까|데|던|든|해|했|한|할|된|될|는데|지만|에서|으로|부터|까지|한테|처럼|보다|이랑|하고)$/;
  var KO_STOP = ['오늘', '요즘', '어제', '내일', '진짜', '정말', '너무', '그냥', '항상', '여러분', '우리', '이번', '그리고', '그래서', '하지만', '근데', '안녕하세요'];
  var EN_STOP = ['the', 'and', 'for', 'you', 'your', 'this', 'that', 'with', 'from', 'what', 'how', 'why', 'when', 'just', 'today', 'have', 'here', 'about', 'my', 'our', 'are', 'was', 'its', "it's", 'got', 'did', 'tried', 'went', 'hello', 'hey'];

  function topicWord(w) {
    if (/[가-힣]/.test(w)) {
      if (chars(w).length < 2 || KO_TAIL_RE.test(w)) return false;
      return KO_STOP.indexOf(w) < 0;
    }
    if (/^\d+$/.test(w)) return false;
    return chars(w).length >= 3 && EN_STOP.indexOf(w.toLowerCase()) < 0;
  }

  /* The topic word, or '' when the post gives no usable one. */
  function topicOf(input, channel) {
    var tags = uniqueTags(input);
    if (tags.length) return tags[0].replace(/_/g, ' ');
    var fl = firstLine(input, channel).replace(TAG_RE, '').replace(LINK_RE, '');
    var words = fl.split(/\s+/).map(function (w) {
      return w.replace(/[^\p{L}\p{N}]/gu, '');
    }).filter(Boolean);
    for (var i = 0; i < words.length; i++) {
      if (topicWord(words[i])) return chars(words[i]).slice(0, 20).join('');
    }
    return '';
  }

  function alternatives(raw, lang) {
    raw = raw || {};
    var channel = CHANNELS[raw.channel] ? raw.channel : 'threads';
    var C = CHANNELS[channel];
    var input = { title: C.title ? str(raw.title) : '', body: str(raw.body), tags: str(raw.tags) };
    var t = topicOf(input, channel);
    var L = (t ? FRAMES : PLAIN)[lang === 'en' ? 'en' : 'ko'];
    return L[C.title ? 'title' : 'line'].map(function (f) {
      var s = f.replace('{t}', t);
      if (C.titleMax && count(s, channel) > C.titleMax) s = chars(s).slice(0, C.titleMax).join('');
      return s;
    });
  }

  var api = {
    SRC: SRC, CHANNELS: CHANNELS, ORDER: ORDER, ITEMS: ITEMS, OFFICIAL_ITEMS: OFFICIAL_ITEMS, ASSUMED: A, FRAMES: FRAMES, PLAIN: PLAIN,
    count: count, tagsIn: tagsIn, tagsFromField: tagsFromField, linksIn: linksIn,
    sentences: sentences, isBait: isBait, topicOf: topicOf,
    check: check, alternatives: alternatives
  };
  if (root) root.PostScore = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : this);
