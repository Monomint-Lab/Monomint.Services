# LEGAL / 고지

이 저장소의 모든 결과물(코드, 그래픽, 문서)은
**지성웅(Carpe.diem, GitHub @woong0327-debug)** 이 2026년에 새로 작성한 오리지널 결과물입니다.
이 저장소는 MonoMint의 **도구**(계산기·프롬프트 조립기)만 담고, 게임은
[Monomint.Web-Arcade](https://github.com/Monomint-Lab/Monomint.Web-Arcade)에 있습니다.

## 1. 저작권·상표권

- 외부 이미지, 사운드 파일, 폰트 파일, 아이콘 팩, 스프라이트 시트를 **사용하지 않습니다**.
- 유명 캐릭터·브랜드·상표·기존 서비스의 이름이나 아트워크를 **사용하지 않습니다**.
- 시각 요소는 같은 저장소의 `assets/`(SVG 아이콘·CSS)로 그리고, 폰트는 사용자 기기에 설치된
  시스템 폰트 스택만 씁니다(`system-ui` 등). 웹폰트를 내려받지 않습니다.
- 런타임 의존성(라이브러리·프레임워크·CDN)이 **0개**입니다. 페이지가 참조하는 파일은 같은 저장소의
  `assets/*.css`, `assets/i18n.js`, 각 앱의 `app.js`·`i18n.js` 뿐입니다.
  예외는 아래 3절에 적은 **익명 접속 통계용 Google Analytics 4 태그**와 **Google AdSense 소유 확인 코드**로,
  계산·프롬프트 로직에는 관여하지 않습니다.

## 2. 사행성·결제

- 현금, 환전, 상품, 포인트, 확률형 아이템, 결제, 인앱 구매가 **없습니다**.
- 무료 도구이며, 회원가입·로그인·유료 기능이 없습니다.

## 3. 개인정보

- 서버가 없습니다. 계산기 입력값과 프롬프트는 기기 밖으로 전송되지 않습니다.
- **익명 접속 통계(Google Analytics 4, `G-SLP33NQ8TS`)만 사용합니다.** 모든 페이지가
  `googletagmanager.com`의 GA4 태그를 불러와 아래 값만 Google에 전송합니다.
  - 페이지 조회, 도구 카드 클릭(`select_app`)
  - 계산기: `app_start`·`calc_compare`(연봉 구간·부양가족 수·자녀 수·토글 여부)·`share_result`
  - 프롬프트 조립기: `app_start`·`preset_select`·`copy_prompt`(프롬프트 길이)·`link_copy`(링크 길이)·
    `save_template`(템플릿 수)·`daily_open`
  - 이름·전화번호·이메일·계정·위치·기기 식별자를 보내지 않으며, **사용자 ID를 부여하지 않습니다.**
  - **연봉·월급 금액과 프롬프트 문장은 전송하지 않습니다.**
  - GA4는 IP 주소를 저장하지 않고 지역 파악에만 쓴 뒤 버립니다. Google이 통계용 쿠키(`_ga`, `_ga_SLP33NQ8TS`)를
    설정할 수 있으며, 브라우저 설정·확장 프로그램·광고 차단기로 거부할 수 있습니다. 차단해도 도구는 그대로 동작합니다.
- `localStorage`에 아래 세 값만 저장하며, 기기 밖으로 나가지 않습니다.
  - `monomint.lang` — 마지막으로 고른 화면 언어(ko·en)
  - `monomint.salary2027.v1` — 계산기의 마지막 입력값(연봉·월급, 비과세 식대, 부양가족 수, 자녀 수, 고용보험 토글)
  - `monomint.promptbuilder.v1` — 프롬프트 조립기의 다섯 칸 내용, 마지막 프리셋, 내 템플릿
- 계산 중 조건은 주소창(`?a=…&t=…&f=…&c=…&e=1`)에 담기고, 공유·링크 복사 시 그 조건이 링크에 실립니다.
  다른 사이트로 이동할 때는 `strict-origin-when-cross-origin` 정책에 따라 출처만 전달됩니다.
- 전문과 쿠키·거부 방법은 [개인정보처리방침](privacy.html)에 있습니다.

## 4. 라이선스

MIT License. 전문은 저장소 루트의 [LICENSE](LICENSE)를 참고하세요.
요약하면, 저작권 고지를 유지하는 조건으로 누구나 자유롭게 사용·수정·배포·상업적 이용할 수 있습니다.

## 5. 문의

GitHub Issues: https://github.com/Monomint-Lab/Monomint.Services/issues
