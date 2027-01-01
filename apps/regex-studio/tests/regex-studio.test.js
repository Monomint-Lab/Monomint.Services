/* node --test apps/regex-studio/tests/   (설치 없음) */
'use strict';
var test = require('node:test');
var assert = require('node:assert');
var R = require('../regex-studio.js');

function run(pattern, flags, text, replacement) { return R.run(pattern, flags, text, replacement); }
function descs(tokens) { return tokens.map(function (t) { return t.desc; }).join(' | '); }

// ---- explain ---------------------------------------------------------------
test('explain: a literal with an unbounded quantifier and a lazy modifier', function () {
  var t = R.explain('a+?', 'ko', 'g');
  assert.strictEqual(t.length, 1);
  assert.strictEqual(t[0].text, 'a+?');
  assert.match(t[0].desc, /문자 그대로 ‘a’/);
  assert.match(t[0].desc, /1번 이상 반복/);
  assert.match(t[0].desc, /게으른 반복/);
});

test('explain: anchors and dot notice the m and s flags', function () {
  var plain = descs(R.explain('^a$', 'ko', 'g'));
  assert.match(plain, /m 플래그를 켜면 각 줄의 시작/);
  assert.match(plain, /m 플래그를 켜면 각 줄의 끝/);
  var multi = R.explain('^a$', 'ko', 'm');
  assert.strictEqual(multi[0].desc, '^ — 각 줄의 시작');
  assert.strictEqual(multi[2].desc, '$ — 각 줄의 끝');
  assert.match(R.explain('.', 'ko', '')[0].desc, /줄바꿈을 뺀/);
  assert.match(R.explain('.', 'ko', 's')[0].desc, /줄바꿈까지 포함/);
});

test('explain: lookarounds and named/capturing groups in English', function () {
  var t = R.explain('(?=a)(?!b)(?<=c)(?<!d)', 'en', 'g');
  assert.strictEqual(t[0].text, '(?=');
  assert.match(t[0].desc, /positive lookahead/);
  assert.match(t[3].desc, /negative lookahead/);
  assert.match(t[6].desc, /positive lookbehind/);
  assert.match(t[9].desc, /negative lookbehind/);

  var g = R.explain('(?<year>\\d{4})-(\\d{2})', 'en', 'g');
  assert.strictEqual(g[0].text, '(?<year>');
  assert.match(g[0].desc, /capture group 1 named “year”/);
  assert.strictEqual(g[1].text, '\\d{4}');
  assert.match(g[1].desc, /any digit \(0–9\) → exactly 4 times/);
  assert.strictEqual(g[4].text, '(');
  assert.match(g[4].desc, /capture group 2/);
});

test('explain: character classes describe their contents', function () {
  var k = R.explain('[가-힣]+', 'ko', 'g');
  assert.strictEqual(k[0].text, '[가-힣]+');
  assert.match(k[0].desc, /한글 음절 가–힣/);
  assert.match(k[0].desc, /1번 이상 반복/);

  var neg = R.explain('[^\\s<>"\']', 'ko', 'g');
  assert.match(neg[0].desc, /이 중 어느 것도 아닌 한 글자/);
  assert.match(neg[0].desc, /공백 하나/);
  assert.match(neg[0].desc, /<>/);

  var mix = R.explain('[a-z0-9]', 'en', 'g');
  assert.match(mix[0].desc, /lowercase letter a–z/);
  assert.match(mix[0].desc, /digit 0–9/);

  assert.strictEqual(R.explain('[]', 'ko', 'g')[0].desc, '대괄호 문자 클래스 — 안에 든 글자 중 하나');
  assert.strictEqual(R.explain('[^]', 'ko', 'g')[0].desc, '대괄호 문자 클래스(부정) — 안에 든 글자를 뺀 한 글자');
});

test('explain: alternation, non-capturing group and counted quantifiers', function () {
  var alt = R.explain('a|b', 'ko', 'g');
  assert.deepStrictEqual(alt.map(function (t) { return t.kind; }), ['char', 'alt', 'char']);
  assert.match(alt[1].desc, /왼쪽 또는 오른쪽/);

  var nc = R.explain('(?:ab)+', 'ko', 'g');
  assert.strictEqual(nc[0].text, '(?:');
  assert.match(nc[0].desc, /비캡처 그룹/);
  assert.strictEqual(nc[2].text, ')+');
  assert.strictEqual(nc[2].desc, '그룹 전체를 1번 이상 반복');

  var q = R.explain('x{2}y{3,}z{1,4}', 'ko', 'g');
  assert.match(q[0].desc, /2번 반복/);
  assert.match(q[1].desc, /3번 이상 반복/);
  assert.match(q[2].desc, /1번부터 4번까지 반복/);
});

