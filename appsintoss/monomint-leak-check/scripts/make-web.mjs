// 앱인토스용 웹 묶음(dist/)을 원본 apps/11-life-leak-quiz에서 만듭니다.
// 원본 파일은 읽기만 하고 고치지 않습니다. 새 라이브러리 없이 Node 기본 모듈만 씁니다.
//
// 바꾸는 것(근거: 앱인토스 공식 문서, 2026-12-15 확인)
//   1. AdSense 제거          — 서비스 오픈 정책 2-3 "외부 광고 네트워크를 통한 광고 연동은 허용되지 않아요"
//      GA4 제거             — 금지 문구는 없지만 첫 묶음은 외부 스크립트 0으로 냄(README 표 참고)
//   2. 다른 MonoMint 사이트로 가는 링크 제거(헤더·도구 추천·푸터)
//                            — 비게임 출시 가이드 UX "링크나 컴포넌트로 자사 서비스 이동… 유도하지 않아요",
//                              서비스 오픈 정책 2-2 외부 링크 제한
//   3. 공유 링크를 intoss:// 로 — 비게임 출시 가이드 "공유 기능에서 … intoss:// 스킴을 사용해요"
//   4. 핀치 줌 막기          — WebView의 속성 제어하기 "확대·축소 막기"
//   5. 라이트 테마(web/toss-light.css) — 비게임 출시 가이드 "미니앱 테마는 라이트 모드로 구현돼 있어요"
//   6. 결과 카드 저장·링크 공유 — 토스 앱 안에서는 공식 File.saveBase64 · Share.createLink/sendMessage
//   7. 문구(앱인토스 사본만) — 유형 이름 "사인부터 하는 직진러", 복사 실패 안내
//   8. 쓰지 않는 흔적 제거(v0.2.1) — 도구 추천 데이터(TOOLS·PICKS)·CSS, 도구·포털·푸터 링크 사전 키(KO/EN),
//      "유형별 무료 도구 3개"·"각 도구의 안내" 문구, GA4 주석·track() 함수와 호출
//  10. 저장 안내 "이 브라우저에만" → "이 기기에만" / "in this browser" → "on this device"(v0.2.1)
//   9. 결과 문구 복사(텍스트 복사)에는 주소를 넣지 않음(v0.2.1) — 공유 링크는 Share.createLink로만 만들고,
//      그 링크를 클립보드 글에 넣는 방식은 공식 문서·실기기에서 확인하지 못해 글만 복사합니다
//
// 각 치환은 정확히 1번 맞아야 합니다. 원본이 바뀌어 맞지 않으면 빌드를 멈춥니다(조용히 넘어가지 않음).

