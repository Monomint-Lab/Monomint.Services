/* node --test apps/11-life-leak-quiz/tests/leak.test.js
   NO.11 누수 유형 30초 테스트 — 채점 엔진(LeakData) 단위 테스트.
   index.html 안의 순수 데이터·채점 모듈 LeakData를 그대로 읽어 실행합니다(앱 코드 수정 0).
   고정값은 tools/qa.py의 회귀값과 같습니다:
     답 0·1·0·0·2 → commute·sign·sign·salary·sign → sign(사인부터 하는 호구),
     6/10점(60%), 2.5시간 → 27만 원. */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const APP_DIR = path.join(__dirname, '..');
const HTML = fs.readFileSync(path.join(APP_DIR, 'index.html'), 'utf8');

function loadLeakData() {
  const m = /var LeakData = \(function \(\) \{[\s\S]*?\n\}\)\(\);/.exec(HTML);
  assert.ok(m, 'LeakData engine block not found in apps/11-life-leak-quiz/index.html');
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(m[0] + '\nthis.LeakData = LeakData;', ctx);
  return ctx.LeakData;
}
const L = loadLeakData();
const TYPES = Object.keys(L.TYPES).sort();

test('six leak types, ordered 1..6 with distinct marks and known hours', () => {
  assert.deepEqual(TYPES, ['clockout', 'commute', 'meeting', 'salary', 'sign', 'tool']);
  assert.deepEqual(TYPES.map((t) => L.TYPES[t].order).sort((a, b) => a - b), [1, 2, 3, 4, 5, 6]);
  assert.equal(new Set(TYPES.map((t) => L.TYPES[t].mark)).size, 6, 'unique marks');
  assert.deepEqual(
    Object.fromEntries(TYPES.map((t) => [t, L.TYPES[t].h])),
    { meeting: 5.5, sign: 2.5, salary: 3, tool: 3.5, clockout: 4, commute: 15 }
  );
  assert.equal(L.RATE, 25000);
  for (const t of TYPES) assert.match(L.TYPES[t].code, /^LEAK-0[1-6] · [A-Z -]+$/);
});

test('five questions x four options, every option names a real type', () => {
  assert.equal(L.QUESTIONS.length, 5);
  assert.deepEqual(Array.from(L.QUESTIONS, (q) => q.id), ['q1', 'q2', 'q3', 'q4', 'q5']);
  for (const q of L.QUESTIONS) {
    assert.equal(q.picks.length, 4, q.id);
    for (const p of q.picks) assert.ok(TYPES.includes(p), q.id + ' unknown pick ' + p);
  }
  /* every type is offered by at least two questions */
  for (const t of TYPES) {
    const offers = L.QUESTIONS.filter((q) => q.picks.includes(t)).length;
    assert.ok(offers >= 2, t + ' offered only ' + offers + ' times');
  }
});

test('regression: answers 0·1·0·0·2 → sign, 6 of 10 points, 2.5 h → 27만 원', () => {
  const r = L.score([0, 1, 0, 0, 2]);
  assert.equal(r.type, 'sign');
  assert.deepEqual({ ...r.scores }, { meeting: 0, sign: 6, salary: 2, tool: 0, clockout: 0, commute: 2 });
  assert.equal(r.first.sign, 1);
  assert.equal(r.scores[r.type], 6);
  assert.equal(L.TYPES[r.type].h, 2.5);
  assert.equal(L.money(L.TYPES[r.type].h), 270000);
});

test('same five answers always give the same type (deterministic)', () => {
  const a = L.score([3, 2, 0, 2, 1]);
  const b = L.score([3, 2, 0, 2, 1]);
  assert.equal(a.type, b.type);
  assert.deepEqual({ ...a.scores }, { ...b.scores });
  assert.deepEqual({ ...a.first }, { ...b.first });
});