test('explain: shorthand escapes, backreferences, unicode escapes and literal symbols', function () {
  var t = R.explain('\\b\\w+\\1\\n', 'ko', 'g');
  assert.strictEqual(t[0].text, '\\b');
  assert.match(t[0].desc, /단어 경계/);
  assert.strictEqual(t[1].text, '\\w+');
  assert.match(t[1].desc, /영문·숫자·밑줄 글자 하나/);
  assert.match(t[1].desc, /1번 이상 반복/);
  assert.strictEqual(t[2].text, '\\1');
  assert.match(t[2].desc, /1번째로 저장한 캡처 그룹/);
  assert.strictEqual(t[3].text, '\\n');
  assert.match(t[3].desc, /줄바꿈 글자/);

  assert.match(R.explain('\\.', 'en', 'g')[0].desc, /literal “\.” \(matches the symbol itself\)/);
  assert.match(R.explain('\\u0041', 'ko', 'g')[0].desc, /U\+0041/);
  assert.match(R.explain('\\x41', 'en', 'g')[0].desc, /0x41/);
  assert.match(R.explain('\\k<year>', 'ko', 'g')[0].desc, /‘year’ 이름의 캡처 그룹/);
});

test('explain: a stray closing parenthesis is named, not silently accepted', function () {
  var t = R.explain('a)b', 'ko', 'g');
  assert.strictEqual(t[1].kind, 'groupEnd');
  assert.match(t[1].desc, /짝이 없는 닫는 괄호/);
  assert.deepStrictEqual(R.explain('', 'ko', 'g'), []);
});

// ---- groupInfo -------------------------------------------------------------
test('groupInfo counts only capturing groups and keeps their names in order', function () {
  var gi = R.groupInfo('(a)(?:b)(?<y>c)(?=d)[(]x');
  assert.strictEqual(gi.count, 2);
  assert.deepStrictEqual(gi.names, ['', 'y']);
  assert.deepStrictEqual(R.groupInfo('abc').names, []);
});

// ---- run: matches, groups, flags -------------------------------------------
test('run: the email preset finds two addresses with the right indices', function () {
  var p = R.presets.filter(function (x) { return x.id === 'email'; })[0];
  var r = run(p.pattern, p.flags, p.sample, '$&');
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.count, 2);
  assert.deepStrictEqual(r.matches.map(function (m) { return m.text; }), ['hello@monomint.kr', 'support@example.com']);
  assert.strictEqual(r.matches[0].index, p.sample.indexOf('hello@monomint.kr'));
  assert.strictEqual(r.matches[0].end, r.matches[0].index + r.matches[0].text.length);
  assert.deepStrictEqual(r.matches[0].groups, []);
  assert.strictEqual(r.replaced, p.sample);
  // an empty replacement deletes the matches, exactly like String.replace
  assert.strictEqual(run('a', 'g', 'banana', '').replaced, 'bnn');
});

test('run: numbered capture groups and $1/$2 replacement preview', function () {
  var r = run('(\\d+)-(\\d+)', 'g', '12-34 and 56-789', '$2:$1');
  assert.strictEqual(r.count, 2);
  assert.strictEqual(r.groupCount, 2);
  assert.deepStrictEqual(r.matches[0].groups, ['12', '34']);
  assert.deepStrictEqual(r.matches[1].groups, ['56', '789']);
  assert.strictEqual(r.replaced, '34:12 and 789:56');
});

test('run: named groups, $<name> replacement and unmatched optional groups as null', function () {
  var r = run('(?<y>\\d{4})-(?<m>\\d{2})', 'g', '2027-01 and 2026-12', '$<y>/$<m>');
  assert.deepStrictEqual(r.matches[0].named, { y: '2027', m: '01' });
  assert.deepStrictEqual(r.matches[1].named, { y: '2026', m: '12' });
  assert.strictEqual(r.replaced, '2027/01 and 2026/12');

  var opt = run('(a)?b', 'g', 'b ab');
  assert.strictEqual(opt.count, 2);
  assert.deepStrictEqual(opt.matches[0].groups, [null]);
  assert.deepStrictEqual(opt.matches[1].groups, ['a']);
});

test('run: flags i, m, g really change matching; flags are deduped and validated', function () {
  assert.strictEqual(run('ABC', 'i', 'abc').count, 1);
  assert.strictEqual(run('^b', 'm', 'a\nb').count, 1);
  assert.strictEqual(run('^b', '', 'a\nb').count, 0);
  assert.strictEqual(run('a', '', 'aaa').count, 1);
  assert.strictEqual(run('a', 'g', 'aaa').count, 3);
  assert.strictEqual(R.sanitizeFlags('ggii mx'), 'gim');
  var bad = run('a', 'x', 'a');
  assert.strictEqual(bad.ok, false);
  assert.strictEqual(bad.error.code, 'flags');
});