import { readFileSync, writeFileSync, mkdirSync, rmSync, copyFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const PKG = join(HERE, '..');
const ROOT = join(PKG, '..', '..');
const SRC = join(ROOT, 'apps', '11-life-leak-quiz');
const DIST = join(PKG, 'dist');
const APP_NAME = 'monomint-leak-check';

function fail(msg) {
  console.error('make-web: ' + msg);
  process.exit(1);
}

function once(html, label, find, replace) {
  const n = typeof find === 'string'
    ? html.split(find).length - 1
    : (html.match(new RegExp(find.source, find.flags.includes('g') ? find.flags : find.flags + 'g')) || []).length;
  if (n !== 1) fail(`"${label}" 치환 대상이 ${n}번 나왔습니다(1번이어야 함). 원본 index.html이 바뀌었는지 확인하세요.`);
  return html.replace(find, replace);
}

let html = readFileSync(join(SRC, 'index.html'), 'utf8');

// 공식 SDK(@apps-in-toss/web-framework) 파일을 번들러 없이 브라우저에서 불러오기 위한 import map.
// 6. 결과 카드 저장 → File.saveBase64, 링크 공유 → Share.createLink + Share.sendMessage (토스 앱 안에서만)
const NM = join(PKG, 'node_modules');
const VENDOR = [
  // [dist/vendor 안 이름, 원본 경로, import 이름]
  ['web-framework.js', join(NM, '@apps-in-toss', 'web-framework', 'dist', 'index.js'), '@apps-in-toss/web-framework'],
  ['webview-bridge-web.js', join(NM, '@webview-bridge', 'web', 'dist', 'index.js'), '@webview-bridge/web'],
  ['webview-bridge-utils.js', join(NM, '@webview-bridge', 'utils', 'dist', 'index.js'), '@webview-bridge/utils'],
  ['valibot.js', join(NM, 'valibot', 'dist', 'index.mjs'), 'valibot'],
  ['semver.js', join(PKG, 'web', 'semver-shim.mjs'), 'semver'],
];
const IMPORTS = Object.fromEntries(VENDOR.map(([name, , spec]) => [spec, './vendor/' + name]));
const BRIDGE_TAGS =
  '<script type="importmap">' + JSON.stringify({ imports: IMPORTS }) + '</script>\n' +
  '<script type="module" src="toss-bridge.js?v=0.2.1"></script>\n';

// 문구(앱인토스용에서만): 유형 이름 · 복사 실패 안내. 원본 사전은 그대로 두고 dist 사본만 바꿉니다.
const RENAME = [['사인부터 하는 호구', '사인부터 하는 직진러']];
const COPY_FAIL = [
  ["'toast.copyFail': '복사가 막혔어요. 주소창의 링크를 직접 복사해 주세요'", "'toast.copyFail': '복사가 막혔어요. 잠시 뒤 다시 눌러 주세요'"],
  ["'toast.copyFail': 'Copy was blocked — copy the link from the address bar'", "'toast.copyFail': 'Copy was blocked. Please tap again in a moment'"],
];
// 8. 도구 추천·각 도구 안내를 가리키는 문구(앱인토스 사본에는 도구 추천이 없음). [찾을 글, 바꿀 글, index.html 횟수, i18n.js 횟수]
const NO_TOOLS_TEXT = [
  ['6유형과 유형별 무료 도구 3개, 결과 카드', '6유형과 결과 카드', 1, 1],
  ['결과 카드는 이미지로 저장해 공유하고, 유형별 무료 도구 3개로 바로 막습니다.', '결과 카드는 이미지로 저장해 공유할 수 있어요.', 1, 0],
  ['Six workplace survival types, three free tools matched to your type, and a result card', 'Six workplace survival types and a result card', 0, 1],
  ['금액·계약·퇴직에 관한 판단은 각 도구의 안내와 전문가 확인을 함께 쓰세요.', '금액·계약·퇴직에 관한 판단은 전문가에게 확인하세요.', 1, 1],
  ['For money, contracts or severance, use each tool’s own notes and check with a professional.', 'For money, contracts or severance, check with a professional.', 0, 1],
];
// 10. 미니앱은 브라우저가 아니므로 저장 안내를 "이 기기"로(v0.2.1). [찾을 글, 바꿀 글, index.html 횟수, i18n.js 횟수]
const DEVICE_TEXT = [
  ['고른 답은 이 브라우저에만 저장됩니다.', '고른 답은 이 기기에만 저장됩니다.', 1, 1],
  ['your answers stay in this browser.', 'your answers stay on this device.', 0, 1],
];
function noToolsText(text, label, col, rows = NO_TOOLS_TEXT) {
  for (const row of rows) {
    const n = text.split(row[0]).length - 1;
    if (n !== row[col]) fail(`${label}: "${row[0].slice(0, 20)}…"가 ${n}번 나왔습니다(${row[col]}번이어야 함).`);
    text = text.split(row[0]).join(row[1]);
  }
  return text;
}
// 8. 앱인토스 화면에서 쓰지 않는 사전 키(도구 추천·하단 도구 카드·헤더 로고·푸터 링크). KO 34개 + EN 34개
const UNUSED_KEY = /^ *'(?:res\.tools|tool\.(?:clipbrief|review|leaks|quick|salary|prompt|exam|severance|portal)(?:\.why)?|tools\.[A-Za-z]+|brand\.aria|foot\.(?:guide|privacy|terms|portal))': '[^\n]*',\n/gm;

function renameAll(text, label) {
  for (const [from, to] of RENAME) {
    if (!text.includes(from)) fail(`${label}: "${from}"이 없습니다. 원본이 바뀌었는지 확인하세요.`);
    text = text.split(from).join(to);
  }
  return text;
}

// 1. 광고·통계 태그
html = once(html, 'GA4', /\s*<!-- GA4[^\n]*-->\s*<script async src="https:\/\/www\.googletagmanager\.com[\s\S]*?<\/script>\s*<script>[\s\S]*?<\/script>/, '');
html = once(html, 'AdSense', /\s*<!-- AdSense[^\n]*-->\s*<meta name="google-adsense-account"[^>]*>\s*<script async src="https:\/\/pagead2\.googlesyndication\.com[^>]*><\/script>/, '');

// 웹 검색용 머리 태그(외부 주소)는 미니앱에서 쓰지 않습니다.
html = once(html, 'canonical', /\s*<link rel="canonical"[^>]*>/, '');
html = once(html, 'ld+json', /\s*<script type="application\/ld\+json">[\s\S]*?<\/script>/, '');
html = once(html, 'og:url', /\s*<meta property="og:url"[^>]*>/, '');
html = once(html, 'og:image', /\s*<meta property="og:image"[^>]*>/, '');
html = once(html, 'twitter:image', /\s*<meta name="twitter:image"[^>]*>/, '');

// 4. 핀치 줌 막기 · 라이트 테마 색
html = once(html, 'viewport',
  '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">',
  '<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover">');
html = once(html, 'theme-color', '<meta name="theme-color" content="#060809">', '<meta name="theme-color" content="#ffffff">');

// 공용 파일 경로: ../../assets/ → assets/ (dist 안에 함께 넣음). 파비콘은 미니앱에서 쓰지 않음.
html = html.replace(/\s*<link rel="(?:icon|apple-touch-icon)"[^>]*>/g, '');
html = once(html, 'brand.css',
  '<link rel="stylesheet" href="../../assets/brand.css?v=1.9.1">',
  '<link rel="stylesheet" href="assets/brand.css?v=1.9.1">');
// 라이트 테마는 원본 인라인 <style>보다 뒤에 와야 덮어쓸 수 있습니다.
html = once(html, '</head>', '</head>', '<link rel="stylesheet" href="toss-light.css?v=0.2.1">\n' + BRIDGE_TAGS + '</head>');
html = once(html, 'assets/i18n.js',
  '<script src="../../assets/i18n.js?v=1.9.1"></script>',
  '<script src="assets/i18n.js?v=1.9.1"></script>');

// 2. 자사 사이트로 가는 링크 제거
html = once(html, 'header', /<header class="mm-top">[\s\S]*?<\/header>/,
  '<div class="toss-top"><span class="lang-slot" data-lang-slot></span></div>');
html = once(html, 'tools section', /\s*<section class="tools"[\s\S]*?<\/section>/, '');
html = once(html, 'footer links', /\s*<p class="mm-foot-links">[\s\S]*?<\/p>/, '');
html = once(html, 'result tool list',
  "      '<h3 class=\"res-h3\">' + esc(t('res.tools')) + '</h3>' +\n      '<div class=\"tools-list\">' + tools + '</div>' +\n",
  '');
html = once(html, 'result tool loop',
  '    for (i = 0; i < picks.length; i++) tools += toolRow(i, picks[i]);\n', '');
html = once(html, 'toolRow', /  function toolRow\(i, id\) \{[\s\S]*?<\/a>';\n  \}\n/, '');
// 8. 쓰지 않는 도구 추천 데이터·화면 코드·CSS
html = once(html, 'TOOLS·PICKS',
  /\n  var TOOLS = \{[\s\S]*?\n  \};\n\n  \/\* Three tools per type[^\n]*\n  var PICKS = \{[\s\S]*?\n  \};\n/, '');
html = once(html, 'LeakData return', 'TOOLS: TOOLS, PICKS: PICKS,\n           ', '');
html = once(html, 'result tool vars', "    var tools = '';\n    var picks = LeakData.PICKS[run.type];\n", '');
html = once(html, 'tool-row CSS', /  \.res-h3 \{[^\n]*\n  \.tools-list \{[\s\S]*?  \.tool-row \.go \{[^\n]*\n\n/, '');
html = once(html, 'more tools CSS', /  \/\* -+ more tools -+ \*\/\n[\s\S]*?  \.tool-card:hover \{[^\n]*\n/, '');
// 8. 통계 흔적: GA4 주석, track() 함수와 모든 호출, 그 함수만 쓰던 APP_ID
html = once(html, 'GA4 comment', /\n   uploaded\. GA4 events carry[^\n]*\*\//, '\n   uploaded. */');
html = once(html, 'APP_ID', "  var APP_ID = '11-life-leak-quiz';\n", '');
html = once(html, 'track fn', /  function track\(name, params\) \{\n[^\n]*\n  \}\n/, '');
{
  const n = (html.match(/ *track\('[a-z_]+'(?:, \{[^}]*\})?\);\n?/g) || []).length;
  if (n < 8) fail(`track() 호출이 ${n}개뿐입니다(8개 이상이어야 함). 원본이 바뀌었는지 확인하세요.`);
  html = html.replace(/\n *track\('[a-z_]+'(?:, \{[^}]*\})?\);(?=\n)/g, '').replace(/ ?track\('[a-z_]+'(?:, \{[^}]*\})?\);/g, '');
}
// 9. 결과 문구 복사: 주소 없이 글만
html = once(html, 'shareText url', "      t('share.cta'),\n      shareUrl(state.answers)\n    ].join('\\n');", "      t('share.cta')\n    ].join('\\n');");
// 결과 카드 이미지 아래 웹 주소 → 이름만
html = once(html, 'card url',
  "ctx.fillText('monomint-lab.github.io/Monomint.Services', pad, H - 56);",
  "ctx.fillText('MonoMint', pad, H - 56);");

// 3. 공유 주소는 앱인토스 스킴으로
html = once(html, 'shareUrl',
  /function shareUrl\(answers\) \{\n    var url = new URL\(window\.location\.href\);\n    url\.hash = 'a=' \+ answers\.join\('\.'\);\n    return url\.toString\(\);\n  \}/,
  `function shareUrl() { return 'intoss://${APP_NAME}'; }`);

// 6. 결과 카드 저장 · 링크 공유: 토스 앱 안이면 공식 기능, 아니면 원본 동작
html = once(html, 'downloadCard SDK',
  "    var a = document.createElement('a');\n    a.href = url;",
  "    if (window.MMToss && window.MMToss.inToss) {\n" +
  "      window.MMToss.saveImage(url, 'monomint-leak-' + state.lastType + '.png').then(\n" +
  "        function () { toast(t('toast.saved')); },\n" +
  "        function () { toast(t('toast.cardFail')); });\n" +
  "      return;\n" +
  "    }\n" +
  "    var a = document.createElement('a');\n    a.href = url;");
html = once(html, 'linkBtn SDK',
  "      var url = shareUrl(state.answers);\n",
  "      var url = shareUrl(state.answers);\n" +
  "      if (window.MMToss && window.MMToss.inToss) {\n" +
  "        window.MMToss.shareLink(t('share.title')).then(function () {}, function () {\n" +
  "          copyText(url).then(function () { toast(t('toast.linkCopied')); }, function () { toast(t('toast.copyFail')); });\n" +
  "        });\n" +
  "        return;\n" +
  "      }\n");

html = renameAll(html, 'index.html');
html = noToolsText(html, 'index.html', 2);
html = noToolsText(html, 'index.html', 2, DEVICE_TEXT);
if (/브라우저/.test(html)) fail('dist/index.html에 화면 문구 "브라우저"가 남았습니다.');

// 쓰지 않는 도구 추천·포털·통계 흔적 — index.html과 i18n.js 둘 다 검사
const DIST_FORBIDDEN = [
  ['통계 흔적(gtag·dataLayer·GA4·track·APP_ID)', /gtag|dataLayer|GA4|\btrack\(|APP_ID/],
  ['도구 추천(TOOLS·PICKS·tool-row·tools-list·tool-card)', /\bTOOLS\b|\bPICKS\b|tool-row|tools-list|tool-card|tool-grid/],
  ['도구·포털 사전 키', /'(?:res\.tools|tools\.[A-Za-z]+|brand\.aria|foot\.(?:guide|privacy|terms|portal)|tool\.(?:clipbrief|review|leaks|quick|salary|prompt|exam|severance|portal))'/],
  ['포털·도구 추천 문구', /포털|무료 도구|도구함|각 도구|free tools|toolbox|each tool/i],
];

// 남으면 안 되는 것 — 하나라도 있으면 실패
const FORBIDDEN = [
  ['googletagmanager', /googletagmanager/],
  ['googlesyndication / adsbygoogle', /googlesyndication|adsbygoogle/],
  ['monomint-lab.github.io 주소', /monomint-lab\.github\.io/],
  ['상위 폴더 경로(../)', /(?:href|src)="\.\.\//],
  ['새 탭 링크(target=_blank)', /target="_blank"/],
  ['iframe', /<iframe/i],
  ['eval(', /\beval\(/],
  ['intoss-private:// 공유', /intoss-private:\/\//],
];
for (const [label, re] of [...FORBIDDEN, ...DIST_FORBIDDEN]) if (re.test(html)) fail(`dist/index.html에 금지 항목이 남았습니다: ${label} → ${JSON.stringify(html.match(re)[0])} @${html.match(re).index}`);

rmSync(DIST, { recursive: true, force: true });
mkdirSync(join(DIST, 'assets'), { recursive: true });
writeFileSync(join(DIST, 'index.html'), html);
let dict = renameAll(readFileSync(join(SRC, 'i18n.js'), 'utf8'), 'i18n.js');
for (const [from, to] of COPY_FAIL) dict = once(dict, 'copyFail', from, to);
dict = noToolsText(dict, 'i18n.js', 3);
dict = noToolsText(dict, 'i18n.js', 3, DEVICE_TEXT);
if (/브라우저|browser/i.test(dict)) fail('dist/i18n.js에 화면 문구 "브라우저/browser"가 남았습니다.');
{
  const n = (dict.match(UNUSED_KEY) || []).length;
  if (n !== 68) fail(`i18n.js: 지울 사전 키가 ${n}개입니다(68개여야 함). 원본 사전이 바뀌었는지 확인하세요.`);
  dict = dict.replace(UNUSED_KEY, '');
}
for (const [label, re] of DIST_FORBIDDEN) if (re.test(dict)) fail(`dist/i18n.js에 금지 항목이 남았습니다: ${label}`);
writeFileSync(join(DIST, 'i18n.js'), dict);
mkdirSync(join(DIST, 'vendor'), { recursive: true });
for (const [name, src] of VENDOR) copyFileSync(src, join(DIST, 'vendor', name));
copyFileSync(join(PKG, 'web', 'toss-bridge.mjs'), join(DIST, 'toss-bridge.js'));
copyFileSync(join(ROOT, 'assets', 'i18n.js'), join(DIST, 'assets', 'i18n.js'));
copyFileSync(join(ROOT, 'assets', 'brand.css'), join(DIST, 'assets', 'brand.css'));
copyFileSync(join(PKG, 'web', 'toss-light.css'), join(DIST, 'toss-light.css'));

// 묶음 전체에 '호구'가 남으면 실패
for (const f of ['index.html', 'i18n.js', 'toss-bridge.js', 'toss-light.css', 'assets/i18n.js', 'assets/brand.css', ...VENDOR.map(v => 'vendor/' + v[0])]) {
  if (readFileSync(join(DIST, f), 'utf8').includes('호구')) fail(`dist/${f}에 '호구'가 남았습니다.`);
}

console.log('make-web: dist/ 준비 완료 v0.2.1 (index.html · i18n.js · toss-bridge.js · vendor/ 5개 · toss-light.css · assets/)');
