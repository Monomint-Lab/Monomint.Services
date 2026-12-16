/* node apps/17-mind-tests/tests/engine.test.js */
'use strict';
var assert = require('assert');
var M = require('../engine.js');
var n = 0;
function t(name, fn) { fn(); n++; console.log('ok', n, name); }

function same(len, v) { var a = []; for (var i = 0; i < len; i++) a.push(v); return a; }
/* the option index that feeds `type` in question q */
function optFor(test, q, type) { return M.TESTS[test].picks[q].indexOf(type); }

t('three tests in order, 8 questions x 4 options, 4-6 types each', function () {
  assert.deepStrictEqual(M.ORDER, ['talk', 'recharge', 'travel']);
  M.ORDER.forEach(function (id) {
    var T = M.TESTS[id];
    var ids = M.typeIds(id);
    assert.ok(T.picks.length <= 8 && T.picks.length >= 1, id + ' questions');
    assert.ok(ids.length >= 4 && ids.length <= 6, id + ' types');
    T.picks.forEach(function (row, q) {
      assert.strictEqual(row.length, M.OPTIONS, id + ' q' + q);
      row.forEach(function (type) { assert.ok(ids.indexOf(type) >= 0, id + ' q' + q + ' ' + type); });
    });
  });
});

t('every type has a colour and a tool that points into apps/', function () {
  M.ORDER.forEach(function (id) {
    M.typeIds(id).forEach(function (type) {
      var ty = M.TESTS[id].types[type];
      assert.ok(/^#[0-9a-f]{6}$/i.test(ty.color), id + '.' + type);
      assert.ok(/^\.\.\/[a-z0-9-]+\/$/.test(M.TOOLS[ty.tool]), id + '.' + type + ' tool');
    });
  });
});

t('same answers -> same result, every time', function () {
  M.ORDER.forEach(function (id) {
    var len = M.TESTS[id].picks.length;
    for (var k = 0; k < 50; k++) {
      var a = [];
      for (var i = 0; i < len; i++) a.push((k * 7 + i * 3) % 4);
      var r1 = M.score(id, a), r2 = M.score(id, a.slice());
      assert.strictEqual(r1.type, r2.type, id + ' ' + a.join(''));
      assert.deepStrictEqual(r1.scores, r2.scores);
    }
  });
});

t('every type can be reached (answer its option every time)', function () {
  M.ORDER.forEach(function (id) {
    var len = M.TESTS[id].picks.length;
    M.typeIds(id).forEach(function (type) {
      var a = [];
      for (var q = 0; q < len; q++) a.push(optFor(id, q, type));
      var r = M.score(id, a);
      assert.strictEqual(r.type, type, id + ' -> ' + type);
      assert.strictEqual(r.scores[type], len);
    });
  });
});

t('every type is reached by brute force over all 4^8 answer sets', function () {
  M.ORDER.forEach(function (id) {
    var len = M.TESTS[id].picks.length, seen = {}, total = Math.pow(4, len);
    for (var x = 0; x < total; x++) {
      var a = [], v = x;
      for (var q = 0; q < len; q++) { a.push(v % 4); v = Math.floor(v / 4); }
      seen[M.score(id, a).type] = (seen[M.score(id, a).type] || 0) + 1;
    }
    M.typeIds(id).forEach(function (type) { assert.ok(seen[type] > 0, id + ' ' + type); });
  });
});

t('tie goes to the type picked first', function () {
  /* talk: four answers feed 'calm' then four feed 'direct' -> 4:4 tie, calm first */
  var a = [], id = 'talk';
  for (var q = 0; q < 4; q++) a.push(optFor(id, q, 'calm'));
  for (q = 4; q < 8; q++) a.push(optFor(id, q, 'direct'));
  var r = M.score(id, a);
  assert.strictEqual(r.scores.calm, 4);
  assert.strictEqual(r.scores.direct, 4);
  assert.strictEqual(r.type, 'calm');
  /* reversed: direct first wins */
  var b = [];
  for (q = 0; q < 4; q++) b.push(optFor(id, q, 'direct'));
  for (q = 4; q < 8; q++) b.push(optFor(id, q, 'calm'));
  assert.strictEqual(M.score(id, b).type, 'direct');
});

t('2:2:2:2 tie: the first answer decides', function () {
  var id = 'travel', order = ['stay', 'foodie', 'wander', 'planner'], a = [];
  for (var q = 0; q < 8; q++) a.push(optFor(id, q, order[q % 4]));
  var r = M.score(id, a);
  Object.keys(r.scores).forEach(function (k) { assert.strictEqual(r.scores[k], 2); });
  assert.strictEqual(r.type, 'stay');
});

t('a clear majority beats an earlier pick', function () {
  var id = 'recharge', a = [optFor(id, 0, 'cave')];
  for (var q = 1; q < 8; q++) a.push(optFor(id, q, 'nap'));
  assert.strictEqual(M.score(id, a).type, 'nap');
});

t('incomplete or broken answers give no result', function () {
  assert.strictEqual(M.score('talk', [0, 1, 2]), null);
  assert.strictEqual(M.score('talk', same(8, 4)), null);
  assert.strictEqual(M.score('talk', same(8, -1)), null);
  assert.strictEqual(M.score('talk', same(8, 1.5)), null);
  assert.strictEqual(M.score('nope', same(8, 0)), null);
  assert.strictEqual(M.score('talk', null), null);
});

t('share hash carries only the test id and the answer numbers, and round-trips', function () {
  var a = [0, 1, 2, 3, 3, 2, 1, 0];
  var h = M.encode('travel', a);
  assert.strictEqual(h, 't=travel&a=0.1.2.3.3.2.1.0');
  assert.deepStrictEqual(M.decode('#' + h), { test: 'travel', answers: a });
  assert.deepStrictEqual(M.decode(h), { test: 'travel', answers: a });
  assert.strictEqual(M.score('travel', M.decode('#' + h).answers).type, M.score('travel', a).type);
});

t('broken share hashes are ignored', function () {
  ['', '#', '#t=talk', '#t=talk&a=0.1.2', '#t=talk&a=0.1.2.3.0.1.2.4', '#t=x&a=0.0.0.0.0.0.0.0',
   '#t=talk&a=0.1.2.3.0.1.2.3&x=1', '#t=TALK&a=0.0.0.0.0.0.0.0', '#a=0.1.2.3.0.1.2.3']
    .forEach(function (h) { assert.strictEqual(M.decode(h), null, JSON.stringify(h)); });
});


/* ---------- screen text: every key the page and app.js need, in KO and EN ---------- */
var fs = require('fs'), path = require('path'), vm = require('vm');
var dir = path.join(__dirname, '..');
var box = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(dir, 'i18n.js'), 'utf8'), box);
var D = box.window.MM_I18N;

