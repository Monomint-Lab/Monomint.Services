/* MonoMint · SNS 글 점검기 (Post Pre-check) — scoring (v1.1.0)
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
  /* split: true = a post over bodyMax can be split into numbered parts
     (Threads only; a YouTube description is one field, so no split). */
  var CHANNELS = {
    threads:   { title: false, titleMax: null, bodyMax: 500,  tagMax: 1,    tagLen: 50,   linkMax: 5,    emojiBytes: true, split: true },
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

  /* ---------- three rewrites from fixed sentence frames (no AI) ----------
     The topic comes only from what the person typed: the 주제 (선택) box
     first, then the first hashtag. The post itself is never read for a
     topic: guessing a word from a sentence picks "30분" or "퇴근하고".
     With no topic the frames have no topic slot at all, so every line
     still reads as a whole sentence. Each channel has its own three. */
  var FRAMES = {
    ko: {
      threads:   ['{t}{이/가} 생각보다 어려웠던 이유 3가지', '{t}, 여러분은 어떻게 하고 계세요?', '{t}{을/를} 시작하기 전에 알았으면 좋았을 것'],
      instagram: ['{t}{을/를} 시작하는 분께 드리는 3가지 팁', '{t}, 제가 직접 해 보고 정리했어요', '{t}{은/는} 이 순서로 하면 덜 헤매요'],
      youtube:   ['{t}, 처음이라면 꼭 알아야 할 3가지', '{t}{이/가} 생각만큼 잘 안 되는 이유', '{t} 일주일 기록, 솔직한 후기'],
      blog:      ['{t} 처음 시작할 때 확인할 3가지 정리', '{t}{을/를} 꾸준히 이어 가는 방법과 순서', '{t}{이/가} 어렵게 느껴질 때 보는 체크리스트']
    },
    en: {
      threads:   ['3 things I learned about {t} the hard way', 'How do you handle {t}?', 'What I wish I had known before starting {t}'],
      instagram: ['3 tips for anyone starting {t}', 'I tried {t} myself and wrote it all down', 'Do {t} in this order and save time'],
      youtube:   ['{t}: 3 things to know before you start', 'Why {t} is harder than it looks', 'I tried {t} for a week: an honest review'],
      blog:      ['{t} for beginners: 3 things to check first', 'How to keep up with {t}, step by step', 'A checklist for when {t} feels hard']
    }
  };
  /* The same three lines with no topic: used when the topic box and the
     hashtags are both empty. */
  var PLAIN = {
    ko: {
      threads:   ['해 보고 나서야 알게 된 것 3가지', '여러분은 이럴 때 어떻게 하세요?', '시작하기 전에 알았으면 좋았을 것'],
      instagram: ['처음 하는 분께 드리는 3가지 팁', '제가 직접 해 보고 정리했어요', '이 순서로 하면 덜 헤매요'],
      youtube:   ['처음이라면 꼭 알아야 할 3가지', '생각만큼 잘 안 될 때 확인할 것', '일주일 해 본 솔직한 후기'],
      blog:      ['처음 시작할 때 확인할 3가지 정리', '꾸준히 이어 가는 방법과 순서', '어렵게 느껴질 때 보는 체크리스트']
    },
    en: {
      threads:   ['3 things I only learned by doing it', 'How do you handle this?', 'What I wish I had known before starting'],
      instagram: ['3 tips for anyone just starting out', 'I tried it myself and wrote it all down', 'Do it in this order and save time'],
      youtube:   ['3 things to know before you start', 'Why this is harder than it looks', 'I tried it for a week: an honest review'],
      blog:      ['For beginners: 3 things to check first', 'How to keep it up, step by step', 'A checklist for when it feels hard']
    }
  };

  /* Korean particles (조사) follow the last sound of the topic: 가계부를,
     홈트를, 도시락을. A Hangul ending is read from the syllable; a digit
     from how it is read (3 삼 → 을, 2 이 → 를; a trailing 0 is 십·백·천·만
     or 영, all with a final consonant). A Latin letter or anything else
     can't be read for sure, so that frame falls back to "{topic}, line". */
  var NUM_FINAL = { '0': 1, '1': 8, '2': 0, '3': 16, '4': 0, '5': 0, '6': 1, '7': 8, '8': 8, '9': 0 };
  function finalOf(word) {
    var list = chars(str(word).replace(/[\s)\]}"'”’」』.,!?~]+$/, ''));
    if (!list.length) return null;
    var ch = list[list.length - 1], c = ch.codePointAt(0);
    if (c >= 0xac00 && c <= 0xd7a3) return (c - 0xac00) % 28; // 0 = no final consonant, 8 = ㄹ
    if (NUM_FINAL.hasOwnProperty(ch)) return NUM_FINAL[ch];
    return null;
  }
  function josa(word, pair) {
    var f = finalOf(word);
    if (f === null) return null;
    var p = pair.split('/');
    if (pair === '으로/로') return word + (f === 0 || f === 8 ? p[1] : p[0]);
    return word + (f === 0 ? p[1] : p[0]);
  }

  /* The topic from the box, cleaned: no leading #, no extra spaces, no
     trailing punctuation, at most 20 characters. */
  function cleanTopic(s) {
    var t = str(s).replace(/^[\s#]+/, '').replace(/_/g, ' ').replace(/\s+/g, ' ')
      .replace(/[\s.,!?~·:;"'“”‘’()[\]{}<>]+$/, '').trim();
    return chars(t).slice(0, 20).join('').trim();
  }

  /* The topic word: the 주제 box, then the first hashtag, else ''. */
  function topicOf(input) {
    input = input || {};
    var typed = cleanTopic(input.topic);
    if (typed) return typed;
    var tags = uniqueTags({ title: str(input.title), body: str(input.body), tags: str(input.tags) });
    return tags.length ? cleanTopic(tags[0]) : '';
  }

  function fill(frame, t, plainLine) {
    var ok = true;
    var s = frame.replace(/\{t\}(?:\{([^}]+)\})?/g, function (_m, pair) {
      if (!pair) return t;
      var w = josa(t, pair);
      if (w === null) { ok = false; return t; }
      return w;
    });
    return ok ? s : t + ', ' + plainLine;
  }

  function alternatives(raw, lang) {
    raw = raw || {};
    var channel = CHANNELS[raw.channel] ? raw.channel : 'threads';
    var C = CHANNELS[channel];
    var l = lang === 'en' ? 'en' : 'ko';
    var t = topicOf({ topic: raw.topic, title: C.title ? str(raw.title) : '', body: str(raw.body), tags: str(raw.tags) });
    var plain = PLAIN[l][channel];
    var out = t ? FRAMES[l][channel].map(function (f, i) { return fill(f, t, plain[i]); }) : plain.slice();
    return out.map(function (s) {
      if (C.titleMax && count(s, channel) > C.titleMax) s = chars(s).slice(0, C.titleMax).join('');
      return s;
    });
  }

  /* ---------- long post split (긴 글 자동 나누기) ----------
     A post over the channel's bodyMax is cut into parts that each fit the
     limit, ending with "\n\n1/3". Cuts go at a blank line first (a paragraph
     that will not fit starts a new part once the part is half full), then a
     line end, then a sentence end, then a space, and only as a last resort
     inside a word (never inside one emoji). Same text in, same parts out. */
  /* Sentence end = punctuation (plus closing quotes/brackets) then spaces.
     No look-behind regex: iOS Safari before 16.4 cannot even parse one, and
     that would stop this whole file from loading. */
  var SENT_END_RE = /[.!?。！？…]["'”’)\]]*[ \t]+/g;
  function splitSentences(line) {
    var out = [];
    var last = 0;
    var m;
    SENT_END_RE.lastIndex = 0;
    while ((m = SENT_END_RE.exec(line))) {
      var end = m.index + m[0].replace(/[ \t]+$/, '').length;
      out.push(line.slice(last, end));
      last = m.index + m[0].length;
    }
    out.push(line.slice(last));
    return out;
  }
  function graphemes(s) {
    if (typeof Intl !== 'undefined' && Intl.Segmenter) {
      return Array.from(new Intl.Segmenter('ko', { granularity: 'grapheme' }).segment(s), function (x) { return x.segment; });
    }
    return chars(s);
  }
  /* Pieces of one paragraph, each with the glue that joins it to the one
     before: '\n' between lines, ' ' between sentences. */
  function pieces(text) {
    var out = [];
    str(text).replace(/\r\n?/g, '\n').trim().split(/\n[ \t]*\n\s*/).forEach(function (para, pi) {
      para.split('\n').forEach(function (line, li) {
        splitSentences(line.trim()).forEach(function (sent, si) {
          if (!sent) return;
          out.push({ text: sent, glue: si ? ' ' : li ? '\n' : pi ? '\n\n' : '', para: para.trim() });
        });
      });
    });
    return out;
  }
  /* Cut one piece that is longer than the room: at spaces, then graphemes. */
  function hardCut(text, room, channel) {
    var out = [];
    var cur = '';
    text.split(/(?=[ \t])/).forEach(function (word) {
      var cand = cur + word;
      if (count(cand, channel) <= room) { cur = cand; return; }
      if (cur.trim()) out.push(cur.trim());
      cur = word.replace(/^[ \t]+/, '');
      if (count(cur, channel) > room) {
        var g = graphemes(cur);
        cur = '';
        g.forEach(function (ch) {
          if (count(cur + ch, channel) > room) { out.push(cur); cur = ''; }
          cur += ch;
        });
      }
    });
    if (cur.trim()) out.push(cur.trim());
    return out;
  }
  function pack(list, room, channel) {
    var parts = [];
    var cur = '';
    list.forEach(function (pc) {
      /* a new paragraph that will not fit whole starts a new part, as long
         as the part so far is at least half full */
      if (cur && pc.glue === '\n\n' && count(cur + '\n\n' + pc.para, channel) > room && count(cur, channel) * 2 >= room) {
        parts.push(cur);
        cur = '';
      }
      var cand = cur ? cur + pc.glue + pc.text : pc.text;
      if (count(cand, channel) <= room) { cur = cand; return; }
      if (cur) parts.push(cur);
      cur = '';
      if (count(pc.text, channel) <= room) { cur = pc.text; return; }
      var cut = hardCut(pc.text, room, channel);
      cur = cut.pop() || '';
      parts = parts.concat(cut);
    });
    if (cur) parts.push(cur);
    return parts;
  }
  function numTag(i, n) { return '\n\n' + i + '/' + n; }
  function split(body, channel) {
    var C = CHANNELS[channel];
    if (!C || !C.split || !C.bodyMax) return [];
    var text = str(body).replace(/\r\n?/g, '\n').trim();
    if (!text || count(text, channel) <= C.bodyMax) return [];
    var list = pieces(text);
    var reserve = numTag(99, 99).length;
    var parts = pack(list, C.bodyMax - reserve, channel);
    while (numTag(parts.length, parts.length).length > reserve) {
      reserve = numTag(parts.length, parts.length).length;
      parts = pack(list, C.bodyMax - reserve, channel);
    }
    return parts.map(function (p, i) { return p + numTag(i + 1, parts.length); });
  }

  var api = {
    SRC: SRC, CHANNELS: CHANNELS, ORDER: ORDER, ITEMS: ITEMS, OFFICIAL_ITEMS: OFFICIAL_ITEMS, ASSUMED: A, FRAMES: FRAMES, PLAIN: PLAIN,
    count: count, tagsIn: tagsIn, tagsFromField: tagsFromField, linksIn: linksIn,
    sentences: sentences, isBait: isBait, topicOf: topicOf, josa: josa, cleanTopic: cleanTopic,
    check: check, alternatives: alternatives, split: split
  };
  if (root) root.PostScore = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : this);
