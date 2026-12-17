/* node apps/16-post-precheck/tests/score.test.js
   Scoring arithmetic for the SNS 글 점검기. Every number here comes from
   score.js's own rules: official limits (Threads 500 chars / 5 links /
   1 topic tag, YouTube 100 / 5,000 chars / 60 hashtags) and the assumed
   thresholds in PostScore.ASSUMED. The split tests check 긴 글 자동 나누기:
   every Threads part fits 500 with its i/n number, and no text is lost. */
'use strict';
var assert = require('assert');
var P = require('../score.js');
var n = 0;
function t(name, fn) { fn(); n++; console.log('ok', n, name); }
function codes(r) { return r.deductions.map(function (d) { return d.code; }).sort(); }
function item(r, id) { return r.items.filter(function (x) { return x.id === id; })[0].score; }

var CLEAN = {
  title: '',
  body: '스마트스토어 처음 열 때 몰랐던 3가지\n\n상품명은 짧게 쓰세요. 사진은 밝게 찍으세요.\n\n여러분은 무엇이 제일 어려웠나요?',
  tags: '#스마트스토어'
};
function withCh(o, ch) { var x = {}; for (var k in o) x[k] = o[k]; x.channel = ch; return x; }

t('five items of 20 add up to 100 on a clean post', function () {
  var r = P.check(withCh(CLEAN, 'threads'));
  assert.strictEqual(r.items.length, 5);
  assert.deepStrictEqual(r.items.map(function (x) { return x.id; }), ['hook', 'comment', 'link', 'read', 'keyword']);
  r.items.forEach(function (x) { assert.strictEqual(x.max, 20); });
  assert.strictEqual(r.total, 100);
  assert.deepStrictEqual(r.deductions, []);
});

t('every channel scores the clean post the same except its notes', function () {
  ['threads', 'instagram'].forEach(function (ch) {
    assert.strictEqual(P.check(withCh(CLEAN, ch)).total, 100, ch);
  });
  var yt = P.check({ channel: 'youtube', title: '스마트스토어 처음 열 때 몰랐던 3가지', body: CLEAN.body, tags: CLEAN.tags });
  assert.strictEqual(yt.total, 100);
  var blog = P.check({ channel: 'blog', title: '스마트스토어 처음 열 때 몰랐던 3가지', body: CLEAN.body, tags: CLEAN.tags });
  assert.strictEqual(blog.total, 100);
  assert.deepStrictEqual(blog.notes.map(function (x) { return x.code; }), ['naver_repeat', 'tistory']);
});

t('total = sum of items, an item never goes below 0', function () {
  var r = P.check({ channel: 'threads', body: '', tags: '' });
  assert.ok(r.empty);
  r.items.forEach(function (x) { assert.ok(x.score >= 0 && x.score <= 20); });
  var sum = r.items.reduce(function (a, x) { return a + x.score; }, 0);
  assert.strictEqual(r.total, sum);
  // hook 0 (empty), comment 12 (no question), link 20, read 10 (empty), keyword 14 (no tags)
  assert.deepStrictEqual(r.items.map(function (x) { return x.score; }), [0, 12, 20, 10, 14]);
  assert.strictEqual(r.total, 56);
});

t('the Instagram bad example: each deduction and the total', function () {
  var r = P.check({
    channel: 'instagram',
    body: '안녕하세요 오늘은 제가 요즘 쓰고 있는 물건을 소개해 드리려고 하는데요 정말 좋아서 꼭 보셨으면 좋겠어요\n댓글로 "정보" 남겨 주시면 링크 보내 드려요 https://bit.ly/abc',
    tags: '#물건 #a #b #c #d #e'
  });
  assert.deepStrictEqual(codes(r), ['bait', 'hook_greet', 'hook_long', 'hook_plain', 'link_short']);
  var bait = r.deductions.filter(function (d) { return d.code === 'bait'; })[0];
  assert.strictEqual(bait.basis, 'official');
  assert.strictEqual(bait.src, P.SRC.igRec);
  assert.strictEqual(item(r, 'hook'), 0);     // 20 - 6 - 8 - 6
  assert.strictEqual(item(r, 'comment'), 10);  // 20 - 10
  assert.strictEqual(item(r, 'link'), 16);     // 20 - 4
  assert.strictEqual(r.total, 0 + 10 + 16 + 20 + 20);
  // 6 hashtags: the reported 5-tag cap is unconfirmed, so a note and no points
  assert.ok(r.notes.some(function (x) { return x.code === 'ig_tags' && x.basis === 'unknown'; }));
  assert.ok(r.notes.some(function (x) { return x.code === 'ig_link'; }));
});

