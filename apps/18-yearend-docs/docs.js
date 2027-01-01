/* MonoMint · 연말정산 서류 챙김이 — rules (v1.0.1)
   2026년 귀속(2027년 1월 연말정산) 기준. Pure functions, no DOM, no network.
   Browser: window.YearEndDocs. Node: module.exports (tests/docs.test.js).

   It never computes a refund or a credit amount, and it takes no personal
   data: only which situation buttons were pressed.

   Sources (checked 2026-12-16, noted in the plan 「연말정산 서류·학원비
   챙김이 계획서 (확정)」):
   - 국세청 교육비 세액공제 안내: 9세 미만 또는 2학년 이하 초등학생의
     예능학원 수강료·체육시설 이용료 공제 가능('26.1.1. 이후 지출분부터).
     취학 전 아동·초중고생 1명당 연 300만 원 한도(학교 교육비와 합산).
   - 국세상담센터 Q&A 39: 과세기간 종료일(2026.12.31.) 현재 기준. 취학 전
     아동은 월 단위·주 1회 이상 일반 학원비도 공제 가능, 백화점
     문화센터·사회복지관·국외 학원은 제외.
   - 국세청 간소화 미제공 안내: 안경·콘택트렌즈, 보청기, 취학 전 아동
     학원·체육시설, 교복, 전자기부금 외 기부금 등은 빠질 수 있음.
   - 국세청 간소화 보도자료(2026.1.14, 2025년 귀속 표): 전자기부금영수증 ○,
     그 외 기부금 △, 공공임대주택 사업자 월세 ○, 신용카드 월세 △, 선글라스는
     공제 대상 아님. △ = 자율 제출이라 조회되지 않을 수 있음.
   - 국세청 월세액 세액공제 안내: 무주택 세대의 세대주 등, 임대차계약서
     주소지와 주민등록표 주소지가 같아야 함, 서류 3종.
   쪼꼬의 대조(노션 「[2] … 공식 안내 대조 - 다른 점」)를 위 출처로 다시
   확인해 반영했고, 출처에서 확인하지 못한 것은 "국세청에서 확인하세요"로
   둡니다. Anything the pages leave open is status 'check' (국세청 확인). */
