/* node --test apps/photo-shrink/tests/   (설치 없음) */
'use strict';
var test = require('node:test');
var assert = require('node:assert');
var S = require('../shrink.js');

// 가짜 인코더: 픽셀 수 × 화질에 비례하는 크기를 낸다 (실제 JPG와 같은 방향)
function fakeEncode(W, H, k) {
  return async function (scale, q) {
    var w = Math.max(1, Math.round(W * scale));
    var h = Math.max(1, Math.round(H * scale));
    return { bytes: Math.round(w * h * q * k), blob: null, w: w, h: h };
  };
}

test('kbToBytes uses 1024 bytes per KB', function () {
  assert.strictEqual(S.kbToBytes(100), 102400);
  assert.strictEqual(S.kbToBytes(200), 204800);
});

test('fits the target and never goes over it', async function () {
  var target = S.kbToBytes(200);
  var r = await S.fitToTarget(1000, 800, target, fakeEncode(1000, 800, 1));
  assert.strictEqual(r.ok, true);
  assert.ok(r.bytes <= target, 'bytes ' + r.bytes + ' > ' + target);
  assert.strictEqual(r.scale, 1, 'quality alone should be enough here');
});

test('picks a high quality, not just the floor', async function () {
  var target = 700000; // 1000x1000 × q 이므로 q≈0.7 이 정답
  var r = await S.fitToTarget(1000, 1000, target, fakeEncode(1000, 1000, 1));
  assert.strictEqual(r.ok, true);
  assert.ok(r.quality > 0.65 && r.quality <= 0.7, 'quality ' + r.quality + ' should be near 0.7');
  assert.ok(r.bytes <= target && r.bytes > target * 0.9, 'should land close to target');
});

test('shrinks the size when quality alone is not enough', async function () {
  var target = 100000;
  var r = await S.fitToTarget(4000, 3000, target, fakeEncode(4000, 3000, 1));
  assert.strictEqual(r.ok, true);
  assert.ok(r.scale < 1, 'scale should drop below 1');
  assert.ok(r.bytes <= target);
});

test('reports failure honestly when even the smallest size is too big', async function () {
  var r = await S.fitToTarget(200, 200, 10, fakeEncode(200, 200, 1));
  assert.strictEqual(r.ok, false);
  assert.ok(r.bytes > 10);
  assert.ok(r.w >= S.MIN_SIDE || r.h >= S.MIN_SIDE);
});

test('never scales below the minimum side', async function () {
  var seen = [];
  var enc = fakeEncode(3000, 2000, 1);
  await S.fitToTarget(3000, 2000, 1, async function (s, q) {
    var out = await enc(s, q);
    seen.push(Math.min(out.w, out.h));
    return out;
  });
  assert.ok(Math.min.apply(null, seen) >= S.MIN_SIDE - 1, 'went below MIN_SIDE');
});

test('result keeps the original size for the UI', async function () {
  var r = await S.fitToTarget(1200, 900, 300000, fakeEncode(1200, 900, 1));
  assert.strictEqual(r.originalW, 1200);
  assert.strictEqual(r.originalH, 900);
  assert.strictEqual(r.targetBytes, 300000);
});