test('run: an invalid pattern returns a syntax error instead of throwing', function () {
  var r = run('(', 'g', 'a');
  assert.strictEqual(r.ok, false);
  assert.strictEqual(r.error.code, 'syntax');
  assert.ok(r.error.ko.indexOf('정규식 문법 오류') === 0);
  assert.ok(r.error.en.indexOf('Regular expression syntax error') === 0);
});

test('run: an empty pattern is idle, not an error', function () {
  var r = run('', 'g', 'abc', 'x');
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.empty, true);
  assert.strictEqual(r.count, 0);
  assert.strictEqual(r.replaced, 'abc');
});

test('run: zero-length matches advance and never loop forever', function () {
  var r = run('a*', 'g', 'ba');
  assert.strictEqual(r.ok, true);
  assert.deepStrictEqual(r.matches.map(function (m) { return m.text; }), ['', 'a', '']);
  assert.deepStrictEqual(r.matches.map(function (m) { return m.index; }), [0, 1, 2]);
});

test('run: at most 2,000 matches are kept and "more" says so', function () {
  var r = run('a', 'g', 'a'.repeat(2500));
  assert.strictEqual(r.count, R.MAX_MATCHES);
  assert.strictEqual(r.count, 2000);
  assert.strictEqual(r.more, true);
});

// ---- ReDoS guard and size limits ------------------------------------------
test('detectRedos spots nested unbounded repetition and leaves normal patterns alone', function () {
  ['(a+)+$', '(a*)*', '(\\w+\\s?)+', '(a+){2,}', '([a-z]+)*'].forEach(function (p) {
    assert.strictEqual(R.detectRedos(p), true, 'should flag ' + p);
  });
  ['[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}', '\\d{1,3}(?:,\\d{3})+', '(?:ab)+',
   '(a|b)+', '<([a-zA-Z][a-zA-Z0-9]*)\\b[^>]*>', '01[016789]-?\\d{3,4}-?\\d{4}'].forEach(function (p) {
    assert.strictEqual(R.detectRedos(p), false, 'should not flag ' + p);
  });
});

test('run: a risky pattern warns on short input and is blocked on long input', function () {
  var short = run('(a+)+$', 'g', 'aaa', '');
  assert.strictEqual(short.ok, true);
  assert.strictEqual(short.blocked, false);
  assert.strictEqual(short.count, 1);
  assert.strictEqual(short.warnings[0].code, 'redos');

  var long = run('(a+)+$', 'g', 'a'.repeat(R.REDOS_SAFE_TEXT + 1), '');
  assert.strictEqual(long.ok, true);
  assert.strictEqual(long.blocked, true);
  assert.strictEqual(long.reason, 'redos');
  assert.strictEqual(long.count, 0);
  assert.deepStrictEqual(long.matches, []);
  assert.strictEqual(long.replaced, null);
  assert.strictEqual(long.warnings[0].code, 'redos');

  // A safe pattern with the same long input still runs.
  var safe = run('a+', 'g', 'a'.repeat(5000), 'X');
  assert.strictEqual(safe.blocked, false);
  assert.strictEqual(safe.count, 1);
  assert.strictEqual(safe.replaced, 'X');
});

test('run: input over 100,000 characters is cut and reported', function () {
  var r = run('a', 'g', 'a'.repeat(R.MAX_TEXT + 50));
  assert.strictEqual(r.truncated, true);
  assert.ok(r.warnings.some(function (w) { return w.code === 'truncated'; }));
  assert.strictEqual(r.more, true);
  assert.strictEqual(r.count, R.MAX_MATCHES);
});

// ---- presets ---------------------------------------------------------------
test('every preset compiles, matches its own sample and has no ReDoS warning', function () {
  assert.strictEqual(R.presets.length, 8);
  var ids = {};
  var want = ['email', 'phone', 'url', 'date', 'korean', 'comma', 'html', 'hashtag'];
  R.presets.forEach(function (p) {
    assert.ok(want.indexOf(p.id) >= 0, 'unexpected preset ' + p.id);
    assert.ok(!ids[p.id], 'duplicate preset ' + p.id);
    ids[p.id] = true;
    assert.ok(p.ko && p.en && p.sample && p.sampleEn, 'preset needs ko/en/sample/sampleEn: ' + p.id);
    var r = run(p.pattern, p.flags, p.sample, '');
    var rEn = run(p.pattern, p.flags, p.sampleEn, '');
    assert.ok(rEn.ok && rEn.count >= 1, 'preset matches nothing in its English sample: ' + p.id);
    assert.strictEqual(r.ok, true, 'preset does not compile: ' + p.id);
    assert.ok(r.count >= 1, 'preset matches nothing in its sample: ' + p.id);
    assert.ok(!r.warnings.some(function (w) { return w.code === 'redos'; }), 'preset flagged as risky: ' + p.id);
  });
  want.forEach(function (id) { assert.ok(ids[id], 'missing preset ' + id); });
});
