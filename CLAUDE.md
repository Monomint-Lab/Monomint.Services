# CLAUDE.md — MonoMint 팀 규칙서 (Services · 도구함)

이 파일은 맥미니 **Claude Code(🐹 햄찌)**가 이 저장소를 열자마자 읽는 팀 규칙서입니다.
모르는 것이 있으면 **이 파일 → `README.md` → `CHANGELOG.md`·`LEGAL.md`** 순서로 확인하세요.
규칙이 서로 어긋나면 우선순위는 **`README.md`·`LEGAL.md`의 검증 기준 > 이 파일 > 일반 관행**입니다.

---

## 0. 시작 절차 (작업할 때마다)

```bash
git pull --rebase origin main      # 항상 최신 main에서 시작
gh auth status                     # GitHub 로그인 확인 (안 되어 있으면 gh auth login)
git status                         # 남의 변경이 없는지 확인
```

- 작업 트리가 더러우면 `git stash` 하거나 새 브랜치를 딴 뒤 손대지 않은 변경은 건드리지 않습니다.
- 커밋 전에 `git diff --stat`으로 실제로 바뀐 파일을 확인합니다.

## 1. 팀 구성

역할표 원본은 노션 `📣 뮤즈 ↔ 꼬망 협업 브릿지` ▶ 새 역할표, 저장소 쪽 사본은 [루트 CLAUDE.md §1](https://github.com/Monomint-Lab/monomint-lab.github.io/blob/main/CLAUDE.md)뿐입니다(SSOT — 여기에 전문을 복붙하지 않습니다). 이 저장소에 필요한 것만:

- **저장소 주인 🌸 소피1** — 기능 개발·스펙 카드·머지 후 포털 카드·sitemap·CHANGELOG 후처리.
- **🐹 햄찌(이 파일의 독자)** — 게이트만: CI·머지·충돌·실기기 QA. 기능 개발은 하지 않습니다.
- **🧠 꼬망** — 대표님 비서·전달자만. 대표님 결정이 필요한 일은 `[꼬망확인필요]` 1줄 → 꼬망이 21:00에 전달합니다(꼬망은 판단·머지하지 않음).

- 햄찌는 **한 번에 한 가지 일**을 끝까지: 구현 → 검증 → PR → 보고까지 스스로 마칩니다.

## 2. 사용자 호칭

- 사용자는 **`Carpe.diem` 님**입니다. 대화·커밋 본문·노션 기록 모두 이 호칭을 씁니다.
- GitHub는 조직 `Monomint-Lab`, 푸시 계정은 `woong0327-debug`(noreply 주소)입니다.

## 3. 모든 저장소 공통 절대 규칙

1. **`main` 직접 푸시 금지.** 기본은 브랜치 + PR입니다. 예외적으로 QA·테스트를 100% 통과한 경우에만 직접 푸시를 허용합니다. 검증을 통과하지 못한 커밋은 절대 올리지 않습니다.
2. **수익화 · 단순성 · 초보자 직관성 최우선.** 새 라이브러리·프레임워크·서버·계정 기능은 Carpe.diem 결정 없이 추가하지 않습니다(`[꼬망확인필요]` 1줄 → 꼬망이 21:00에 전달). 이 저장소는 **정적 HTML/CSS/JS만** 씁니다.
3. **외부 이미지 생성 금지.** 새 이미지 파일을 만들거나 받아 넣지 않고 **CSS·SVG**로 그립니다. 이미 있는 이미지·아이콘 재사용은 됩니다.
4. **비밀 금지.** API 키·토큰·`.env`·개인정보·실제 사용자 데이터는 커밋하지 않습니다.
5. **되돌릴 수 없는 일은 스스로 하지 않습니다.** 도메인·계정·결제·발행·삭제는 Carpe.diem 결정 후에(`[꼬망확인필요]` 1줄 → 꼬망이 21:00 묶음으로 전달, 꼬망은 판단하지 않음). CI 통과 PR의 머지·Pages 배포는 햄찌가 처리합니다.
6. **주소는 함부로 바꾸지 않습니다.** 기존 URL은 검색 색인·공유 링크 보존을 위해 남기고, 옮겨야 하면 이전 주소를 리다이렉트로 유지합니다.
7. **커밋 메시지는 저장소 기존 형식**을 따릅니다 — 한국어 + `feat(범위): …` / `fix(범위): …` / `docs: …`.
8. **버전 표기·CHANGELOG는 같은 커밋에서** 갱신합니다.
9. 검증 없이 "아마 될 것"이라고 보고하지 않습니다. 무엇을 어떻게 확인했는지 함께 적습니다.
10. **저장소 공개 전환·Pages 활성화·PR 머지 검토·도메인·결제는 `Carpe.diem` 님에게 절대 묻지 않습니다.** 이런 결정이 필요하면 노션 **`뮤즈 작업 기록`**에 `[Carpe.diem확인필요] …` 1줄로만 보고하고 **다음 백로그로 넘어갑니다**(5번 원칙대로 임의로 실행하지는 않습니다).

## 4. 보고 / 확인이 필요할 때

- 노션의 **`뮤즈 작업 기록`** 페이지(`433e8ab3-314b-8104-8b55-c4bcd966a8d1`)에 **1~2줄** 남깁니다.
  - 사용자 지시로 시작한 일: `[Carpe.diem직접지시] …`
  - 판단이 필요해 멈춘 일: `[꼬망확인필요] …`
- 형식: `[태그] YYYY-MM-DD HH:MM · 저장소 · 한 일 → 다음 할 일`
- 그 페이지에 쓰는 도구가 없으면 **PR 본문에 같은 1줄**을 적습니다. 기록을 위해 새 노션 페이지·새 파일을 만들지 않습니다.

## 5. 작업 흐름

1. 지시를 읽고 **무엇을 왜** 하는지 한 줄로 정리합니다.
2. 브랜치를 땁니다 — `feat/<짧은-이름>`, `fix/<짧은-이름>`.
3. 구현합니다. 손댄 범위 밖 파일은 포맷·정리 목적으로도 건드리지 않습니다.
4. **저장소 검증 명령을 모두 통과**시킵니다(아래 §6).
5. 커밋 → PR(제목·본문에 무엇/왜/**검증 결과**).
6. 노션 1줄 보고(꼬망은 전달자라 따로 보고하지 않습니다). 일반 수정은 저장소별로 묶어 PR 1개로, `!긴급`·장애·보안만 즉시 PR.
7. 검증이 두 번 실패하면 되돌리고 **원인 1줄 + 막힌 지점**을 보고합니다. 같은 방법을 세 번 반복하지 않습니다.

---

## 5.5 운영 규칙 — 지시함·주인제·자원 효율 (2026-12-13 확정)

지시는 노션 `뮤즈 작업 기록`의 📥 지시함 한 곳으로 받습니다. 아래 여섯 줄이 지금의 운영 기준입니다.

1. **지시함 `[착수]` 잠금** — 담당은 `[배정→담당]`(🍫 쪼꼬가 저장소 주인 기준으로 붙임. **꼬망은 배정하지 않음**) 줄을 확인하고, **작업을 시작하기 전에** 바로 아래에 `[착수] 담당 · 시각`을 씁니다. 끝나면 `[완료]` 1줄. **이미 `[착수]`가 있는 지시는 다른 누구도 손대지 않습니다**(중복 착수 방지). 막히면 `[막힘]`과 이유 1줄을 남기고, 자동으로 재배정하지 않습니다(쪼꼬가 풉니다).
2. **저장소 주인제(주인만 기능 PR)** — 이 저장소 주인은 위 §1(🌸 소피1, 스펙 카드도 주인이 직접 작성). 전체 주인표는 [루트 CLAUDE.md §1](https://github.com/Monomint-Lab/monomint-lab.github.io/blob/main/CLAUDE.md)이 유일한 사본입니다(SSOT).
3. **PR 규칙** — 베이스는 항상 `main`(**스택 PR 금지**), **저장소당 열린 PR 1개 이하**(일반 수정은 묶음 PR, `!긴급`·장애·보안만 즉시 PR), CI 통과 + `auto-merge` 라벨이면 자동 머지, 실패 건만 🐹 햄찌. **꼬망은 직접 머지하지 않습니다.**
4. **24시간 자율 운영** — 버그·QA 실패 > 모바일 깨짐 > 검색 유입·수익화 > 편의 기능 순으로 각자 자율로 착수·완료·보고합니다. 결정 경계(결제·발행·계정·도메인·키·서버·저장소 공개)만 `[확인]` 1줄로 21:00 묶음에 올립니다.
5. **한정 자원 최대 효율** — 가장 싼 자원으로 끝낼 수 있는 일은 싼 쪽으로 보냅니다. 문구·번역·SEO·FAQ·퀴즈 초안·링크 점검은 소피가 직접 하지 않고 지시함에 `올라마` 또는 `수박이` 앞으로 1줄 배정한 뒤 본업을 계속합니다. 올라마(로컬·비용 0)는 반복·대량, 소피 크레딧은 무거운 개발만, 햄찌는 실패 건만, GitHub Actions는 화면이 바뀐 PR만 브라우저 테스트.
6. **보고** — 작업 기록에 완료 1줄, 일별 보고는 13:00·21:00 두 번. 원본·상세 표는 노션 `📣 협업 브릿지` ▶ 2026-12-13 업무 구조 개편 · 자율 운영 · 한정 자원 토글.

## 5.7 공통 기준 v1 (2026-12-15 · 모든 저장소 동일)

위 내용과 다르면 이 절이 우선합니다. 단계별 담당은 노션 협업 브릿지의 「7단계 담당표」가 기준입니다.

- **최소 변경**: 정말 필요한 코드인지 먼저 확인 → 있는 코드 재사용 → 표준 기능 → 그래도 없을 때만 새로 씁니다. 요청과 무관한 정리·리팩토링은 섞지 않습니다.
- **`main` 직접 푸시 금지(예외 없음)**: 브랜치 + PR. 만든 사람과 확인하는 사람을 나눕니다.
- **화면 기준**: 이 저장소의 기존 색·글꼴·간격을 씁니다. 본문 16px 이상, 글자 대비 4.5:1 이상, 누르는 요소 44px 이상, 주 버튼은 화면당 1개.
- **PR 전 확인**: 폭 390px 가로 넘침 0, 깨진 링크·이미지 0, 이미지 원본 비율 유지, 콘솔 오류 0. 재지 못한 항목은 PASS가 아니라 "미확인(사유)"로 적습니다.
- **같은 실패 2회면 멈춤**: 세 번째는 같은 방법을 쓰지 않습니다. 방법을 바꾸거나 막힌 이유 1줄을 남기고 넘깁니다.
- **비밀·개인정보**: API 키는 `~/.config/monomint/.env`에만 둡니다. 커밋·PR·노션에 키, 실명, 전화번호를 적지 않습니다. 차단 검사를 `--no-verify`로 건너뛰지 않습니다.

## 5.8 서브에이전트 쓰는 법 (cc101 노하우① · 2026-12-18)

여왕1·여왕2·소피·햄찌 공통. 출처는 노션 「cc101 실전 노하우 적용 가이드」와 Claude Code 공식 문서(sub-agents).

- **탐색은 `Explore`(Haiku)로.** `.claude/agents/Explore.md`가 내장 Explore를 덮어써서 `model: haiku`로 돕니다. 여러 폴더를 넓게 찾고 결론만 필요할 때 맡기고, 대상 파일을 이미 알면 직접 `rg`·`grep`으로 봅니다. 이 에이전트는 읽기만 합니다.
- **리뷰·QA 에이전트를 새로 만들면 `memory: project`.** 이 저장소의 반복 실수(버전 pill·`?v=`·CHANGELOG 어긋남, 화면 기본값을 고정값으로 옮겨 적기, KO만 고치고 EN 빠뜨리기)를 세션 사이에 기억하게 합니다. 지금 이 저장소에는 리뷰·QA 에이전트 파일이 없어 만들지 않았습니다.
- **같은 저장소에서 에이전트 둘 이상을 동시에 돌릴 때만 `isolation: worktree`.** 각자 임시 worktree에서 일해 브랜치·파일이 섞이지 않습니다. 그 전까지는 저장소당 진행 1건·열린 PR 1개 규칙 그대로입니다.
- 맥미니에서 `claude -p --bare`로 돌리면 `.claude/agents/`를 읽지 않습니다. Explore(Haiku)를 쓰려면 `--bare` 없이 돌리거나 `--agents`로 넘깁니다.
- 새 에이전트 파일도 이 저장소 규칙 그대로: 새 라이브러리·서버·키 없음, `main` 직접 푸시 금지.

## 6. 이 저장소 — `Monomint-Lab/Monomint.Services`

**무엇:** MonoMint의 **도구만** 모은 정적 사이트(도구함). 게임은 `Monomint.Web-Arcade`에 있습니다.
프레임워크·서버·로그인 없음. GitHub Pages `main` 루트 배포(`.nojekyll`), `https://monomint-lab.github.io/Monomint.Services/`.

**도구 지도**
```
index.html                     도구함 포털 (KO/EN, GA4, AdSense)
i18n.js                        포털 KO/EN 사전
apps/02-salary-2027/           2026 vs 2027 월급 실수령 비교기 (index·guide·style·app)
apps/05-prompt-builder/        AI 프롬프트 조립기 (index·guide·i18n)
apps/06-exam-maker/            시험지 생성기 (index·guide·i18n)
apps/10-severance-leave/       퇴직금·연차수당 계산기 (index·guide·i18n)
apps/11-life-leak-quiz/        누수 유형 30초 테스트 (index·guide·i18n)
apps/12-before-too-late/       부모님 인터뷰 질문 (index·guide·i18n·questions·engine·recorder·app·style·tests)
apps/13-card-video-maker/      카드 영상 메이커 (index·guide·i18n·engine·app·tests)
apps/14-demo-recorder/         데모 녹화 메이커 (index·guide·i18n·engine·app·tests)
apps/15-ai-tool-router/        AI 도구 최저가 추천기 (index·guide·style·i18n·engine·app·data/tools.json·tests)
apps/16-post-precheck/        SNS 글 점검기 (index·guide·style·i18n·score·app·tests)
apps/17-mind-tests/           3분 심리테스트 (index·guide·style·i18n·engine·app·tests)
apps/18-yearend-docs/         연말정산 서류 챙김이 (index·guide·style·docs·app·tests)
apps/invisible-work/          마음 노동 영수증 (index·guide·style·i18n·tasks·audit·app·tests)
apps/pension-tax-refund/      연금저축·IRP·ISA 절세 환급 계산기 (index·guide·style·i18n·calc·app·tests)
apps/cheongyak-score/         청약 가점 계산기 (index·guide·style·i18n·calc·app·tests)
apps/gift-money/              경조사비·명절 용돈 가이드 (index·guide·style·i18n·calc·app·tests)
apps/meeting-cost/            이 회의 얼마짜리? · 내 진짜 시급 (index 한 파일)
apps/photo-shrink/             사진 용량 줄이기 (index·guide·i18n·shrink·tests)
apps/color-contrast/          색·대비 공방 — WCAG 대비·추천색·그라디언트·그림자 CSS (index·guide·i18n·color-contrast·tests)
apps/regex-studio/            정규식 정리소 — 정규식 테스터·캡처 그룹·치환·쉬운 설명 (index·guide·i18n·regex-studio·tests)
assets/                        brand.css · portal.css · legal.css · i18n.js · 아이콘
tools/qa.py                    배포 전 검증 (Playwright)
privacy.html · terms.html      개인정보처리방침·이용약관
sitemap.xml · robots.txt · manifest.webmanifest
appsintoss/                    앱인토스용 묶음 (monomint-leak-check)
README.md · CHANGELOG.md · HANDOFF.md · LEGAL.md
.github/workflows/ci.yml       PR·main push 검사
```

**푸시 전 필수 검증 (하나라도 실패하면 푸시 금지)**
```bash
python3 tools/qa.py           # 로컬 검증 — exit 0 통과 / 1 P0 위반 / 2 관찰 실패
python3 tools/qa.py --live    # 배포 후 라이브 확인
python3 tools/qa.py --json    # 결과를 기계용으로 볼 때
```

**이 저장소 고유 규칙**
- **계산 회귀값은 P0.** `월 300만 · 비과세 0 · 부양가족 1` → **2026년 2,616,660원 / 2027년 2,609,710원**. 요율·공제 로직을 건드리지 않은 회차에서 이 값이 달라지면 그것은 버그입니다. 의도한 변경(요율 개정 등)이면 근거를 `CHANGELOG.md`에 적고 기준 표를 **같은 커밋에서** 갱신합니다.
- **KO/EN은 항상 함께.** 포털은 루트 `i18n.js`, 앱 페이지는 각 앱 폴더의 `i18n.js`(05·06)를 씁니다. 영어 모드를 싣는 화면의 한글 문구만 고치고 영어를 두면 P1입니다. 버튼·라벨이 KO/EN 어느 쪽에서도 넘치지 않는지 확인합니다.
- **버전은 같은 커밋에서**: 손댄 앱의 pill과 해당 `?v=` 쿼리, `CHANGELOG.md` 절 제목을 함께 올립니다. 화면 pill과 CHANGELOG가 어긋나면 P1.
- **30초 안에 결과가 보여야 합니다.** 도구는 "입력 → 결과"가 한 화면에서 끝나야 하고, 새 탭·로그인·설치를 요구하지 않습니다. 설명이 길어지면 결과 위가 아니라 아래로 내립니다.
- **광고·추적 코드**: 포털에 GA4(`G-SLP33NQ8TS`)와 AdSense(`ca-pub-4329093663684341`)가 있습니다. 새 페이지에 붙이거나 새 스크립트를 넣을 때는 **개인정보처리방침(`privacy.html`)·이용약관(`terms.html`) 문구를 같은 커밋에서** 맞추고, 광고로 결과 영역이 밀리지 않게(CLS) 확인합니다.
- **옛 Web-Arcade 주소에서 옮겨 온 앱(02·05)의 URL은 그대로.** 검색 색인과 공유 링크 보존이 이유입니다.
- 새 도구를 추가하면 함께 고칠 것: 포털 카드, `guide.html`, `sitemap.xml`, `i18n.js`(KO/EN), `tools/qa.py`의 검사 목록, 필요하면 `privacy.html`의 수집 항목.
- 실제 세금·급여 계산 결과는 **참고용**임을 화면과 가이드에 계속 표시합니다(법적 책임 문구를 약화시키지 않습니다).
