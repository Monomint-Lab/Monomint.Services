/* node apps/14-demo-recorder/tests/engine.test.js — layout, zoom and naming
   rules without a browser. A fake 2D context records the calls. */
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const DR = require(path.join(__dirname, '..', 'engine.js'));

function fakeCtx() {
  const calls = [];
  let size = 16;
  return {
    calls,
    set font(v) { const m = /(\d+)px/.exec(v); size = m ? Number(m[1]) : 16; },
    get font() { return size + 'px'; },
    fillStyle: '', globalAlpha: 1, textAlign: 'left', textBaseline: 'top',
    measureText(s) { return { width: Array.from(s).length * size * 0.6 }; },
    fillText(s, x, y) { calls.push(['text', s, x, y]); },
    fillRect(x, y, w, h) { calls.push(['rect', x, y, w, h]); },
    drawImage(...a) { calls.push(['img', ...a.slice(1)]); },
    createLinearGradient() { calls.push(['grad']); return { addColorStop() {} }; },
    beginPath() {}, moveTo() {}, lineTo() {}, arcTo() {}, closePath() {},
    clip() { calls.push(['clip']); },
    save() {}, restore() {}
  };
}
const base = (over) => Object.assign({ w: 1920, h: 1080, bg: 'ink', pad: 32, round: true,
  caption: '', capPos: 'bottom', zooms: [], watermark: true }, over || {});

test('three shapes at their own sizes, three backgrounds', () => {
  assert.deepStrictEqual(DR.RATIO_ORDER, ['16:9', '9:16', '1:1']);
  assert.deepStrictEqual(DR.RATIOS['16:9'], { w: 1920, h: 1080 });
  assert.deepStrictEqual(DR.RATIOS['9:16'], { w: 1080, h: 1920 });
  assert.deepStrictEqual(DR.RATIOS['1:1'], { w: 1080, h: 1080 });
  assert.deepStrictEqual(DR.BG_ORDER, ['ink', 'mint', 'dusk']);
});

test('padding snaps to 8 px steps between 0 and 64', () => {
  assert.strictEqual(DR.snapPad(0), 0);
  assert.strictEqual(DR.snapPad(30), 32);
  assert.strictEqual(DR.snapPad(99), 64);
  assert.strictEqual(DR.snapPad(-5), 0);
  assert.strictEqual(DR.snapPad('x'), 32);
});

test('a 16:9 recording fills a 16:9 frame inside the padding, centred', () => {
  const L = DR.layout(base(), 1920, 1080);
  assert.ok(Math.abs(L.y - 32) < 1e-6 || Math.abs(L.x - 32) < 1e-6);
  assert.ok(L.x >= 32 - 1e-6 && L.y >= 32 - 1e-6);
  assert.ok(Math.abs(L.w / L.h - 16 / 9) < 1e-6);
  assert.ok(Math.abs((L.x + L.w / 2) - 960) < 1e-6 && Math.abs((L.y + L.h / 2) - 540) < 1e-6);
  const z = DR.layout(base({ pad: 0, round: false }), 1920, 1080);
  assert.deepStrictEqual([z.x, z.y, z.w, z.h, z.radius], [0, 0, 1920, 1080, 0]);
});

test('a 16:9 recording in a 9:16 video keeps its shape and leaves room for a caption', () => {
  const o = base({ w: 1080, h: 1920, caption: '설치 없이 화면 녹화', capPos: 'top' });
  const L = DR.layout(o, 1920, 1080);
  assert.ok(Math.abs(L.w / L.h - 16 / 9) < 1e-6);
  assert.ok(L.x >= 32 - 1e-6 && L.x + L.w <= 1080 - 32 + 1e-6);
  assert.ok(L.cap && L.capY < L.y, 'caption sits above the recording');
  const B = DR.layout(Object.assign(o, { capPos: 'bottom' }), 1920, 1080);
  assert.ok(B.capY > B.y + B.h, 'caption sits below the recording');
  const N = DR.layout(Object.assign(o, { capPos: 'none' }), 1920, 1080);
  assert.strictEqual(N.cap, false);
  const E = DR.layout(Object.assign(o, { capPos: 'top', caption: '   ' }), 1920, 1080);
  assert.strictEqual(E.cap, false, 'an empty caption takes no room');
});

test('caption keeps 40 characters on one line of text', () => {
  assert.strictEqual(DR.chars(DR.clampCaption('가'.repeat(50))), 40);
  assert.strictEqual(DR.clampCaption('a\nb'), 'a b');
});