(function (root) {
  'use strict';

  var CHECK_LINE = '애매하면 국세청(홈택스 또는 국번 없이 126)에서 확인하세요';
  var DISCLAIMER = '참고용 안내이며 실제 공제 가능 여부와 일정은 국세청(126) 및 회사 연말정산 안내를 확인하세요';
  var DUP_LINE = '간소화에 이미 나온 금액을 종이 영수증으로 한 번 더 넣지 마세요(중복 공제).';
  /* 국세청 보도참고자료(2026-12-16) 참고3 주요 일정 — 확정된 2027년 날짜. */
  var SCHEDULE = '국세청이 발표한 2027년 일정은 이래요. 간소화 서비스는 1월 15일(금) 개통(공제자료 46종), 조회되지 않는 의료비 신고센터는 1월 15~17일 운영해요. 일괄제공을 쓰는 회사는 1월 14일(목)까지 근로자 명단을 등록하고, 근로자는 1월 19일(화)까지 동의하며, 국세청은 1월 20일(수) 회사에 자료를 줘요. 세부 일정은 국세청이 1월 중 다시 안내할 예정이에요.';

  /* Child stage, as of 2026-12-31. */
  var STAGES = [
    { id: 'none',      label: '해당 없음' },
    { id: 'preschool', label: '취학 전 아동' },
    { id: 'elem12',    label: '초등 1·2학년' },
    { id: 'elem3u9',   label: '초등 3학년 이상, 만 9세 미만' },
    { id: 'elem3plus', label: '초등 3학년 이상, 만 9세 이상' },
    { id: 'secondary', label: '중·고등학생' }
  ];
  /* Where the money went. */
  var ACADEMIES = [
    { id: 'arts',    label: '예체능 학원·체육시설', hint: '태권도·피아노·미술·수영 등' },
    { id: 'subject', label: '교과 학원', hint: '영어·수학·국어 등' },
    { id: 'culture', label: '문화센터·복지관 강좌', hint: '백화점 문화센터, 사회복지관' },
    { id: 'abroad',  label: '국외 학원', hint: '' }
  ];
  /* Other situations that often miss the 간소화 data. */
  var SITUATIONS = [
    { id: 'uniform',  label: '중·고등학생 교복·체육복을 샀어요' },
    { id: 'glasses',  label: '시력교정용 안경·콘택트렌즈를 샀어요' },
    { id: 'aid',      label: '보청기·장애인 보장구를 샀어요' },
    { id: 'rent',     label: '월세를 계좌이체로 냈어요' },
    { id: 'donation', label: '종이 영수증으로 기부했어요' },
    { id: 'jobchange', label: '올해 회사를 옮겼어요' }
  ];

  var DUE = '회사 연말정산 서류 마감일 전(마감일은 회사 안내 확인)';
  var DOCS = {
    academy:  { title: '학원·체육시설 교육비', where: '아이가 다닌 학원·체육시설', paper: '교육비 납입증명서', due: DUE,
                more: '취학 전 아동 학원비는 자율 제출이라 간소화에 나오지 않을 수 있어요. 초1·2 예체능 학원비가 간소화에 나오는지는 아직 발표 전이니 국세청에서 확인하세요.' },
    uniform:  { title: '교복·체육복 구입비', where: '교복을 산 판매점', paper: '교복 구입 영수증(학생 이름이 적힌 것)', due: DUE,
                more: '자율 제출이라 간소화에 나오지 않을 수 있어요. 학교에서 단체로 산 경우나 정확한 서류 이름은 국세청에서 확인하세요.' },
    glasses:  { title: '안경·콘택트렌즈 구입비', where: '구입한 안경원', paper: '사용자 이름과 시력교정용임이 적힌 영수증', due: DUE,
                more: '자율 제출이라 간소화에 나오지 않을 수 있어요. 선글라스는 간소화에 떠도 공제 대상이 아니에요. 의료비지급명세서를 함께 내야 하는지는 회사 안내나 국세청에서 확인하세요.' },
    aid:      { title: '보청기·장애인 보장구 구입비', where: '구입한 판매처', paper: '사용자 이름이 적힌 구입 영수증', due: DUE,
                more: '보청기는 자율 제출이라 간소화에 나오지 않을 수 있어요. 처방받은 의료기기는 필요한 서류가 다를 수 있으니 국세청에서 확인하세요.' },
    rent:     { title: '월세(계좌이체)', where: '등본은 정부24·주민센터, 계약서 사본과 이체 내역은 내가 보관한 것(이체 내역은 은행 앱)', paper: '주민등록표 등본, 임대차계약서 사본, 월세 이체 내역', due: DUE,
                more: '무주택 세대의 세대주 등이어야 하고, 임대차계약서 주소와 주민등록표 주소가 같아야 해요. 개인 집주인에게 이체한 월세는 간소화에 나오지 않을 수 있고, 공공임대주택 사업자에게 낸 월세는 간소화에 나와요. 해당되는지 애매하면 국세청에서 확인하세요.' },
    donation: { title: '기부금(종이 영수증)', where: '기부한 단체·종교단체', paper: '기부금 영수증', due: DUE,
                more: '전자기부금영수증으로 받은 기부금은 간소화에 나와요. 그 밖의 기부금은 나오지 않을 수 있어요.' },
    prevjob:  { title: '전 회사 근로소득', where: '올해 다녔던 전 회사', paper: '근로소득 원천징수영수증', due: DUE,
                more: '간소화 서류가 아니라 전 회사에서 받는 서류예요. 홈택스에서 조회되는지는 국세청에서 확인하세요.' }
  };
  var DOC_ORDER = ['academy', 'uniform', 'glasses', 'aid', 'rent', 'donation', 'prevjob'];
  var SIT_DOC = { uniform: 'uniform', glasses: 'glasses', aid: 'aid', rent: 'rent', donation: 'donation', jobchange: 'prevjob' };

  function has(list, id) { return list.some(function (x) { return x.id === id; }); }

  /* One verdict for one stage x one kind of academy.
     status: 'yes' 공제 대상이 될 수 있음 · 'no' 대상 아님 · 'check' 국세청 확인 */
  function academyVerdict(stage, kind) {
    if (!has(STAGES, stage) || stage === 'none' || !has(ACADEMIES, kind)) return null;
    if (kind === 'abroad') return { status: 'no', code: 'abroad' };
    if (stage === 'preschool') {
      if (kind === 'arts') return { status: 'yes', code: 'pre_arts' };
      if (kind === 'subject') return { status: 'yes', code: 'pre_subject' };
      return { status: 'no', code: 'pre_culture' };
    }
    if (stage === 'elem12' || stage === 'elem3u9') {
      if (kind === 'arts') return { status: 'yes', code: stage === 'elem12' ? 'el_arts' : 'el_arts_age' };
      if (kind === 'subject') return { status: 'no', code: 'el_subject' };
      return { status: 'check', code: 'el_culture' };
    }
    return { status: 'no', code: stage === 'secondary' ? 'sec' : 'el_old' };
  }

  var VERDICT_TEXT = {
    pre_arts: '취학 전 아동의 예체능 학원·체육시설비는 교육비 공제 대상이 될 수 있어요.',
    pre_subject: '취학 전 아동은 월 단위로 주 1회 이상 다닌 교과 학원비도 공제 대상이 될 수 있어요.',
    pre_culture: '백화점 문화센터·사회복지관 강좌는 취학 전 아동 학원비 공제에서 빠져요.',
    el_arts: '2026년 12월 31일 기준 초등 2학년 이하면 나이와 상관없이 예체능 학원·체육시설비가 공제 대상이 될 수 있어요(2026년 1월 1일 이후 낸 돈부터). 월 단위·주 1회 이상 과정이어야 하는지는 국세청에서 확인하세요.',
    el_arts_age: '3학년 이상이어도 2026년 12월 31일에 만 9세 미만이면 예체능 학원·체육시설비가 공제 대상이 될 수 있어요(2026년 1월 1일 이후 낸 돈부터). 월 단위·주 1회 이상 과정이어야 하는지는 국세청에서 확인하세요.',
    el_subject: '초등학생 교과 학원비(영어·수학 등)는 공제 대상이 아니에요. 예체능 학원·체육시설만 해당돼요.',
    el_culture: '문화센터·복지관 강좌가 예능학원이나 체육시설로 등록돼 있는지에 따라 달라요. 국세청에 확인하세요.',
    el_old: '초등 3학년 이상이면서 2026년 12월 31일에 만 9세 이상이면 학원비는 공제 대상이 아니에요.',
    sec: '중·고등학생 학원비는 공제 대상이 아니에요(학교 교육비·교복은 따로 확인).',
    abroad: '국외 학원비는 공제 대상이 아니에요.'
  };

  function uniq(a) {
    var seen = {}, out = [];
    (a || []).forEach(function (x) { if (!seen[x]) { seen[x] = 1; out.push(x); } });
    return out;
  }

  /* input: { stage: 'elem12', academies: ['arts'], situations: ['glasses'] }
     Unknown ids are ignored. Same input, same output. */
  function check(raw) {
    raw = raw || {};
    var stage = has(STAGES, raw.stage) ? raw.stage : 'none';
    var kinds = stage === 'none' ? [] : uniq(raw.academies).filter(function (k) { return has(ACADEMIES, k); });
    kinds.sort(function (a, b) { return ACADEMIES.map(function (x) { return x.id; }).indexOf(a) - ACADEMIES.map(function (x) { return x.id; }).indexOf(b); });
    var sits = uniq(raw.situations).filter(function (s) { return has(SITUATIONS, s); });

    var verdicts = kinds.map(function (k) {
      var v = academyVerdict(stage, k);
      return { kind: k, status: v.status, code: v.code, text: VERDICT_TEXT[v.code] };
    });
    var docIds = {};
    if (verdicts.some(function (v) { return v.status !== 'no'; })) docIds.academy = 1;
    sits.forEach(function (s) { docIds[SIT_DOC[s]] = 1; });
    var docs = DOC_ORDER.filter(function (id) { return docIds[id]; }).map(function (id) {
      var d = DOCS[id];
      return { id: id, title: d.title, where: d.where, paper: d.paper, due: d.due, more: d.more || '' };
    });
    var notes = [];
    if (docIds.academy) notes.push('학원비는 학교 교육비 등과 합쳐 아이 1명당 연 300만 원까지 공제 대상이 돼요(금액 계산은 하지 않아요).');
    return {
      stage: stage,
      verdicts: verdicts,
      docs: docs,
      notes: notes,
      empty: !verdicts.length && !docs.length
    };
  }

  /* Plain text for the copy button: no amounts, nothing personal. */
  function listText(r) {
    var lines = ['[연말정산 서류 챙김이] 2026년 귀속 챙길 서류'];
    if (r.verdicts.length) {
      lines.push('', '학원비 공제');
      r.verdicts.forEach(function (v) {
        var a = ACADEMIES.filter(function (x) { return x.id === v.kind; })[0];
        lines.push('- ' + a.label + ': ' + ({ yes: '대상이 될 수 있음', no: '대상 아님', check: '국세청 확인' })[v.status]);
      });
    }
    if (r.docs.length) {
      lines.push('', '챙길 서류');
      r.docs.forEach(function (d, i) {
        lines.push((i + 1) + '. ' + d.title, '   발급처: ' + d.where, '   서류: ' + d.paper, '   기한: ' + d.due);
        if (d.more) lines.push('   참고: ' + d.more);
      });
    }
    lines.push('', DUP_LINE, SCHEDULE, CHECK_LINE, DISCLAIMER);
    return lines.join('\n');
  }

  var api = {
    STAGES: STAGES, ACADEMIES: ACADEMIES, SITUATIONS: SITUATIONS, DOCS: DOCS, DOC_ORDER: DOC_ORDER,
    CHECK_LINE: CHECK_LINE, DISCLAIMER: DISCLAIMER, DUP_LINE: DUP_LINE, SCHEDULE: SCHEDULE, VERDICT_TEXT: VERDICT_TEXT,
    academyVerdict: academyVerdict, check: check, listText: listText
  };
  if (root) root.YearEndDocs = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : this);
