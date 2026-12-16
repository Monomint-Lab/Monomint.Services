/* node apps/16-post-precheck/tests/score.test.js
   Scoring arithmetic for the SNS 글 점검기. Every number here comes from
   score.js's own rules: official limits (Threads 500 chars / 5 links /
   1 topic tag, YouTube 100 / 5,000 chars / 60 hashtags) and the assumed
   thresholds in PostScore.ASSUMED. */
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
  var yt = P.alternatives({ channel: 'youtube', title: '도시락 일주일', body: '', tags: '' }, 'en');
  assert.deepStrictEqual(yt, ['도시락: 3 things to know before you start', 'What I missed before trying 도시락', 'Why 도시락 is harder than it looks']);
  var empty = P.alternatives({ channel: 'instagram', body: '', tags: '' }, 'ko');
  assert.deepStrictEqual(empty, P.PLAIN.ko.line);
});

t('no hashtag: a word with a particle or ending is never the topic word', function () {
  function topic(body) { return P.topicOf({ title: '', body: body, tags: '' }, 'threads'); }
  assert.strictEqual(topic('퇴근하고 운동했어요'), '');
  assert.strictEqual(topic('도시락을 싸 봤어요'), '');
  assert.strictEqual(topic('요즘 너무 피곤해요'), '');
  assert.strictEqual(topic('오늘 스마트스토어 열었어요'), '스마트스토어');
  assert.strictEqual(topic('I tried meal prep this week'), 'meal');
  // no usable word -> the plain frames, with no stray word glued on
  var a = P.alternatives({ channel: 'threads', body: '퇴근하고 운동했어요', tags: '' }, 'ko');
  assert.deepStrictEqual(a, P.PLAIN.ko.line);
  a.forEach(function (s) { assert.ok(s.indexOf('퇴근하') < 0, s); });
  var yt = P.alternatives({ channel: 'youtube', title: '퇴근하고 뭐 하세요', body: '', tags: '' }, 'ko');
  assert.deepStrictEqual(yt, P.PLAIN.ko.title);
  var en = P.alternatives({ channel: 'threads', body: 'How did you do it?', tags: '' }, 'en');
  assert.deepStrictEqual(en, P.PLAIN.en.line);
  // a hashtag still wins over the first line
  var tagged = P.alternatives({ channel: 'threads', body: '퇴근하고 운동했어요', tags: '#홈트' }, 'ko');
  tagged.forEach(function (s) { assert.ok(s.indexOf('홈트') >= 0, s); });
});

t('no frame or fix line promises reach, views or clicks', function () {
  var bad = /노출\s*(?:증가|보장|폭발)|조회수\s*(?:폭발|보장|늘)|떡상|guarantee|go viral|more views/i;
  ['ko', 'en'].forEach(function (l) {
    P.FRAMES[l].title.concat(P.FRAMES[l].line, P.PLAIN[l].title, P.PLAIN[l].line).forEach(function (f) { assert.ok(!bad.test(f), f); });
  });
});

console.log('all', n, 'passed');
