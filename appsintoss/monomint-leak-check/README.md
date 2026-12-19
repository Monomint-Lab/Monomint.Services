# 앱인토스 1호 · 생활누수진단기 (`monomint-leak-check`) v0.2.1

원본 웹 화면 `apps/11-life-leak-quiz/`를 **고치지 않고**, 빌드할 때 복사·변환해서 앱인토스 앱 번들(`.ait`)을 만듭니다.
추가한 패키지는 공식 도구 `@apps-in-toss/web-framework`(3.13.0) 하나뿐입니다. 서버·다른 라이브러리는 없습니다.

## 빌드

Node 22 기준. 이 폴더에서 실행합니다.

```bash
npm ci
npm run build
```

- `npm run build` = `node scripts/make-web.mjs && ait build`
- 결과: `appsintoss/monomint-leak-check/monomint-leak-check.ait` (이 폴더 바로 아래, 커밋하지 않음)
- 중간 결과: `dist/` (커밋하지 않음)

`scripts/make-web.mjs`는 치환마다 "정확히 1번 맞는지"를 확인하고, 결과에 광고·통계 태그와 그 흔적(`gtag`·`track(`·GA4 주석), 쓰지 않는 도구 추천·포털 문구·사전 키, 외부 주소, `target="_blank"`, `iframe`, `eval(`, `intoss-private://`가 남아 있으면 **빌드를 멈춥니다**. 원본이 바뀌어 맞지 않으면 조용히 넘어가지 않고 실패합니다.

`ait init`은 쓰지 않았습니다. 대화형이고 `@apps-in-toss/devtools`까지 추가하기 때문입니다(공식 도구 1개만 허용). 설정 파일 `apps-in-toss.config.ts`는 공식 문서 형식대로 직접 썼습니다.

## 공식 문서 기준 — 원본 웹 화면에서 바꾼 것 (2026-12-15 확인)

| 원본에 있는 것 | 앱인토스에서 | 근거(공식 문서) | 이 묶음에서 |
| --- | --- | --- | --- |
| AdSense 광고 스크립트 | **허용 안 됨** | 서비스 오픈 정책 2-3 "미니앱 안 광고는 앱인토스 전면형·보상형·배너 광고만… 외부 광고 네트워크를 통한 광고 연동은 허용되지 않아요" | 제거 |
| GA4 통계 태그(`googletagmanager`) | 정책·체크리스트에 금지 문구 없음. 공식 문서 검색 답변은 개발자 커뮤니티 글을 근거로 "GA는 WebView에서 사용 가능", 다른 3자 분석은 보안 검토가 필요할 수 있다고 함 → **허용 가능성 높음, 공식 확정은 아님** | 서비스 오픈 정책, 비게임 출시 가이드, 문서 검색(커뮤니티 topic/1073) | 첫 묶음에서는 빼 둠(외부 스크립트 0으로 검수 위험 최소화). 다시 넣을지는 대표님 결정 — 넣으면 콘솔 개인정보 항목도 함께 맞춰야 함 |
| 다른 MonoMint 사이트로 가는 도구 추천 링크(새 탭) | **허용 안 됨** | 비게임 출시 가이드 UX "링크나 컴포넌트로 자사 서비스 이동이나 자사 앱 설치를 유도하지 않아요", 보안 "자사 사이트(토스 도메인 외부)로 이동하거나 그 콘텐츠를 렌더링할 수 없어요" | 결과 화면 도구 3개·하단 도구 카드 4개 제거 |
| 헤더 로고(포털 링크)·가이드 링크·푸터의 개인정보·약관·포털 링크 | 자사 사이트 이동은 안 됨. 법률상 고지 목적 외부 링크는 "허용될 수 있는 경우" | 서비스 오픈 정책 2-2 (3) | 제거. 개인정보처리방침·약관은 콘솔 앱 정보에서 관리 |
| 쓰지 않는 흔적: 도구 추천 데이터(`TOOLS`·`PICKS`)·CSS, 도구·포털·푸터 링크 사전 키(KO/EN 68개), "유형별 무료 도구 3개"·"각 도구의 안내" 문구, GA4 주석·`track()` 함수와 호출 | 화면에 안 보여도 묶음 안에 자사 도구·통계 코드가 남으면 검수에서 오해 소지 | — | v0.2.1부터 빌드 때 제거, 남으면 빌드 실패 |
| 결과 문구 복사(텍스트 복사) 끝의 주소 | 클립보드 글에 넣을 공식 링크 방법은 `Share.createLink`뿐인데, 비동기로 링크를 받은 뒤 클립보드에 쓰는 동작은 실기기에서 확인하지 못함 | SDK 「Share.createLink」 | v0.2.1부터 **주소 없이 글만** 복사. 링크 공유는 '링크 복사' 버튼(공식 `Share.createLink` + `Share.sendMessage`)으로만 |
| 결과 공유 링크(웹 주소 + `#a=…`) | 공유는 `intoss://` 스킴을 사용 | 비게임 출시 가이드 "공유 기능에서 `intoss-private://` 링크를 사용하지 않고 `intoss://` 스킴을 사용해요" | `intoss://monomint-leak-check`로 교체(답 5개는 담지 않음) |
| 결과 카드 이미지 하단 웹 주소 | 자사 사이트 유도로 볼 수 있음 | 위와 같음 | 글자를 `MonoMint`로 교체 |
| 핀치 줌 가능 | 지도 등 필요한 경우 외에는 막기 | 「WebView의 속성 제어하기」 확대·축소 막기 | viewport에 `maximum-scale=1, user-scalable=no` |
| 어두운 테마 | 라이트 모드로 구현 | 비게임 출시 가이드 "미니앱 테마는 라이트 모드로 구현돼 있어요" | `web/toss-light.css`로 색만 덮어씀(글자 대비 최저 4.75:1, 실측) |
| iframe·SSR·eval | 사용 불가 | 비게임 출시 가이드 보안 | 원본에 없음, 빌드 검사로 막음 |

