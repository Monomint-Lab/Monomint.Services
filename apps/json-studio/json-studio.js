/* JSON 정리소 — 엔진 (순수 함수, 서버·네트워크 없음)
 * 브라우저: <script src="json-studio.js"> 후 window.JsonStudio 사용
 * Node:     require('./json-studio.js')
 *
 * JSON.parse 와 같은 규칙(RFC 8259)으로 읽되, 오류가 나면 몇 번째 줄·칸인지와
 * 쉬운 한국어/영어 설명을 함께 돌려줍니다. 숫자·문자열은 적힌 그대로 보존합니다
 * (큰 정수 12345678901234567890 이나 1.50 표기가 바뀌지 않습니다).
 */
(function (root) {
  'use strict';

  var MAX_DEPTH = 512;   // 이보다 깊이 중첩되면 브라우저가 감당 못 하기 전에 멈춥니다

  // ---- 오류 문구: {code: {ko, en, hintKo, hintEn}} --------------------------
  // {name} 자리는 params 로 채웁니다. 중괄호만 있는 '{' '}' 는 그대로 찍힙니다.
  var MSG = {
    'empty': {
      ko: 'JSON을 붙여넣어 주세요. 비어 있어 검사할 것이 없어요.',
      en: 'Paste some JSON first — there is nothing to check.'
    },
    'comment': {
      ko: "JSON에는 주석을 쓸 수 없어요. // 또는 /* */ 주석을 지워 주세요.",
      en: 'JSON does not allow comments. Remove the // or /* */ comment.',
      hintKo: '메모는 JSON 바깥에 따로 적어 주세요.',
      hintEn: 'Keep notes outside the JSON text.'
    },
    'string.single_quote': {
      ko: "따옴표는 큰따옴표(\")만 쓸 수 있어요. '...' 대신 \"...\"로 적어 주세요.",
      en: "Strings must use double quotes. Replace '...' with \"...\"."
    },
    'quote.smart': {
      ko: '스마트 따옴표(‘ ’ “ ”)가 있어요. 일반 큰따옴표(")로 바꿔 주세요.',
      en: 'Curly (smart) quotes were found. Replace them with straight double quotes (").'
    },
    'string.unterminated': {
      ko: '문자열의 닫는 큰따옴표(")가 없어요.',
      en: 'This string never closes — the closing double quote (") is missing.',
      hintKo: '이 줄에서 따옴표가 짝을 이루는지 세어 보세요.',
      hintEn: 'Count the double quotes on this line — one is unmatched.'
    },
    'string.newline': {
      ko: '문자열이 닫히기 전에 줄이 바뀌었어요. 닫는 큰따옴표(")가 빠졌거나, 줄바꿈을 그대로 넣었을 수 있어요(줄바꿈은 \\n으로 적어요).',
      en: 'The string runs past the end of the line: a closing double quote (") is missing, or a raw line break sits inside it (write \\n instead).'
    },
    'string.bad_escape': {
      ko: '역슬래시(\\) 뒤에 올 수 없는 글자예요. \\", \\\\, \\/, \\b, \\f, \\n, \\r, \\t, \\uXXXX 만 쓸 수 있어요.',
      en: 'Invalid escape. After a backslash only \\", \\\\, \\/, \\b, \\f, \\n, \\r, \\t and \\uXXXX are allowed.',
      hintKo: '파일 경로의 \\ 는 \\\\ 로 적어야 해요.',
      hintEn: 'A backslash in a path has to be written \\\\.'
    },
    'string.bad_unicode': {
      ko: '\\u 뒤에는 16진수 네 자리가 와야 해요. 예: \\u00A9',
      en: '\\u must be followed by four hex digits, e.g. \\u00A9'
    },
    'string.control_char': {
      ko: '문자열 안에 탭·줄바꿈 같은 제어 문자를 그대로 넣을 수 없어요. \\t, \\n처럼 이스케이프로 적어 주세요.',
      en: 'A raw control character (tab or line break) sits inside the string. Write it escaped, e.g. \\t or \\n.'
    },
    'number.bad': {
      ko: '숫자 형식이 올바르지 않아요. 01처럼 0으로 시작하거나, 1.·.5처럼 점이 어긋나거나, 1e처럼 지수가 빠진 숫자는 JSON이 아니에요.',
      en: 'Not a valid JSON number. A leading zero (01), a dangling dot (1. or .5) and an empty exponent (1e) are not allowed.'
    },
    'number.plus': {
      ko: '숫자 앞에는 빼기(-)만 붙일 수 있어요. 플러스(+)는 빼 주세요.',
      en: 'A number may start with a minus sign (-), not a plus (+).'
    },
    'literal.case': {
      ko: 'true, false, null은 모두 소문자로 써야 해요.',
      en: 'true, false and null must be written in lowercase.'
    },
    'literal.bad': {
      ko: 'JSON에는 true, false, null만 값으로 쓸 수 있어요. undefined·NaN·Infinity는 JSON에 없어요.',
      en: 'JSON only has true, false and null as bare values. undefined, NaN and Infinity do not exist in JSON.',
      hintKo: '없는 값은 null로, NaN은 null이나 문자열로 바꿔 보세요.',
      hintEn: 'Replace a missing value with null, and NaN with null or a string.'
    },
    'value.expected': {
      ko: '값이 와야 할 자리에 \'{got}\'가 있어요.',
      en: 'A value was expected here, but \'{got}\' was found.'
    },
    'value.unexpected': {
      ko: '값이 될 수 없는 글자 \'{got}\'예요.',
      en: 'This cannot be a value: \'{got}\'.',
      hintKo: '문자열은 큰따옴표(")로 감싸 주세요. 예: "hello"',
      hintEn: 'Wrap text in double quotes ("), e.g. "hello".'
    },
    'value.end': {
      ko: '값이 와야 할 자리인데 입력이 끝났어요.',
      en: 'The input ended where a value was expected.'
    },
    'key.quote': {
      ko: '키(이름)는 큰따옴표로 감싸야 해요. 예: {"name": "값"}',
      en: 'Object keys must be wrapped in double quotes, e.g. {"name": "value"}.',
      hintKo: '따옴표 없이 적은 키 \'{got}\'에 큰따옴표를 넣어 보세요.',
      hintEn: 'Wrap the unquoted key \'{got}\' in double quotes.'
    },
    'colon.missing': {
      ko: '키 뒤에 콜론(:)이 빠졌어요.',
      en: 'Missing colon (:) after the key.',
      hintKo: '키와 값 사이에 : 를 넣어 주세요. 예: "name": "값"',
      hintEn: 'Put a colon between a key and its value, e.g. "name": "value".'
    },
    'comma.missing': {
      ko: '값 사이에 쉼표(,)가 빠졌어요.',
      en: 'A comma (,) is missing between two items.',
      hintKo: '바로 앞 값 뒤에 쉼표(,)를 넣어 보세요.',
      hintEn: 'Try adding a comma (,) right after the previous value.'
    },
    'comma.trailing': {
      ko: '마지막 쉼표(,)가 남아 있어요. 바로 다음에 오는 } 또는 ] 앞의 쉼표는 JSON에서 허용되지 않아요.',
      en: 'Trailing comma: a comma right before } or ] is not allowed in JSON.',
      hintKo: '이 쉼표를 지우면 바로 유효해질 수 있어요.',
      hintEn: 'Delete this comma and the JSON may be valid right away.'
    },
    'close.mismatch': {
      ko: '{expected}로 닫아야 할 곳에 {got}가 있어요.',
      en: 'Expected {expected} here, but found {got}.'
    },
    'object.unclosed': {
      ko: "여는 중괄호 '{'와 짝이 맞는 닫는 중괄호 '}'가 없어요.",
      en: "The opening '{' has no matching closing '}'.",
      hintKo: "{openLine}번째 줄 {openCol}번째 칸에서 연 '{'를 닫아 주세요. 끝에 '}'를 넣어 보세요.",
      hintEn: "Close the '{' opened at line {openLine}, column {openCol} — add '}' at the end."
    },
    'array.unclosed': {
      ko: "여는 대괄호 '['와 짝이 맞는 닫는 대괄호 ']'가 없어요.",
      en: "The opening '[' has no matching closing ']'.",
      hintKo: "{openLine}번째 줄 {openCol}번째 칸에서 연 '['를 닫아 주세요. 끝에 ']'를 넣어 보세요.",
      hintEn: "Close the '[' opened at line {openLine}, column {openCol} — add ']' at the end."
    },
    'trailing.content': {
      ko: 'JSON 값은 하나만 넣을 수 있는데, 끝난 뒤에 \'{got}\'가 더 있어요.',
      en: 'A JSON document holds a single value, but \'{got}\' follows it.',
      hintKo: 'JSON 하나만 남기고 앞뒤의 설명·글자를 지워 주세요.',
      hintEn: 'Keep a single JSON value and remove anything before or after it.'
    },
    'too.deep': {
      ko: '중첩이 너무 깊어요(안쪽으로 ' + MAX_DEPTH + '단계까지).',
      en: 'Nesting is too deep (limit ' + MAX_DEPTH + ' levels).'
    },
    'too.long': {
      ko: '입력이 너무 길어요(2,000,000자까지).',
      en: 'The input is too long (limit 2,000,000 characters).'
    }
  };

  function fill(tpl, params) {
    if (!params) return tpl;
    return String(tpl).replace(/\{(\w+)\}/g, function (m, k) {
      return (params[k] === undefined || params[k] === null) ? m : String(params[k]);
    });
  }

  // ---- 위치 계산 -------------------------------------------------------------
  function lineCol(text, index) {
    var line = 1, last = -1;
    for (var i = 0; i < index && i < text.length; i++) {
      var c = text.charCodeAt(i);
      if (c === 10) { line++; last = i; }
      else if (c === 13) {
        if (text.charCodeAt(i + 1) === 10) i++;
        line++; last = i;
      }
    }
    return { line: line, column: index - last };
  }

  function showChar(ch) {
    if (ch === undefined || ch === '') return '(끝)';
    if (ch === '\n' || ch === '\r') return '\\n';
    if (ch === '\t') return '\\t';
    return ch;
  }

  function makeError(text, code, index, params, openIndex) {
    var pos = lineCol(text, index);
    var m = MSG[code] || { ko: 'JSON을 읽을 수 없어요.', en: 'Could not read this JSON.' };
    var p = {};
    var open = null;
    if (openIndex !== undefined && openIndex !== null && openIndex >= 0) {
      var op = lineCol(text, openIndex);
      open = { index: openIndex, line: op.line, column: op.column };
      p.openLine = op.line;
      p.openCol = op.column;
    }
    if (params) for (var k in params) p[k] = params[k];
    var err = {
      code: code,
      index: index,
      line: pos.line,
      column: pos.column,
      message: { ko: fill(m.ko, p), en: fill(m.en, p) },
      hint: (m.hintKo || m.hintEn) ? { ko: fill(m.hintKo || m.hintEn, p), en: fill(m.hintEn || m.hintKo, p) } : null
    };
    if (open) err.open = open;
    return err;
  }

  function Fail(err) { this.err = err; }

  // ---- 파서 -------------------------------------------------------------------
  function Parser(text) {
    this.s = text;
    this.i = 0;
    this.n = text.length;
  }

  Parser.prototype.raise = function (code, index, params, openIndex) {
    throw new Fail(makeError(this.s, code, index, params, openIndex));
  };

  Parser.prototype.skipWs = function () {
    var s = this.s, n = this.n, i = this.i;
    while (i < n) {
      var c = s.charCodeAt(i);
      if (c === 32 || c === 9 || c === 10 || c === 13) i++;
      else break;
    }
    this.i = i;
  };

  Parser.prototype.isComment = function (i) {
    return this.s.charAt(i) === '/' && (this.s.charAt(i + 1) === '/' || this.s.charAt(i + 1) === '*');
  };

  Parser.prototype.parse = function (depth) {
    this.skipWs();
    if (this.i >= this.n) this.raise('empty', 0);
    var node = this.value(depth);
    this.skipWs();
    if (this.i < this.n) {
      if (this.isComment(this.i)) this.raise('comment', this.i);
      this.raise('trailing.content', this.i, { got: showChar(this.s.charAt(this.i)) });
    }
    return node;
  };

  Parser.prototype.value = function (depth) {
    if (depth > MAX_DEPTH) this.raise('too.deep', this.i);
    this.skipWs();
    if (this.i >= this.n) this.raise('value.end', this.i);
    var c = this.s.charAt(this.i);
    if (c === '{') return this.object(depth);
    if (c === '[') return this.array(depth);
    if (c === '"') return this.string();
    if (c === '-' || (c >= '0' && c <= '9')) return this.number();
    if (c === '+') this.raise('number.plus', this.i);
    if (c === "'" || c === '\u2018' || c === '\u2019' || c === '\u201c' || c === '\u201d') {
      this.raise(c === "'" ? 'string.single_quote' : 'quote.smart', this.i);
    }
    if (this.isComment(this.i)) this.raise('comment', this.i);
    if (c === '}' || c === ']') this.raise('value.expected', this.i, { got: c });
    if (/[A-Za-z_$]/.test(c)) return this.literal();
    this.raise('value.unexpected', this.i, { got: showChar(c) });
  };

  Parser.prototype.object = function (depth) {
    var open = this.i, s = this.s;
    this.i++;
    var members = [], commaAt = -1, first = true;
    this.skipWs();
    if (s.charAt(this.i) === '}') {
      // '{"a":1,}' 처럼 쉼표가 먼저 잡히는 경우는 아래 루프에서 다룹니다.
      this.i++;
      return { type: 'object', members: members };
    }
    for (;;) {
      this.skipWs();
      if (this.i >= this.n) this.raise('object.unclosed', this.n, null, open);
      var c = s.charAt(this.i);
      if (c === '}') {
        if (!first && commaAt >= 0) this.raise('comma.trailing', commaAt);
        this.i++;
        return { type: 'object', members: members };
      }
      if (this.isComment(this.i)) this.raise('comment', this.i);
      if (c === "'" || c === '\u2018' || c === '\u2019' || c === '\u201c' || c === '\u201d') {
        this.raise(c === "'" ? 'string.single_quote' : 'quote.smart', this.i);
      }
      if (c !== '"') {
        var word = /^[A-Za-z0-9_$]+/.exec(s.slice(this.i, this.i + 40));
        if (c === ']') this.raise('close.mismatch', this.i, { expected: "'}'", got: "']'" });
        this.raise('key.quote', this.i, { got: word ? word[0] : showChar(c) });
      }
      var key = this.string();
      this.skipWs();
      if (this.i >= this.n) this.raise('object.unclosed', this.n, null, open);
      if (s.charAt(this.i) === ':') {
        this.i++;
      } else if (s.charAt(this.i) === ',' || s.charAt(this.i) === '}') {
        this.raise('colon.missing', this.i);
      } else {
        this.raise('colon.missing', this.i);
      }
      this.skipWs();
      if (this.i >= this.n) this.raise('object.unclosed', this.n, null, open);
      var val = this.value(depth + 1);
      members.push({ keyRaw: key.raw, key: key.value, value: val });
      first = false;
      commaAt = -1;
      this.skipWs();
      if (this.i >= this.n) this.raise('object.unclosed', this.n, null, open);
      c = s.charAt(this.i);
      if (c === ',') { commaAt = this.i; this.i++; continue; }
      if (c === '}') {
        this.i++;
        return { type: 'object', members: members };
      }
      if (c === ']') this.raise('close.mismatch', this.i, { expected: "'}'", got: "']'" });
      if (this.isComment(this.i)) this.raise('comment', this.i);
      this.raise('comma.missing', this.i);
    }
  };

  Parser.prototype.array = function (depth) {
    var open = this.i, s = this.s;
    this.i++;
    var items = [], first = true, commaAt = -1;
    this.skipWs();
    if (s.charAt(this.i) === ']') {
      this.i++;
      return { type: 'array', items: items };
    }
    for (;;) {
      this.skipWs();
      if (this.i >= this.n) this.raise('array.unclosed', this.n, null, open);
      var c = s.charAt(this.i);
      if (c === ']') {
        if (!first && commaAt >= 0) this.raise('comma.trailing', commaAt);
        this.i++;
        return { type: 'array', items: items };
      }
      if (c === '}') this.raise('close.mismatch', this.i, { expected: "']'", got: "'}'" });
      if (this.isComment(this.i)) this.raise('comment', this.i);
      items.push(this.value(depth + 1));
      first = false;
      commaAt = -1;
      this.skipWs();
      if (this.i >= this.n) this.raise('array.unclosed', this.n, null, open);
      c = s.charAt(this.i);
      if (c === ',') { commaAt = this.i; this.i++; continue; }
      if (c === ']') { this.i++; return { type: 'array', items: items }; }
      if (c === '}') this.raise('close.mismatch', this.i, { expected: "']'", got: "'}'" });
      if (this.isComment(this.i)) this.raise('comment', this.i);
      this.raise('comma.missing', this.i);
    }
  };

  Parser.prototype.string = function () {
    var s = this.s, open = this.i, j = this.i + 1, n = this.n;
    while (j < n) {
      var c = s.charAt(j), code = s.charCodeAt(j);
      if (c === '"') {
        var raw = s.slice(open, j + 1);
        var value;
        try { value = JSON.parse(raw); } catch (e) { value = raw.slice(1, -1); }
        this.i = j + 1;
        return { type: 'string', raw: raw, value: value };
      }
      if (c === '\\') {
        if (j + 1 >= n) this.raise('string.unterminated', n, null, open);
        var e = s.charAt(j + 1);
        if (e === 'u') {
          var hex = s.slice(j + 2, j + 6);
          if (!/^[0-9a-fA-F]{4}$/.test(hex)) this.raise('string.bad_unicode', j);
          j += 6;
          continue;
        }
        if ('"\\/bfnrt'.indexOf(e) < 0) this.raise('string.bad_escape', j);
        j += 2;
        continue;
      }
      if (code === 10 || code === 13) this.raise('string.newline', j, null, open);
      if (code < 0x20) this.raise('string.control_char', j, null, open);
      j++;
    }
    this.raise('string.unterminated', n, null, open);
  };

  Parser.prototype.number = function () {
    var s = this.s, start = this.i;
    var m = /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/.exec(s.slice(start, start + 400));
    if (!m) {
      // '-' 뒤에 숫자가 없는 경우 등
      this.raise('number.bad', start);
    }
    var end = start + m[0].length;
    var next = s.charAt(end);
    if (next && /[0-9A-Za-z._]/.test(next)) this.raise('number.bad', start);
    this.i = end;
    return { type: 'number', raw: m[0] };
  };

  Parser.prototype.literal = function () {
    var s = this.s, start = this.i;
    var m = /^[A-Za-z_$][A-Za-z0-9_$]*/.exec(s.slice(start, start + 40));
    var word = m ? m[0] : s.charAt(start);
    if (word === 'true' || word === 'false' || word === 'null') {
      this.i = start + word.length;
      return { type: 'literal', raw: word };
    }
    var lower = word.toLowerCase();
    if (lower === 'true' || lower === 'false' || lower === 'null') this.raise('literal.case', start);
    if (lower === 'undefined' || lower === 'nan' || lower === 'infinity') this.raise('literal.bad', start);
    this.raise('value.unexpected', start, { got: word });
  };

  // ---- 직렬화 -----------------------------------------------------------------
  function indentUnit(indent) {
    if (indent === 'tab' || indent === '\t') return '\t';
    if (indent === '4' || indent === 4) return '    ';
    return '  ';
  }

  function compareKeys(a, b) {
    if (a.key === b.key) return 0;
    return a.key < b.key ? -1 : 1;
  }

  function write(node, unit, pretty, depth, sort) {
    var i, pad = '', padIn = '', out;
    if (pretty) {
      pad = new Array(depth + 1).join(unit);
      padIn = pad + unit;
    }
    if (node.type === 'object') {
      var ms = node.members;
      if (sort) ms = ms.slice().sort(compareKeys);
      if (!ms.length) return '{}';
      if (!pretty) {
        out = [];
        for (i = 0; i < ms.length; i++) out.push(ms[i].keyRaw + ':' + write(ms[i].value, unit, false, depth + 1, sort));
        return '{' + out.join(',') + '}';
      }
      out = [];
      for (i = 0; i < ms.length; i++) {
        out.push(padIn + ms[i].keyRaw + ': ' + write(ms[i].value, unit, true, depth + 1, sort));
      }
      return '{\n' + out.join(',\n') + '\n' + pad + '}';
    }
    if (node.type === 'array') {
      var xs = node.items;
      if (!xs.length) return '[]';
      if (!pretty) {
        out = [];
        for (i = 0; i < xs.length; i++) out.push(write(xs[i], unit, false, depth + 1, sort));
        return '[' + out.join(',') + ']';
      }
      out = [];
      for (i = 0; i < xs.length; i++) out.push(padIn + write(xs[i], unit, true, depth + 1, sort));
      return '[\n' + out.join(',\n') + '\n' + pad + ']';
    }
    return node.raw;
  }

  // ---- 바이트 수 (UTF-8) ------------------------------------------------------
  function utf8Length(str) {
    var n = 0;
    for (var i = 0; i < str.length; i++) {
      var c = str.charCodeAt(i);
      if (c < 0x80) n += 1;
      else if (c < 0x800) n += 2;
      else if (c >= 0xd800 && c <= 0xdbff && i + 1 < str.length) { n += 4; i++; }
      else n += 3;
    }
    return n;
  }

  function countLines(str) {
    if (!str) return 0;
    var m = str.match(/\r\n|\r|\n/g);
    return (m ? m.length : 0) + 1;
  }

  // ---- 공개 API ----------------------------------------------------------------
  function stripBom(text) {
    if (typeof text !== 'string') text = text == null ? '' : String(text);
    if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
    return text;
  }

  // parse(text) -> {ok:true, node} | {ok:false, error}
  function parse(text) {
    text = stripBom(text);
    if (text.length > 2000000) return { ok: false, error: makeError(text, 'too.long', 0) };
    try {
      var node = new Parser(text).parse(0);
      return { ok: true, node: node, text: text };
    } catch (e) {
      if (e instanceof Fail) return { ok: false, error: e.err };
      if (e instanceof RangeError) return { ok: false, error: makeError(text, 'too.deep', 0) };
      throw e;
    }
  }

  // format(text, opts) -> {ok:true, out, stats, error:null} | {ok:false, error}
  // opts: {mode:'pretty'|'minify', indent:'2'|'4'|'tab', sort:boolean}
  function format(text, opts) {
    opts = opts || {};
    var p = parse(text);
    if (!p.ok) return { ok: false, out: '', error: p.error, stats: null };
    var pretty = opts.mode !== 'minify';
    var out = write(p.node, indentUnit(opts.indent), pretty, 0, !!opts.sort);
    return {
      ok: true,
      out: out,
      error: null,
      stats: {
        chars: out.length,
        lines: countLines(out),
        bytes: utf8Length(out),
        inBytes: utf8Length(p.text),
        inLines: countLines(p.text.trim() ? p.text : ''),
        type: p.node.type
      }
    };
  }

  function validate(text) {
    var p = parse(text);
    return p.ok ? { ok: true, error: null } : { ok: false, error: p.error };
  }

  var api = {
    parse: parse,
    format: format,
    validate: validate,
    utf8Length: utf8Length,
    lineCol: lineCol,
    MAX_DEPTH: MAX_DEPTH
  };
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.JsonStudio = api;
})(typeof window !== 'undefined' ? window : globalThis);
