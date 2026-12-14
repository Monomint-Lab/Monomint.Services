/* node --test apps/13-card-video-maker/tests/ — engine rules without a browser.
   A fake 2D context measures text at 0.6em per character and records calls. */
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const CV = require(path.join(__dirname, '..', 'engine.js'));

global.window = {};
require(path.join(__dirname, '..', 'i18n.js'));
const DICT = global.window.MM_I18N;

function fakeCtx() {
  const calls = [];
  let size = 16;
  const ctx = {
    calls,
    set font(v) { const m = /(\d+)px/.exec(v); size = m ? Number(m[1]) : 16; calls.push(['font', v]); },
    get font() { return size + 'px'; },
    fillStyle: '', globalAlpha: 1, textAlign: 'left', textBaseline: 'top',
    measureText(s) { return { width: Array.from(s).length * size * 0.6 }; },
    fillText(s, x, y) { calls.push(['text', s, x, y]); },
    fillRect(x, y, w, h) { calls.push(['rect', x, y, w, h]); },
    save() { calls.push(['save']); }, restore() { calls.push(['restore']); },
    translate(x, y) { calls.push(['translate', x, y]); }, scale(x, y) { calls.push(['scale', x, y]); }
  };
  return ctx;
}
function examples(l) {
  const d = DICT[l];
  return [1, 2, 3, 4, 5].map((i) => ({ t: d['ex.' + i + '.t'], b: d['ex.' + i + '.b'] }));
}

test('example cards are valid in both languages (5 cards, each ≤ 80 chars)', () => {
  for (const l of ['ko', 'en']) {
    const cards = examples(l);
    assert.strictEqual(cards.length, 5);
    const v = CV.validate(cards);
    assert.ok(v.ok, l + ' ' + JSON.stringify(v.errors));
    for (const c of cards) assert.ok(CV.cardChars(c) <= 80, l + ': ' + c.t);
  }
});

test('KO and EN dictionaries carry the same keys', () => {
  assert.deepStrictEqual(Object.keys(DICT.ko).sort(), Object.keys(DICT.en).sort());
});

test('validate blocks an empty card, 81 characters, fewer than 3 and more than 7', () => {
  const ok = examples('ko');
  const empty = ok.map((c) => ({ ...c }));
  empty[1] = { t: '  ', b: '' };
  assert.deepStrictEqual(CV.validate(empty).errors, [{ code: 'empty', index: 1 }]);

  const long = ok.map((c) => ({ ...c }));
  long[2] = { t: '가'.repeat(41), b: '나'.repeat(40) };
  assert.deepStrictEqual(CV.validate(long).errors, [{ code: 'long', index: 2 }]);
  long[2] = { t: '가'.repeat(40), b: '나'.repeat(40) };
  assert.ok(CV.validate(long).ok, 'exactly 80 is allowed');

  assert.strictEqual(CV.validate(ok.slice(0, 2)).errors[0].code, 'few');
  const many = ok.concat(ok).slice(0, 8);
  assert.strictEqual(CV.validate(many).errors[0].code, 'many');
});

test('clampField keeps a card within 80 characters (emoji count as one)', () => {
  assert.strictEqual(CV.clampField('가'.repeat(81), 0).length, 80);
  assert.strictEqual(Array.from(CV.clampField('😀'.repeat(50), 40)).length, 40);
  assert.strictEqual(CV.clampField('abc', 80), '');
  assert.strictEqual(CV.clampField('abc', 10), 'abc');
});

test('timeline: card index, local time and transition progress', () => {
  assert.strictEqual(CV.total(5, 3), 15);
  assert.deepStrictEqual(CV.frameAt(0, 5, 3).index, 0);
  assert.strictEqual(CV.frameAt(3.0, 5, 3).index, 1);
  assert.strictEqual(CV.frameAt(14.99, 5, 3).index, 4);
  assert.strictEqual(CV.frameAt(99, 5, 3).index, 4);
  assert.strictEqual(CV.frameAt(-1, 5, 3).index, 0);
  assert.ok(CV.frameAt(3.2, 5, 3).p < 1);
  assert.strictEqual(CV.frameAt(3 + CV.TRANS, 5, 3).p, 1);
  for (const sec of CV.SECONDS) {
    for (let i = 0; i < 5; i++) {
      const f = CV.frameAt(CV.restTime(i, sec), 5, sec);
      assert.strictEqual(f.index, i);
      assert.strictEqual(f.p, 1, 'card is at rest at restTime');
    }
  }
});

