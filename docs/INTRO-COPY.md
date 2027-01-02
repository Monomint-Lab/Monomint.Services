# 소개 페이지(포털 첫 화면·카드) 문구 보강안 — 점검과 제안

> 작성: 2027-01-02 · 기준: `main` `fc836d0` · 라이브 `https://monomint-lab.github.io/Monomint.Services/` 직접 열어 확인
> 이 문서는 **문구 제안과 점검 결과만** 담았습니다. 화면 파일(`index.html`·`i18n.js`)은 이 PR에서 바꾸지 않았습니다.

## 0. 다른 초안과 역할 나누기

| 문서 | 다루는 것 | 상태 |
| --- | --- | --- |
| `Monomint.Skills` 이슈 #139 「도구 2종 소개·판매 페이지 초안」 | **05 프롬프트 조립기**와 **photo-shrink(사진 용량 줄이기, 미배포)** 의 판매·랜딩 카피, 무료/Pro 가안 | 초안 |
| 이 문서 | **포털 첫 화면 문구**(제목·설명·첫 문단)와 **포털 카드 13장 문구**의 실제 기능 대조·수정안, 카드가 없는 도구 5개의 소개 한 줄 초안 | 제안 |

- #139의 「두 도구가 같이 쓰는 포지션 문장」(「설치도 회원가입도 없이…」 등)과 「쓰지 말 것」 목록은 그대로 유효하므로 여기서 다시 쓰지 않습니다.
- #139가 다루지 않은 **포털과 나머지 도구**만 여기서 다룹니다.

---

## 1. 포털 첫 화면 — 지금 문구와 빈 곳

`index.html` 머리·첫 문단, `i18n.js`의 `doc.title`·`doc.description`·`h1`·`lede`가 실제로 쓰이는 자리입니다.

### 지금 (KO)

- **title** (`doc.title`): `MonoMint 도구함 — 2027 월급 계산기 · AI 프롬프트 제조기 · 시험지 생성기 · 부모님 인터뷰 질문`
- **meta description** (`doc.description`): `2027년 최신 4대보험 요율로 연봉별 월 실수령액을 비교하는 계산기, 업무용 AI 프롬프트를 5칸으로 조립하는 프롬프트 빌더, 개념·단어장을 빈칸·4지선다·OX 시험지로 바꾸는 시험지 생성기, 부모님께 물어볼 질문 12개로 목소리를 남기는 인터뷰 도구. 설치·회원가입 없이 링크만 열면 바로 쓰고, 입력값은 기기에만 저장됩니다.`
- **h1**: `필요할 때, 꺼내 쓰는 도구.`
- **lede**: `설치도 회원가입도 없이 링크만 열면 바로. 월급 계산기, AI 프롬프트 제조기, 시험지 생성기, 퇴직금·연차수당 계산기, 부모님 인터뷰 질문을 한곳에 모았고, 새 도구가 계속 같은 자리에 추가됩니다.`

### 지금 (EN)

- **title**: `MonoMint Tools — pay calculator, AI prompt builder, exam maker and family interview questions`
- **description**: `Free browser tools from MonoMint: no install, no sign-up. Compare 2026 vs 2027 monthly take-home pay, assemble a five-field prompt for ChatGPT, Claude or Gemini, turn your notes into an exam, and interview your parents with twelve questions in their own voice.`
- **h1**: `When you need it, the tool you reach for.`
- **lede**: `Open a link and start — no install, no sign-up. The pay calculator, the AI prompt builder, the exam maker, the severance calculator and the family interview questions live here, and new tools join them in the same place.`

### 무엇이 비어 있나 (라이브 확인)

