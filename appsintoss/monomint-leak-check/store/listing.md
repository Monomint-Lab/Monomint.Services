# 생활누수진단기 — 앱인토스 콘솔 입력 초안 (v0.2.0)

> 초안입니다. 콘솔 입력·검토 요청·출시는 대표님이 직접 합니다.
> 항목 이름과 규칙은 앱인토스 공식 문서 「미니앱 등록하기」(2026-12-15 확인) 기준입니다.

## 앱 기본 정보

| 항목 | 한국어 | English | 규칙 확인 |
| --- | --- | --- | --- |
| 앱 이름 | 생활누수진단기 | LeakCheck | 영문 15자 이내, 명사형, 단어 2개 이하 → 9자 |
| appName | `monomint-leak-check` | — | 한 번 등록하면 바꿀 수 없음. `apps-in-toss.config.ts`와 같아야 업로드됨 |
| 앱 유형 | 비게임 | Non-game | |
| 부제 | 5문항으로 보는 돈·시간 누수 유형 | Find where your time and money leak in 5 taps | 비속어·느낌표 없음 |
| 로고 | `store/logo-600.png` (600×600 PNG, 투명 없음, 각진 모서리) | | 공식 규격 600×600 PNG·배경색 필수·둥근 모서리 안 됨 → 맞춤. 원본은 `store/logo-600.svg` |
| 스크린샷 (선택) | `store/screenshot-1.png` · `-2` · `-3` (세로 636×1048 PNG 3장) | | 공식 규격 세로 636×1048 3장 이상 → 맞춤. 질문 → 결과 → 결과 카드 순서로 올리기 |

## 상세 설명 (서비스 접속 → 행동 → 결과)

### 한국어

생활누수진단기를 열면 첫 화면에 바로 1번 질문이 나와요. "출근길 지하철, 머릿속에 가장 먼저 뜨는 생각은?"처럼 일상 질문 5개에 보기 4개 중 하나를 누르면 다음 질문으로 넘어가요. 잘못 눌렀다면 '이전 질문'으로 돌아가 다시 고를 수 있어요.

5번째 답을 고르면 같은 화면에서 결과가 나와요. 회의실 지박령, 사인부터 하는 직진러, 연봉 착시 중독자, 도구 수집가, 칼퇴 마스터, 환승 3회 왕복 선수 중 내 유형과 함께, 한 주에 새는 시간(예: 15시간)과 그 시간을 시급 2만 5천 원으로 환산한 한 달 금액(예: 163만 원)을 보여 줘요. 내가 고른 답 5개가 칩으로 정리되고, '이번 주 한 가지'에서 이번 주에 바로 막을 한 곳을 알려 줘요.

결과는 1080×1080 이미지 카드로 기기에 저장할 수 있고, '링크 복사'를 누르면 토스 공유 링크를 친구에게 보낼 수 있어요. 로그인 없이 30초면 끝나고, 고른 답은 이 기기에만 저장돼요. 금액은 재미로 보는 어림값이며 실제 급여·세금 계산이 아니에요.

### English

LeakCheck opens straight on question 1. Answer five everyday questions — for example "On the way to work, what comes to mind first?" — by tapping one of four options; each tap moves you to the next question, and "Previous question" lets you change an answer.

After the fifth answer the result appears on the same screen: one of six types (Meeting ghost, Sign-first softie, Salary mirage, Tool hoarder, Clock-out pro, Commute athlete), the hours a week that type tends to lose (e.g. 15 hours), and that time turned into a monthly amount at an assumed ₩25,000 an hour (e.g. ₩1,630,000). Your five answers are listed as chips, and "One thing this week" names the one leak to fix first.

You can save the result as a 1080×1080 image card on your device, and "Copy link" sends a Toss share link to a friend. No login, about 30 seconds, and your answers stay on this device. The amounts are a playful estimate, not a pay or tax calculation.

## 출시 노트 (첫 출시)

### 한국어

- 첫 출시예요. 5문항에 답하면 6가지 돈·시간 누수 유형 중 내 유형을 알려 줘요.
- 결과에서 한 주에 새는 시간, 한 달 환산 금액, 이번 주에 막을 한 가지를 함께 보여 줘요.
- 결과 카드(1080×1080)를 기기에 저장하고, 토스 공유 링크로 친구에게 보낼 수 있어요.
- 로그인 없이 쓸 수 있고, 답은 이 기기에만 저장돼요.

### English

- First release. Answer five questions to find your type among six time-and-money leak types.
- The result shows the hours lost per week, the monthly estimate, and one thing to fix this week.
- Save the 1080×1080 result card to your device, or send a Toss share link to a friend.
- No login; your answers stay on this device.

## 이용약관·개인정보처리방침 (`store/terms.html` · `store/privacy.html`)

앱인토스 1호 전용 초안 v1.0(작업 기록 1217-30, 사업자 등록 대기 중 미리 준비). 한 파일 안에 한국어와 영어가 함께 있습니다.

- 적은 내용: 개인정보 수집 없음(로그인·서버·광고·통계 없음), 기기 안(localStorage `monomint.lifeleak.v1`·`monomint.lang`)에만 저장, 결과 카드 저장·텍스트 복사(클립보드 쓰기만)·링크 복사(토스 공유 기능, 답은 안 담김)는 누를 때만, 결과는 시급 2만 5천 원 가정의 재미용 어림값.
- 외부 링크·자사 사이트 주소·외부 스크립트 0개(같은 문서 안 한/영 이동 링크 2개만).
- 빈칸(빨간 글씨) — 사업자 등록 뒤 채움: 운영 주체 상호, 공고일·시행일(출시일), 문의처(콘솔에 등록한 고객 문의). 이메일·실명은 파일에 적지 않습니다.
- 미확인: 콘솔이 약관·방침을 주소로 받는지 글로 받는지(토스 로그인을 안 쓰는 앱에서 필수인지 포함)는 로그인해야 보여서 확인하지 못했습니다. 글로 받으면 각 파일의 본문을 그대로 붙여 넣으면 됩니다.

## 콘솔에서 대표님이 확인할 것

- 사용 연령: 문서상 앱인토스는 만 19세 이상에게만 제공 — 별도 선택 불필요로 보이지만 콘솔 화면에서 확인.
- 고객문의 이메일: 저장소·PR에 적지 않습니다. 콘솔에서 직접 입력.
- 카테고리: 이 초안에서는 정하지 않았습니다.