test('all 1024 answer sheets: every type is reachable and the winner is always a tied-best type', () => {
  const seen = {};
  for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) for (let c = 0; c < 4; c++)
    for (let d = 0; d < 4; d++) for (let e = 0; e < 4; e++) {
      const r = L.score([a, b, c, d, e]);
      assert.ok(TYPES.includes(r.type), 'unknown result ' + r.type);
      const top = Math.max(...Object.values(r.scores));
      assert.equal(r.scores[r.type], top, 'winner must hold the top score');
      assert.ok(top >= 2, 'five valid answers always score something');
      /* the tie-break picks the tied type answered first */
      const tied = TYPES.filter((t) => r.scores[t] === top);
      const firstTied = tied.slice().sort((x, y) => r.first[x] - r.first[y])[0];
      assert.equal(r.type, firstTied, JSON.stringify([a, b, c, d, e]));
      seen[r.type] = (seen[r.type] || 0) + 1;
    }
  assert.deepEqual(Object.keys(seen).sort(), TYPES, 'every type can win');
  assert.equal(Object.values(seen).reduce((x, y) => x + y, 0), 1024);
});

test('tie-break examples and empty/invalid answers do not crash', () => {
  /* 0·0·0·0·0 → commute·meeting·sign·salary·tool all 2; commute was picked first (q1) */
  assert.equal(L.score([0, 0, 0, 0, 0]).type, 'commute');
  /* 1·1·1·1·1 → meeting·sign·tool·commute·clockout all 2; meeting was picked first (q1) */
  assert.equal(L.score([1, 1, 1, 1, 1]).type, 'meeting');
  for (const bad of [[], [9, 9, 9, 9, 9], [0], [-1, 0, 0, 0, 0]]) {
    const r = L.score(bad);
    assert.ok(TYPES.includes(r.type), JSON.stringify(bad));
  }
  assert.equal(L.score([]).type, 'meeting', 'no answers → first declared type');
  assert.equal(L.score([9, 9, 9, 9, 9]).type, 'meeting', 'all picks invalid → zero scores');
  assert.equal(Math.max(...Object.values(L.score([9, 9, 9, 9, 9]).scores)), 0);
  assert.equal(L.score([0]).type, 'commute', 'a partial sheet scores only its valid picks');
});

test('money(): hours a week → yearly lost pay at 25,000원/h (4.345 weeks), rounded to 만 원', () => {
  assert.equal(L.money(0), 0);
  assert.equal(L.money(2.5), 270000);
  assert.equal(L.money(5.5), 600000);
  assert.equal(L.money(15), 1630000);
  for (const t of TYPES) {
    const h = L.TYPES[t].h;
    const want = Math.round(h * 4.345 * L.RATE / 10000) * 10000;
    assert.equal(L.money(h), want, t);
    assert.equal(want % 10000, 0);
  }
});

test('tool picks: three per type, all known, local links resolve to real pages', () => {
  assert.deepEqual(Object.keys(L.PICKS).sort(), TYPES);
  for (const t of TYPES) {
    assert.equal(L.PICKS[t].length, 3, t + ' needs three tools');
    assert.equal(new Set(L.PICKS[t]).size, 3, t + ' tools must differ');
    for (const id of L.PICKS[t]) assert.ok(L.TOOLS[id], t + ' → unknown tool ' + id);
  }
  for (const id of Object.keys(L.TOOLS)) {
    const href = L.TOOLS[id].href;
    if (L.TOOLS[id].ext) {
      assert.match(href, /^https:\/\/monomint-lab\.github\.io\//, id);
      continue;
    }
    const target = path.resolve(APP_DIR, href);
    assert.ok(fs.existsSync(target), id + ' → missing ' + href);
    const page = fs.statSync(target).isDirectory() ? path.join(target, 'index.html') : target;
    assert.ok(fs.existsSync(page), id + ' → no index.html at ' + page);
  }
  /* qa.py expects these exact three links for the sign result */
  assert.deepEqual(Array.from(L.PICKS.sign, (id) => L.TOOLS[id].href), [
    'https://monomint-lab.github.io/Monomint.ReviewReply/',
    '../../apps/10-severance-leave/',
    '../../apps/05-prompt-builder/'
  ]);
});