test('a new zoom starts at the playhead, lasts 2 s and refuses overlaps', () => {
  const a = DR.proposeZoom([], 3, 10);
  assert.deepStrictEqual(a.zoom, { start: 3, end: 5, point: 'c', scale: 2 });
  assert.strictEqual(DR.proposeZoom([a.zoom], 4, 10).error, 'overlap');
  assert.strictEqual(DR.proposeZoom([a.zoom], 2, 10).error, 'overlap');
  assert.ok(DR.proposeZoom([a.zoom], 5, 10).zoom, 'touching ends are fine');
  const end = DR.proposeZoom([], 9.6, 10);
  assert.deepStrictEqual([end.zoom.start, end.zoom.end], [9, 10]);
  assert.strictEqual(DR.proposeZoom([], 0, 0.5).error, 'short');
  const five = [0, 2, 4, 6, 8].map((s) => ({ start: s, end: s + 1, point: 'c', scale: 2 }));
  assert.strictEqual(DR.proposeZoom(five, 9, 20).error, 'many');
});

test('validateZooms names overlaps, short and out-of-range stretches', () => {
  const v = DR.validateZooms([
    { start: 0, end: 2, point: 'c', scale: 2 },
    { start: 1, end: 3, point: 'c', scale: 2 },
    { start: 4, end: 4.5, point: 'c', scale: 2 },
    { start: 8, end: 12, point: 'c', scale: 2 }
  ], 10);
  const codes = v.errors.map((e) => e.code + ':' + e.index).sort();
  assert.deepStrictEqual(codes, ['overlap:1', 'range:3', 'short:2']);
  assert.ok(DR.validateZooms([{ start: 0, end: 2, point: 'c', scale: 2 }], 10).ok);
});

test('the camera eases in, holds the point and eases out', () => {
  const z = [{ start: 2, end: 4, point: 'br', scale: 2 }];
  assert.deepStrictEqual(DR.zoomAt(z, 1), { scale: 1, cx: 0.5, cy: 0.5 });
  assert.strictEqual(DR.zoomAt(z, 2).scale, 1);
  const mid = DR.zoomAt(z, 3);
  assert.strictEqual(mid.scale, 2);
  assert.ok(Math.abs(mid.cx - 0.8) < 1e-9 && Math.abs(mid.cy - 0.8) < 1e-9);
  const ramp = DR.zoomAt(z, 2.2).scale;
  assert.ok(ramp > 1 && ramp < 2);
  assert.strictEqual(DR.zoomAt(z, 4).scale, 1);
});

test('the zoomed part never leaves the recording', () => {
  const r = DR.sourceRect(1920, 1080, { scale: 2, cx: 0.8, cy: 0.8 });
  assert.deepStrictEqual(r, { sx: 960, sy: 540, sw: 960, sh: 540 });
  const c = DR.sourceRect(1920, 1080, { scale: 1.5, cx: 0.5, cy: 0.5 });
  assert.ok(Math.abs(c.sx - 320) < 1e-6 && Math.abs(c.sw - 1280) < 1e-6);
  const f = DR.sourceRect(1920, 1080, { scale: 1, cx: 0.5, cy: 0.5 });
  assert.deepStrictEqual(f, { sx: 0, sy: 0, sw: 1920, sh: 1080 });
});

test('drawFrame paints background, clipped recording, caption and watermark', () => {
  const ctx = fakeCtx();
  const src = {};
  DR.drawFrame(ctx, base({ bg: 'mint', caption: '설치 없이 링크 하나로', zooms: [{ start: 0, end: 2, point: 'c', scale: 2 }] }), src, 1, 1920, 1080);
  assert.ok(ctx.calls.some((c) => c[0] === 'grad'), 'gradient background');
  assert.ok(ctx.calls.some((c) => c[0] === 'clip'), 'rounded corners clip');
  const img = ctx.calls.find((c) => c[0] === 'img');
  assert.ok(img && Math.abs(img[3] - 960) < 1e-6, 'zoomed source width at 2x');
  const texts = ctx.calls.filter((c) => c[0] === 'text').map((c) => c[1]);
  assert.ok(texts.includes('설치 없이 링크 하나로'));
  assert.ok(texts.includes('monomint'));
  const plain = fakeCtx();
  DR.drawFrame(plain, base({ round: false, watermark: false }), null, 0, 0, 0);
  assert.ok(!plain.calls.some((c) => c[0] === 'clip' || c[0] === 'img' || c[0] === 'text' || c[0] === 'grad'));
});

test('file type and name', () => {
  assert.strictEqual(DR.pickMime((m) => m.startsWith('video/webm')), 'video/webm;codecs=vp9');
  assert.strictEqual(DR.pickMime((m) => m === 'video/mp4'), 'video/mp4');
  assert.strictEqual(DR.pickMime(() => false), '');
  assert.strictEqual(DR.extFor('video/mp4;codecs=avc1'), 'mp4');
  assert.strictEqual(DR.extFor('video/webm'), 'webm');
  assert.strictEqual(DR.fileName('webm', new Date(2026, 11, 14)), 'monomint-demo-20261214.webm');
  assert.strictEqual(DR.fmtTime(65.44), '1:05.4');
  assert.strictEqual(DR.fmtTime(0), '0:00.0');
  assert.strictEqual(DR.fmtTime(9.96), '0:10.0');
});
