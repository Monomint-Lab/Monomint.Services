# Monomint.Services — MonoMint 도구함

MonoMint의 **도구**만 모은 사이트입니다. 게임은 [Monomint.Web-Arcade](https://github.com/Monomint-Lab/Monomint.Web-Arcade)에 있습니다.

- 라이브: https://monomint-lab.github.io/Monomint.Services/
- 호스팅: GitHub Pages (`main` 브랜치 루트, `.nojekyll`)
- 프레임워크·서버·로그인 없음. 정적 HTML/CSS/JS만 씁니다.

## 도구

| 번호 | 도구 | 주소 | 버전 |
| --- | --- | --- | --- |
| 02 | 2026 vs 2027 월급 실수령 비교기 | `/apps/02-salary-2027/` | v1.1.9 |
| 05 | AI 프롬프트 조립기 (기본 7 + 클로드 전문가 11 + 가게 사장님용 1 + 게임 제작 1 = 20종) | `/apps/05-prompt-builder/` | v1.7.0 |
| 06 | 빈칸·객관식 시험지 생성기 | `/apps/06-exam-maker/` | v1.1.0 |
| 10 | 퇴직금·연차수당 계산기 | `/apps/10-severance-leave/` | v1.0.0 |
| 11 | 내 돈·시간 누수 유형 30초 테스트 | `/apps/11-life-leak-quiz/` | v1.0.0 |
| 12 | 부모님 인터뷰 질문 (Before It’s Too Late) | `/apps/12-before-too-late/` | v1.0.0 |
| 13 | 카드 영상 메이커 (글 카드 → 9:16·1:1·4:5 영상) | `/apps/13-card-video-maker/` | v1.0.0 |
| 14 | 데모 녹화 메이커 (화면 녹화·영상 파일 → 배경·자막·줌을 넣은 런칭 영상) | `/apps/14-demo-recorder/` | v1.0.0 |
| 15 | AI 도구 최저가 추천기 (목적·예산·우선순위 → 무료부터 쓸 AI 도구 3개 + 기준일 붙은 비교표) | `/apps/15-ai-tool-router/` | v1.0.0 |
| 16 | 마음 노동 영수증 (보이지 않는 집안일 36가지 · 판정 없는 영수증) | `/apps/invisible-work/` | v1.0.0 |
| 17 | 연금저축·IRP·ISA 절세 환급 계산기 (2026년 귀속 세액공제 모의계산) | `/apps/pension-tax-refund/` | v1.0.0 |
| 18 | 청약 가점 계산기 (민영주택 가점제 84점 모의계산) | `/apps/cheongyak-score/` | v1.0.0 |
| 19 | 경조사비·명절 용돈 가이드 (결혼·장례·돌·설·추석 금액, 인사말, 봉투 문구) | `/apps/gift-money/` | v1.0.0 |

## 구조

```
index.html            도구함 포털 (KO/EN, GA4, AdSense)
i18n.js               포털 KO/EN 사전
manifest.webmanifest  PWA 매니페스트
privacy.html          개인정보처리방침 (v1.0)
terms.html            이용약관 (v1.0)
sitemap.xml robots.txt
assets/               brand.css, portal.css, legal.css, i18n.js, 아이콘
apps/<번호>-<이름>/    index.html · guide.html (+ 앱별 app.js·style.css·i18n.js)
tools/qa.py           배포 전 검증 (Playwright)
```

## 검증

```
python3 tools/qa.py           # 로컬 (http.server 자동 기동)
python3 tools/qa.py --live    # 라이브 GitHub Pages
node --test apps/12-before-too-late/tests/   # NO.12 질문 엔진 단위 테스트 (설치 없음)
node --test apps/13-card-video-maker/tests/engine.test.js   # NO.13 카드 영상 엔진 단위 테스트 (설치 없음)
node --test apps/14-demo-recorder/tests/engine.test.js      # NO.14 데모 녹화 엔진 단위 테스트 (설치 없음)
node --test apps/15-ai-tool-router/tests/engine.test.js     # NO.15 AI 도구 추천 엔진 단위 테스트 (설치 없음)
node --test apps/invisible-work/tests/invisible.test.js     # NO.16 코드·영수증 계산 단위 테스트 (설치 없음)
node --test apps/pension-tax-refund/tests/calc.test.js      # NO.17 세액공제 계산 단위 테스트 (설치 없음)
node apps/cheongyak-score/tests/calc.test.js                # NO.18 청약 가점 계산 단위 테스트 (설치 없음)
node apps/gift-money/tests/calc.test.js                     # NO.19 경조사비 금액 단위 테스트 (설치 없음)
```

통과 조건은 게임 사이트와 같습니다: 모든 페이지 HTTP 200 · 콘솔 에러 0 · 가로 스크롤 0 ·
44px 미만 탭 0 · 버전 pill 일치 · 계산 회귀(월 300만·비과세 0·부양가족 1 → 2026년 2,616,660원 /
2027년 2,609,710원) · 프롬프트 조립기 프리셋·복사 동작 · 시험지 생성기 2단계 화면·시험지 생성 ·
퇴직금·연차수당 회귀(5년 근속 → 세전 18,760,273원 / 실수령 18,485,013원, 연차만 정산 → 574,164원) ·
누수 유형 테스트 흐름(5답 → 사인부터 하는 호구, 도구 3링크, 결과 카드 캔버스, `#a=` 복원, 다시 하기) ·
카드 영상 메이커 흐름(예시 5장 9:16 영상이 총 길이+3초 안에 파일로, 빈 카드·81자 막힘, 전환 3종×비율 3종 각 1회 생성, MediaRecorder 없으면 PNG 저장 안내) ·
포털 카드 5장의 칩 3개·3줄 설명·같은 높이 · 영어 모드(18뷰).

## 웹 아케이드에서 옮겨 온 앱

`02-salary-2027`·`05-prompt-builder`는 원래 `Monomint.Web-Arcade`의 `apps/` 아래에 있었습니다.
이 저장소로 옮기면서 게임 사이트의 옛 주소(`/Monomint.Web-Arcade/apps/02-salary-2027/` 등)는
`Monomint.Services`의 새 주소로 넘기는 리다이렉트 페이지가 되었습니다. 기존 검색 색인과 공유 링크가
404가 되지 않도록 옛 주소 페이지는 지우지 않습니다.