t('bait outside Instagram is assumed, not official', function () {
  var r = P.check({ channel: 'threads', body: '정리 3가지\n댓글 달면 자료 보내 드려요', tags: '#정리' });
  var b = r.deductions.filter(function (d) { return d.code === 'bait'; })[0];
  assert.strictEqual(b.basis, 'assumed');
  assert.strictEqual(b.src, null);
});

t('Threads: 6 links fail the post (official, whole item)', function () {
  var links = [1, 2, 3, 4, 5, 6].map(function (i) { return 'https://example.com/' + i; }).join('\n');
  var r = P.check({ channel: 'threads', body: CLEAN.body + '\n' + links, tags: '#스마트스토어' });
  assert.strictEqual(item(r, 'link'), 0);
  var d = r.deductions.filter(function (x) { return x.code === 'link_over'; })[0];
  assert.deepStrictEqual([d.basis, d.vars.n, d.vars.max], ['official', 6, 5]);
  var five = P.check({ channel: 'threads', body: CLEAN.body + '\n' + links.split('\n').slice(0, 5).join('\n'), tags: '#스마트스토어' });
  assert.ok(!five.deductions.some(function (x) { return x.code === 'link_over'; }));
  assert.ok(five.deductions.some(function (x) { return x.code === 'link_many'; }));
  assert.strictEqual(item(five, 'link'), 14);
});

t('Threads: 500 characters, emoji counted by bytes', function () {
  assert.strictEqual(P.count('가a😀', 'threads'), 6);
  assert.strictEqual(P.count('가a😀', 'instagram'), 3);
  var body = CLEAN.body + '\n' + new Array(500).join('가');
  var r = P.check({ channel: 'threads', body: body, tags: '#스마트스토어' });
  assert.ok(r.counts.body > 500);
  assert.ok(r.deductions.some(function (d) { return d.code === 'body_over' && d.basis === 'official'; }));
});

t('Threads: two topic tags and a 51-character tag', function () {
  var r = P.check({ channel: 'threads', body: CLEAN.body, tags: '#스마트스토어 #창업' });
  assert.ok(r.deductions.some(function (d) { return d.code === 'th_tags'; }));
  assert.strictEqual(item(r, 'keyword'), 12);
  var long = P.check({ channel: 'threads', body: CLEAN.body + ' ' + new Array(52).join('a'), tags: '#' + new Array(52).join('a') });
  assert.ok(long.deductions.some(function (d) { return d.code === 'th_taglen'; }));
});

t('YouTube: title 101 characters, 61 hashtags', function () {
  var title = '3가지 ' + new Array(98).join('가');
  assert.strictEqual(P.count(title, 'youtube'), 101);
  var tags = [];
  for (var i = 0; i < 61; i++) tags.push('#t' + i);
  var r = P.check({ channel: 'youtube', title: title, body: CLEAN.body + ' t1', tags: tags.join(' ') });
  var cs = codes(r);
  assert.ok(cs.indexOf('title_over') >= 0);
  assert.ok(cs.indexOf('hook_long') < 0, 'over the official limit replaces the assumed length rule');
  assert.ok(cs.indexOf('yt_tags') >= 0);
  assert.strictEqual(item(r, 'keyword'), 0);
  var four = P.check({ channel: 'youtube', title: '스마트스토어 처음 3가지', body: CLEAN.body, tags: '#스마트스토어 #b #c #d' });
  assert.ok(four.notes.some(function (x) { return x.code === 'yt_shown'; }));
  assert.ok(!four.deductions.some(function (x) { return x.code === 'yt_tags'; }));
});

t('readability: long sentences and a wall of text', function () {
  var long = new Array(121).join('가');           // one 120-character sentence
  var r = P.check({ channel: 'blog', title: '정리 3가지', body: long + '?', tags: '#가' });
  assert.deepStrictEqual(codes(r).filter(function (c) { return /^sent|^para/.test(c); }), ['sent_avg', 'sent_max']);
  assert.strictEqual(item(r, 'read'), 10);
  var wall = new Array(30).join('짧은 문장입니다. ');
  var w = P.check({ channel: 'blog', title: '정리 3가지', body: wall + '어떠세요?', tags: '#문장' });
  assert.ok(codes(w).indexOf('para_long') >= 0);
  assert.ok(codes(w).indexOf('sent_avg') < 0);
});

t('keywords: none, and tags that never appear in the text', function () {
  var none = P.check({ channel: 'instagram', body: CLEAN.body, tags: '' });
  assert.deepStrictEqual(codes(none), ['kw_none']);
  var off = P.check({ channel: 'instagram', body: CLEAN.body, tags: '#여행' });
  assert.deepStrictEqual(codes(off), ['kw_off']);
  assert.strictEqual(off.total, 94);
});