1. 첫 문단(lede)은 **5개 도구만** 이름을 댑니다. 화면 카드는 13장, 라이브 도구는 18종(NO.02~24)입니다. 「연금·청약·경조사비·마음 노동·SNS 점검·연말정산·N빵·회의 비용」 8종은 첫 화면 글에 전혀 나오지 않습니다.
2. `doc.title`·`doc.description`도 같은 4~5종만 말합니다(검색 결과에 보이는 문장).
3. lede가 「새 도구가 계속 같은 자리에 추가됩니다」로 끝나는데, 지금 카드는 13장으로 이미 다 찬 화면입니다(문장 자체는 광고가 아니라 운영 설명이라 유지 가능).

### 제안 (KO) — 도구 18종을 묶어서

- **h1** (그대로): `필요할 때, 꺼내 쓰는 도구.`
- **lede** (안):
  `설치도 회원가입도 없이 링크만 열면 바로. <b>2027 월급·퇴직금</b>, <b>연금·청약·연말정산</b>, <b>AI 프롬프트 제조기</b>, <b>시험지 생성기</b>, <b>SNS 글 점검기</b>, <b>부모님 인터뷰 질문</b>까지 — 돈·세금·일·가족 이야기에 꺼내 쓰는 도구 18종을 한곳에 모았습니다.`
- **doc.title** (안, 46자): `MonoMint 도구함 — 월급·퇴직금·연금·청약 계산기, 프롬프트·시험지·SNS 점검`
- **doc.description** (안):
  `설치·회원가입 없이 링크만 열면 쓰는 무료 도구 18종. 2026 vs 2027 월 실수령액과 퇴직금·연차수당, 연금 세액공제 환급액, 청약 가점, 경조사비, 연말정산 서류를 계산하고, AI 프롬프트 조립·시험지 만들기·SNS 글 점검·부모님 인터뷰 질문까지 한곳에서. 입력값은 이 브라우저에만 저장됩니다.`

### 제안 (EN)

- **lede** (안):
  `Open a link and start — no install, no sign-up. <b>2026 vs 2027 pay</b> and <b>severance</b>, <b>pension, housing and year-end tax</b>, the <b>AI prompt builder</b>, the <b>exam maker</b>, <b>post pre-check</b> and <b>family interview questions</b> — 18 tools for money, tax, work and family, all in one place.`
- **doc.title** (안): `MonoMint Tools — pay, severance, pension and housing calculators, prompt builder and more`
- **doc.description** (안):
  `18 free browser tools: no install, no sign-up. Compare 2026 and 2027 take-home pay, work out severance and leave pay, pension tax refunds, housing subscription points, gift money and year-end tax papers — plus an AI prompt builder, an exam maker, a post pre-check and interview questions for your parents. Inputs stay in your browser.`

> 숫자(18종)를 문구에 넣는 것이 부담되면 「18종」을 빼고 「돈·세금·일·가족 이야기에 꺼내 쓰는 도구를 한곳에」로만 써도 됩니다. 도구가 늘면 숫자만 고치면 됩니다.

---

## 2. 포털 카드 문구 점검 (KO 13장 · EN 13장)

기준: 각 도구의 `index.html` 화면·`meta description`·`i18n.js`와 대조(2027-01-02, `main` `fc836d0`).

