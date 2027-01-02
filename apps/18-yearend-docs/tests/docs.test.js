/* node apps/18-yearend-docs/tests/docs.test.js
   Rules of the 연말정산 서류 챙김이 (2026년 귀속). The age/grade line
   follows 국세청: 2026-12-31 현재 9세 미만 또는 초등 2학년 이하, 예체능
   학원·체육시설만, 2026-01-01 이후 지출분. 취학 전 아동은 월 단위·주 1회
   이상 교과 학원도 가능, 문화센터·복지관·국외 학원은 제외. */
'use strict';
var assert = require('assert');
var D = require('../docs.js');
var n = 0;
function t(name, fn) { fn(); n++; console.log('ok', n, name); }
function st(stage, kind) { return D.academyVerdict(stage, kind).status; }

t('9세·2학년 경계: 1·2학년은 나이와 상관없이, 3학년 이상은 만 9세 미만일 때만', function () {
  assert.strictEqual(st('elem12', 'arts'), 'yes');
  assert.strictEqual(st('elem3u9', 'arts'), 'yes');
  assert.strictEqual(st('elem3plus', 'arts'), 'no');
  assert.strictEqual(D.academyVerdict('elem12', 'arts').code, 'el_arts');
  assert.strictEqual(D.academyVerdict('elem3u9', 'arts').code, 'el_arts_age');
  assert.ok(/만 9세 미만/.test(D.VERDICT_TEXT.el_arts_age) && /2026년 12월 31일/.test(D.VERDICT_TEXT.el_arts_age));
  assert.ok(/2026년 1월 1일 이후/.test(D.VERDICT_TEXT.el_arts));
  assert.ok(/만 9세 이상/.test(D.VERDICT_TEXT.el_old));
});

t('교과 학원: 초등학생은 대상 아님, 취학 전 아동은 대상이 될 수 있음', function () {
  ['elem12', 'elem3u9', 'elem3plus', 'secondary'].forEach(function (s) { assert.strictEqual(st(s, 'subject'), 'no', s); });
  assert.strictEqual(st('preschool', 'subject'), 'yes');
  assert.ok(/주 1회 이상/.test(D.VERDICT_TEXT.pre_subject));
  assert.ok(/예체능 학원·체육시설만/.test(D.VERDICT_TEXT.el_subject));
});

t('취학 전 아동: 예체능·교과는 대상, 문화센터·국외 학원은 제외', function () {
  assert.strictEqual(st('preschool', 'arts'), 'yes');
  assert.strictEqual(st('preschool', 'subject'), 'yes');
  assert.strictEqual(st('preschool', 'culture'), 'no');
  assert.strictEqual(st('preschool', 'abroad'), 'no');
  var r = D.check({ stage: 'preschool', academies: ['arts', 'culture'] });
  assert.deepStrictEqual(r.docs.map(function (d) { return d.id; }), ['academy']);
  assert.strictEqual(r.docs[0].paper, '교육비 납입증명서');
});

t('애매한 경우(초등 문화센터 강좌)는 국세청 확인, 국외 학원은 늘 제외', function () {
  assert.strictEqual(st('elem12', 'culture'), 'check');
  assert.strictEqual(st('elem3u9', 'culture'), 'check');
  D.STAGES.forEach(function (s) { if (s.id !== 'none') assert.strictEqual(st(s.id, 'abroad'), 'no', s.id); });
  var r = D.check({ stage: 'elem12', academies: ['culture'] });
  assert.deepStrictEqual(r.docs.map(function (d) { return d.id; }), ['academy']);
});

t('대상이 아닌 학원만 고르면 학원 서류는 목록에 없음', function () {
  var r = D.check({ stage: 'elem3plus', academies: ['arts', 'subject'] });
  assert.strictEqual(r.verdicts.length, 2);
  assert.ok(r.verdicts.every(function (v) { return v.status === 'no'; }));
  assert.deepStrictEqual(r.docs, []);
  var s = D.check({ stage: 'secondary', academies: ['subject'] });
  assert.strictEqual(s.verdicts[0].code, 'sec');
  assert.deepStrictEqual(s.docs, []);
});

t('해당 없음·빈 입력·모르는 값은 결과 없음', function () {
  assert.ok(D.check({}).empty);
  assert.ok(D.check({ stage: 'none', academies: ['arts'] }).empty);
  assert.ok(D.check({ stage: 'nope', academies: ['arts'], situations: ['nope'] }).empty);
  assert.strictEqual(D.academyVerdict('none', 'arts'), null);
  assert.strictEqual(D.academyVerdict('elem12', 'nope'), null);
});

