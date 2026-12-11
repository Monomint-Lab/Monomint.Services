# CHANGELOG

이 프로젝트의 모든 주요 변경 사항을 기록합니다. 형식은 [Keep a Changelog](https://keepachangelog.com/ko/1.1.0/)를 따르고,
버전은 [Semantic Versioning](https://semver.org/lang/ko/)을 사용합니다.

## [Unreleased]

### Added
- **`apps/06-exam-maker/` — NO.06 빈칸·객관식 시험지 생성기 신규 (v1.0.0, 2026-12-11)** — 쪼꼬가 `Monomint.Web-Arcade` PR #5로 올린 초안(`apps/06-exam-maker/index.html` + `guide.html`)을 읽어 이 저장소로 이관하고, 스펙(`scheduled-actions/🧭-주간-웹니즈-신규앱-제작/specs/2026-12-12-06-exam-maker.md`)에 맞춰 다시 세웠습니다. 그 PR은 게임 저장소 `main`에 넣지 않고 닫았습니다.
  - **화면** — ① 자료 textarea(예시 자료·줄 수·입력 형식 접이식 안내·개인정보 고정 경고) → ② 프리셋 5종(누르면 모드·문제 수·힌트·예시 자료가 한 번에) → ③ 모드 3종·문제 수(10/20/전체)·순서 섞기·초성 힌트(빈칸 모드에서만 노출)·정답지 포함 → **시험지 만들기** → A4 미리보기(제목 입력, 이름/날짜 줄, 문항, 답안 격자) → 채점·오답만 보기·틀린 것만 다시 → 인쇄/PDF·링크 복사 → 최근 시험지 3개(이름·모드·점수·시각, 불러오기·개별 삭제·전체 지우기) → 함께 쓰는 도구(05·02) + 가이드 카드 → 푸터.
  - **규칙** — 구분자 `-`·`:`·`|`·탭 중 줄에서 처음 나오는 하나, `**단어**`·`[[단어]]`로 정답 고정. 구분자 없는 문장은 빈칸 모드에서만 쓰고 가장 긴 낱말(조사 제거)을 정답으로 잡습니다. 같은 자료·설정이면 FNV-1a → mulberry32 시드로 **항상 같은 시험지**(공유 링크 재현). 4지선다는 항목 4개 미만이면 만들지 않고 이유 + ‘OX로 만들기’ 원클릭 전환을 보여 주고, OX는 2개부터. 채점은 띄어쓰기·문장부호·영문 대소문자를 무시하고 미입력은 오답, 오답 노트에는 내 답·정답·원문을 함께 보여 줍니다. 저장 키 `monomint.exammaker.v1`(+최근 3개 `monomint.exammaker.recents.v1`), 공유는 `location.hash`의 `#e=`에만(base64url JSON, 3,000자 초과 시 자료 복사 안내).
  - **인쇄** — 화면 UI와 분리된 `#printSheet`를 같은 시험지 데이터로 만들어 문항 순서가 미리보기와 어긋나지 않습니다. A4 세로·여백 14mm·흰 바탕/검정 글자, 20문항 + 답안 격지가 **1장**에 담기고(실측 PDF 2장: 문제 1장 + 정답지 1장), 4지선다 보기는 2열, 빈칸은 밑줄, OX는 문항 끝 `( O / X )`, 정답지는 `break-before: page`로 새 장(번호·정답·짧은 원문).
  - **KO/EN** — `apps/06-exam-maker/i18n.js`에 사전(ko·en)과 영어 프리셋 5종자를 넣고 공용 `assets/i18n.js`를 그대로 썼습니다. `?lang=en`에서 제목·진행 문구·프리셋·채점·정답지까지 영어로 나오고, 가이드는 한국어 본문 + 영어 안내 배너(앱으로 돌아가는 링크)입니다.
  - **GA4** — `app_start` · `exam_generate`(mode·count·preset) · `exam_grade`(mode·count·score_pct) · `exam_print`(mode·with_answers) · `link_copy`(mode·ok) · `preset_select`. 광고 자리는 미리보기 아래·가이드 H2 4 아래 두 곳(비어 있으면 자리 자체를 숨기고, 채워지면 280px 확보).
- **`apps/06-exam-maker/guide.html` — 애드센스 본문을 겸하는 가이드** — H2 7단계(생성기란+모드 표 / 빈칸 뚫기 / 영어 단어 4지선다 / OX / A4 인쇄·PDF / 오답 노트 / FAQ), 표시 텍스트 5,524자, 표 1개, 이미지 0장. FAQ 8문항은 화면 텍스트와 `FAQPage` JSON-LD가 **글자까지 일치**합니다(서버 전송·회원가입·기출/교재·자료 한도·4지선다 불가·인쇄 깨짐·휴대폰 인쇄·저장 위치).

### Changed
- **포털 `index.html`의 NO.06 카드를 ‘준비 중’ 타일에서 정식 LIVE 카드로 전환** — `apps/06-exam-maker/`로 열리는 `card--live` 카드(제목·설명·태그 5개·가이드 알약·바로 만들기)와 `data-app-id="06-exam-maker"`(GA `select_app`)를 넣고, 포털 사전 `i18n.js`의 `card.06.*` 키를 LIVE 문구로 바꿨습니다. 포털 제목·설명·hero 문구에도 세 번째 도구를 넣었습니다. `sitemap.xml`에 06 앱·가이드 2 URL을 추가해 9 URL이 되었습니다.
- **`tools/qa.py` — 06 검사 신설, 포털 ‘준비 중’ 검사 수정** — ① `PAGES`에 06 앱·가이드 추가(390·320·1280 × 콘솔·스크롤·44px·pill v1.0.0), ② `EN_TARGETS`에 `apps/06-exam-maker/?lang=en`의 `#makeBtn` = `Make the exam`, ③ **`EXAMMAKER paper`** 스모크 — head 필수 태그 2종·brand.css, 프리셋이 모드/문제 수를 채우는지, 같은 자료로 두 번 만들면 문항이 같은지(시드), 전부 정답일 때 100점, 한 문항 틀리면 오답만 보기에서 1개만 남는지, 인쇄지에 문항·답안 격자·정답지가 들어가는지, 3항목 4지선다가 안내 후 ‘OX로 만들기’로 3문항 OX가 되는지, `#e=` 링크로 자료·설정·제목이 복원되는지, ④ 영어 모드에서 시험지 메타·완료 문구가 영어인지. 포털 검사는 **대기 카드가 없으면 06 LIVE 카드가 있는지**로 바꿨습니다(모든 카드가 LIVE가 되어 `.card--soon` 요구가 더 이상 맞지 않음).

### 검증

- **2026-12-11 06-exam-maker 로컬** — `python3 tools/qa.py` **PASS·WARN 0**(9페이지, `EXAMMAKER paper ok`, `EN ?lang=en (9 views)`, `CARDS portal equal` Δ0px). 인쇄는 Playwright PDF로 직접 확인: 20문항 + 답안 격자 = 1장, 정답지 = 2장, 4지선다 보기 2열, OX `( O / X )`.

### Fixed
- **포털 카드가 폭을 균등하게 나누고, 하단 알약이 잘리지 않는다 — 공용 `portal.css` 동기화(2026-12-11)** — 게임 사이트(`Monomint.Web-Arcade` v1.9.2)에서 3열 그리드가 `1.15fr 1.15fr .78fr`이라 3번째 카드 하단 알약이 잘리는 결함을 고쳤고, 이 저장소와 **같은 파일**을 쓰므로 그 수정을 그대로 가져왔습니다. ① **그리드** — `.grid`가 모바일 `minmax(0, 1fr)` · 600px 이상 `repeat(2, minmax(0, 1fr))` · 880px 이상 `repeat(3, minmax(0, 1fr))`로 같은 줄 카드를 같은 폭(실측 320 292 / 600 275 / 900·1024·1280 272px, Δ0px)으로 나뉘고, `.card`에 `min-width: 0; width: 100%`를 더했습니다. ② **하단 바** — `.card-aux` 한 줄 고정·좌우 여백 13px·알약 패딩 축소로 3열 최소 폭에서도 `가이드·…` + `바로 계산`/`바로 쓰기`가 한 줄에 들어가고, 알약 글자는 `<span>` + `text-overflow: ellipsis`라 영어 문구가 길어져도 카드 밖으로 나가지 않습니다(44px 탭 높이 유지). ③ **캐시** — `index.html`의 `assets/portal.css?v=`를 `1.9.1` → `1.9.2`로 올렸습니다(포털 pill은 이 저장소 버전 v1.0.0 그대로). ④ **검사 신설** — `tools/qa.py`의 `CARDS portal equal`: 320·390·600·720·900·1024·1280에서 같은 줄 카드 폭 차이 ≤1px, 카드 안 요소가 카드 좌우 경계를 넘지 않을 것, 알약 글자 잘림 0, 한 카드의 두 알약이 같은 줄일 것을 잰다. 로컬 PASS(7페이지 + `CALC`·`PROMPTBUILDER`·`EN`·`PORTAL soon card` 그대로).

## [1.0.0] — 2026-12-11

### Added

- **저장소 개시 — 게임(`Monomint.Web-Arcade`)과 도구(`Monomint.Services`)를 분리** — 대표 지시("게임과 도구를 분리")에 따라
  `Monomint.Web-Arcade`의 `apps/02-salary-2027`(v1.1.6)·`apps/05-prompt-builder`(v1.1.0)와 공용 `assets/`(brand.css·portal.css·
  legal.css·i18n.js·아이콘 4종)를 이 저장소로 옮겼습니다. 앱 파일은 내용을 바꾸지 않고, 안에 박혀 있던 절대 주소만 새 사이트로
  바꿨습니다: `canonical`·`og:url`·`og:image`·`twitter:image`·JSON-LD `@id`/`url`/`publisher.url`·`app.js`의 공유 링크 `LIVE_URL`·
  GitHub 링크(LEGAL·CHANGELOG·Issues). 앱 안의 상대 경로(`../../assets/…`, `../02-salary-2027/`)는 두 저장소의 폴더 깊이가 같아
  그대로 동작합니다.
- **도구함 포털 `index.html`(v1.0.0)** — 게임 아케이드와 같은 브랜드 시스템(`assets/brand.css`·`portal.css`)으로 만든 도구 전용
  포털. 카드 세 장: `NO.02` 2026 vs 2027 월급(가이드·바로 계산 줄 포함), `NO.05` AI 프롬프트 조립기, `NO.06` 시험지 생성기
  (준비 중 — 누르면 무엇이 오는지 카드 안에서 펼쳐집니다). 카드마다 `<!--MM:CARD:…-->` 마커를 두어 이후 자동 작업이 카드를
  찾을 수 있게 했습니다. GA4 `G-SLP33NQ8TS`(`select_app` 이벤트), AdSense `ca-pub-4329093663684341`, `manifest.webmanifest`,
  포털 링크 클릭용 `select_app` 계측, 계산기 마지막 입력값 칩(기기 저장값만 읽음)을 포함합니다.
- **KO/EN** — 포털에 `i18n.js` 사전(ko·en)을 두고 공용 스위치 `assets/i18n.js`를 그대로 재사용했습니다. 언어는 `?lang=ko|en` >
  `localStorage('monomint.lang')` > `navigator.language` 순서로 정해지고, 상단 바 오른쪽 44×44 버튼(KR/EN)으로 바꿉니다.
  한국어 문구는 마크업에 그대로 남겨 사전이 실패해도 화면이 깨지지 않습니다.
- **법적 문서 두 장 신설** — `privacy.html`(v1.0)·`terms.html`(v1.0). 게임 사이트의 문서를 그대로 복사하지 않고 도구에 맞게 새로
  썼습니다: 기기 저장 키 3개(`monomint.lang`·`monomint.salary2027.v1`·`monomint.promptbuilder.v1`), 계산 중 조건이 주소창
  (`?a=…&t=…`)에 담기는 사실과 공유 링크의 성격, GA4 전송 항목(연봉 **구간**만, 금액·프롬프트 문장 제외), AdSense 소유 확인
  코드와 승인 후 맞춤 광고 고지·거부 방법, 프롬프트에 회사 기밀을 넣지 말라는 이용 조건, MIT 라이선스와 브랜드 표지 구분.
- **`sitemap.xml` 7 URL·`robots.txt`·`.nojekyll`·`LICENSE`(MIT)·`LEGAL.md`·`README.md`** — 사이트맵은 포털·02 앱/가이드·05 앱/가이드·
  법적 문서 두 장입니다.
- **`tools/qa.py` — 이 저장소 전용 검증** — 게임 사이트의 검증기에서 게임 검사를 걷어내고 도구 검사로 바꿨습니다: 7페이지 ×
  390·320·1280에서 HTTP 200·콘솔 에러 0·가로 스크롤 0·44px 미만 탭 0·버전 pill 일치, 계산기 회귀(월 300만·비과세 0·부양가족 1 →
  2,611,530 / 2,604,590), 프롬프트 조립기 프리셋·`[ ]` 경고·복사 토스트, 영어 모드(`?lang=en`에서 포털 CTA가 `Calculate now`,
  05가 `## Role`·`N of 5 fields filled`), 라이브 모드에서 사이트맵 URL 전부 200.

### Changed

- **`Monomint.Web-Arcade`는 게임 전용으로 정리** — 포털·`sitemap.xml`·`tools/qa.py`에서 02·05를 빼고 `01`·`03`·`04`(+예정 `07`)만
  남겼습니다. 옛 주소 `apps/02-salary-2027/`·`apps/02-salary-2027/guide.html`·`apps/05-prompt-builder/`·`apps/05-prompt-builder/guide.html`은
  지우지 않고 `meta refresh` + `canonical` + `noindex,follow` + 자바스크립트 `location.replace`로 새 주소에 넘기는 짧은 페이지로
  바꿨습니다(기존 검색 색인·북마크가 404가 되지 않도록). 게임 사이트 포털과 푸터에는 도구함으로 가는 링크를 넣었습니다.

- **GitHub Pages 활성화·첫 라이브** — `main`(루트) 배포로 `https://monomint-lab.github.io/Monomint.Services/`가 열렸습니다. 포털·02 앱/가이드·05 앱/가이드·privacy·terms·sitemap.xml·robots.txt·manifest 모두 200입니다.
- **검은망고 배지 — 포털 푸터 맨 아래**(2026-12-11) — 검은망고 운영팀이 보내 준 코드(`badge.svg?v=46`, 200×52)를 그대로 넣었습니다. `.mm-foot-badge`가 `line-height:0`·`max-width:100%`·`height:auto`로 390·320에서도 넘치지 않고, 링크 박스는 이미지와 같은 200×52라 44px 탭 기준을 넘습니다. `target="_blank" rel="noopener"`, 링크 `?ref=monomint&src=badge`. 루트 허브(`monomint-lab.github.io`) 푸터에도 같은 배지를 넣었습니다(그쪽은 왼쪽 정렬·`main` 커밋 `f48a9e1`).

### 검증

- **2026-12-11 라이브** — `python3 tools/qa.py --live` **PASS·WARN 0**: 7페이지 × 390·320·1280에서 콘솔 0·가로 스크롤 0·탭<44 0·pill 일치, `CALC 2,611,530 / 2,604,590`, `PROMPTBUILDER preset`, `EN ?lang=en (6 views)`, `PORTAL soon card`, 사이트맵 7 URL 전부 200, 포털 내부 링크 전부 200.
- **2026-12-11 로컬** — 같은 검사 `python3 tools/qa.py` **PASS·WARN 0**(27초).
- **2026-12-11 검은망고 배지** — 배지 추가 뒤 로컬·라이브 `qa.py` 모두 **PASS·WARN 0**(포털 탭<44 0 유지). 라이브 390px에서 배지 이미지 `naturalWidth/Height = 200×52`, 실패 요청 0, 링크 `?ref=monomint&src=badge` 정상, 가로 스크롤 0.