t('three rewrites from fixed frames, with the topic word', function () {
  var a = P.alternatives(withCh(CLEAN, 'threads'), 'ko');
  assert.strictEqual(a.length, 3);
  a.forEach(function (s) { assert.ok(s.indexOf('스마트스토어') >= 0, s); });
  var yt = P.alternatives({ channel: 'youtube', title: '', body: '', tags: '', topic: '도시락' }, 'en');
  assert.deepStrictEqual(yt, ['도시락: 3 things to know before you start', 'Why 도시락 is harder than it looks', 'I tried 도시락 for a week: an honest review']);
  var empty = P.alternatives({ channel: 'instagram', body: '', tags: '' }, 'ko');
  assert.deepStrictEqual(empty, P.PLAIN.ko.instagram);
});

t('the post is never read for a topic: only the topic box, then hashtags', function () {
  function topic(o) { return P.topicOf({ title: o.title || '', body: o.body || '', tags: o.tags || '', topic: o.topic }); }
  assert.strictEqual(topic({ body: '퇴근하고 30분, 저는 이걸로 가계부를 끝냅니다.' }), '');
  assert.strictEqual(topic({ body: '오늘 스마트스토어 열었어요' }), '');
  assert.strictEqual(topic({ title: '도시락 일주일', body: '' }), '');
  assert.strictEqual(topic({ body: '글 #홈트', tags: '' }), '홈트');
  assert.strictEqual(topic({ body: '글', tags: '#홈트 #운동' }), '홈트');
  assert.strictEqual(topic({ body: '글', tags: '#홈트', topic: '가계부' }), '가계부', 'the box wins over hashtags');
  assert.strictEqual(topic({ topic: '  #가계부!  ' }), '가계부');
  assert.strictEqual(topic({ topic: '전세   계약' }), '전세 계약');
  assert.strictEqual(chars20(topic({ topic: new Array(40).join('가') })), 20);
  function chars20(s) { return Array.from(s).length; }
});

t('particles follow the topic: 을/를, 은/는, 이/가', function () {
  assert.strictEqual(P.josa('가계부', '을/를'), '가계부를');
  assert.strictEqual(P.josa('도시락', '을/를'), '도시락을');
  assert.strictEqual(P.josa('가계부', '은/는'), '가계부는');
  assert.strictEqual(P.josa('도시락', '은/는'), '도시락은');
  assert.strictEqual(P.josa('가계부', '이/가'), '가계부가');
  assert.strictEqual(P.josa('홈트', '이/가'), '홈트가');
  assert.strictEqual(P.josa('운동', '이/가'), '운동이');
  assert.strictEqual(P.josa('서울', '으로/로'), '서울로');
  assert.strictEqual(P.josa('3', '을/를'), '3을');
  assert.strictEqual(P.josa('2', '을/를'), '2를');
  assert.strictEqual(P.josa('ChatGPT', '을/를'), null);
  // a Latin ending can't be read for sure: "topic, plain line", no particle guessed
  var en = P.alternatives({ channel: 'instagram', body: '', tags: '', topic: 'ChatGPT' }, 'ko');
  assert.deepStrictEqual(en, ['ChatGPT, 처음 하는 분께 드리는 3가지 팁', 'ChatGPT, 제가 직접 해 보고 정리했어요', 'ChatGPT, 이 순서로 하면 덜 헤매요']);
  var ki = P.alternatives({ channel: 'instagram', body: '', tags: '', topic: '도시락' }, 'ko');
  assert.deepStrictEqual(ki, ['도시락을 시작하는 분께 드리는 3가지 팁', '도시락, 제가 직접 해 보고 정리했어요', '도시락은 이 순서로 하면 덜 헤매요']);
});

