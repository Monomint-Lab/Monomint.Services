/* NO.12 Before It's Too Late — engine tests. Run: node --test apps/12-before-too-late/tests/
   Node's built-in runner only; nothing to install. */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

globalThis.window = globalThis;
require('../questions.js');
const B = require('../engine.js');
const D = globalThis.BeforeData;

test('question bank: 60 questions, 6 themes x 10, bilingual, unique ids', () => {
  assert.equal(D.QUESTIONS.length, 60);
  const ids = new Set();
  for (const th of D.THEMES) {
    assert.equal(D.QUESTIONS.filter(q => q.theme === th).length, 10, th);
  }
  for (const q of D.QUESTIONS) {
    assert.ok(!ids.has(q.id), 'duplicate ' + q.id);
    ids.add(q.id);
    for (const k of ['ko', 'en']) {
      assert.ok(q[k] && q.why[k] && q.follow[k], q.id + ' ' + k);
    }
    assert.ok(!/[가-힣]/.test(q.en + q.why.en + q.follow.en), q.id + ' EN has Hangul');
    assert.match(q.id, /^[a-z]+-\d\d$/);
  }
});

test('quota rows sum to 12 and 5 for every relation and age', () => {
  for (const rel of D.RELATIONS) {
    for (const age of D.AGES) {
      for (const size of [5, 12]) {
        const qt = B.quota(rel, age, size);
        assert.equal(Object.values(qt).reduce((a, b) => a + b, 0), size, rel + age + size);
      }
    }
  }
});

test('every set: right size, no duplicates, sensitive capped and last, fits the relation', () => {
  for (const rel of D.RELATIONS) {
    for (const age of D.AGES) {
      for (const size of [5, 12]) {
        for (let seed = 0; seed < 25; seed++) {
          const ids = B.buildSet({ rel, age, size, seed });
          assert.equal(ids.length, size, [rel, age, size, seed].join());
          assert.equal(new Set(ids).size, size);
          const deep = ids.map(id => B.get(id).sensitive);
          assert.ok(B.countSensitive(ids) <= (size === 5 ? 1 : 2));
          const firstDeep = deep.indexOf(true);
          if (firstDeep >= 0) assert.ok(deep.slice(firstDeep).every(Boolean), 'sensitive not last');
          for (const id of ids) {
            const q = B.get(id);
            assert.ok(!q.only || q.only.includes(rel), id + ' does not fit ' + rel);
          }
        }
      }
    }
  }
});

test('the same setup and seed give the same set; another seed changes it', () => {
  const a = B.buildSet({ rel: 'mother', age: '70', size: 12, seed: 0 });
  const b = B.buildSet({ rel: 'mother', age: '70', size: 12, seed: 0 });
  const c = B.buildSet({ rel: 'mother', age: '70', size: 12, seed: 1 });
  assert.deepEqual(a, b);
  assert.notDeepEqual(a, c);
  const qt = B.quota('mother', '70', 12);
  for (const th of D.THEMES) assert.equal(a.filter(id => B.get(id).theme === th).length, qt[th]);
});

test('grandparents lean to childhood and legacy, 80+ shifts work to legacy', () => {
  const g = B.quota('grandmother', '70', 12);
  assert.equal(g.childhood, 3); assert.equal(g.legacy, 3);
  const old = B.quota('grandfather', '80', 12);
  assert.equal(old.work, 0); assert.equal(old.legacy, 4);
});

test('family-only questions never reach an in-law or a mentor', () => {
  for (const rel of ['in-law', 'mentor']) {
    for (let seed = 0; seed < 60; seed++) {
      const ids = B.buildSet({ rel, age: '60', size: 12, seed });
      assert.ok(!ids.includes('me-02') && !ids.includes('me-08'));
    }
  }
});

test('follow-up: only a written answer under 40 characters, only once', () => {
  assert.equal(B.needsFollow('', false), false);
  assert.equal(B.needsFollow('   ', false), false);
  assert.equal(B.needsFollow('부산 바닷가 집', false), true);
  assert.equal(B.needsFollow('가'.repeat(39), false), true);
  assert.equal(B.needsFollow('가'.repeat(40), false), false);
  assert.equal(B.needsFollow('short', true), false);
});

test('break after 5 and 10 of 12, never after the last', () => {
  const at = [];
  for (let s = 0; s < 12; s++) if (B.breakAfter(s, 12)) at.push(s + 1);
  assert.deepEqual(at, [5, 10]);
  assert.equal(B.breakAfter(4, 5), false);
});

test('share pack round-trips and rejects junk', () => {
  const ids = B.buildSet({ rel: 'father', age: '60', size: 12, seed: 3 });
  const enc = B.encodePack('father', ids);
  const dec = B.decodePack('#' + enc);
  assert.equal(dec.rel, 'father');
  assert.deepEqual(dec.ids, ids);
  assert.equal(B.decodePack('#p=father.child-99'), null);
  assert.equal(B.decodePack('#p=boss.child-01'), null);
  assert.equal(B.decodePack('#p=father.child-01.child-01'), null);
  assert.equal(B.decodePack('#a=0.1.2'), null);
});

test('file name: label_date_id.ext', () => {
  assert.equal(B.fileName('엄마', new Date(2026, 11, 13), 'child-03', 'webm'), '엄마_2026-12-13_child-03.webm');
  assert.equal(B.fileName('Grand mother', new Date(2026, 0, 2), 'leg-01', 'm4a'), 'Grand-mother_2026-01-02_leg-01.m4a');
});

test('.ics: next Sunday 19:00, weekly x4, CRLF, folded', () => {
  const sat = new Date(2026, 11, 12, 10, 0);   // Saturday
  const s = B.nextSunday(sat);
  assert.equal(s.getDay(), 0); assert.equal(s.getDate(), 13); assert.equal(s.getHours(), 19);
  const sunLate = new Date(2026, 11, 13, 20, 0);  // Sunday after 19:00 -> a week later
  assert.equal(B.nextSunday(sunLate).getDate(), 20);
  const sunEarly = new Date(2026, 11, 13, 9, 0);  // Sunday morning -> tonight
  assert.equal(B.nextSunday(sunEarly).getDate(), 13);
  const txt = B.ics({ now: sat, title: '부모님 인터뷰 — 3문항 더', desc: '질문, 세 개만 더', url: 'https://example.org/#p=mother.child-01' });
  assert.match(txt, /^BEGIN:VCALENDAR\r\n/);
  assert.match(txt, /\r\nDTSTART:20261213T190000\r\n/);
  assert.match(txt, /\r\nRRULE:FREQ=WEEKLY;COUNT=4\r\n/);
  assert.match(txt, /질문\\, 세 개만 더/);
  for (const line of txt.split('\r\n')) assert.ok(Buffer.byteLength(line, 'utf8') <= 75, 'line too long: ' + line);
  assert.ok(!/[^\r]\n/.test(txt), 'bare LF');
});