| 카드 | 지금 문구(요지) | 실제(코드·화면) | 판정 |
| --- | --- | --- | --- |
| NO.02 월급 | 2027년 4대보험 요율 인상 반영, 연봉만 넣으면 끝 | 연봉·비과세 식대(기본 20만)·부양가족·자녀 수(기본값 있음), 고용보험 1.0% 토글 | 맞음 |
| NO.05 프롬프트 | **「프리셋 7종」** | 프리셋 **19종**(기본 7 + 클로드 전문가 11 + 가게 사장님 1) — `data-preset` 19개 확인 | **낡음 → PR #52가 「19종」으로 고치는 중** |
| NO.06 시험지 | 빈칸·4지선다·OX, 채점·A4 인쇄 | 같음(`window.print()` 있음) | 맞음 |
| NO.10 퇴직금 | 퇴직금 세전·실수령 추정, 남은 연차수당, 계산 근거 | 같음(평균임금·통상임금 비교, 퇴직소득세 포함) | 맞음 |
| NO.12 부모님 인터뷰 | 질문 12개를 한 장씩, 목소리는 이 기기에만 녹음, 인터뷰 북 | 같음(전체 질문 60개 중 12개 세트, 인터뷰 북 인쇄) | 맞음 |
| NO.16 마음 노동 | 36가지, 코드로 합치면 판정 없는 영수증, 넘길 일 5개 | 같음 | 맞음 |
| NO.17 연금 | 총급여·납입액 → 세액공제 환급액과 남은 한도 | 같음(16.5%·13.2%, ISA 만기 전환 300만 추가 반영) | 맞음 |
| NO.18 청약 | 무주택기간·부양가족·통장 가입기간 → 84점·1년 뒤 점수 | 같음 | 맞음 |
| NO.19 경조사비 | 관계별 금액, 인사말, 봉투 문구 | 같음(인사말 15개, 봉투 문구 복사, 공유 카드) | 맞음 |
| NO.20 SNS 점검 | 100점 참고 점수와 고칠 점 | 같음(5항목 100점, 다른 제목·첫 문장 3개) | 맞음 |
| NO.22 연말정산 | 간소화에 빠지기 쉬운 서류·발급처·기한, 초1·2 예체능 학원비 | 같음(초등 2학년 이하 또는 만 9세 미만) | 맞음 |
| NO.23 N빵 | 총액·인원 또는 결제 건별 → 정산·문구 | 다른 저장소(`Monomint.Tools` `/split-bill/`, 라이브 200·i18n 있음) | **확인 못 함**(열어 보지 않음) |
| NO.24 회의 비용 | 회의 비용 실시간, **「커피·회식비로 바꿔 보여줘요」** | 환산 대상은 **커피(4,500원)·치킨(20,000원)** — 앱 meta도 「커피·치킨으로 환산」. `회식비`는 코드에 없음 | **어긋남** |

### 고칠 문구 (제안)

**NO.24 — KO** (지금 → 안)

- 지금: `참석자 수와 시급을 넣고 타이머를 켜면 회의 중 쌓이는 비용이 실시간으로 보이고, 커피·회식비로 바꿔 보여줘요.`
- 안: `참석자 수와 시급을 넣고 타이머를 켜면 회의 중 쌓이는 비용이 실시간으로 보이고, 커피·치킨으로 바꿔 보여줘요.`

**NO.24 — EN** (지금 → 안)

- 지금: `Enter attendees and hourly pay, start the timer, and watch the meeting cost grow live, converted into coffees and team dinners. (Tool page in Korean.)`
- 안: `Enter attendees and hourly pay, start the timer, and watch the meeting cost grow live, converted into coffees and fried chicken. (Tool page in Korean.)`

**NO.05 — KO/EN**: 지금 「프리셋 7종」/「seven presets」 → 「프리셋 19종」/「19 presets」. **PR #52가 이미 고치고 있으니 이 PR에서는 손대지 않습니다.**

> 카드 설명은 3줄 말줄임(`-webkit-line-clamp: 3`, `assets/portal.css` 314줄)이 걸려 있어 **길이를 늘리면 잘립니다.** 위 NO.24 안은 글자 수가 지금과 같아(회식비→치킨) 줄 수가 그대로입니다. 참고로 2027-01-02 영문 포털을 재 보면 NO.10·12·16·18·22·24 등 긴 영문 설명 몇 장이 이미 3줄에서 잘려 있습니다(고치지 않은 기존 상태).

---

## 3. 포털 카드에 없는 도구 5개의 소개 한 줄 (초안)

포털 카드는 13장이고, NO.11·13·14·15·21 다섯 도구는 라이브(HTTP 200)이지만 카드가 없습니다(주소로만 열림, 다섯 앱 모두 애드센스 코드 없음). 카드를 붙일지 결정되면 쓸 수 있는 한 줄 초안입니다 — **카드를 새로 붙이는 일은 이 PR에서 하지 않았습니다.**

