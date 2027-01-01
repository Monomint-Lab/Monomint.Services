/* node --test apps/color-contrast/tests/   (설치 없음) */
'use strict';
var test = require('node:test');
var assert = require('node:assert');
var C = require('../color-contrast.js');

function near(actual, expected, eps, msg) {
  assert.ok(Math.abs(actual - expected) <= eps, (msg || '') + ' expected ' + expected + ' ±' + eps + ', got ' + actual);
}

test('parses #rgb, #rrggbb, bare hex and rgb() strings', function () {
  assert.deepStrictEqual(C.parseColor('#38f2c7'), { r: 56, g: 242, b: 199 });
  assert.deepStrictEqual(C.parseColor('#3fc'), { r: 51, g: 255, b: 204 });
  assert.deepStrictEqual(C.parseColor('38F2C7'), { r: 56, g: 242, b: 199 });
  assert.deepStrictEqual(C.parseColor('  #060809  '), { r: 6, g: 8, b: 9 });
  assert.deepStrictEqual(C.parseColor('rgb(56, 242, 199)'), { r: 56, g: 242, b: 199 });
  assert.deepStrictEqual(C.parseColor('rgba(56,242,199,1)'), { r: 56, g: 242, b: 199 });
});

test('rejects bad colors, out-of-range numbers and translucency', function () {
  ['', null, undefined, 'mint', '#12', '#12345', '#gggggg', '#38f2c7ff',
   'rgb(300, 0, 0)', 'rgb(1, 2)', 'rgba(0, 0, 0, 0.5)', 'hsl(0, 0%, 0%)'].forEach(function (bad) {
    assert.strictEqual(C.parseColor(bad), null, 'should reject ' + JSON.stringify(bad));
  });
});

test('formats hex and rgb strings', function () {
  assert.strictEqual(C.toHex('#3FC'), '#33ffcc');
  assert.strictEqual(C.toHex('rgb(6, 8, 9)'), '#060809');
  assert.strictEqual(C.toRgbString('#38f2c7'), 'rgb(56, 242, 199)');
  assert.strictEqual(C.toHex('nope'), null);
});

test('relative luminance matches the WCAG 2.1 formula', function () {
  assert.strictEqual(C.relativeLuminance('#000000'), 0);
  assert.strictEqual(C.relativeLuminance('#ffffff'), 1);
  near(C.relativeLuminance('#38f2c7'), 0.6847, 0.0005);
  near(C.relativeLuminance('#808080'), 0.2159, 0.0005);
});

test('contrast ratio: black on white is 21:1, same colors 1:1, order does not matter', function () {
  assert.strictEqual(C.contrastRatio('#000000', '#ffffff'), 21);
  assert.strictEqual(C.contrastRatio('#ffffff', '#000000'), 21);
  assert.strictEqual(C.contrastRatio('#123456', '#123456'), 1);
  assert.strictEqual(C.contrastRatio('#777777', '#ffffff'), 4.48);
  assert.strictEqual(C.contrastRatio('#767676', '#ffffff'), 4.54);
  assert.strictEqual(C.contrastRatio('nope', '#ffffff'), null);
});

test('evaluate judges normal, large and UI thresholds (WCAG 2.1 AA/AAA)', function () {
  var riso = C.evaluate('#38f2c7', '#060809');
  assert.strictEqual(riso.ok, true);
  assert.strictEqual(riso.ratio, 14.04);
  assert.strictEqual(riso.normalAA, true);
  assert.strictEqual(riso.normalAAA, true);
  assert.strictEqual(riso.largeAA, true);
  assert.strictEqual(riso.largeAAA, true);
  assert.strictEqual(riso.uiAA, true);
  assert.strictEqual(riso.fgHex, '#38f2c7');
  assert.strictEqual(riso.bgHex, '#060809');

  // #777 on white is 4.48:1 — large text and UI pass, normal text AA misses by a hair.
  var gray = C.evaluate('#777777', '#ffffff');
  assert.strictEqual(gray.ratio, 4.48);
  assert.strictEqual(gray.normalAA, false);
  assert.strictEqual(gray.normalAAA, false);
  assert.strictEqual(gray.largeAA, true);
  assert.strictEqual(gray.largeAAA, false);
  assert.strictEqual(gray.uiAA, true);
});

test('evaluate names the bad field instead of guessing', function () {
  assert.deepStrictEqual(C.evaluate('nope', '#ffffff'), { ok: false, error: 'fg' });
  assert.deepStrictEqual(C.evaluate('#000000', 'nope'), { ok: false, error: 'bg' });
});

