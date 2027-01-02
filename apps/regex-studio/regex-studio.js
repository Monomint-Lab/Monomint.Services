/* 정규식 정리소 — 엔진 (순수 함수, 서버·네트워크 없음)
 * 브라우저: <script src="regex-studio.js"> 후 window.RegexStudio 사용
 * Node:     require('./regex-studio.js')
 *
 * 1) explain(pattern, lang, flags): 패턴을 토큰으로 나눠 쉬운 한국어/영어 설명을 붙입니다.
 * 2) run(pattern, flags, text, replacement): 브라우저의 RegExp로 매칭·캡처 그룹·치환
 *    미리보기를 만듭니다. 겹친 반복((a+)+) 같은 위험 패턴과 아주 긴 입력은 안전 가드로
 *    실행을 멈추고 경고를 돌려줍니다. Python·PCRE 전용 문법은 해석하지 않습니다.
 */
(function (root) {
  'use strict';

  var MAX_MATCHES = 2000;
  var MAX_TEXT = 100000;
  var REDOS_SAFE_TEXT = 4000;
  var ALLOWED_FLAGS = ['g', 'i', 'm', 's', 'u'];

  function fmt(s, vars) {
    if (!vars) return s;
    return String(s).replace(/\{(\w+)\}/g, function (m, k) { return vars[k] == null ? m : String(vars[k]); });
  }

  function sanitizeFlags(flags) {
    var s = String(flags == null ? '' : flags);
    var out = '';
    for (var i = 0; i < ALLOWED_FLAGS.length; i++) {
      if (s.indexOf(ALLOWED_FLAGS[i]) >= 0) out += ALLOWED_FLAGS[i];
    }
    return out;
  }

  // ---- 쉬운 설명 문구 --------------------------------------------------------
  var TXT = {
    ko: {
      literalOne: '문자 그대로 ‘{t}’',
      literalRun: '문자 그대로 ‘{t}’',
      literalEsc: '문자 그대로 ‘{t}’ (기호를 보통 글자로 찾음)',
      d: '숫자 하나(0–9)',
      D: '숫자가 아닌 글자 하나',
      w: '영문·숫자·밑줄 글자 하나(A–Z, a–z, 0–9, _)',
      W: 'word 문자가 아닌 글자 하나',
      s: '공백 하나(스페이스·탭·줄바꿈)',
      S: '공백이 아닌 글자 하나',
      b: '단어 경계 — 글자와 아닌 글자 사이',
      B: '단어 경계가 아닌 자리',
      n: '줄바꿈 글자(\\n)',
      t: '탭 글자(\\t)',
      r: '캐리지 리턴(\\r)',
      f: '폼 피드(\\f)',
      v: '세로 탭(\\v)',
      nul: '널 글자(\\0)',
      backref: '앞에서 {n}번째로 저장한 캡처 그룹과 똑같은 글자',
      namedBackref: '‘{name}’ 이름의 캡처 그룹과 똑같은 글자',
      hexU: '16진 코드 U+{hex} 글자',
      hexX: '16진 코드 0x{hex} 글자',
      unicodeProp: '유니코드 속성 {p} 글자',
      ctrl: '제어 문자 Ctrl+{c}',
      classOne: '이 중 한 글자: {list}',
      classNotOne: '이 중 어느 것도 아닌 한 글자: {list}',
      classGeneric: '대괄호 문자 클래스 — 안에 든 글자 중 하나',
      classNotGeneric: '대괄호 문자 클래스(부정) — 안에 든 글자를 뺀 한 글자',
      pDigit: '숫자 0–9',
      pLower: '영문 소문자 a–z',
      pUpper: '영문 대문자 A–Z',
      pHangul: '한글 음절 가–힣',
      pRange: '‘{a}’부터 ‘{z}’까지',
      pLiteral: '‘{t}’',
      gOpen: '캡처 그룹 {n} 시작 — 괄호 안 결과를 {n}번으로 꺼내 씀',
      gNamed: '캡처 그룹 {n} ‘{name}’ 시작 — 괄호 안 결과를 이름으로 꺼내 씀',
      gNonCap: '비캡처 그룹 시작 — 여러 글자를 묶기만 하고 저장하지 않음',
      gLookahead: '앞쪽 확인(lookahead) 시작 — 바로 뒤에 이 패턴이 있어야 함',
      gNegLookahead: '부정 앞쪽 확인 시작 — 바로 뒤에 이 패턴이 없어야 함',
      gLookbehind: '뒤쪽 확인(lookbehind) 시작 — 바로 앞에 이 패턴이 있어야 함',
      gNegLookbehind: '부정 뒤쪽 확인 시작 — 바로 앞에 이 패턴이 없어야 함',
      gEnd: '그룹 끝',
      gStray: '짝이 없는 닫는 괄호',
      groupWhole: '그룹 전체를 ',
      anchorStart: '^ — 글의 시작 (m 플래그를 켜면 각 줄의 시작)',
      anchorStartM: '^ — 각 줄의 시작',
      anchorEnd: '$ — 글의 끝 (m 플래그를 켜면 각 줄의 끝)',
      anchorEndM: '$ — 각 줄의 끝',
      dot: '. — 줄바꿈을 뺀 아무 글자 하나',
      dotS: '. — 줄바꿈까지 포함한 아무 글자 하나',
      alt: '| — 왼쪽 또는 오른쪽 중 하나',
      q0: '0번 이상 반복',
      q1: '1번 이상 반복',
      qOpt: '0번 또는 1번(있어도 되고 없어도 됨)',
      qExact: '{n}번 반복',
      qAtLeast: '{n}번 이상 반복',
      qRange: '{n}번부터 {m}번까지 반복',
      lazy: ' — 가능한 한 적게(게으른 반복)',
      arrow: ' → ',
      wRedos: '겹친 반복(예: (a+)+)이 있어요. 입력이 길면 계산이 폭발할 수 있어요.',
      wTrunc: '입력이 {max}자를 넘어 앞부분만 검사했어요.',
      eFlags: '플래그는 g, i, m, s, u만 쓸 수 있어요.',
      eSyntax: '정규식 문법 오류: {msg}'
    },
    en: {
      literalOne: 'literal “{t}”',
      literalRun: 'literal “{t}”',
      literalEsc: 'literal “{t}” (matches the symbol itself)',
      d: 'any digit (0–9)',
      D: 'any non-digit',
      w: 'any word character (A–Z, a–z, 0–9, _)',
      W: 'any non-word character',
      s: 'any whitespace (space, tab, newline)',
      S: 'any non-whitespace character',
      b: 'word boundary — between a word character and a non-word character',
      B: 'not a word boundary',
      n: 'newline character (\\n)',
      t: 'tab character (\\t)',
      r: 'carriage return (\\r)',
      f: 'form feed (\\f)',
      v: 'vertical tab (\\v)',
      nul: 'null character (\\0)',
      backref: 'the same text as capture group {n}',
      namedBackref: 'the same text as the capture group named “{name}”',
      hexU: 'character with hex code U+{hex}',
      hexX: 'character with hex code 0x{hex}',
      unicodeProp: 'character with Unicode property {p}',
      ctrl: 'control character Ctrl+{c}',
      classOne: 'one character from: {list}',
      classNotOne: 'one character other than: {list}',
      classGeneric: 'character class — one character from the brackets',
      classNotGeneric: 'negated character class — one character not in the brackets',
      pDigit: 'digit 0–9',
      pLower: 'lowercase letter a–z',
      pUpper: 'uppercase letter A–Z',
      pHangul: 'Korean syllable 가–힣',
      pRange: '“{a}” to “{z}”',
      pLiteral: '“{t}”',
      gOpen: 'capture group {n} starts — the text inside is captured as group {n}',
      gNamed: 'capture group {n} named “{name}” starts — the text inside is captured by name',
      gNonCap: 'non-capturing group starts — groups characters without capturing',
      gLookahead: 'positive lookahead starts — this pattern must follow',
      gNegLookahead: 'negative lookahead starts — this pattern must not follow',
      gLookbehind: 'positive lookbehind starts — this pattern must come just before',
      gNegLookbehind: 'negative lookbehind starts — this pattern must not come just before',
      gEnd: 'end of group',
      gStray: 'unmatched closing parenthesis',
      groupWhole: 'the whole group: ',
      anchorStart: '^ — start of the text (with the m flag: start of each line)',
      anchorStartM: '^ — start of each line',
      anchorEnd: '$ — end of the text (with the m flag: end of each line)',
      anchorEndM: '$ — end of each line',
      dot: '. — any character except a newline',
      dotS: '. — any character including newlines',
      alt: '| — either the left side or the right side',
      q0: 'zero or more times',
      q1: 'one or more times',
      qOpt: 'zero or one time (optional)',
      qExact: 'exactly {n} times',
      qAtLeast: '{n} or more times',
      qRange: '{n} to {m} times',
      lazy: ' — as few as possible (lazy)',
      arrow: ' → ',
      wRedos: 'Nested repetition (like (a+)+) found. Long input can make matching explode.',
      wTrunc: 'Input was over {max} characters, so only the beginning was checked.',
      eFlags: 'Only the flags g, i, m, s, u are supported.',
      eSyntax: 'Regular expression syntax error: {msg}'
    }
  };

  // ---- 문자 클래스 [ ... ] 설명 ---------------------------------------------
  function findClassEnd(pattern, i) {
    var j = i + 1;
    if (pattern.charAt(j) === '^') j++;
    if (pattern.charAt(j) === ']') j++;
    while (j < pattern.length) {
      var ch = pattern.charAt(j);
      if (ch === '\\') { j += 2; continue; }
      if (ch === ']') return j + 1;
      j++;
    }
    return pattern.length;
  }

  function describeClass(raw, L) {
    var closed = raw.length > 1 && raw.charAt(raw.length - 1) === ']';
    var body = raw.slice(1, closed ? raw.length - 1 : raw.length);
    var neg = body.charAt(0) === '^';
    if (neg) body = body.slice(1);
    if (!body) return neg ? L.classNotGeneric : L.classGeneric;
    var pieces = [], lit = '';
    function flushLit() { if (lit) { pieces.push(fmt(L.pLiteral, { t: lit })); lit = ''; } }
    var j = 0;
    while (j < body.length) {
      var ch = body.charAt(j);
      if (ch === '\\') {
        var c = body.charAt(j + 1);
        if ('dDwWsS'.indexOf(c) >= 0) { flushLit(); pieces.push(L[c]); j += 2; continue; }
        if (c === 'n') { lit += '\\n'; j += 2; continue; }
        lit += (c || '\\'); j += 2; continue;
      }
      if (j + 2 < body.length && body.charAt(j + 1) === '-' && ch !== '-') {
        var a = ch, z = body.charAt(j + 2);
        flushLit();
        if (a === '0' && z === '9') pieces.push(L.pDigit);
        else if (a === 'a' && z === 'z') pieces.push(L.pLower);
        else if (a === 'A' && z === 'Z') pieces.push(L.pUpper);
        else if (a === '가' && z === '힣') pieces.push(L.pHangul);
        else pieces.push(fmt(L.pRange, { a: a, z: z }));
        j += 3;
        continue;
      }
      lit += ch;
      j++;
    }
    flushLit();
    if (!pieces.length) return neg ? L.classNotGeneric : L.classGeneric;
    return fmt(neg ? L.classNotOne : L.classOne, { list: pieces.join(', ') });
  }

  // ---- 이스케이프 \... 설명 --------------------------------------------------
  function readEscape(pattern, i, L) {
    if (i + 1 >= pattern.length) return { text: '\\', kind: 'char', desc: fmt(L.literalEsc, { t: '\\' }) };
    var c = pattern.charAt(i + 1);
    var two = pattern.slice(i, i + 2);
    if ('dDwWsS'.indexOf(c) >= 0) return { text: two, kind: 'escape', desc: L[c] };
    if (c === 'b' || c === 'B') return { text: two, kind: 'anchor', desc: L[c] };
    if (c === 'n') return { text: two, kind: 'escape', desc: L.n };
    if (c === 't') return { text: two, kind: 'escape', desc: L.t };
    if (c === 'r') return { text: two, kind: 'escape', desc: L.r };
    if (c === 'f') return { text: two, kind: 'escape', desc: L.f };
    if (c === 'v') return { text: two, kind: 'escape', desc: L.v };
    if (c === '0' && !/[0-9]/.test(pattern.charAt(i + 2))) return { text: two, kind: 'escape', desc: L.nul };
    if (/[1-9]/.test(c)) {
      var j = i + 2;
      while (j < pattern.length && j < i + 3 && /[0-9]/.test(pattern.charAt(j))) j++;
      var num = pattern.slice(i + 1, j);
      return { text: pattern.slice(i, j), kind: 'backref', desc: fmt(L.backref, { n: num }) };
    }
    if (c === 'u') {
      var m = /^\\u\{([0-9a-fA-F]+)\}|^\\u([0-9a-fA-F]{4})/.exec(pattern.slice(i));
      if (m) {
        var hex = m[1] || m[2];
        return { text: m[0], kind: 'escape', desc: fmt(L.hexU, { hex: hex.toUpperCase() }) };
      }
    }
    if (c === 'x') {
      var mx = /^\\x([0-9a-fA-F]{2})/.exec(pattern.slice(i));
      if (mx) return { text: mx[0], kind: 'escape', desc: fmt(L.hexX, { hex: mx[1].toUpperCase() }) };
    }
    if (c === 'p' || c === 'P') {
      var mp = /^\\[pP]\{[^}]*\}/.exec(pattern.slice(i));
      if (mp) return { text: mp[0], kind: 'escape', desc: fmt(L.unicodeProp, { p: mp[0].slice(3, -1) }) };
    }
    if (c === 'k') {
      var mk = /^\\k<([^>]+)>/.exec(pattern.slice(i));
      if (mk) return { text: mk[0], kind: 'backref', desc: fmt(L.namedBackref, { name: mk[1] }) };
    }
    if (c === 'c') {
      var mc = /^\\c([A-Za-z])/.exec(pattern.slice(i));
      if (mc) return { text: mc[0], kind: 'escape', desc: fmt(L.ctrl, { c: mc[1].toUpperCase() }) };
    }
    return { text: two, kind: 'escape', desc: fmt(L.literalEsc, { t: c }) };
  }

  // ---- 그룹 여는 괄호 --------------------------------------------------------
  function openGroup(rest, groupNo, L) {
    if (rest.indexOf('(?:') === 0) return { text: '(?:', kind: 'group', capture: false, desc: L.gNonCap };
    if (rest.indexOf('(?=') === 0) return { text: '(?=', kind: 'group', capture: false, desc: L.gLookahead };
    if (rest.indexOf('(?!') === 0) return { text: '(?!', kind: 'group', capture: false, desc: L.gNegLookahead };
    if (rest.indexOf('(?<=') === 0) return { text: '(?<=', kind: 'group', capture: false, desc: L.gLookbehind };
    if (rest.indexOf('(?<!') === 0) return { text: '(?<!', kind: 'group', capture: false, desc: L.gNegLookbehind };
    var m = /^\(\?<([A-Za-z_$][\w$]*)>/.exec(rest);
    if (m) return { text: m[0], kind: 'group', capture: true, desc: fmt(L.gNamed, { n: groupNo + 1, name: m[1] }) };
    if (rest.charAt(1) === '?') return null;
    return { text: '(', kind: 'group', capture: true, desc: fmt(L.gOpen, { n: groupNo + 1 }) };
  }

  // ---- 수량자 (* + ? {n,m}) --------------------------------------------------
  function readQuantifier(pattern, i, L) {
    var ch = pattern.charAt(i);
    if (ch === '*' || ch === '+' || ch === '?') {
      var base = ch === '*' ? L.q0 : ch === '+' ? L.q1 : L.qOpt;
      var text = ch;
      if (pattern.charAt(i + 1) === '?') { text = ch + '?'; base += L.lazy; }
      return { text: text, desc: base };
    }
    var m = /^\{(\d+)(,(\d*))?\}(\?)?/.exec(pattern.slice(i));
    if (!m) return null;
    var desc;
    if (m[3] === undefined) desc = fmt(L.qExact, { n: m[1] });
    else if (m[3] === '') desc = fmt(L.qAtLeast, { n: m[1] });
    else desc = fmt(L.qRange, { n: m[1], m: m[3] });
    if (m[4]) desc += L.lazy;
    return { text: m[0], desc: desc };
  }

  function applyQuantifier(out, qtext, qdesc, L) {
    var last = out[out.length - 1];
    if (!last) return;
    last.text += qtext;
    if (last.kind === 'groupEnd') last.desc = L.groupWhole + qdesc;
    else last.desc += L.arrow + qdesc;
  }

  // ---- 패턴 → 토큰 목록 + 쉬운 설명 -----------------------------------------
  function explain(pattern, lang, flags) {
    lang = lang === 'en' ? 'en' : 'ko';
    var L = TXT[lang];
    pattern = String(pattern == null ? '' : pattern);
    var f = sanitizeFlags(flags);
    var out = [];
    var i = 0, n = pattern.length, groupNo = 0;
    var stack = [];
    var lit = '';

    function flushLit() {
      if (!lit) return;
      var desc = lit.length > 1 ? fmt(L.literalRun, { t: lit }) : fmt(L.literalOne, { t: lit });
      out.push({ text: lit, kind: 'char', desc: desc });
      lit = '';
    }

    while (i < n) {
      var ch = pattern.charAt(i);
      if (ch === '\\') {
        flushLit();
        var esc = readEscape(pattern, i, L);
        out.push({ text: esc.text, kind: esc.kind, desc: esc.desc });
        i += esc.text.length;
        continue;
      }
      if (ch === '[') {
        flushLit();
        var end = findClassEnd(pattern, i);
        var raw = pattern.slice(i, end);
        out.push({ text: raw, kind: 'class', desc: describeClass(raw, L) });
        i = end;
        continue;
      }
      if (ch === '(') {
        flushLit();
        var g = openGroup(pattern.slice(i), groupNo, L);
        if (g) {
          if (g.capture) groupNo++;
          out.push({ text: g.text, kind: 'group', desc: g.desc });
          stack.push(true);
          i += g.text.length;
          continue;
        }
        lit += ch; i++; continue;
      }
      if (ch === ')') {
        flushLit();
        var hadOpen = stack.length > 0;
        if (hadOpen) stack.pop();
        out.push({ text: ')', kind: 'groupEnd', desc: hadOpen ? L.gEnd : L.gStray });
        i++;
        continue;
      }
      if (ch === '^' || ch === '$') {
        flushLit();
        var desc = ch === '^' ? (f.indexOf('m') >= 0 ? L.anchorStartM : L.anchorStart)
                             : (f.indexOf('m') >= 0 ? L.anchorEndM : L.anchorEnd);
        out.push({ text: ch, kind: 'anchor', desc: desc });
        i++;
        continue;
      }
      if (ch === '.') {
        flushLit();
        out.push({ text: '.', kind: 'dot', desc: f.indexOf('s') >= 0 ? L.dotS : L.dot });
        i++;
        continue;
      }
      if (ch === '|') {
        flushLit();
        out.push({ text: '|', kind: 'alt', desc: L.alt });
        i++;
        continue;
      }
      if (ch === '*' || ch === '+' || ch === '?' || ch === '{') {
        var q = readQuantifier(pattern, i, L);
        if (q) {
          flushLit();
          if (out.length) applyQuantifier(out, q.text, q.desc, L);
          else out.push({ text: q.text, kind: 'char', desc: fmt(L.literalOne, { t: q.text }) });
          i += q.text.length;
          continue;
        }
      }
      lit += ch;
      i++;
    }
    flushLit();
    return out;
  }

  // ---- 캡처 그룹 개수·이름 ---------------------------------------------------
  function groupInfo(pattern) {
    pattern = String(pattern == null ? '' : pattern);
    var names = [], count = 0, inClass = false;
    for (var i = 0; i < pattern.length; i++) {
      var ch = pattern.charAt(i);
      if (ch === '\\') { i++; continue; }
      if (inClass) { if (ch === ']') inClass = false; continue; }
      if (ch === '[') { inClass = true; continue; }
      if (ch === '(') {
        if (pattern.charAt(i + 1) === '?') {
          var m = /^\(\?<([A-Za-z_$][\w$]*)>/.exec(pattern.slice(i));
          if (m) { count++; names.push(m[1]); }
        } else {
          count++;
          names.push('');
        }
      }
    }
    return { count: count, names: names };
  }

  // ---- 위험한 겹친 반복 찾기 ((a+)+, (a*)*, (a+){2,} 등) ---------------------
  function unboundedAt(pattern, i) {
    var next = pattern.charAt(i);
    if (next === '*' || next === '+') return true;
    if (next === '{') {
      var m = /^\{(\d+)(,(\d*))?\}/.exec(pattern.slice(i));
      if (m && m[3] === '') return true;   // {n,} — 끝없이 반복
    }
    return false;
  }

  function detectRedos(pattern) {
    var stack = [];
    var inClass = false;
    for (var i = 0; i < pattern.length; i++) {
      var ch = pattern.charAt(i);
      if (ch === '\\') { i++; continue; }
      if (inClass) { if (ch === ']') inClass = false; continue; }
      if (ch === '[') { inClass = true; continue; }
      if (ch === '(') {
        stack.push({ unbounded: false });
        var rest = pattern.slice(i);
        var pm = /^\(\?(?:[:=!]|<[=!])/.exec(rest);
        if (pm) { i += pm[0].length - 1; continue; }
        var nm = /^\(\?<[A-Za-z_$][\w$]*>/.exec(rest);
        if (nm) { i += nm[0].length - 1; continue; }
        continue;
      }
      if (ch === ')') {
        var g = stack.pop();
        if (!g) continue;
        var rep = unboundedAt(pattern, i + 1);
        if (rep && g.unbounded) return true;
        if (stack.length && (g.unbounded || rep)) stack[stack.length - 1].unbounded = true;
        continue;
      }
      if (ch === '*' || ch === '+' || ch === '{') {
        if (unboundedAt(pattern, i) && stack.length) stack[stack.length - 1].unbounded = true;
      }
    }
    return false;
  }

  // ---- 매칭·캡처 그룹·치환 미리보기 ------------------------------------------
  function matchObj(m) {
    var groups = [];
    for (var i = 1; i < m.length; i++) groups.push(m[i] === undefined ? null : m[i]);
    var named = null;
    if (m.groups) {
      named = {};
      for (var k in m.groups) {
        if (Object.prototype.hasOwnProperty.call(m.groups, k)) {
          named[k] = m.groups[k] === undefined ? null : m.groups[k];
        }
      }
    }
    return { index: m.index, end: m.index + m[0].length, text: m[0], groups: groups, named: named };
  }

  function run(pattern, flags, text, replacement) {
    pattern = String(pattern == null ? '' : pattern);
    var rawFlags = String(flags == null ? '' : flags);
    var f = sanitizeFlags(rawFlags);
    var gi = groupInfo(pattern);
    if (rawFlags.replace(/[gimsu]/g, '').length) {
      return { ok: false, error: { code: 'flags', ko: TXT.ko.eFlags, en: TXT.en.eFlags }, groupCount: gi.count, groupNames: gi.names };
    }
    text = String(text == null ? '' : text);
    replacement = String(replacement == null ? '' : replacement);
    var base = {
      ok: true, matches: [], count: 0, groupCount: gi.count, groupNames: gi.names,
      replaced: null, replaceError: null, warnings: [], truncated: false, blocked: false, more: false, empty: false
    };
    if (pattern === '') {
      base.empty = true;
      base.replaced = text;
      return base;
    }
    var re;
    try {
      re = new RegExp(pattern, f);
    } catch (e) {
      return {
        ok: false,
        error: { code: 'syntax', ko: fmt(TXT.ko.eSyntax, { msg: e.message }), en: fmt(TXT.en.eSyntax, { msg: e.message }) },
        groupCount: gi.count, groupNames: gi.names
      };
    }
    var risky = detectRedos(pattern);
    var warnings = [];
    if (risky) warnings.push({ code: 'redos', ko: TXT.ko.wRedos, en: TXT.en.wRedos });
    if (text.length > MAX_TEXT) {
      text = text.slice(0, MAX_TEXT);
      base.truncated = true;
      warnings.push({ code: 'truncated', ko: fmt(TXT.ko.wTrunc, { max: MAX_TEXT }), en: fmt(TXT.en.wTrunc, { max: MAX_TEXT }) });
    }
    base.warnings = warnings;

    // 안전 가드: 겹친 반복 패턴에 4,000자를 넘는 입력은 실행하지 않습니다.
    if (risky && text.length > REDOS_SAFE_TEXT) {
      base.blocked = true;
      base.reason = 'redos';
      return base;
    }

    var matches = [];
    var more = false;
    var m;
    if (f.indexOf('g') >= 0) {
      var guard = 0;
      while ((m = re.exec(text)) !== null) {
        matches.push(matchObj(m));
        if (matches.length >= MAX_MATCHES) { more = true; break; }
        if (m[0] === '') {
          var at = re.lastIndex;
          if (at >= text.length) break;
          var cp = text.codePointAt ? text.codePointAt(at) : text.charCodeAt(at);
          re.lastIndex += (f.indexOf('u') >= 0 && cp > 0xffff) ? 2 : 1;
        }
        if (++guard > MAX_MATCHES * 2) break;
      }
    } else {
      m = re.exec(text);
      if (m) matches.push(matchObj(m));
    }
    base.matches = matches;
    base.count = matches.length;
    base.more = more;

    try {
      var re2 = new RegExp(pattern, f);
      base.replaced = text.replace(re2, replacement);
    } catch (e2) {
      base.replaced = null;
      base.replaceError = { ko: e2.message, en: e2.message };
    }
    return base;
  }

  // ---- 자주 쓰는 패턴 프리셋 -------------------------------------------------
  var PRESETS = [
    {
      id: 'email', ko: '이메일', en: 'Email',
      pattern: '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}', flags: 'g',
      sample: '문의는 hello@monomint.kr 또는 support@example.com 으로 보내 주세요.',
      sampleEn: 'Questions? Write to hello@monomint.kr or support@example.com.'
    },
    {
      id: 'phone', ko: '전화번호', en: 'Phone number',
      pattern: '01[016789]-?\\d{3,4}-?\\d{4}', flags: 'g',
      sample: '연락처 010-1234-5678 또는 01198765432 로 연락 주세요.',
      sampleEn: 'Call 010-1234-5678 or 01198765432 for details.'
    },
    {
      id: 'url', ko: 'URL', en: 'URL',
      pattern: 'https?://[^\\s<>"\']+', flags: 'g',
      sample: 'https://monomint-lab.github.io/Monomint.Services/ 와 http://example.com/a?b=1 을 열어 보세요.',
      sampleEn: 'Open https://monomint-lab.github.io/Monomint.Services/ or http://example.com/a?b=1 to see both.'
    },
    {
      id: 'date', ko: '날짜', en: 'Date',
      pattern: '\\d{4}[-./]\\d{1,2}[-./]\\d{1,2}', flags: 'g',
      sample: '2027-01-02, 2026.12.31, 2025/03/27 세 날짜를 비교해요.',
      sampleEn: 'Compare 2027-01-02, 2026.12.31 and 2025/03/27 in one line.'
    },
    {
      id: 'korean', ko: '한글만', en: 'Korean only',
      pattern: '[가-힣]+', flags: 'g',
      sample: 'Hello 안녕하세요 MonoMint 도구함 2027',
      sampleEn: 'Hello 안녕하세요 MonoMint 도구함 2027'
    },
    {
      id: 'comma', ko: '숫자 콤마', en: 'Number with commas',
      pattern: '\\d{1,3}(?:,\\d{3})+', flags: 'g',
      sample: '매출 1,234,567원 · 비용 12,000원 · 그냥 숫자 1234',
      sampleEn: 'Revenue 1,234,567 won · cost 12,000 won · plain 1234'
    },
    {
      id: 'html', ko: 'HTML 태그', en: 'HTML tag',
      pattern: '<([a-zA-Z][a-zA-Z0-9]*)\\b[^>]*>', flags: 'g',
      sample: '<div class="card"><h2>제목</h2><img src="a.png" alt="그림"></div>',
      sampleEn: '<div class="card"><h2>Title</h2><img src="a.png" alt="pic"></div>'
    },
    {
      id: 'hashtag', ko: '해시태그', en: 'Hashtag',
      pattern: '#([^\\s#]+)', flags: 'g',
      sample: '#MonoMint #도구함 디자인 #색대비 팁',
      sampleEn: '#MonoMint #tools design #contrast tip'
    }
  ];

  var api = {
    explain: explain,
    run: run,
    groupInfo: groupInfo,
    detectRedos: detectRedos,
    sanitizeFlags: sanitizeFlags,
    presets: PRESETS,
    MAX_MATCHES: MAX_MATCHES,
    MAX_TEXT: MAX_TEXT,
    REDOS_SAFE_TEXT: REDOS_SAFE_TEXT
  };
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.RegexStudio = api;
})(typeof window !== 'undefined' ? window : globalThis);