test('wrap breaks lines inside the width, including one long word', () => {
  const ctx = fakeCtx();
  ctx.font = '700 10px x';
  const lines = CV.wrap(ctx, '하나 둘 셋 넷 다섯 여섯 일곱', 30); // 5 chars per line
  for (const l of lines) assert.ok(ctx.measureText(l).width <= 30, l);
  assert.strictEqual(lines.join(' ').replace(/\s/g, ''), '하나둘셋넷다섯여섯일곱');
  const long = CV.wrap(ctx, 'abcdefghijklmno', 30);
  assert.deepStrictEqual(long, ['abcde', 'fghij', 'klmno']);
  assert.deepStrictEqual(CV.wrap(ctx, '', 30), []);
});

test('drawFrame draws every shape × transition, text stays inside the frame', () => {
  const cards = examples('ko');
  for (const ratio of CV.RATIO_ORDER) {
    for (const transition of CV.TRANSITIONS) {
      const r = CV.RATIOS[ratio];
      const o = { w: r.w, h: r.h, cards, theme: 'mint', transition, sec: 3, watermark: true };
      for (const t of [0.1, 3.2, 7.5, 14.9]) {
        const ctx = fakeCtx();
        const f = CV.drawFrame(ctx, o, t);
        const texts = ctx.calls.filter((c) => c[0] === 'text');
        assert.ok(texts.length >= 3, ratio + ' ' + transition + ' draws text');
        assert.ok(texts.some((c) => c[1] === 'monomint'), 'watermark on');
        assert.ok(texts.some((c) => c[1] === String(f.index + 1).padStart(2, '0') + ' / 05'), 'counter');
        const bg = ctx.calls.find((c) => c[0] === 'rect');
        assert.deepStrictEqual(bg.slice(1), [0, 0, r.w, r.h]);
        for (const c of texts) assert.ok(c[3] >= 0 && c[3] < r.h, 'y inside ' + ratio);
      }
    }
  }
});

test('watermark off draws no watermark; themes all resolve', () => {
  const r = CV.RATIOS['9:16'];
  for (const theme of CV.THEME_ORDER) {
    const ctx = fakeCtx();
    CV.drawFrame(ctx, { w: r.w, h: r.h, cards: examples('en'), theme, transition: 'fade', sec: 2, watermark: false }, 1);
    assert.ok(!ctx.calls.some((c) => c[0] === 'text' && c[1] === 'monomint'));
  }
});

test('a long title shrinks to at most four lines', () => {
  const ctx = fakeCtx();
  const L = CV.layout(ctx, { t: '가'.repeat(80), b: '' }, 1080, 1080);
  assert.ok(L.tl.length <= 4, 'title lines ' + L.tl.length);
  assert.ok(L.top + L.tl.length * L.tlh <= 1080, 'fits the square frame');
});

test('mime pick prefers MP4, falls back to WebM, and names the file', () => {
  assert.strictEqual(CV.pickMime((m) => /webm/.test(m)), 'video/webm;codecs=vp9');
  assert.strictEqual(CV.pickMime((m) => m === 'video/mp4'), 'video/mp4');
  assert.strictEqual(CV.pickMime(() => false), '');
  assert.strictEqual(CV.extFor('video/mp4;codecs=avc1'), 'mp4');
  assert.strictEqual(CV.extFor('video/webm'), 'webm');
  assert.strictEqual(CV.fileName('mp4', new Date(2026, 11, 14)), 'monomint-card-video-20261214.mp4');
});
