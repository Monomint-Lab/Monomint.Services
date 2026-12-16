/* MonoMint · 3분 심리테스트 — tests and scoring (v1.0.0)
   Three light tests, eight questions each, four options per question. Every
   option feeds exactly one type (+1). A tie goes to the tied type that was
   picked first, so the same answers always give the same result — the same
   rule as NO.11 (apps/11-life-leak-quiz), copied here, not imported.
   Pure functions, no DOM. Browser: window.MindTests. Node: module.exports. */
(function (root) {
  'use strict';

  /* Order of TESTS is the order of the cards on the first screen.
     color: the one accent the type's result and share card use. */
  var TESTS = {
    talk: {
      types: {
        direct: { color: '#38f2c7', tool: 'prompt' },
        warm:   { color: '#ffb38a', tool: 'gift' },
        fun:    { color: '#ffd84d', tool: 'video' },
        calm:   { color: '#8fb8ff', tool: 'router' }
      },
      /* picks[q][option] = type the option feeds */
      picks: [
        ['direct', 'warm', 'fun', 'calm'],
        ['warm', 'calm', 'direct', 'fun'],
        ['fun', 'direct', 'calm', 'warm'],
        ['calm', 'fun', 'warm', 'direct'],
        ['direct', 'fun', 'calm', 'warm'],
        ['warm', 'direct', 'fun', 'calm'],
        ['calm', 'warm', 'direct', 'fun'],
        ['fun', 'calm', 'warm', 'direct']
      ]
    },
    recharge: {
      types: {
        cave:   { color: '#8fb8ff', tool: 'invisible' },
        people: { color: '#ffb38a', tool: 'parents' },
        move:   { color: '#38f2c7', tool: 'video' },
        nap:    { color: '#c9a7ff', tool: 'leave' }
      },
      picks: [
        ['cave', 'people', 'move', 'nap'],
        ['people', 'nap', 'cave', 'move'],
        ['move', 'cave', 'nap', 'people'],
        ['nap', 'move', 'people', 'cave'],
        ['cave', 'move', 'nap', 'people'],
        ['people', 'cave', 'move', 'nap'],
        ['nap', 'people', 'cave', 'move'],
        ['move', 'nap', 'people', 'cave']
      ]
    },
    travel: {
      types: {
        planner: { color: '#8fb8ff', tool: 'prompt' },
        wander:  { color: '#38f2c7', tool: 'router' },
        foodie:  { color: '#ffd84d', tool: 'video' },
        stay:    { color: '#c9a7ff', tool: 'leave' }
      },
      picks: [
        ['planner', 'wander', 'foodie', 'stay'],
        ['wander', 'stay', 'planner', 'foodie'],
        ['foodie', 'planner', 'stay', 'wander'],
        ['stay', 'foodie', 'wander', 'planner'],
        ['planner', 'foodie', 'stay', 'wander'],
        ['wander', 'planner', 'foodie', 'stay'],
        ['stay', 'wander', 'planner', 'foodie'],
        ['foodie', 'stay', 'wander', 'planner']
      ]
    }
  };
  var ORDER = ['talk', 'recharge', 'travel'];
  var OPTIONS = 4;

  /* One free MonoMint tool per type (the "유형별 도구" idea from NO.11, one slot). */
  var TOOLS = {
    prompt:    '../05-prompt-builder/',
    gift:      '../gift-money/',
    video:     '../13-card-video-maker/',
    router:    '../15-ai-tool-router/',
    invisible: '../invisible-work/',
    parents:   '../12-before-too-late/',
    leave:     '../10-severance-leave/'
  };

  function typeIds(testId) {
    var T = TESTS[testId];
    return T ? Object.keys(T.types) : [];
  }

  /* answers: array of option indexes (0-3), one per question, all answered. */
  function valid(testId, answers) {
    var T = TESTS[testId];
    if (!T || !Array.isArray(answers) || answers.length !== T.picks.length) return false;
    for (var i = 0; i < answers.length; i++) {
      var a = answers[i];
      if (typeof a !== 'number' || a !== Math.floor(a) || a < 0 || a >= OPTIONS) return false;
    }
    return true;
  }

  function score(testId, answers) {
    var T = TESTS[testId];
    if (!valid(testId, answers)) return null;
    var ids = typeIds(testId);
    var s = {}, first = {}, i;
    for (i = 0; i < ids.length; i++) { s[ids[i]] = 0; first[ids[i]] = 99; }
    for (i = 0; i < answers.length; i++) {
      var type = T.picks[i][answers[i]];
      s[type] += 1;
      if (first[type] === 99) first[type] = i;
    }
    var best = null;
    for (i = 0; i < ids.length; i++) {
      var id = ids[i];
      if (best === null || s[id] > s[best] || (s[id] === s[best] && first[id] < first[best])) best = id;
    }
    return { type: best, scores: s, first: first, total: answers.length };
  }

  /* Share link: '#t=talk&a=0.1.2.3.0.1.2.3' — the test id and answer numbers only. */
  function encode(testId, answers) {
    return 't=' + testId + '&a=' + answers.join('.');
  }
  function decode(hash) {
    var m = /^#?t=([a-z]+)&a=(\d(?:\.\d)*)$/.exec(String(hash || ''));
    if (!m || !TESTS[m[1]]) return null;
    var answers = m[2].split('.').map(Number);
    return valid(m[1], answers) ? { test: m[1], answers: answers } : null;
  }

  var api = { TESTS: TESTS, ORDER: ORDER, OPTIONS: OPTIONS, TOOLS: TOOLS,
    typeIds: typeIds, valid: valid, score: score, encode: encode, decode: decode };
  if (root) root.MindTests = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : this);