/* 대표님 예문: no hashtag, on all four channels, with and without a topic. */
var EX = '퇴근하고 30분, 저는 이걸로 가계부를 끝냅니다.';
var EXPECT = {
  ko: {
    threads: {
      none: ['해 보고 나서야 알게 된 것 3가지', '여러분은 이럴 때 어떻게 하세요?', '시작하기 전에 알았으면 좋았을 것'],
      topic: ['가계부가 생각보다 어려웠던 이유 3가지', '가계부, 여러분은 어떻게 하고 계세요?', '가계부를 시작하기 전에 알았으면 좋았을 것']
    },
    instagram: {
      none: ['처음 하는 분께 드리는 3가지 팁', '제가 직접 해 보고 정리했어요', '이 순서로 하면 덜 헤매요'],
      topic: ['가계부를 시작하는 분께 드리는 3가지 팁', '가계부, 제가 직접 해 보고 정리했어요', '가계부는 이 순서로 하면 덜 헤매요']
    },
    youtube: {
      none: ['처음이라면 꼭 알아야 할 3가지', '생각만큼 잘 안 될 때 확인할 것', '일주일 해 본 솔직한 후기'],
      topic: ['가계부, 처음이라면 꼭 알아야 할 3가지', '가계부가 생각만큼 잘 안 되는 이유', '가계부 일주일 기록, 솔직한 후기']
    },
    blog: {
      none: ['처음 시작할 때 확인할 3가지 정리', '꾸준히 이어 가는 방법과 순서', '어렵게 느껴질 때 보는 체크리스트'],
      topic: ['가계부 처음 시작할 때 확인할 3가지 정리', '가계부를 꾸준히 이어 가는 방법과 순서', '가계부가 어렵게 느껴질 때 보는 체크리스트']
    }
  }
};
P.ORDER.forEach(function (ch) {
  t('예문 on ' + ch + ': no topic and topic 가계부', function () {
    var hasTitle = P.CHANNELS[ch].title;
    var base = { channel: ch, title: hasTitle ? EX : '', body: EX, tags: '' };
    var none = P.alternatives(base, 'ko');
    assert.deepStrictEqual(none, EXPECT.ko[ch].none);
    none.forEach(function (s) { assert.ok(!/30분|퇴근하/.test(s), s); });
    var withT = {}; for (var k in base) withT[k] = base[k]; withT.topic = '가계부';
    assert.deepStrictEqual(P.alternatives(withT, 'ko'), EXPECT.ko[ch].topic);
    // the same post in English: no stray Korean word glued on, topic used as typed
    var en = P.alternatives(base, 'en');
    assert.deepStrictEqual(en, P.PLAIN.en[ch]);
    P.alternatives(withT, 'en').forEach(function (s) { assert.ok(s.indexOf('가계부') >= 0 && s.indexOf('30분') < 0, s); });
  });
});

t('every frame set has three lines per channel, KO and EN', function () {
  ['ko', 'en'].forEach(function (l) {
    P.ORDER.forEach(function (ch) {
      assert.strictEqual(P.FRAMES[l][ch].length, 3, l + ch);
      assert.strictEqual(P.PLAIN[l][ch].length, 3, l + ch);
      P.PLAIN[l][ch].forEach(function (s) { assert.ok(s.indexOf('{') < 0, s); });
    });
  });
});

t('no frame or fix line promises reach, views or clicks', function () {
  var bad = /노출\s*(?:증가|보장|폭발)|조회수\s*(?:폭발|보장|늘)|떡상|guarantee|go viral|more views/i;
  ['ko', 'en'].forEach(function (l) {
    P.ORDER.forEach(function (ch) {
      P.FRAMES[l][ch].concat(P.PLAIN[l][ch]).forEach(function (f) { assert.ok(!bad.test(f), f); });
    });
  });
});

/* ---------- 긴 글 자동 나누기 (split) ---------- */
function bare(p) { return p.replace(/\n\n\d+\/\d+$/, ''); }
function squash(s) { return s.replace(/\s+/g, ''); }
var LONG = ['스마트스토어 처음 열 때 몰랐던 3가지를 정리했어요. 상품명은 짧게 쓰세요! 사진은 밝게 찍으세요? '.repeat(6).trim(),
  '두 번째 문단입니다. 주문이 들어오면 바로 답장하세요. 배송 날짜는 꼭 적어 두세요. '.repeat(5).trim(),
  '세 번째 문단은 짧아요.\n줄바꿈이 있는 줄도 있어요.',
  '여러분은 무엇이 제일 어려웠나요? #스마트스토어'].join('\n\n');

t('split: a Threads post within 500 is not split, other channels never are', function () {
  assert.deepStrictEqual(P.split('', 'threads'), []);
  assert.deepStrictEqual(P.split(CLEAN.body, 'threads'), []);
  assert.deepStrictEqual(P.split('가'.repeat(500), 'threads'), []);
  assert.strictEqual(P.split('가'.repeat(501), 'threads').length, 2);
  ['instagram', 'youtube', 'blog', 'nope'].forEach(function (ch) { assert.deepStrictEqual(P.split(LONG + LONG, ch), [], ch); });
});