t('상황마다 서류 카드 1장, 발급처·서류·기한 3줄이 모두 있음, 순서 고정', function () {
  var all = D.SITUATIONS.map(function (s) { return s.id; });
  var r = D.check({ stage: 'elem12', academies: ['arts'], situations: all.slice().reverse() });
  assert.deepStrictEqual(r.docs.map(function (d) { return d.id; }), D.DOC_ORDER);
  r.docs.forEach(function (d) {
    assert.ok(d.title && d.where && d.paper && d.due, d.id);
    assert.ok(/회사/.test(d.due), d.id);
  });
  var again = D.check({ stage: 'elem12', academies: ['arts', 'arts'], situations: all });
  assert.deepStrictEqual(again.docs, r.docs);
  assert.strictEqual(again.verdicts.length, 1);
});

t('금액 계산을 하지 않음: 결과와 복사 글에 원 단위 금액이 없음(300만 원 한도 안내 1줄만)', function () {
  var r = D.check({ stage: 'preschool', academies: ['arts', 'subject', 'culture', 'abroad'], situations: D.SITUATIONS.map(function (s) { return s.id; }) });
  var text = D.listText(r) + '\n' + r.notes.join('\n') + JSON.stringify(r.verdicts);
  var money = text.match(/[0-9][0-9,]*\s*(?:만\s*)?원/g) || [];
  assert.deepStrictEqual(money, ['300만 원']);
  assert.ok(!/환급액|돌려받|예상 환급/.test(text));
});

t('고정 문구: 국세청 확인, 참고용, 중복 주의, 2027년 일정은 국세청 발표 날짜', function () {
  assert.ok(/국세청\(홈택스 또는 국번 없이 126\)/.test(D.CHECK_LINE));
  assert.ok(/참고용 안내/.test(D.DISCLAIMER));
  assert.ok(/2027년/.test(D.SCHEDULE) && /1월 15일\(금\)/.test(D.SCHEDULE) && /1월 19일\(화\)/.test(D.SCHEDULE) && /1월 20일\(수\)/.test(D.SCHEDULE));
  assert.ok(!/발표 전|예년 기준/.test(D.SCHEDULE));
  var txt = D.listText(D.check({ situations: ['glasses'] }));
  [D.CHECK_LINE, D.DISCLAIMER, D.DUP_LINE, D.SCHEDULE].forEach(function (l) { assert.ok(txt.indexOf(l) >= 0, l); });
  assert.ok(/1\. 안경·콘택트렌즈 구입비\n   발급처: 구입한 안경원\n   서류: /.test(txt));
});

t('개인정보를 받지 않음: 입력은 버튼 id뿐', function () {
  var keys = Object.keys(D.check({ stage: 'elem12' }));
  assert.deepStrictEqual(keys.sort(), ['docs', 'empty', 'notes', 'stage', 'verdicts']);
  D.STAGES.concat(D.ACADEMIES, D.SITUATIONS).forEach(function (x) { assert.ok(/^[a-z0-9]+$/.test(x.id), x.id); });
});

t('공식 안내 대조 반영: 기준일, 또는 조건, 자율 제출 표현, 월세 주소 요건, 전자기부금', function () {
  ['el_arts', 'el_arts_age'].forEach(function (c) {
    assert.ok(/2026년 12월 31일/.test(D.VERDICT_TEXT[c]), c);
    assert.ok(/주 1회 이상 과정이어야 하는지는 국세청에서 확인하세요/.test(D.VERDICT_TEXT[c]), c);
  });
  assert.ok(/나이와 상관없이/.test(D.VERDICT_TEXT.el_arts));
  assert.ok(/주소.*같아야/.test(D.DOCS.rent.more) && /무주택 세대의 세대주/.test(D.DOCS.rent.more));
  assert.ok(/정부24/.test(D.DOCS.rent.where) && /보관/.test(D.DOCS.rent.where));
  assert.ok(/전자기부금영수증.*간소화에 나와요/.test(D.DOCS.donation.more));
  assert.ok(/선글라스/.test(D.DOCS.glasses.more));
  D.DOC_ORDER.forEach(function (id) { assert.ok(!/안 떠요|안 나와요|조회되지 않아요/.test(D.DOCS[id].more || ''), id); });
  var txt = D.listText(D.check({ situations: ['rent'] }));
  assert.ok(/   참고: .*주소/.test(txt));
});

console.log('all', n, 'passed');
