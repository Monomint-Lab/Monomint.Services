# HANDOFF · Monomint.Services (도구함)

1. **인계**: 소피 초안 → 여왕1·햄찌 · 2026-12-21 (소피는 2027-01-08부터 빠짐)
2. **지금 상태**: main `e4fd8b7` · 포털 pill `v1.16.0` (CHANGELOG 맨 위 절은 `05-prompt-builder` v1.5.0, 12-21) · `apps/` 17개 · sitemap 주소 36개 · 공개·Pages 켜짐
3. **끝낸 것**: 프롬프트 조립기 v1.5.0 「AI 검색 노출 점검」 프리셋(#44), 「이 회의 얼마짜리?」를 ClipBrief에서 도구함으로 옮김(#41)과 v2.1.4·v2.1.5 수리(#42·#43), 퇴직금 계산기 입력칸 가림 수리(#40), 시험지 생성기 영어 화면 수리(#39)
4. **하다 만 것**: 없음 (열린 PR 0건). `appsintoss/monomint-leak-check/`는 앱인토스용 별도 패키지라 웹 배포와 따로 봅니다.
5. **다음 할 일**: ① `CLAUDE.md` §6 "도구 지도"에 빠진 `16-post-precheck`·`17-mind-tests`·`18-yearend-docs`·`meeting-cost` 4개를 `apps/` 기준으로 채우기 ② 새 도구는 §6 "새 도구를 추가하면 함께 고칠 것" 순서(포털 카드·`guide.html`·`sitemap.xml`·`i18n.js` KO/EN·`tools/qa.py` 검사 목록)대로
6. **주의**: 월급 계산 회귀값(월 300만·비과세 0·부양가족 1 → 2026년 2,616,660원 / 2027년 2,609,710원)이 바뀌면 버그이고, 문구는 KO/EN을 함께 고치며 pill·`?v=`·CHANGELOG 버전을 같은 커밋에서 올립니다.
7. **검증**: `python3 tools/qa.py` (CI와 같음 — CI는 그 앞에 키 유출 검사와 Chromium·한글 폰트 설치를 돌림) · 배포 뒤 `python3 tools/qa.py --live`
8. **노션 인계서**: 「운영 규칙 (협업 브릿지)」 아래 「소피 인수인계 · 12-20」