t('KO and EN have the same keys, none empty', function () {
  var ko = Object.keys(D.ko).sort(), en = Object.keys(D.en).sort();
  assert.deepStrictEqual(ko, en);
  ko.forEach(function (k) { assert.ok(String(D.ko[k]).trim() && String(D.en[k]).trim(), k); });
});

t('every question, option and result has text in both languages', function () {
  ['ko', 'en'].forEach(function (l) {
    M.ORDER.forEach(function (id) {
      assert.ok(D[l]['test.' + id] && D[l]['test.' + id + '.desc'], l + ' ' + id);
      M.TESTS[id].picks.forEach(function (row, q) {
        assert.ok(D[l][id + '.q' + (q + 1) + '.t'], l + ' ' + id + ' q' + (q + 1));
        for (var o = 0; o < M.OPTIONS; o++) assert.ok(D[l][id + '.q' + (q + 1) + '.o' + o], l + ' ' + id + ' q' + (q + 1) + ' o' + o);
      });
      M.typeIds(id).forEach(function (type) {
        ['name', 'tag', 'desc', 'tip'].forEach(function (p) { assert.ok(D[l][id + '.' + type + '.' + p], l + ' ' + id + '.' + type + '.' + p); });
        var tool = M.TESTS[id].types[type].tool;
        assert.ok(D[l]['tool.' + tool] && D[l]['tool.' + tool + '.why'], l + ' tool ' + tool);
      });
    });
  });
});

t('every key named in index.html and app.js exists', function () {
  var html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
  var js = fs.readFileSync(path.join(dir, 'app.js'), 'utf8');
  var keys = [], m, re = /data-i18n(?:-html|-aria-label)?="([^"]+)"/g;
  while ((m = re.exec(html))) keys.push(m[1]);
  re = /\bt\('([a-z][a-zA-Z.]*[a-zA-Z])'(?! *\+)/g;
  while ((m = re.exec(js))) keys.push(m[1]);
  keys.forEach(function (k) { assert.ok(D.ko[k] !== undefined && D.en[k] !== undefined, k); });
  assert.ok(keys.length > 30);
});

t('no trade-marked test names, no "scientific/accurate" claims', function () {
  var all = JSON.stringify(D) + fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
  [/MBTI/i, /16\s*personalit/i, /에니어그램/, /enneagram/i, /과학적/, /scientific/i, /정확(?:히|한|도)/, /accurate/i]
    .forEach(function (re) { assert.ok(!re.test(all), String(re)); });
  assert.ok(/진단이 아닙니다/.test(D.ko.fun) && /not a medical or psychological diagnosis/.test(D.en.fun));
});

console.log('PASS ' + n + ' tests');