t('split: every part fits 500 and ends with its number i/n', function () {
  assert.ok(P.count(LONG, 'threads') > 500);
  var parts = P.split(LONG, 'threads');
  assert.ok(parts.length >= 2);
  parts.forEach(function (p, i) {
    assert.ok(P.count(p, 'threads') <= 500, i + ': ' + P.count(p, 'threads'));
    assert.ok(p.slice(-('\n\n' + (i + 1) + '/' + parts.length).length) === '\n\n' + (i + 1) + '/' + parts.length, p.slice(-8));
    assert.ok(bare(p).trim() === bare(p) && bare(p).length > 0);
  });
});

t('split: nothing is lost or reordered, cuts fall at paragraph or sentence ends', function () {
  var parts = P.split(LONG, 'threads');
  assert.strictEqual(squash(parts.map(bare).join('')), squash(LONG));
  parts.slice(0, -1).forEach(function (p) {
    assert.ok(/[.!?]$/.test(bare(p)), JSON.stringify(bare(p).slice(-10)));
  });
  // the short third paragraph stays whole with its line break
  assert.ok(parts.some(function (p) { return p.indexOf('세 번째 문단은 짧아요.\n줄바꿈이 있는 줄도 있어요.') >= 0; }));
});

t('split: one long sentence with no punctuation is cut at spaces, then inside a word', function () {
  var words = '띄어쓰기만있는아주긴문장 '.repeat(60).trim();
  var parts = P.split(words, 'threads');
  assert.ok(parts.length >= 2);
  parts.forEach(function (p) { assert.ok(P.count(p, 'threads') <= 500); assert.ok(/^띄어쓰기/.test(p), p.slice(0, 8)); });
  assert.strictEqual(squash(parts.map(bare).join('')), squash(words));
  var solid = '가'.repeat(1300);
  var sp = P.split(solid, 'threads');
  assert.strictEqual(sp.length, 3);
  assert.strictEqual(sp.map(bare).join(''), solid);
  sp.forEach(function (p) { assert.ok(P.count(p, 'threads') <= 500); });
});

t('split: emoji count by bytes and are never cut in half', function () {
  var em = ('좋아요 😀👍🏽 ').repeat(70).trim();
  var parts = P.split(em, 'threads');
  assert.ok(parts.length >= 2);
  parts.forEach(function (p) {
    assert.ok(P.count(p, 'threads') <= 500, String(P.count(p, 'threads')));
    assert.ok(!/[\uD800-\uDBFF]$/.test(bare(p)) && !/^[\uDC00-\uDFFF]/.test(p));
  });
  assert.strictEqual(squash(parts.map(bare).join('')), squash(em));
  // a run of emoji with no spaces is cut between emoji, not inside one
  var run = '👍🏽'.repeat(80);
  var rp = P.split(run, 'threads');
  assert.ok(rp.length >= 2);
  assert.strictEqual(rp.map(bare).join(''), run);
  rp.forEach(function (p) { assert.ok(/^(👍🏽)+$/.test(bare(p)), bare(p).slice(0, 4)); assert.ok(P.count(p, 'threads') <= 500); });
});

t('split: Windows line breaks, the same text gives the same parts', function () {
  var a = P.split(LONG, 'threads');
  assert.deepStrictEqual(P.split(LONG.replace(/\n/g, '\r\n'), 'threads'), a);
  assert.deepStrictEqual(P.split(LONG, 'threads'), a);
});

t('split: ten or more parts still fit with the longer number', function () {
  var big = ('문장 하나는 이 정도 길이입니다. ').repeat(400).trim();
  var parts = P.split(big, 'threads');
  assert.ok(parts.length >= 10, String(parts.length));
  parts.forEach(function (p, i) {
    assert.ok(P.count(p, 'threads') <= 500);
    assert.ok(p.endsWith('\n\n' + (i + 1) + '/' + parts.length));
  });
  assert.strictEqual(squash(parts.map(bare).join('')), squash(big));
});

t('split: no look-behind regex, so old iPhones (iOS < 16.4) can load score.js', function () {
  var src = require('fs').readFileSync(require('path').join(__dirname, '..', 'score.js'), 'utf8');
  assert.ok(!/\(\?<[=!]/.test(src), 'score.js must not use (?<= or (?<!');
});

t('split: long sentences break after the end mark and keep quotes with it', function () {
  var s = ('긴 문장은 여기서 끝납니다."' + ' 다음 문장도 이어집니다!) ').repeat(30).trim();
  var parts = P.split(s, 'threads');
  assert.ok(parts.length >= 2);
  parts.forEach(function (p) {
    var b = bare(p);
    assert.ok(/[."!)]$/.test(b), JSON.stringify(b.slice(-5)));
  });
  assert.strictEqual(squash(parts.map(bare).join('')), squash(s));
});

console.log('all', n, 'passed');