| 결과 카드 저장(`<a download>`) | 공식 기능 있음: `File.saveBase64` (토스앱 Android 5.218.0, iOS 5.216.0 이상) | SDK 「File.saveBase64」 | **토스 앱 안에서만** 공식 기능으로 저장, 일반 브라우저는 원본 동작 |
| 링크 공유(`navigator.share` → 클립보드) | 공식 기능 있음: `Share.createLink`(intoss:// → 토스 공유 링크) + `Share.sendMessage`(네이티브 공유 시트) | SDK 「Share.createLink」「Share.sendMessage」, 「미니앱 공유 링크」 | **토스 앱 안에서만** 공식 기능으로 공유, 실패하면 클립보드 복사로 대신함 |
| 유형 이름 "사인부터 하는 호구" | '호구'가 "비속어, 은어" 항목에 걸릴 수 있음 | 비게임 출시 가이드 서비스 이용 동작 | 앱인토스 사본만 "사인부터 하는 직진러"로(화면·설명·공유 문구). 영문은 그대로. 묶음에 '호구'가 남으면 빌드 실패 |
| 복사 실패 안내 "주소창의 링크를…" | 미니앱엔 주소창이 없음 | — | "복사가 막혔어요. 잠시 뒤 다시 눌러 주세요" / "Copy was blocked. Please tap again in a moment" |
| 하단 안내 "고른 답은 이 브라우저에만 저장됩니다" / "stay in this browser" | 미니앱은 브라우저가 아님 | — | v0.2.1부터 "이 기기에만 저장됩니다" / "stay on this device". 화면 문구에 브라우저가 남으면 빌드 실패 |

### 공식 SDK를 번들러 없이 쓰는 방법

새 라이브러리(번들러)를 넣지 않으려고, 빌드 때 공식 도구의 브라우저용 파일을 `dist/vendor/`로 복사하고 `<script type="importmap">`으로 이어 붙입니다.

- `web-framework.js` ← `@apps-in-toss/web-framework/dist/index.js`
- `webview-bridge-web.js`, `webview-bridge-utils.js`, `valibot.js` ← 공식 도구가 함께 설치한 의존 패키지
- `semver.js` ← `web/semver-shim.mjs`(직접 작성). `semver`는 CommonJS라 브라우저에서 바로 못 불러서, SDK가 쓰는 `coerce`·`gte` 두 함수만 같은 뜻으로 씀

`web/toss-bridge.mjs`가 `window.ReactNativeWebView`가 있을 때(토스 앱 안)만 `window.MMToss.inToss = true`로 두고, 앱 코드는 그때만 공식 기능을 부릅니다.

권한: 결과 문구 복사에 `navigator.clipboard`를 쓰므로 `permissions`에 `clipboard: write`만 선언했습니다.

## 아직 확인하지 못한 것

- **토스 앱 실기기 동작** — 콘솔 업로드·QR 테스트는 콘솔 로그인이 필요해 대표님 몫입니다.
  - 결과 카드 저장·링크 공유: 가짜 `ReactNativeWebView`로 흉내 낸 환경에서 `saveBase64Data`·`getTossShareLink` 호출이 브리지로 나가는 것까지만 확인했습니다. 실제 저장·공유 시트가 뜨는지는 실기기에서만 알 수 있습니다.
  - `semver` 대체 함수가 실제 토스 앱 버전 문자열에서 맞게 비교하는지도 실기기 확인 대상입니다.
- **내비게이션 바·뒤로가기** — 기본값을 그대로 씁니다. 첫 화면 뒤로가기 시 종료 등은 실기기에서 확인해야 합니다.
- **콘솔 화면에서 이미지가 받아지는지** — 로고·스크린샷 규격은 공식 「미니앱 등록하기」 기준(아래 「콘솔 제출 이미지」)으로 맞췄지만, 실제 업로드는 콘솔 로그인이 필요해 확인하지 못했습니다.

## 콘솔 제출 이미지 (`store/`)

공식 규격(「미니앱 등록하기」, 2026-12-17 확인): 로고는 **정사각형 600×600 PNG·배경색 있음(투명 안 됨)·모서리 각짐**, 스크린샷은 선택이며 **세로 636×1048 PNG 3장 이상**.

| 파일 | 크기 | 확인한 것 |
| --- | --- | --- |
| `logo-600.png` | 600×600 PNG, RGB(투명 채널 없음) | `logo-600.svg`를 그대로 내보냄(새 그림 아님). 네 모서리까지 배경색 `#087a60`, 둥근 모서리 없음, 사람 얼굴·토스 아이콘 없음 |
| `screenshot-1.png` | 636×1048 PNG, RGB | 첫 화면 1번 질문 |
| `screenshot-2.png` | 636×1048 PNG, RGB | 5문항 뒤 결과(유형·새는 시간·새는 돈·고른 답) |
| `screenshot-3.png` | 636×1048 PNG, RGB | 결과 카드와 저장·복사·링크·다시 하기 버튼 |

만든 방법: `npm run build`로 만든 `dist/`(실제 앱인토스 묶음 화면)를 로컬 서버로 열고, 폭 390px·2배 해상도로 실제로 답을 눌러 찍은 뒤 636×1048로 줄였습니다(비율 차이 0.1% 미만이라 아래만 아주 조금 잘림). 외부 요청 0, 콘솔 오류 0, 가로 넘침 0. 원본 화면이 바뀌면 같은 방법으로 다시 찍습니다.

## 파일

```
appsintoss/monomint-leak-check/
  package.json · package-lock.json     공식 도구 1개
  apps-in-toss.config.ts               appName · 권한 · webBundleDir
  scripts/make-web.mjs                 원본 → dist/ 변환 + 금지 항목 검사
  web/toss-light.css                   라이트 테마 색
  web/toss-bridge.mjs                  토스 앱 안에서만 공식 저장·공유 기능 연결
  web/semver-shim.mjs                  SDK가 쓰는 semver 두 함수 대체
  store/listing.md                     콘솔 입력 초안(KO/EN 소개 · 출시 노트 · 약관·방침 안내)
  store/terms.html · store/privacy.html 앱인토스 1호 전용 이용약관·개인정보처리방침 초안(KO/EN, 외부 링크 0)
  store/logo-600.svg                   600×600 로고(SVG 직접 작성, 원본)
  store/logo-600.png                   콘솔 제출용 로고 — 위 SVG를 그대로 PNG로 내보낸 것
  store/screenshot-1~3.png             콘솔 제출용 세로 스크린샷 636×1048 (질문·결과·결과 카드)
```