test('suggest returns the nearest passing shade that keeps the hue', function () {
  var s = C.suggest('#777777', '#ffffff', 4.5);
  assert.strictEqual(s.ok, true);
  assert.strictEqual(s.already, false);
  assert.strictEqual(s.hex, '#767676');
  assert.strictEqual(s.ratio, 4.54);
  assert.strictEqual(s.direction, 'down');
  assert.ok(s.deltaL <= 0.5, 'nearest change is tiny (got ' + s.deltaL + ')');
  assert.strictEqual(C.evaluate(s.hex, '#ffffff').normalAA, true);
  assert.strictEqual(C.suggest(s.hex, '#ffffff', 4.5).already, true);

  var mint = C.suggest('#38f2c7', '#ffffff', 4.5);
  assert.strictEqual(mint.ok, true);
  assert.strictEqual(mint.hex, '#098669');
  assert.strictEqual(mint.ratio, 4.54);
  assert.ok(mint.rgb.g > mint.rgb.r && mint.rgb.g > mint.rgb.b, 'still a mint-green hue');

  var big = C.suggest('#999999', '#ffffff', 3);
  assert.strictEqual(big.hex, '#949494');
  assert.ok(big.ratio >= 3);
});

test('suggest reaches AAA when it can and says so when the background makes it impossible', function () {
  var aaa = C.suggest('#777777', '#ffffff', 7);
  assert.strictEqual(aaa.ok, true);
  assert.strictEqual(aaa.hex, '#595959');
  assert.ok(aaa.ratio >= 7);

  // A mid gray background cannot pair with any color at 7:1 (black tops out at 5.32:1).
  var none = C.suggest('#38f2c7', '#808080', 7);
  assert.strictEqual(none.ok, false);
  assert.strictEqual(none.unreachable, true);
  assert.strictEqual(none.max, 5.32);
  assert.strictEqual(none.target, 7);
});

test('suggest reports already-passing colors without moving them', function () {
  var s = C.suggest('#000000', '#ffffff', 4.5);
  assert.strictEqual(s.ok, true);
  assert.strictEqual(s.already, true);
  assert.strictEqual(s.hex, '#000000');
  assert.strictEqual(s.deltaL, 0);
});

test('gradient CSS: linear angle, radial form, clamping and bad colors', function () {
  assert.strictEqual(C.gradientCss({ from: '#38f2c7', to: '#060809', angle: 135 }),
    'background: linear-gradient(135deg, #38f2c7 0%, #060809 100%);');
  assert.strictEqual(C.gradientCss({ type: 'radial', from: '#38f2c7', to: '#0d1217' }),
    'background: radial-gradient(circle at 50% 50%, #38f2c7 0%, #0d1217 100%);');
  assert.strictEqual(C.gradientCss({ from: '#38f2c7', to: '#060809', angle: 400 }),
    'background: linear-gradient(360deg, #38f2c7 0%, #060809 100%);');
  assert.strictEqual(C.gradientCss({ from: '#38f2c7', to: '#060809', angle: -10 }),
    'background: linear-gradient(0deg, #38f2c7 0%, #060809 100%);');
  assert.strictEqual(C.gradientCss({ from: '#38f2c7', to: '#060809' }),
    'background: linear-gradient(135deg, #38f2c7 0%, #060809 100%);');
  assert.strictEqual(C.gradientCss({ from: 'nope', to: '#060809' }), null);
  assert.strictEqual(C.gradientValue({ from: '#38F2C7', to: '#060809', angle: 90 }),
    'linear-gradient(90deg, #38f2c7 0%, #060809 100%)');
});

test('box-shadow CSS: offsets, blur clamp, opacity clamp, inset and bad colors', function () {
  assert.strictEqual(C.shadowCss({ x: 0, y: 0, blur: 18, spread: 0, color: '#38f2c7', opacity: 0.45 }),
    'box-shadow: 0px 0px 18px 0px rgba(56, 242, 199, 0.45);');
  assert.strictEqual(C.shadowCss({ x: 0, y: 1, blur: 0, spread: 0, color: '#38f2c7', opacity: 0.25, inset: true }),
    'box-shadow: inset 0px 1px 0px 0px rgba(56, 242, 199, 0.25);');
  assert.strictEqual(C.shadowCss({ x: -4, y: 14, blur: -6, spread: -4, color: '#000000', opacity: 2 }),
    'box-shadow: -4px 14px 0px -4px rgba(0, 0, 0, 1);');
  assert.strictEqual(C.shadowCss({ x: 0, y: 8, blur: 24, color: '#000000', opacity: -1 }),
    'box-shadow: 0px 8px 24px 0px rgba(0, 0, 0, 0);');
  assert.strictEqual(C.shadowCss({ color: 'nope' }), null);
  assert.strictEqual(C.shadowValue({ x: 2, y: 4, blur: 8, spread: 1, color: '#060809', opacity: 0.5 }),
    '2px 4px 8px 1px rgba(6, 8, 9, 0.5)');
});

test('every MonoMint brand preset builds valid CSS', function () {
  assert.ok(C.GRADIENT_PRESETS.length >= 4);
  assert.ok(C.SHADOW_PRESETS.length >= 4);
  C.GRADIENT_PRESETS.forEach(function (p) {
    assert.match(C.gradientCss(p), /^background: (linear|radial)-gradient\(/);
  });
  C.SHADOW_PRESETS.forEach(function (p) {
    assert.match(C.shadowCss(p), /^box-shadow: (inset )?-?\d+(\.\d+)?px /);
  });
  assert.strictEqual(C.PALETTE.mint, '#38f2c7');
  assert.strictEqual(C.PALETTE.bg, '#060809');
});