| 도구 | 한 줄 제안 (KO) | 한 줄 제안 (EN) |
| --- | --- | --- |
| NO.11 누수 유형 30초 테스트 | 다섯 문항으로 내 돈·시간이 새는 유형을 알려 주고, 유형별 무료 도구 3개와 결과 카드를 남깁니다. | Five questions show where your money and time leak, with three free tools for your type and a result card to save. |
| NO.13 카드 영상 메이커 | 제목·본문 글 카드 3~7장을 9:16·1:1·4:5 영상으로. 파일은 브라우저 안에서 만들어집니다. | Turn 3–7 text cards into a 9:16, 1:1 or 4:5 video, made inside your browser. |
| NO.14 데모 녹화 메이커 | 화면을 녹화하거나 영상 파일을 불러와 배경·자막·줌을 입힌 소개 영상으로. | Record your screen or add a background, captions and zooms to a clip — a launch video without installing anything. |
| NO.15 AI 도구 최저가 추천기 | 목적과 월 예산을 고르면 쓸 만한 AI 도구 3개와 확인 날짜가 붙은 가격표를 보여 줍니다. | Pick a purpose and a monthly budget to see three AI tools to try, with dated prices and official links. |
| NO.21 3분 심리테스트 | 말투·충전 방식·여행 스타일을 8문항으로 — 재미로 보는 테스트 3종과 결과 카드. | Three 8-question quizzes on your talk style, how you recharge and how you travel — just for fun, with shareable result cards. |

---

## 4. 이 문구들이 드는 자리 (적용할 때)

| 문구 | 파일 · 위치 |
| --- | --- |
| 포털 title·description·h1·lede (KO·EN) | `i18n.js` — KO: `doc.title`(6줄)·`doc.description`(7줄)·`h1`(14)·`lede`(15), EN: 154~163줄 |
| 포털 첫 문단의 기본 한국어 글(스크립트가 실패했을 때 보이는 글) | `index.html` 283~288줄 (`h1`·`.lede`) |
| 카드 문구 13장 × KO/EN | `i18n.js` `card.<번호>.title`·`card.<번호>.desc` |
| 카드 문구의 기본 한국어 글 | `index.html` 각 `.card` 안 |

**주의**: 지금 열린 PR #50·#52·#54·#58이 모두 `i18n.js`와 `index.html`을 고치고 있습니다(새 카드 NO.26·27·28 추가, NO.05 카드 문구, 포털 버전). 문구를 반영할 때는 그 PR들이 머지된 뒤 `main`에서 새로 따서, **바뀌는 문자열만** 고치는 편이 안전합니다. 이 문서 PR은 파일을 바꾸지 않았습니다.

---

## 5. 확인한 것 / 확인 못 한 것

**확인한 것 (2027-01-02)**
- 라이브 포털(열기)·`i18n.js`·`index.html`의 위 문구를 글자 그대로 읽음.
- 카드 13장 KO·EN 문구를 각 도구의 `index.html`(meta description, `i18n.js`, 버튼/코드)와 대조 — NO.05(프리셋 19개, `data-preset` 19), NO.24(환산 `COFFEE` 4,500·`CHICKEN` 20,000, `회식비` 문자열 0건).
- 18종 라이브 HTTP 200(17개 앱 + `Monomint.Tools/split-bill/`), `split-bill`의 `i18n.js`·`data-i18n` 39개 존재 확인.
- 영문 포털 320·390·600·720·900·1024·1280px에서 NO.02 카드 설명 3줄·잘림 0(별도 PR #60의 ‘Korean only.’ 문구와 함께 측정).

**확인 못 한 것**
- NO.23 N빵 정산 계산기의 실제 화면·문구(다른 저장소라 열어 보지 않음).
- 검색 결과 노출·유입은 이 문서에서 다루지 않음.
