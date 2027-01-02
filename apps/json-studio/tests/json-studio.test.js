/* node --test apps/json-studio/tests/   (설치 없음) */
'use strict';
var test = require('node:test');
var assert = require('node:assert');
var J = require('../json-studio.js');

function fmt(text, opts) { return J.format(text, opts || {}); }
function errOf(text) { var r = fmt(text); assert.strictEqual(r.ok, false, 'should be invalid: ' + text); return r.error; }

test('pretty-prints with 2 spaces, 4 spaces and tabs', function () {
  var src = '{"b":1,"a":[true,null]}';
  assert.strictEqual(fmt(src, {indent: '2'}).out, '{\n  "b": 1,\n  "a": [\n    true,\n    null\n  ]\n}');
  assert.strictEqual(fmt(src, {indent: '4'}).out, '{\n    "b": 1,\n    "a": [\n        true,\n        null\n    ]\n}');
  assert.strictEqual(fmt(src, {indent: 'tab'}).out, '{\n\t"b": 1,\n\t"a": [\n\t\ttrue,\n\t\tnull\n\t]\n}');
});

test('empty containers stay compact', function () {
  assert.strictEqual(fmt('{"a":{},"b":[]}').out, '{\n  "a": {},\n  "b": []\n}');
});

test('minifies to one line without spaces', function () {
  var src = '{\n  "name": "MonoMint",\n  "list": [1, 2, 3],\n  "ok": true\n}';
  var r = fmt(src, {mode: 'minify'});
  assert.strictEqual(r.out, '{"name":"MonoMint","list":[1,2,3],"ok":true}');
  assert.strictEqual(r.stats.lines, 1);
  assert.strictEqual(r.stats.bytes, Buffer.byteLength(r.out, 'utf8'));
});

test('sorts keys alphabetically, including nested objects; arrays keep their order', function () {
  var src = '{"zeta":1,"alpha":{"y":2,"b":{"d":1,"c":2},"a":3},"mid":[3,1,2]}';
  var r = fmt(src, {sort: true});
  assert.strictEqual(r.out, [
    '{',
    '  "alpha": {',
    '    "a": 3,',
    '    "b": {',
    '      "c": 2,',
    '      "d": 1',
    '    },',
    '    "y": 2',
    '  },',
    '  "mid": [',
    '    3,',
    '    1,',
    '    2',
    '  ],',
    '  "zeta": 1',
    '}'
  ].join('\n'));
  assert.strictEqual(fmt(src, {sort: true, mode: 'minify'}).out,
    '{"alpha":{"a":3,"b":{"c":2,"d":1},"y":2},"mid":[3,1,2],"zeta":1}');
});

test('sort compares decoded keys, not the raw escape text', function () {
  // "\\u0041" is "A": A < B, though the raw text starts with a backslash.
  var r = fmt('{"B":1,"\\u0041":2,"a":3}', {sort: true, mode: 'minify'});
  assert.strictEqual(r.out, '{"\\u0041":2,"B":1,"a":3}');
});

test('keeps numbers, strings and escapes exactly as written', function () {
  var src = '{"big":12345678901234567890,"price":1.50,"exp":1e3,"s":"caf\\u00e9 \\"q\\" \\\\ \\/"}';
  var r = fmt(src, {mode: 'minify'});
  assert.strictEqual(r.out, src);
  r = fmt(src);
  assert.ok(r.out.indexOf('"big": 12345678901234567890') >= 0);
  assert.ok(r.out.indexOf('"price": 1.50') >= 0);
  assert.ok(r.out.indexOf('"exp": 1e3') >= 0);
  assert.ok(r.out.indexOf('"s": "caf\\u00e9 \\"q\\" \\\\ \\/"') >= 0);
});

test('duplicate keys are both kept (nothing is silently dropped)', function () {
  assert.strictEqual(fmt('{"a":1,"a":2}', {mode: 'minify'}).out, '{"a":1,"a":2}');
});

test('ignores a leading BOM', function () {
  var r = fmt('\uFEFF{"a":1}', {mode: 'minify'});
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.out, '{"a":1}');
});

test('agrees with JSON.parse on a valid corpus', function () {
  var corpus = [
    '{}', '[]', '0', '-0', '1.5e-3', 'true', 'false', 'null', '"x"',
    '{"a":{"b":[{"c":[]},{}]},"d":"\\ud83d\\ude00","e":"line\\nbreak"}',
    '[1,-2,3.25,4e10,"s",[],{}]',
    '\t\r\n {\n "k" : [ 1 , 2 ] } \r\n',
    '{"": "empty key", "sp ace": "v", "\\u0000": "nul"}'
  ];
  corpus.forEach(function (src) {
    var r = fmt(src, {mode: 'minify'});
    assert.strictEqual(r.ok, true, 'should accept ' + src);
    assert.deepStrictEqual(JSON.parse(r.out), JSON.parse(src));
    var p = fmt(src, {sort: true});
    assert.strictEqual(p.ok, true);
    assert.deepStrictEqual(JSON.parse(p.out), JSON.parse(src));
  });
});

test('empty and whitespace-only input is not an error crash', function () {
  assert.strictEqual(errOf('').code, 'empty');
  assert.strictEqual(errOf('  \n\t').code, 'empty');
});

test('trailing comma before } or ] points at the comma', function () {
  var e = errOf('{\n  "a": 1,\n}');
  assert.strictEqual(e.code, 'comma.trailing');
  assert.strictEqual(e.line, 2);
  assert.strictEqual(e.column, 9);
  var e2 = errOf('[1, 2, ]');
  assert.strictEqual(e2.code, 'comma.trailing');
  assert.strictEqual(e2.line, 1);
  assert.strictEqual(e2.column, 6);
});

test('missing comma between members and between items', function () {
  var e = errOf('{"a": 1 "b": 2}');
  assert.strictEqual(e.code, 'comma.missing');
  assert.strictEqual(e.line, 1);
  assert.strictEqual(e.column, 9);
  assert.ok(e.message.ko.indexOf('쉼표') >= 0);
  assert.ok(e.message.en.toLowerCase().indexOf('comma') >= 0);
  var e2 = errOf('[\n  1\n  2\n]');
  assert.strictEqual(e2.code, 'comma.missing');
  assert.strictEqual(e2.line, 3);
  assert.strictEqual(e2.column, 3);
});

test('missing closing quote is reported where the string breaks', function () {
  var e = errOf('{\n  "name": "MonoMint\n}');
  assert.strictEqual(e.code, 'string.newline');
  assert.strictEqual(e.line, 2);
  assert.strictEqual(e.column, 20);
  assert.strictEqual(e.open.line, 2);
  assert.strictEqual(e.open.column, 11);
  assert.ok(e.message.ko.indexOf('따옴표') >= 0);
  var e2 = errOf('{"name": "MonoMint}');
  assert.strictEqual(e2.code, 'string.unterminated');
});

test('missing brace / bracket points at the unclosed opener', function () {
  var e = errOf('{\n  "a": [1, 2]\n');
  assert.strictEqual(e.code, 'object.unclosed');
  assert.strictEqual(e.line, 3);
  assert.strictEqual(e.column, 1);
  assert.strictEqual(e.open.line, 1);
  assert.strictEqual(e.open.column, 1);
  assert.ok(e.hint.ko.indexOf('1번째 줄 1번째 칸') >= 0);
  var e2 = errOf('{"a": [1, 2}');
  assert.strictEqual(e2.code, 'close.mismatch');
  assert.ok(e2.message.ko.indexOf("']'") >= 0);
  var e3 = errOf('[1, 2');
  assert.strictEqual(e3.code, 'array.unclosed');
  assert.strictEqual(e3.open.column, 1);
});

test('quotes: single, smart and unquoted keys', function () {
  var e = errOf("{'a': 1}");
  assert.strictEqual(e.code, 'string.single_quote');
  assert.strictEqual(errOf('{\u201cname\u201d: 1}').code, 'quote.smart');
  var k = errOf('{name: "x"}');
  assert.strictEqual(k.code, 'key.quote');
  assert.strictEqual(k.line, 1);
  assert.strictEqual(k.column, 2);
  assert.ok(k.hint.ko.indexOf('name') >= 0);
  assert.strictEqual(errOf('{"a": \u2019x\u2019}').code, 'quote.smart');
});

test('comments, colon, value and trailing content', function () {
  assert.strictEqual(errOf('{ // note\n "a": 1 }').code, 'comment');
  assert.strictEqual(errOf('{"a" 1}').code, 'colon.missing');
  assert.strictEqual(errOf('{"a": }').code, 'value.expected');
  assert.strictEqual(errOf('{"a":1} {"b":2}').code, 'trailing.content');
  assert.strictEqual(errOf('{"a":1} x').code, 'trailing.content');
  assert.strictEqual(errOf('hello').code, 'value.unexpected');
});

test('number, literal and escape mistakes get their own message', function () {
  assert.strictEqual(errOf('{"a": 01}').code, 'number.bad');
  assert.strictEqual(errOf('{"a": 1.}').code, 'number.bad');
  assert.strictEqual(errOf('{"a": .5}').code, 'value.unexpected');
  assert.strictEqual(errOf('{"a": +1}').code, 'number.plus');
  assert.strictEqual(errOf('{"a": True}').code, 'literal.case');
  assert.strictEqual(errOf('{"a": undefined}').code, 'literal.bad');
  assert.strictEqual(errOf('{"a": NaN}').code, 'literal.bad');
  assert.strictEqual(errOf('{"a": "\\x"}').code, 'string.bad_escape');
  assert.strictEqual(errOf('{"a": "\\u12G4"}').code, 'string.bad_unicode');
  assert.strictEqual(errOf('{"a": "tab\there"}').code, 'string.control_char');
});

test('every error carries a line, a column and both languages', function () {
  var bad = ['{"a":1,}', '[1 2]', '{"a":"x}', '{"a":1', '[1,2', '{a:1}', '{"a":}'];
  bad.forEach(function (src) {
    var e = errOf(src);
    assert.ok(e.line >= 1 && e.column >= 1, src);
    assert.ok(e.message.ko && e.message.en, src);
    assert.notStrictEqual(e.message.ko, e.message.en, src);
  });
});

test('very deep nesting stops with an honest error instead of crashing', function () {
  var deep = new Array(600).join('[') + '1' + new Array(600).join(']');
  var r = fmt(deep);
  assert.strictEqual(r.ok, false);
  assert.strictEqual(r.error.code, 'too.deep');
});

test('utf8Length counts Korean and emoji as UTF-8 bytes', function () {
  assert.strictEqual(J.utf8Length('abc'), 3);
  assert.strictEqual(J.utf8Length('한'), 3);
  assert.strictEqual(J.utf8Length('😀'), 4);
  assert.strictEqual(J.utf8Length('a한😀'), 8);
});
