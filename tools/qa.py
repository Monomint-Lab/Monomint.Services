#!/usr/bin/env python3
"""MonoMint Tools (Monomint.Services) — one reusable verification run for every page.

    python3 tools/qa.py           # local: serve this folder over http.server
    python3 tools/qa.py --live    # https://monomint-lab.github.io/Monomint.Services/
    python3 tools/qa.py --json    # machine-readable summary

Exit codes: 0 = pass, 1 = a P0 violation (blocking), 2 = the observation itself failed.
Needs only Python 3 and Playwright (sync API, Chromium); no other package.

This is the tools-site sibling of the game site's tools/qa.py. It keeps the same
P0/P1 rule set (QA.md) but checks the tools instead of the games: the calculator's
regression numbers, a preset that really fills the five fields, a whole exam paper
made, graded, filtered, printed and restored from a #e= link, the English mode of
the pages that ship the KO/EN switch, and the portal card that must lead somewhere.
NO.10 (severance & leave pay) adds its own regression numbers: a preset only fills
the form, Calculate gives the fixed severance / leave-pay figures, a <1-year stay
gives 0 with the reason, a swapped date pair is refused, and a #s= link restores.
NO.11 (life-leak quiz) is checked as a flow: five answers in, a fixed type out,
three real tool links, a result card actually drawn on the canvas, a #a= link that
reopens the same type, and a retake that goes back to question 1.
"""

import argparse
import base64
import functools
import json
import os
import re
import sys
import threading
import time
import urllib.error
import urllib.request
from http.server import HTTPServer, SimpleHTTPRequestHandler

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LIVE_BASE = "https://monomint-lab.github.io/Monomint.Services/"

# This container's Chromium sometimes needs a local copy of libnspr4/libnss.
# Append whichever of these exist; on a normal machine nothing is added.
LIB_DIRS = (
    "/workspace/.libs/usr/lib/x86_64-linux-gnu",
    "/workspace/tmp/libfix/root/usr/lib/x86_64-linux-gnu",
)

PAGES = (
    {"path": "", "label": "/", "pill": "v1.19.0"},
    {"path": "apps/02-salary-2027/", "label": "/apps/02-salary-2027/", "pill": "v1.1.9"},
    {"path": "apps/02-salary-2027/guide.html", "label": "/apps/02-salary-2027/guide.html", "pill": "v1.1.9"},
    {"path": "apps/05-prompt-builder/", "label": "/apps/05-prompt-builder/", "pill": "v1.6.0"},
    {"path": "apps/05-prompt-builder/guide.html", "label": "/apps/05-prompt-builder/guide.html", "pill": "v1.6.0"},
    {"path": "apps/06-exam-maker/", "label": "/apps/06-exam-maker/", "pill": "v1.1.1"},
    {"path": "apps/06-exam-maker/guide.html", "label": "/apps/06-exam-maker/guide.html", "pill": "v1.1.1"},
    {"path": "apps/10-severance-leave/", "label": "/apps/10-severance-leave/", "pill": "v1.0.2"},
    {"path": "apps/10-severance-leave/guide.html", "label": "/apps/10-severance-leave/guide.html", "pill": "v1.0.2"},
    {"path": "apps/11-life-leak-quiz/", "label": "/apps/11-life-leak-quiz/", "pill": "v1.0.0"},
    {"path": "apps/11-life-leak-quiz/guide.html", "label": "/apps/11-life-leak-quiz/guide.html", "pill": "v1.0.0"},
    {"path": "apps/12-before-too-late/", "label": "/apps/12-before-too-late/", "pill": "v1.0.0"},
    {"path": "apps/12-before-too-late/guide.html", "label": "/apps/12-before-too-late/guide.html", "pill": "v1.0.0"},
    {"path": "apps/13-card-video-maker/", "label": "/apps/13-card-video-maker/", "pill": "v1.0.0"},
    {"path": "apps/13-card-video-maker/guide.html", "label": "/apps/13-card-video-maker/guide.html", "pill": "v1.0.0"},
    {"path": "apps/14-demo-recorder/", "label": "/apps/14-demo-recorder/", "pill": "v1.0.0"},
    {"path": "apps/14-demo-recorder/guide.html", "label": "/apps/14-demo-recorder/guide.html", "pill": "v1.0.0"},
    {"path": "apps/15-ai-tool-router/", "label": "/apps/15-ai-tool-router/", "pill": "v1.0.0"},
    {"path": "apps/15-ai-tool-router/guide.html", "label": "/apps/15-ai-tool-router/guide.html", "pill": "v1.0.0"},
    {"path": "apps/invisible-work/", "label": "/apps/invisible-work/", "pill": "v1.0.0"},
    {"path": "apps/invisible-work/guide.html", "label": "/apps/invisible-work/guide.html", "pill": "v1.0.1"},
    {"path": "apps/pension-tax-refund/", "label": "/apps/pension-tax-refund/", "pill": "v1.0.0"},
    {"path": "apps/pension-tax-refund/guide.html", "label": "/apps/pension-tax-refund/guide.html", "pill": "v1.0.0"},
    {"path": "apps/cheongyak-score/", "label": "/apps/cheongyak-score/", "pill": "v1.0.0"},
    {"path": "apps/cheongyak-score/guide.html", "label": "/apps/cheongyak-score/guide.html", "pill": "v1.0.0"},
    {"path": "apps/gift-money/", "label": "/apps/gift-money/", "pill": "v1.0.0"},
    {"path": "apps/gift-money/guide.html", "label": "/apps/gift-money/guide.html", "pill": "v1.0.0"},
    {"path": "apps/16-post-precheck/", "label": "/apps/16-post-precheck/", "pill": "v1.1.1"},
    {"path": "apps/16-post-precheck/guide.html", "label": "/apps/16-post-precheck/guide.html", "pill": "v1.1.1"},
    {"path": "apps/17-mind-tests/", "label": "/apps/17-mind-tests/", "pill": "v1.0.0"},
    {"path": "apps/17-mind-tests/guide.html", "label": "/apps/17-mind-tests/guide.html", "pill": "v1.0.0"},
    {"path": "apps/18-yearend-docs/", "label": "/apps/18-yearend-docs/", "pill": "v1.0.0"},
    {"path": "apps/18-yearend-docs/guide.html", "label": "/apps/18-yearend-docs/guide.html", "pill": "v1.0.0"},
    {"path": "apps/meeting-cost/", "label": "/apps/meeting-cost/", "pill": "v2.1.6"},
    {"path": "apps/photo-shrink/", "label": "/apps/photo-shrink/", "pill": "v1.0.0"},
    {"path": "apps/photo-shrink/guide.html", "label": "/apps/photo-shrink/guide.html", "pill": "v1.0.0"},
    {"path": "apps/color-contrast/", "label": "/apps/color-contrast/", "pill": "v1.0.0"},
    {"path": "apps/color-contrast/guide.html", "label": "/apps/color-contrast/guide.html", "pill": "v1.0.0"},
    {"path": "apps/regex-studio/", "label": "/apps/regex-studio/", "pill": "v1.0.0"},
    {"path": "apps/regex-studio/guide.html", "label": "/apps/regex-studio/guide.html", "pill": "v1.0.0"},
    {"path": "privacy.html", "label": "/privacy.html", "pill": "v1.0.0"},
    {"path": "terms.html", "label": "/terms.html", "pill": "v1.0.0"},
)
VIEWPORTS = ((390, 844), (320, 640), (1280, 900))
MOBILE = (390, 320)  # where tap targets are measured (1280 is layout + console only)

CALC_PATH = "apps/02-salary-2027/"
CALC_EXPECT = {"2026": "2,616,660", "2027": "2,609,710"}
PB_PATH = "apps/05-prompt-builder/"
EM_PATH = "apps/06-exam-maker/"
SEV_PATH = "apps/10-severance-leave/"
LEAK_PATH = "apps/11-life-leak-quiz/"
BEFORE_PATH = "apps/12-before-too-late/"
CVM_PATH = "apps/13-card-video-maker/"
DR_PATH = "apps/14-demo-recorder/"
RT_PATH = "apps/15-ai-tool-router/"
IW_PATH = "apps/invisible-work/"
PTR_PATH = "apps/pension-tax-refund/"
CYS_PATH = "apps/cheongyak-score/"
GM_PATH = "apps/gift-money/"
PP_PATH = "apps/16-post-precheck/"
# A Threads post well over 500 characters (three paragraphs, emoji, one long
# unbroken word) for 긴 글 자동 나누기; %s is the leak marker.
PP_LONG = ("%s 처음 스마트스토어를 열 때 몰랐던 것을 정리했어요. " + "상품명은 짧게 쓰고 사진은 밝게 찍으세요! " * 9
           + "\n\n" + "주문이 들어오면 바로 답장하세요 😀👍🏽 배송 날짜도 꼭 적어 두세요. " * 8
           + "\n\n" + "끊지않고길게이어쓴단어" * 30 + "\n\n여러분은 무엇이 제일 어려웠나요?")
# NO.20: the example total for each channel (KO and EN dictionaries).
PP_EXPECT = {"threads": "66", "instagram": "84", "youtube": "88", "blog": "76"}
PP_EXPECT_EN = {"threads": "56"}
MT_PATH = "apps/17-mind-tests/"
# NO.21: answering A on all 8 talk-style questions is a 2:2:2:2 tie, and the
# type picked first (the straight shooter) wins.
MT_EXPECT = {"ko": "돌직구 직진형", "en": "Straight Shooter"}
YD_PATH = "apps/18-yearend-docs/"
# NO.27: MonoMint mint (#38f2c7) on deep charcoal (#060809) is 14.04:1;
# #777777 on white is 4.48:1 (large AA only) and the nearest passing text color
# is #767676; a mid-gray background (#808080) cannot reach AAA 7:1 (best 5.32:1).
CC_PATH = "apps/color-contrast/"
CC_DEFAULT_CSS = "background: linear-gradient(135deg, #38f2c7 0%, #060809 100%);"
CC_SHADOW_CSS = "box-shadow: 0px 0px 18px 0px rgba(56, 242, 199, 0.45);"
CC_SHADOW_CARD = "box-shadow: 0px 8px 24px 0px rgba(0, 0, 0, 0.45);"
# NO.28: the email preset (2 matches), the nested-repetition guard (blocked over 4,000 chars)
RX_PATH = "apps/regex-studio/"
RX_EMAIL_PATTERN = "[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}"
RX_PHONE_PATTERN = "01[016789]-?\\d{3,4}-?\\d{4}"
RX_RISKY = "(a+)+$"
# NO.16 regression (P0). This device presses every stage of all 36 tasks (93);
# the other person's code says they notice the six planning tasks only. So:
# carried 99, unowned 0, overlap 6, and the five to hand over are the first
# three-stage task of each other area.
IW_EXPECT = {"pressed": 93, "carried": 99, "unowned": 0, "overlap": 6,
             "handover": ["mem-01", "buy-02", "sch-01", "emo-02", "adm-01"]}
MM80_PX = 280  # 74mm printable width of an 80mm roll at 96 dpi
# NO.13 (P0). The five example cards at 9:16 x 3 s are a 15 s video that must be
# a file within the total length + 3 s; each shape is drawn at its own size.
CVM_DIMS = {"9:16": (1080, 1920), "1:1": (1080, 1080), "4:5": (1080, 1350)}
CVM_TRANSITIONS = ("fade", "slide", "zoom")
# NO.12 regression (P0). Default setup (엄마 · 70대 · 12문항 · seed 0) always
# builds this set; sensitive questions are capped at 2 and come last.
BEFORE_IDS = ["child-03", "child-04", "me-06", "me-07", "love-01", "love-02",
              "work-01", "work-04", "hard-02", "leg-04", "leg-10", "hard-04"]
A4_PX = 1123  # 297mm at 96 dpi: one printed book page must not be taller
# NO.11 regression (P0). Answers 0·1·0·0·2 → commute · sign · sign · salary · sign,
# so the type is 사인부터 하는 호구 (6 of 10 points, 60% match), 2.5 h/week → 27만 원.
LEAK_ANSWERS = (0, 1, 0, 0, 2)
LEAK_EXPECT = {"type": "sign", "name": "사인부터 하는 호구",
               "stats": ["2.5시간", "27만 원"],
               "tools": ["https://monomint-lab.github.io/Monomint.ReviewReply/",
                         "../../apps/10-severance-leave/",
                         "../../apps/05-prompt-builder/"]}
# NO.10 regression (P0). Preset "5년 근속": 2021-12-01 ~ 2026-11-30, 월 350만,
# 상여 350만, 통상 280만 → 1일 평균임금 125,000원 (11,375,000 ÷ 91일).
# Preset "연차만 정산": 9일 발생 − 3일 사용 = 6일 × 95,694원.
SEV_EXPECT = {"gross": "18,760,273원", "tax": "250,240원", "local": "25,020원",
              "net": "18,485,013원", "leave_pay": "574,164원", "leave_left": "6일"}
# Every Korean-mode context pins ko-KR: the site answers in the visitor's own
# language, so an unpinned (en-US) Chromium would check the English page and
# the Korean regression values would look broken.
KO_LOCALE = "ko-KR"

# ?lang=en mode: the pages that ship a KO/EN switch, the selector that proves
# the page is really in English, and the text it must read.
EN_TARGETS = (
    ("", "#cta02", "Calculate now"),
    ("apps/05-prompt-builder/?lang=en", "#dailyBtn", "Fill today's prompt"),
    ("apps/06-exam-maker/?lang=en", "#makeBtn", "Make the exam"),
    ("apps/10-severance-leave/?lang=en", "#calcBtn", "Calculate"),
    ("apps/10-severance-leave/guide.html?lang=en", "a.mm-navlink--mint", "Calculate"),
    (LEAK_PATH + "?lang=en", "#qTitle", "On the way to work, what comes to mind first?"),
    (BEFORE_PATH + "?lang=en", "#startBtn", "Start the interview"),
    (CVM_PATH + "?lang=en", "#makeBtn", "Make the video"),
    (DR_PATH + "?lang=en", "#makeBtn", "Make the video"),
    (DR_PATH + "guide.html?lang=en", "a.mm-navlink--mint", "Record"),
    (RT_PATH + "?lang=en", '#purposeBtns [data-purpose="write"]', "Writing"),
    (RT_PATH + "guide.html?lang=en", "a.mm-navlink--mint", "Get picks"),
    (IW_PATH + "?lang=en", "#modeAlone", "Just me"),
    (PTR_PATH + "?lang=en", "#copyBtn", "Copy the result"),
    (PTR_PATH + "guide.html?lang=en", "a.mm-navlink--mint", "Calculate"),
    (CYS_PATH + "?lang=en", "#copyBtn", "Copy the result"),
    (CYS_PATH + "guide.html?lang=en", "a.mm-navlink--mint", "Calculate"),
    (GM_PATH + "?lang=en", "#shareBtn", "Share"),
    (GM_PATH + "guide.html?lang=en", "a.mm-navlink--mint", "See amounts"),
    (PP_PATH + "?lang=en", "#exampleBtn", "Fill an example"),
    (PP_PATH + "guide.html?lang=en", "a.mm-navlink--mint", "Check a post"),
    (MT_PATH + "?lang=en", '.test-card[data-test="talk"] b', "My talk style"),
    (MT_PATH + "guide.html?lang=en", "a.mm-navlink--mint", "Take a quiz"),
    ("apps/photo-shrink/?lang=en", "label[for=fileIn]", "Choose a photo"),
    ("apps/photo-shrink/guide.html?lang=en", "a.mm-navlink--mint", "Shrink a photo"),
    (CC_PATH + "?lang=en", "#copyGradBtn", "Copy gradient CSS"),
    (CC_PATH + "guide.html?lang=en", "a.mm-navlink--mint", "Color Contrast Studio"),
    (RX_PATH + "?lang=en", "#copyReplaceBtn", "Copy replaced text"),
    (RX_PATH + "guide.html?lang=en", "a.mm-navlink--mint", "Regex Studio"),
)

JS_TAPS = r"""
() => {
  const out = [];
  const sel = 'a, button, summary, [role=button], input[type=button]';
  for (const el of document.querySelectorAll(sel)) {
    if (el.checkVisibility && !el.checkVisibility({checkOpacity: true, checkVisibilityCSS: true})) continue;
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) continue;
    if (r.width >= 44 && r.height >= 44) continue;
    const tag = el.tagName.toLowerCase();
    const cs = getComputedStyle(el);
    const ptag = el.parentElement ? el.parentElement.tagName.toLowerCase() : '';
    // WCAG 2.5.8 exception: an inline text link inside a sentence.
    if (tag === 'a' && ['p', 'li', 'td'].indexOf(ptag) >= 0 && cs.display === 'inline') continue;
    // QA.md §6.3: a text link/chip whose width is set by its text still has a 44px row.
    if (r.height >= 44) continue;
    // QA.md §6.3: a pseudo-element that widens the hit area to 44x44 counts.
    let covered = false;
    for (const pe of ['::after', '::before']) {
      const p = getComputedStyle(el, pe);
      if (p.content === 'none' || p.display === 'none') continue;
      const w = parseFloat(p.width) || 0, h = parseFloat(p.height) || 0;
      if (w >= 44 && h >= 44) covered = true;
    }
    if (covered) continue;
    out.push({
      el: el.id ? '#' + el.id
        : tag + (typeof el.className === 'string' && el.className.trim()
            ? '.' + el.className.trim().split(/\s+/).join('.') : ''),
      w: Math.round(r.width * 10) / 10,
      h: Math.round(r.height * 10) / 10,
      text: ((el.innerText || el.getAttribute('aria-label') || '') + '').trim().replace(/\s+/g, ' ').slice(0, 24)
    });
  }
  return out;
}
"""

JS_PILL = r"""
() => { const e = document.querySelector('.mm-pill, .st-ver'); return e ? e.textContent.trim() : null; }
"""

JS_SCROLL = r"""
() => [document.documentElement.scrollWidth, window.innerWidth]
"""

JS_CONTRAST = r"""
() => {
  const parse = c => { const m = (c.match(/[\d.]+/g) || []).map(Number); return {r: m[0] || 0, g: m[1] || 0, b: m[2] || 0, a: m.length > 3 ? m[3] : 1}; };
  const over = (f, b) => ({r: f.r * f.a + b.r * (1 - f.a), g: f.g * f.a + b.g * (1 - f.a), b: f.b * f.a + b.b * (1 - f.a), a: 1});
  const lum = c => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
  const ratio = (a, b) => { const l1 = lum(a), l2 = lum(b); return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); };
  // Background = the nearest opaque background colour, with any translucent
  // layers above it composited. Gradient images are ignored: this site paints
  // them as subtle tints over the solid page colour.
  const bgCandidates = el => {
    const layers = [];
    let n = el, base = null, gradFallback = null;
    while (n && n.nodeType === 1) {
      const cs = getComputedStyle(n);
      const bg = parse(cs.backgroundColor);
      if (bg.a >= 0.999) { base = [bg]; break; }
      if (bg.a > 0) layers.push(bg);
      const img = cs.backgroundImage || 'none';
      if (img.indexOf('gradient') >= 0) {
        const cols = (img.match(/(?:rgba?|color)\([^)]*\)/g) || []).map(parse);
        if (cols.length) gradFallback = cols[cols.length - 1];
      }
      n = n.parentElement;
    }
    if (!base) base = [gradFallback && gradFallback.a >= 0.999 ? gradFallback : {r: 255, g: 255, b: 255, a: 1}];
    return base.map(c => layers.slice().reverse().reduce((acc, l) => over(l, acc), c));
  };
  const opacityOf = el => { let o = 1, n = el; while (n && n.nodeType === 1) { o *= parseFloat(getComputedStyle(n).opacity); n = n.parentElement; } return o; };
  const hasOwnText = el => { for (const n of el.childNodes) if (n.nodeType === 3 && n.textContent.trim()) return true; return false; };
  const out = [];
  for (const el of document.querySelectorAll('p, .mm-foot-line')) {
    if (!el.innerText || !el.innerText.trim()) continue;
    if (!hasOwnText(el)) continue;
    if (el.checkVisibility && !el.checkVisibility({checkOpacity: true, checkVisibilityCSS: true})) continue;
    const fg0 = parse(getComputedStyle(el).color);
    fg0.a = fg0.a * opacityOf(el);
    let worst = Infinity;
    for (const bg of bgCandidates(el)) {
      const r = ratio(over(fg0, bg), bg);
      if (r < worst) worst = r;
    }
    if (worst < 4.5) out.push({text: el.innerText.trim().replace(/\s+/g, ' ').slice(0, 34), ratio: Math.round(worst * 100) / 100});
  }
  return out;
}
"""

JS_HANGUL = r"""
() => {
  const text = (document.body && document.body.innerText) || '';
  const left = (text.match(/[\uac00-\ud7a3]/g) || []).length;
  const m = text.match(/[\uac00-\ud7a3][^\n]{0,40}/);
  return { left: left, snippet: m ? m[0] : '' };
}
"""

JS_SOON = r"""
() => {
  const card = document.querySelector('.card--soon[role="button"]');
  const info = card ? card.querySelector('.soon-info') : null;
  if (!card || !info) return {present: false};
  const before = {hidden: info.hidden, expanded: card.getAttribute('aria-expanded')};
  card.click();
  const after = {hidden: info.hidden, expanded: card.getAttribute('aria-expanded'),
                 toast: (document.getElementById('toast') || {}).textContent || ''};
  return {present: true, before: before, after: after,
          h: Math.round(card.getBoundingClientRect().height)};
}
"""

JS_LINKS = r"""
() => {
  const out = [];
  for (const a of document.querySelectorAll('a[href]')) {
    const href = a.getAttribute('href') || '';
    if (!href || href.startsWith('#') || href.startsWith('mailto:') || href.startsWith('javascript:')) continue;
    out.push(href);
  }
  return out;
}
"""

# With no queued card left, the portal's proof that a tool is reachable is the
# live card itself: it must point at the app folder that answers 200.
JS_LIVE06 = r"""
() => {
  const a = document.querySelector('a.card-main[href="apps/06-exam-maker/"]');
  return a ? a.getAttribute('href') : null;
}
"""
JS_LIVE10 = r"""
() => {
  const a = document.querySelector('a.card-main[href="apps/10-severance-leave/"]');
  const g = document.querySelector('a.card-guide[href="apps/10-severance-leave/guide.html"]');
  return a && g ? a.getAttribute('href') : null;
}
"""
JS_LIVE11 = r"""
() => {
  const a = document.querySelector('a.card-main[href="apps/11-life-leak-quiz/"]');
  const g = document.querySelector('a.card-guide[href="apps/11-life-leak-quiz/guide.html"]');
  return a && g ? a.getAttribute('href') : null;
}
"""

JS_LIVE12 = r"""
() => {
  const a = document.querySelector('a.card-main[href="apps/12-before-too-late/"]');
  const g = document.querySelector('a.card-guide[href="apps/12-before-too-late/guide.html"]');
  return a && g ? a.getAttribute('href') : null;
}
"""

JS_LIVE13 = r"""
() => {
  const a = document.querySelector('a.card-main[href="apps/13-card-video-maker/"]');
  const g = document.querySelector('a.card-guide[href="apps/13-card-video-maker/guide.html"]');
  return a && g ? a.getAttribute('href') : null;
}
"""

# 2027-01-01 (대표님 「숨겨」): these five services stay reachable at their URLs
# but must not be listed or linked from the portal any more.
JS_HIDDEN_CARDS = r"""
() => {
  const ids = ["11-life-leak-quiz", "13-card-video-maker", "14-demo-recorder", "15-ai-tool-router", "17-mind-tests"];
  return [...document.querySelectorAll('a[href]')].map(a => a.getAttribute('href') || '')
    .filter(h => ids.some(id => h.includes(id)));
}
"""

JS_LIVE15 = r"""
() => {
  const a = document.querySelector('a.card-main[href="apps/15-ai-tool-router/"]');
  const g = document.querySelector('a.card-guide[href="apps/15-ai-tool-router/guide.html"]');
  return a && g ? a.getAttribute('href') : null;
}
"""

# NO.15: what the result shows now — the picks, the notes around them and
# the comparison table.
JS_RT_READ = r"""
() => {
  const vis = (id) => { const e = document.getElementById(id); return !!e && !e.hidden && e.offsetParent !== null; };
  const picks = Array.from(document.querySelectorAll('li.pick')).map(li => {
    const a = li.querySelector('a.pk-link');
    return {id: li.getAttribute('data-id'), date: !!(li.querySelector('.pk-date') || {}).textContent,
            stale: !!li.querySelector('.pk-stale'), link: a ? a.href : null, blank: a ? a.target : null};
  });
  const rows = Array.from(document.querySelectorAll('#cmpBody tr[data-id]')).map(r => r.getAttribute('data-id'));
  return {empty: vis('outEmpty'), basis: vis('outBasis'), basisText: (document.getElementById('outBasis') || {}).textContent || '',
          picks: picks, rows: rows, api: window.RouterApp ? window.RouterApp.picks() : null};
}
"""

# NO.15: every purpose x budget gives at least one pick, and budget 0 gives
# only free plans.
JS_RT_GRID = r"""
() => {
  const out = [];
  const ps = Array.from(document.querySelectorAll('#purposeBtns [data-purpose]'));
  const bs = Array.from(document.querySelectorAll('#budgetSeg [data-budget]'));
  ps.forEach(p => { p.click(); bs.forEach(b => { b.click();
    const k = window.RouterApp.picks();
    out.push({p: p.getAttribute('data-purpose'), b: b.getAttribute('data-budget'), n: k.length,
              kinds: k.map(x => x.kind), ids: k.map(x => x.id)});
  }); });
  return out;
}
"""

JS_LIVE14 = r"""
() => {
  const a = document.querySelector('a.card-main[href="apps/14-demo-recorder/"]');
  const g = document.querySelector('a.card-guide[href="apps/14-demo-recorder/guide.html"]');
  return a && g ? a.getAttribute('href') : null;
}
"""

# NO.14: a short test video made in the page (a moving square, 3 s), handed
# to the file input the way a picked file would be.
JS_DR_SOURCE = r"""
() => new Promise((resolve, reject) => {
  const c = document.createElement('canvas');
  c.width = 640; c.height = 360;
  const g = c.getContext('2d');
  const stream = c.captureStream(30);
  const mr = new MediaRecorder(stream, {mimeType: 'video/webm'});
  const chunks = [];
  mr.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
  mr.onstop = () => {
    const blob = new Blob(chunks, {type: 'video/webm'});
    const f = new File([blob], 'qa-demo.webm', {type: 'video/webm'});
    const dt = new DataTransfer();
    dt.items.add(f);
    const inp = document.getElementById('fileIn');
    inp.files = dt.files;
    inp.dispatchEvent(new Event('change', {bubbles: true}));
    resolve(blob.size);
  };
  const t0 = performance.now();
  const draw = () => {
    const t = (performance.now() - t0) / 1000;
    g.fillStyle = '#f4f1ea'; g.fillRect(0, 0, 640, 360);
    g.fillStyle = '#0f6b58'; g.fillRect(40 + (t * 160) % 520, 140, 80, 80);
    g.fillStyle = '#111'; g.font = '28px sans-serif'; g.fillText('QA ' + t.toFixed(1), 20, 40);
  };
  draw();
  mr.start(250);
  const iv = setInterval(draw, 33);
  setTimeout(() => { clearInterval(iv); draw(); mr.stop(); }, 3000);
  setTimeout(() => reject(new Error('source timed out')), 9000);
})
"""

JS_DR_INIT = r"""
() => ({
  trust: !!document.getElementById('trust') && !document.getElementById('trust').hidden
         && document.getElementById('trust').textContent.trim().length > 0,
  note: !document.getElementById('mobileNote').hidden,
  noteText: document.getElementById('mobileNote').textContent.trim(),
  rec: !document.getElementById('recBtn').hidden,
  file: !!document.getElementById('fileIn'),
  edit: !document.getElementById('edit').hidden,
  capture: window.DemoApp.canCapture(),
  make: window.DemoApp.canMake(),
  state: window.DemoApp.state(),
  gtag: typeof window.gtag === 'function',
  adsense: !!document.querySelector('script[src*="adsbygoogle"]')
})
"""

JS_DR_RESULT = r"""
() => ({
  shown: !document.getElementById('result').hidden,
  href: (document.getElementById('dlLink').getAttribute('href') || '').slice(0, 5),
  name: document.getElementById('dlLink').getAttribute('download'),
  meta: document.getElementById('resMeta').textContent.trim(),
  ms: Number(document.getElementById('resMeta').getAttribute('data-ms')) || 0,
  size: Number(document.getElementById('resMeta').getAttribute('data-size')) || 0,
  tools: Array.from(document.querySelectorAll('#resTools a')).map(a => a.getAttribute('href'))
})
"""

JS_LIVE16 = r"""
() => {
  const a = document.querySelector('a.card-main[href="apps/invisible-work/"]');
  const g = document.querySelector('a.card-guide[href="apps/invisible-work/guide.html"]');
  return a && g ? a.getAttribute('href') : null;
}
"""

JS_LIVE17 = r"""
() => {
  const a = document.querySelector('a.card-main[href="apps/pension-tax-refund/"]');
  const g = document.querySelector('a.card-guide[href="apps/pension-tax-refund/guide.html"]');
  return a && g ? a.getAttribute('href') : null;
}
"""

JS_LIVE18 = r"""
() => {
  const a = document.querySelector('a.card-main[href="apps/cheongyak-score/"]');
  const g = document.querySelector('a.card-guide[href="apps/cheongyak-score/guide.html"]');
  return a && g ? a.getAttribute('href') : null;
}
"""

JS_LIVE19 = r"""
() => {
  const a = document.querySelector('a.card-main[href="apps/gift-money/"]');
  const g = document.querySelector('a.card-guide[href="apps/gift-money/guide.html"]');
  return a && g ? a.getAttribute('href') : null;
}
"""

JS_LIVE20 = r"""
() => {
  const a = document.querySelector('a.card-main[href="apps/16-post-precheck/"]');
  const g = document.querySelector('a.card-guide[href="apps/16-post-precheck/guide.html"]');
  return a && g ? a.getAttribute('href') : null;
}
"""

JS_LIVE21 = r"""
() => {
  const a = document.querySelector('a.card-main[href="apps/17-mind-tests/"]');
  const g = document.querySelector('a.card-guide[href="apps/17-mind-tests/guide.html"]');
  return a && g ? a.getAttribute('href') : null;
}
"""

JS_LIVE22 = r"""
() => {
  const a = document.querySelector('a.card-main[href="apps/18-yearend-docs/"]');
  const g = document.querySelector('a.card-guide[href="apps/18-yearend-docs/guide.html"]');
  return a && g ? a.getAttribute('href') : null;
}
"""

# NO.22: the year-end docs screen, read straight from the page.
JS_YD_READ = r"""
() => {
  const t = id => { const e = document.getElementById(id); return e ? e.textContent.trim() : ''; };
  const verdicts = {};
  document.querySelectorAll('#verdicts li.verdict').forEach(li => { verdicts[li.getAttribute('data-kind')] = li.getAttribute('data-status'); });
  return {
    count: t('outCount'),
    docs: [...document.querySelectorAll('#docs li.doc')].map(li => li.getAttribute('data-doc')),
    rows: [...document.querySelectorAll('#docs li.doc')].map(li => li.querySelectorAll('dl > div').length),
    verdicts,
    acad: !document.getElementById('acadRow').hidden,
    empty: !document.getElementById('outEmpty').hidden,
    copyOff: document.getElementById('copyBtn').disabled,
    check: t('checkLine'), sched: t('schedLine'), disc: t('disclaimer'),
    fields: document.querySelectorAll('input, textarea, select, [contenteditable="true"]').length,
  };
}
"""

# NO.23 lives in Monomint.Tools, so its card links out to that site.
JS_LIVE23 = r"""
() => {
  const u = 'https://monomint-lab.github.io/Monomint.Tools/split-bill/';
  const a = document.querySelector('a.card-main[href="' + u + '"]');
  const g = document.querySelector('a.card-guide[href="' + u + 'guide.html"]');
  return a && g && !a.target && !g.target ? a.getAttribute('href') : null;
}
"""

# NO.24 meeting-cost moved in from Monomint.ClipBrief (2026-12-20); its guide is
# the #guide section of the same page.
JS_LIVE24 = r"""
() => {
  const a = document.querySelector('a.card-main[href="apps/meeting-cost/"]');
  const g = document.querySelector('a.card-guide[href="apps/meeting-cost/#guide"]');
  return a && g && !a.target && !g.target ? a.getAttribute('href') : null;
}
"""

# NO.21: the mind-test screen, read straight from the page.
JS_MT_READ = r"""
() => {
  const v = id => { const e = document.getElementById(id); return !!e && !e.hidden; };
  const txt = id => { const e = document.getElementById(id); return e ? e.textContent.trim() : null; };
  const c = document.getElementById('shareCard');
  return {
    pick: v('pick'), quiz: v('quiz'), result: v('result'),
    tests: document.querySelectorAll('#tests .test-card').length,
    num: txt('qNum'), total: txt('qTotal'),
    opts: document.querySelectorAll('#opts .opt').length,
    name: txt('resName'), fun: txt('resFun'),
    shared: !!document.querySelector('#result .res-shared'),
    tryBtn: !!document.getElementById('tryBtn'),
    card: c ? [c.width, c.height] : null,
    tool: (document.getElementById('toolLink') || {}).getAttribute ? document.getElementById('toolLink').getAttribute('href') : null,
    more: document.querySelectorAll('#result .row-link[data-start]').length,
    hash: location.hash
  };
}
"""

# NO.27: the 색·대비 공방 screen, read straight from the page.
JS_CC_READ = r"""
() => {
  const txt = id => { const e = document.getElementById(id); return e ? e.textContent.trim() : ''; };
  const badge = id => { const e = document.getElementById(id); return e ? e.getAttribute('data-ok') : null; };
  const hidden = id => { const e = document.getElementById(id); return !!e && e.hidden; };
  const app = window.ColorContrastApp ? window.ColorContrastApp.state() : {};
  return {
    ratio: txt('ratioNum'),
    badges: { na: badge('bNormalAA'), naa: badge('bNormalAAA'), la: badge('bLargeAA'), laa: badge('bLargeAAA'), ui: badge('bUiAA') },
    passText: txt('bNormalAA'),
    fgText: document.getElementById('fgText').value,
    bgText: document.getElementById('bgText').value,
    fgPick: document.getElementById('fgPick').value,
    invalidFg: document.getElementById('fgText').getAttribute('aria-invalid'),
    err: hidden('colorErr') ? '' : txt('colorErr'),
    fgSugHex: hidden('fgSugHex') ? '' : txt('fgSugHex'),
    fgSugRatio: hidden('fgSugRatio') ? '' : txt('fgSugRatio'),
    fgSugMsg: hidden('fgSugMsg') ? '' : txt('fgSugMsg'),
    fgApply: !hidden('fgApply'),
    bgSugHex: hidden('bgSugHex') ? '' : txt('bgSugHex'),
    bgSugMsg: hidden('bgSugMsg') ? '' : txt('bgSugMsg'),
    bgApply: !hidden('bgApply'),
    gradCss: txt('gradCss'),
    gradBg: getComputedStyle(document.getElementById('gradPreview')).backgroundImage,
    gAngleOff: document.getElementById('gAngle').disabled,
    shadowCss: txt('shadowCss'),
    shadowStyle: document.getElementById('shBox').style.boxShadow,
    toast: (() => { const t = document.getElementById('toast'); return t.hidden ? '' : t.textContent.trim(); })(),
    app
  };
}
"""

# NO.28: the 정규식 정리소 screen, read straight from the page.
JS_RX_READ = r"""
() => {
  const txt = id => { const e = document.getElementById(id); return e ? e.textContent.trim() : ''; };
  const st = document.getElementById('status');
  const warn = document.getElementById('warnBox');
  const t = document.getElementById('toast');
  const marks = [...document.querySelectorAll('#highlight mark')].map(m => m.textContent);
  const heads = [...document.querySelectorAll('#matchHead th')].map(th => th.textContent.trim());
  const rows = [...document.querySelectorAll('#matchBody tr')].map(tr => [...tr.querySelectorAll('td')].map(td => td.textContent.trim()));
  const ex = [...document.querySelectorAll('#explainList li')].map(li => [(li.querySelector('code') || {}).textContent || '', (li.querySelector('span') || {}).textContent || '']);
  const app = window.RegexStudioApp ? window.RegexStudioApp.state() : {};
  return {
    kind: st ? st.getAttribute('data-kind') : null,
    status: txt('status'),
    warn: (!warn || warn.hidden) ? '' : warn.textContent.trim(),
    hlText: txt('highlight'),
    marks, heads, rows,
    tableNote: txt('tableNote'),
    replaceOut: document.getElementById('replaceOut').value,
    copyOff: document.getElementById('copyReplaceBtn').disabled,
    explainCount: document.querySelectorAll('#explainList li').length,
    explainFirst: ex.slice(0, 30),
    explainEmpty: !document.getElementById('explainEmpty').hidden,
    pattern: document.getElementById('pattern').value,
    testLen: document.getElementById('testText').value.length,
    toast: t.hidden ? '' : t.textContent.trim(),
    app
  };
}
"""

# NO.20: the post pre-check screen, read straight from the page.
JS_PP_READ = r"""
() => ({
  total: document.getElementById('outTotal').textContent.trim(),
  empty: !document.getElementById('outEmpty').hidden,
  items: document.querySelectorAll('#items .item').length,
  bases: [...document.querySelectorAll('#items .basis')].map(e => e.textContent.trim()),
  fixes: document.querySelectorAll('#fixes li[data-code]').length,
  codes: [...document.querySelectorAll('#fixes li[data-code]')].map(li => li.getAttribute('data-code')),
  notes: [...document.querySelectorAll('#notes li')].map(li => li.getAttribute('data-code')),
  srcs: document.querySelectorAll('#fixes a.src, #notes a.src').length,
  alts: [...document.querySelectorAll('#alts li p')].map(p => p.textContent.trim()),
  disclaimer: document.getElementById('outDisclaimer').textContent.trim(),
  titleRow: !document.getElementById('titleRow').hidden,
  bodyCnt: document.getElementById('bodyCnt').textContent.trim(),
  titleCnt: document.getElementById('titleCnt').textContent.trim(),
  tagsCnt: document.getElementById('tagsCnt').textContent.trim()
})
"""

# NO.20 v1.1.0: the 긴 글 자동 나누기 box, read straight from the page.
JS_PP_SPLIT = r"""
() => {
  const parts = [...document.querySelectorAll('#splits li p')].map(p => p.textContent);
  return {
    shown: !document.getElementById('splitBox').hidden,
    lede: document.getElementById('splitLede').textContent.trim(),
    parts: parts.length,
    lens: parts.map(p => window.PostScore.count(p, 'threads')),
    numbered: parts.every((p, i) => p.endsWith('\n\n' + (i + 1) + '/' + parts.length)),
    cnts: document.querySelectorAll('#splits .split-cnt').length,
    btns: document.querySelectorAll('#splits button[data-split]').length,
    joined: parts.map(p => p.replace(/\n\n\d+\/\d+$/, '')).join('').replace(/\s+/g, '')
  };
}
"""

# NO.19: the gift money screen, read straight from the page.
JS_GM_READ = r"""
() => ({
  range: document.getElementById('outRange').textContent.trim(),
  pick: document.getElementById('outPick').textContent.trim(),
  note: document.getElementById('outNote').hidden ? '' : document.getElementById('outNote').textContent.trim(),
  greets: document.querySelectorAll('#greets li').length,
  env: document.getElementById('envFront').textContent.trim(),
  rel: document.getElementById('relSel').value,
  rows: document.querySelectorAll('#relTable tbody tr').length,
  mine: document.querySelectorAll('#relTable td.mine').length,
  attendRow: !document.getElementById('attendRow').hidden,
  peopleRow: !document.getElementById('peopleRow').hidden,
  card: document.getElementById('scAmt').textContent.trim()
})
"""

# NO.18: the score screen, read straight from the page.
JS_CYS_READ = r"""
() => ({
  num: document.getElementById('outNum').textContent.trim(),
  band: document.getElementById('outBand').textContent.trim(),
  parts: [...document.querySelectorAll('#parts .part-top b')].map(b => b.textContent.trim()),
  tips: [...document.querySelectorAll('#tips li')].map(li => li.textContent.trim()),
  tbl: document.querySelectorAll('#scaleTable tbody tr').length,
  mine: [...document.querySelectorAll('#scaleTable tbody tr')].map((tr, i) => tr.querySelector('.mine') ? i : -1).filter(i => i >= 0),
  spouse: document.getElementById('spouseNote').hidden ? '' : document.getElementById('spouseNote').textContent.trim(),
  homelessOff: document.getElementById('homelessIn').disabled,
  faq: document.querySelectorAll('#faq details').length
})
"""

# NO.17: what the calculator shows, read straight from the page.
JS_PTR_READ = r"""
() => ({
  num: document.getElementById('outNum').textContent.trim(),
  band: document.getElementById('outBand').textContent.trim(),
  rows: document.querySelectorAll('#rows dt').length,
  tips: [...document.querySelectorAll('#tips li')].map(li => li.textContent.trim()),
  tbl: document.querySelectorAll('#bandTable tbody tr').length,
  mine: [...document.querySelectorAll('#bandTable thead th.mine')].map(th => th.cellIndex),
  wage: document.getElementById('kindWage').getAttribute('aria-pressed'),
  label: document.getElementById('incomeLbl').textContent.trim()
})
"""

# NO.13: the first screen as a visitor gets it (fresh storage).
JS_CVM_INIT = r"""
() => {
  const trust = document.getElementById('trust');
  const st = window.CardVideoApp ? window.CardVideoApp.state() : {};
  return {
    cards: document.querySelectorAll('#cardList .ce').length,
    trust: !!trust && trust.getBoundingClientRect().top < 220 && /서버/.test(trust.innerText),
    rec: !!(window.CardVideoApp && window.CardVideoApp.canRecord()),
    ratio: st.ratio, sec: st.sec, watermark: st.watermark,
    w: document.getElementById('stage').width, h: document.getElementById('stage').height,
    gtag: typeof window.gtag === 'function',
    adsense: !!document.querySelector('script[src*="adsbygoogle"]')
  };
}
"""
JS_CVM_RESULT = r"""
() => {
  const a = document.getElementById('dlLink');
  const m = document.getElementById('resMeta');
  return {
    shown: !document.getElementById('result').hidden,
    href: a.href.slice(0, 5), name: a.getAttribute('download'),
    size: Number(m.getAttribute('data-size')), ms: Number(m.getAttribute('data-ms')),
    meta: m.textContent,
    tools: Array.from(document.querySelectorAll('#resTools a')).map(x => x.getAttribute('href'))
  };
}
"""
JS_CVM_VIDEO = r"""
() => new Promise(r => {
  const v = document.getElementById('resVideo');
  const done = () => r({w: v.videoWidth, h: v.videoHeight});
  if (v.readyState >= 1) return done();
  v.addEventListener('loadedmetadata', done, {once: true});
  v.addEventListener('error', () => r({err: true}), {once: true});
  setTimeout(done, 4000);
})
"""

# Reads the NO.11 result the way a visitor sees it: the type name, the two
# numbers, the three tool links, the answer chips and whether the share card
# really drew something (a blank canvas serialises to a few hundred bytes).
JS_LEAK_RESULT = r"""
() => {
  const r = document.getElementById('result');
  const q = document.getElementById('quiz');
  return {
    hidden: !r || r.hidden,
    quizHidden: !q || q.hidden,
    name: ((document.querySelector('.res-name') || {}).textContent || '').trim(),
    code: ((document.querySelector('.res-code') || {}).textContent || '').trim(),
    stats: [...document.querySelectorAll('.res-stats dd')].map(e => ((e.firstChild && e.firstChild.textContent) || '').trim()),
    tools: [...document.querySelectorAll('.tool-row')].map(a => a.getAttribute('href')),
    chips: document.querySelectorAll('.res-answers li').length,
    card: (() => { try { return window.LeakApp.cardDataUrl().length; } catch (e) { return 0; } })(),
    type: (() => { try { return window.LeakApp.type; } catch (e) { return null; } })()
  };
}
"""

# Reads the NO.10 result: the four summary stats in order, the notes and the
# basis steps, so a broken render shows up as text, not as a silent pass.
JS_SEV_RESULT = r"""
() => {
  const r = document.getElementById('result');
  return {
    hidden: !r || r.hidden,
    stats: [...document.querySelectorAll('#sum .stat dd')].map(e => e.textContent.trim()),
    notes: (document.getElementById('notes') || {}).innerText || '',
    basis: document.querySelectorAll('#basis li').length,
    err: (() => { const e = document.getElementById('err'); return e && !e.hidden ? e.textContent.trim() : ''; })()
  };
}
"""

# Answers every question from the app's own exam object, so the smoke test never
# has to guess which option is right.
JS_ANSWER_ALL = r"""
() => {
  const ex = window.currentExam;
  if (!ex) return false;
  const lis = document.querySelectorAll('#sheet .q');
  ex.questions.forEach((q, i) => {
    const li = lis[i];
    if (!li) return;
    if (q.kind === 'blank') {
      const inp = li.querySelector('.q-blank');
      inp.value = q.item.answer;
      inp.dispatchEvent(new Event('input', {bubbles: true}));
    } else if (q.kind === 'mcq') {
      const idx = q.choices.indexOf(q.item.answer);
      const radio = li.querySelectorAll('input[type=radio]')[idx];
      if (radio) { radio.checked = true; radio.dispatchEvent(new Event('change', {bubbles: true})); }
    } else {
      const want = q.isTrue ? 'O' : 'X';
      const btn = li.querySelector('[data-ox="' + want + '"]');
      if (btn) btn.click();
    }
  });
  return true;
}
"""


# Portal cards (v1.9.2). The desktop grid used to be 1.15fr 1.15fr .78fr, which
# squeezed the third card to ~206px and cut its bottom-bar pills (가이드·활용 예시
# + 바로 쓰기) at the card's right edge — the card's overflow:hidden made it look
# like a design choice. This reads the portal as laid out: the columns of one row
# must be the same width (Δ ≤ 1px), nothing painted inside a card may cross its
# left/right edge, a pill's label must fit inside the pill, and the two pills of
# one bottom bar must stay on one row.
JS_CARDS = r"""
() => {
  const r1 = n => Math.round(n * 10) / 10;
  const cards = [...document.querySelectorAll('.card')];
  const out = {count: cards.length, widths: [], row_delta: 0, equal: true,
               overflow: [], clipped: [], wrapped: []};
  const rows = new Map();
  cards.forEach((card, i) => {
    const c = card.getBoundingClientRect();
    out.widths.push(r1(c.width));
    const key = Math.round(c.top / 4) * 4;
    if (!rows.has(key)) rows.set(key, []);
    rows.get(key).push(c.width);
    for (const el of card.querySelectorAll('.card-main, .card-aux, .card-guide, .card-daily, .cta, .tags, .tags span, .card-state, .state, .soon-badge')) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) continue;
      if (r.right > c.right + 1 || r.left < c.left - 1) {
        out.overflow.push({card: i, el: el.className || el.tagName,
                           left: r1(r.left), right: r1(r.right), card_right: r1(c.right),
                           text: (el.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 18)});
      }
    }
    const tags = card.querySelectorAll('.tags span');
    const desc = card.querySelector('.desc');
    const dl = desc ? Math.round(desc.getBoundingClientRect().height / parseFloat(getComputedStyle(desc).lineHeight)) : 0;
    out.shape = out.shape || [];
    out.shape.push({card: i, h: Math.round(c.height), tags: tags.length, lines: dl,
                    cut: desc ? desc.scrollHeight - desc.clientHeight : 0,
                    art: !!card.querySelector('.card-art')});
    for (const el of card.querySelectorAll('.card-guide, .card-daily')) {
      if (el.scrollWidth > el.clientWidth + 1) {
        out.clipped.push({card: i, el: el.className, sw: el.scrollWidth, cw: el.clientWidth,
                          text: (el.innerText || '').trim().slice(0, 18)});
      }
    }
    const aux = card.querySelector('.card-aux');
    if (aux) {
      const tops = [...aux.children].map(k => r1(k.getBoundingClientRect().top));
      if (tops.length > 1 && Math.max(...tops) - Math.min(...tops) > 1) {
        out.wrapped.push({card: i, tops: tops});
      }
    }
  });
  for (const ws of rows.values()) {
    if (ws.length < 2) continue;
    const d = Math.max(...ws) - Math.min(...ws);
    if (d > out.row_delta) out.row_delta = r1(d);
    if (d > 1) out.equal = false;
  }
  return out;
}
"""


class ObservationError(Exception):
    pass


def prepare_env():
    dirs = [d for d in LIB_DIRS if os.path.isdir(d)]
    extra = os.environ.get("QA_LD_LIBRARY_PATH", "")
    dirs += [d for d in extra.split(":") if d and os.path.isdir(d)]
    if not dirs:
        return
    parts = dirs + [p for p in os.environ.get("LD_LIBRARY_PATH", "").split(":") if p]
    seen, ordered = set(), []
    for p in parts:
        if p not in seen:
            seen.add(p)
            ordered.append(p)
    os.environ["LD_LIBRARY_PATH"] = ":".join(ordered)


def http_status(url, timeout=15):
    req = urllib.request.Request(url, headers={"User-Agent": "MonoMint-QA/1.0 (+tools/qa.py)"})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return r.status, ""
    except urllib.error.HTTPError as e:
        return e.code, str(e)
    except Exception as e:  # network, TLS, timeout
        return None, str(e)


def sitemap_locs(base, timeout=15):
    req = urllib.request.Request(base + "sitemap.xml", headers={"User-Agent": "MonoMint-QA/1.0 (+tools/qa.py)"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        text = r.read().decode("utf-8", "replace")
    return re.findall(r"<loc>\s*([^<\s]+)\s*</loc>", text)


def start_local_server():
    # One request at a time. ThreadingHTTPServer started a thread per connection,
    # and this container's thread limit turned a 9-page x 3-width run into
    # "can't start new thread" with half the pages coming back empty. The files
    # are tiny and local, so serving them serially is still faster than the
    # browser can ask for them.
    handler = functools.partial(QuietHandler, directory=ROOT)
    srv = HTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv, "http://127.0.0.1:%d/" % srv.server_address[1]


class QuietHandler(SimpleHTTPRequestHandler):
    # HTTP/1.0 closes the socket after every response. Chromium keeps a lot of
    # keep-alive connections open across the 9 pages x 3 widths below, and each
    # held connection pins a thread in this process — on a small container that
    # ran into "can't start new thread" and the pages came back empty.
    protocol_version = "HTTP/1.0"

    def log_message(self, fmt, *args):
        pass


def short_err(msg):
    msg = (msg or "").strip().replace("\n", " ")
    return msg[:160]


def run(live=False):
    started = time.time()
    failures = []   # P0
    warnings = []   # P1 / advisory
    rows = []
    detail = {"pages": [], "http": {}, "calc": {}, "promptbuilder": {}, "exammaker": {}, "contrast": {}, "regexstudio": {}}

    mode = "live" if live else "local"
    srv = None
    if live:
        base = LIVE_BASE
    else:
        srv, base = start_local_server()

    try:
        # 1. HTTP — every page, plus every sitemap URL in live mode.
        http = {"pages": [], "sitemap": [], "sitemap_ok": None}
        for p in PAGES:
            url = base + p["path"]
            code, err = http_status(url)
            http["pages"].append({"url": url, "status": code, "error": err})
            if code != 200:
                failures.append("HTTP %s -> %s %s" % (p["label"], code if code else "no response", short_err(err)))
        if live:
            try:
                locs = sitemap_locs(base)
            except Exception as e:
                http["sitemap_ok"] = False
                failures.append("sitemap.xml unreadable: %s" % short_err(str(e)))
                locs = []
            for loc in locs:
                code, err = http_status(loc)
                http["sitemap"].append({"url": loc, "status": code})
                if code != 200:
                    failures.append("sitemap URL %s -> %s" % (loc, code if code else "no response"))
            if not locs:
                failures.append("sitemap.xml lists no URLs")
            http["sitemap_ok"] = bool(locs) and all(s["status"] == 200 for s in http["sitemap"])
        detail["http"] = http

        # 2. Browser observation.
        try:
            from playwright.sync_api import sync_playwright
        except Exception as e:
            raise ObservationError("playwright not importable: %s" % short_err(str(e)))

        try:
            pw = sync_playwright().start()
        except Exception as e:
            raise ObservationError("playwright start failed: %s" % short_err(str(e)))
        try:
            browser = pw.chromium.launch()
        except Exception as e:
            pw.stop()
            raise ObservationError("chromium launch failed: %s" % short_err(str(e)))

        try:
            errors_by_page = {}
            for width, height in VIEWPORTS:
                ctx = browser.new_context(viewport={"width": width, "height": height}, locale=KO_LOCALE)
                for p in PAGES:
                    page = ctx.new_page()
                    seen = []
                    page.on("console", lambda m: seen.append(m.text) if m.type == "error" else None)
                    page.on("pageerror", lambda e: seen.append(str(e)))
                    url = base + p["path"]
                    status = None
                    try:
                        resp = page.goto(url, wait_until="load", timeout=30000)
                        status = resp.status if resp else None
                        page.wait_for_timeout(450)
                        scroll = page.evaluate(JS_SCROLL)
                        pill = page.evaluate(JS_PILL) if width == 390 else None
                        taps = page.evaluate(JS_TAPS) if width in MOBILE else []
                        contrast = page.evaluate(JS_CONTRAST) if width == 390 else []
                    except Exception as e:
                        failures.append("%s %dpx: could not observe (%s)" % (p["label"], width, short_err(str(e))))
                        page.close()
                        continue

                    rec = errors_by_page.setdefault(p["label"], {"errors": [], "scroll": 0, "views": {}, "taps": {}, "pill": None, "contrast": []})
                    if status is None or status >= 400:
                        failures.append("%s %dpx: HTTP %s" % (p["label"], width, status))
                    errs = [short_err(x) for x in seen]
                    if errs:
                        rec["errors"].extend(errs)
                        failures.append("%s %dpx: %d console/page error(s): %s" % (p["label"], width, len(errs), errs[0]))
                    ok_scroll = scroll[0] <= scroll[1] + 1
                    if not ok_scroll:
                        rec["scroll"] += 1
                        failures.append("%s %dpx: horizontal scroll %dpx wide in %dpx viewport" % (p["label"], width, scroll[0], scroll[1]))
                    if width in MOBILE:
                        rec["taps"][width] = taps
                    if width == 390:
                        rec["pill"] = pill
                        rec["contrast"] = contrast
                    rec["views"][width] = "ok" if (not errs and ok_scroll and status and status < 400) else "FAIL"
                    page.close()
                ctx.close()

            # 3. Rows + pill / tap / contrast judgement.
            for p in PAGES:
                rec = errors_by_page.get(p["label"])
                if rec is None:
                    rows.append({"page": p["label"], "views": {}, "errors": "?", "scroll": "?", "taps": "?", "pill": p["pill"]})
                    continue
                tap_max, tap_where, samples = 0, None, []
                for w in MOBILE:
                    t = rec["taps"].get(w, [])
                    if len(t) > tap_max:
                        tap_max, tap_where, samples = len(t), w, t
                if tap_max:
                    desc = ", ".join("%s %sx%s%s" % (s["el"], s["w"], s["h"], (' "%s"' % s["text"]) if s["text"] else "") for s in samples[:3])
                    warnings.append("tap<44 %s %dpx: %d element(s) - %s" % (p["label"], tap_where, tap_max, desc))
                pill = rec["pill"]
                if pill != p["pill"]:
                    warnings.append("pill %s: expected %s, found %s" % (p["label"], p["pill"], pill))
                for c in rec["contrast"][:5]:
                    warnings.append("contrast %s: %.2f:1 \"%s\"" % (p["label"], c["ratio"], c["text"]))
                view_cells = {}
                for w, _h in VIEWPORTS:
                    v = rec["views"].get(w)
                    view_cells[str(w)] = v if v else "skip"
                rows.append({
                    "page": p["label"],
                    "views": view_cells,
                    "errors": len(rec["errors"]),
                    "scroll": rec["scroll"],
                    "taps": tap_max,
                    "pill": pill or "-",
                })
                detail["pages"].append({
                    "path": p["path"],
                    "views": view_cells,
                    "errors": rec["errors"],
                    "scroll_failures": rec["scroll"],
                    "tap_violations": {str(w): rec["taps"].get(w, []) for w in MOBILE},
                    "pill": pill,
                    "pill_expected": p["pill"],
                    "contrast_warnings": rec["contrast"],
                })

            # 4. Portal — every card that looks pressable has to answer. A queued
            #    card (.card--soon) must reveal its "coming" note; with no queued
            #    card left (2026-12-11: NO.06-exam-maker went live) the portal must
            #    instead show that app's live card. And every internal link must
            #    resolve.
            ctx = browser.new_context(viewport={"width": 390, "height": 844}, locale=KO_LOCALE)
            page = ctx.new_page()
            portal_errs = []
            page.on("console", lambda m: portal_errs.append(m.text) if m.type == "error" else None)
            page.on("pageerror", lambda e: portal_errs.append(str(e)))
            soon = {}
            links = []
            live06 = None
            live10 = None
            hidden_links = []
            live12 = None
            live16 = None
            live17 = None
            live18 = None
            live19 = None
            live20 = None
            live22 = None
            live23 = None
            live24 = None
            try:
                page.goto(base, wait_until="load", timeout=30000)
                page.wait_for_timeout(400)
                soon = page.evaluate(JS_SOON)
                links = page.evaluate(JS_LINKS)
                live06 = page.evaluate(JS_LIVE06)
                live10 = page.evaluate(JS_LIVE10)
                hidden_links = page.evaluate(JS_HIDDEN_CARDS)
                live12 = page.evaluate(JS_LIVE12)
                live16 = page.evaluate(JS_LIVE16)
                live17 = page.evaluate(JS_LIVE17)
                live18 = page.evaluate(JS_LIVE18)
                live19 = page.evaluate(JS_LIVE19)
                live20 = page.evaluate(JS_LIVE20)
                live22 = page.evaluate(JS_LIVE22)
                live23 = page.evaluate(JS_LIVE23)
                live24 = page.evaluate(JS_LIVE24)
            except Exception as e:
                failures.append("PORTAL: could not observe (%s)" % short_err(str(e)))
            if soon and soon.get("present"):
                if not soon.get("before", {}).get("hidden"):
                    failures.append("PORTAL: the coming-next note is open before any press")
                if soon.get("after", {}).get("hidden"):
                    failures.append("PORTAL: pressing the coming-next card did not reveal its note")
                if soon.get("after", {}).get("expanded") != "true":
                    failures.append("PORTAL: aria-expanded did not become true after the press")
                if not (soon.get("after", {}).get("toast") or "").strip():
                    warnings.append("PORTAL: the coming-next press showed no toast")
                if (soon.get("h") or 0) < 44:
                    warnings.append("PORTAL: the coming-next card is %spx tall" % soon.get("h"))
            elif not live06:
                failures.append("PORTAL: no queued card and no live 06-exam-maker card")
            if not live10:
                failures.append("PORTAL: no live 10-severance-leave card (main link + guide pill)")
            if hidden_links:
                failures.append("PORTAL: hidden service link(s) still on the portal - %s" % ", ".join(hidden_links[:4]))
            if not live12:
                failures.append("PORTAL: no live 12-before-too-late card (main link + guide pill)")
            if not live16:
                failures.append("PORTAL: no live invisible-work card (main link + guide pill)")
            if not live17:
                failures.append("PORTAL: no live pension-tax-refund card (main link + guide pill)")
            if not live18:
                failures.append("PORTAL: no live cheongyak-score card (main link + guide pill)")
            if not live19:
                failures.append("PORTAL: no live gift-money card (main link + guide pill)")
            if not live20:
                failures.append("PORTAL: no live 16-post-precheck card (main link + guide pill)")
            if not live22:
                failures.append("PORTAL: no live 18-yearend-docs card (main link + guide pill)")
            if not live23:
                failures.append("PORTAL: no live split-bill card (Monomint.Tools link + guide pill, same tab)")
            if not live24:
                failures.append("PORTAL: no live meeting-cost card (main link + #guide pill, same tab)")
            if portal_errs:
                failures.append("PORTAL: %d console/page error(s): %s" % (len(portal_errs), short_err(portal_errs[0])))
            # Internal links: any relative href the site owns must be 200.
            internal = []
            for href in links:
                if re.match(r"^[a-zA-Z][a-zA-Z0-9+.-]*:", href) or href.startswith("//"):
                    continue
                internal.append(href)
            broken = []
            for href in sorted(set(internal)):
                code, _err = http_status(base + href.lstrip("./"))
                if code != 200:
                    broken.append("%s -> %s" % (href, code))
            if broken:
                failures.append("PORTAL: internal link(s) not 200 - %s" % ", ".join(broken[:4]))
            detail["portal"] = {"ok": not portal_errs and not broken and not hidden_links and (bool(soon.get("present")) or bool(live06)) and bool(live10),
                                "soon": soon, "live_06": live06, "live_10": live10, "hidden_links": hidden_links, "internal_links": sorted(set(internal)), "broken": broken,
                                "errors": [short_err(e) for e in portal_errs]}
            page.close()
            ctx.close()

            # 5. Calculator regression (monthly 300, nontax 0, family 1).
            #    The condition is built from the app's own defaults: a fresh context
            #    has no storage, and the init script drops the app key anyway, so a
            #    condition saved by an earlier run can never sit in #amount for the
            #    next typing to append to.
            #    The amount is set with fill() (select-all + insert), never with
            #    Ctrl+A: on macOS Chromium Ctrl+A moves the caret to the start of the
            #    line instead of selecting. The 비과세 range input cannot be typed
            #    into, so its value is set with an input event, the same event the
            #    slider fires when a thumb is dragged.
            ctx = browser.new_context(viewport={"width": 390, "height": 844}, locale=KO_LOCALE)
            ctx.add_init_script("try { localStorage.removeItem('monomint.salary2027.v1'); } catch (e) {}")
            page = ctx.new_page()
            calc_errs = []
            page.on("console", lambda m: calc_errs.append(m.text) if m.type == "error" else None)
            page.on("pageerror", lambda e: calc_errs.append(str(e)))
            got = {}
            try:
                page.goto(base + CALC_PATH, wait_until="load", timeout=30000)
                page.wait_for_timeout(400)
                # v1.1.9 — the first screen is the 4,500만 example, marked 예시,
                # and the numbers written in the HTML (seen before app.js runs)
                # are the same as the app's own, never 0원.
                raw_html = page.request.get(base + CALC_PATH).text()
                m_static = re.search(r'id="net2027">([^<]*)<', raw_html)
                got["static_2027"] = m_static.group(1).strip() if m_static else None
                got["first_2027"] = page.locator("#net2027").inner_text().strip()
                got["hint_first"] = page.locator("#exampleHint").is_visible()
                got["nontax_inputs"] = page.evaluate(
                    "() => document.querySelectorAll('#nontax, #monthlyNontax').length")
                # v1.1.9 — the buttons under the result used to reset the salary
                # to 1,200만 (they shared the salary chips' .preset class).
                for bid in ("copyResultBtn", "shareLinkBtn"):
                    page.locator("#" + bid).click()
                    page.wait_for_timeout(150)
                got["amount_after_share"] = page.locator("#amount").input_value().strip()
                page.get_by_role("button", name="월급", exact=True).click()
                page.locator("#amount").fill("300")
                page.locator("#amount").press("Enter")   # blur → the app re-formats the box
                if page.locator("#amount").input_value().strip() != "300":
                    warnings.append("CALC: fill('300') did not replace #amount (got %r) — set directly"
                                    % page.locator("#amount").input_value())
                    page.locator("#amount").evaluate(
                        "el => { el.value = '300'; el.dispatchEvent(new Event('input', {bubbles: true})); }")
                page.locator("#nontax").evaluate(
                    "el => { el.value = '0'; el.dispatchEvent(new Event('input', {bubbles: true})); }")
                page.wait_for_timeout(400)
                # v1.1.7 — the thousand separators. The box must read "4,500"
                # while the slider moves and "1,234" while it is typed, not the
                # raw 4500 the slider used to write over it.
                page.get_by_role("button", name="연봉", exact=True).click()
                page.wait_for_timeout(200)
                page.locator("#amountRange").evaluate(
                    "el => { el.value = '4500'; el.dispatchEvent(new Event('input', {bubbles: true})); }")
                page.wait_for_timeout(150)
                comma_slider = page.locator("#amount").input_value().strip()
                page.locator("#amount").fill("1234")
                page.wait_for_timeout(150)
                comma_typed = page.locator("#amount").input_value().strip()
                page.get_by_role("button", name="월급", exact=True).click()
                page.locator("#amount").fill("300")
                page.locator("#amount").press("Enter")
                page.locator("#nontax").evaluate(
                    "el => { el.value = '0'; el.dispatchEvent(new Event('input', {bubbles: true})); }")
                page.wait_for_timeout(300)
                got.update({
                    "mode": page.locator("#tabMonthly").get_attribute("aria-pressed"),
                    "family": page.locator("#family").input_value(),
                    "nontax": page.locator("#nontax").input_value(),
                    "amount": page.locator("#amount").input_value(),
                    "2026": page.locator("#net2026").inner_text().strip(),
                    "2027": page.locator("#net2027").inner_text().strip(),
                    "comma_slider": comma_slider,
                    "comma_typed": comma_typed,
                    "hint_after": page.locator("#exampleHint").is_visible(),
                })
            except Exception as e:
                failures.append("CALC: could not observe (%s)" % short_err(str(e)))
            calc_ok = (got.get("mode") == "true"
                       and got.get("2026") == CALC_EXPECT["2026"]
                       and got.get("2027") == CALC_EXPECT["2027"])
            if got and got.get("mode") != "true":
                failures.append("CALC: 월급 tab was not selected (aria-pressed=%r)" % got.get("mode"))
            if got and (got.get("amount") != "300" or got.get("nontax") != "0"):
                failures.append("CALC: condition did not take (amount=%r nontax=%r)"
                                % (got.get("amount"), got.get("nontax")))
            if got and not calc_ok:
                failures.append("CALC: expected %s / %s, got %s / %s" % (CALC_EXPECT["2026"], CALC_EXPECT["2027"], got.get("2026"), got.get("2027")))
            if got and (got.get("comma_slider") != "4,500" or got.get("comma_typed") != "1,234"):
                failures.append("CALC: thousand separators missing (slider=%r typed=%r)"
                                % (got.get("comma_slider"), got.get("comma_typed")))
                calc_ok = False
            if got and (got.get("static_2027") in (None, "", "0")
                        or got.get("static_2027") != got.get("first_2027")
                        or not got.get("hint_first") or got.get("hint_after")):
                failures.append("CALC: first screen must be the marked example (HTML %r, app %r, 예시 %r → %r after change)"
                                % (got.get("static_2027"), got.get("first_2027"), got.get("hint_first"), got.get("hint_after")))
                calc_ok = False
            if got and got.get("nontax_inputs") != 1:
                failures.append("CALC: 비과세 input must be one, found %r" % got.get("nontax_inputs"))
                calc_ok = False
            if got and got.get("amount_after_share") != "4,500":
                failures.append("CALC: result copy/link buttons changed the salary (#amount=%r)" % got.get("amount_after_share"))
                calc_ok = False
            if got and got.get("family") not in ("1", ""):
                warnings.append("CALC: family=%s (expected 1)" % got.get("family"))
            if calc_errs:
                failures.append("CALC: %d console/page error(s): %s" % (len(calc_errs), short_err(calc_errs[0])))
                calc_ok = False
            detail["calc"] = {"ok": calc_ok, "got": got, "expected": CALC_EXPECT, "errors": [short_err(e) for e in calc_errs]}
            page.close()
            ctx.close()

            # 6. 05-prompt-builder smoke: a preset must fill the five fields,
            #    build the sectioned prompt with the [ ] warning, and copy must
            #    answer with a toast — a static shell fails here.
            ctx = browser.new_context(viewport={"width": 390, "height": 844}, locale=KO_LOCALE)
            page = ctx.new_page()
            pb_errs = []
            page.on("console", lambda m: pb_errs.append(m.text) if m.type == "error" else None)
            page.on("pageerror", lambda e: pb_errs.append(str(e)))
            pb = {}
            try:
                page.goto(base + PB_PATH, wait_until="load", timeout=30000)
                page.wait_for_timeout(300)
                pb["presets"] = page.evaluate("() => document.querySelectorAll('[data-preset]').length")
                page.locator('[data-preset="code"]').click()
                page.wait_for_timeout(200)
                pb["preview"] = page.locator("#preview").inner_text().strip()
                pb["count"] = page.locator("#qualityCount").inner_text().strip()
                pb["warn"] = page.locator("#qualityWarn").inner_text().strip()
                pb["label"] = page.locator("#contentLabel").inner_text().strip()
                # the visitor's own text lands in the prompt
                page.locator("#f-context").fill("SELECT * FROM users")
                page.wait_for_timeout(150)
                pb["has_content"] = "SELECT * FROM users" in page.locator("#preview").inner_text()
                pb["count2"] = page.locator("#qualityCount").inner_text().strip()
                pb["warn2"] = page.locator("#qualityWarn").inner_text().strip()
                # a chip rewrites one line of the prompt
                page.locator('[data-tone="firm"]').click()
                page.wait_for_timeout(150)
                pb["has_tone"] = "단호" in page.locator("#preview").inner_text()
                page.locator("#copyBtn").click()
                page.wait_for_timeout(350)
                pb["toast"] = page.locator("#toast").inner_text().strip()
                # v1.3.0 — the 7th preset (work order in four boxes) fills the
                # four-box spec and spans the whole row at 390px, so it never
                # sits alone in half a row.
                page.locator('[data-preset="order"]').click()
                page.wait_for_timeout(150)
                order_txt = page.locator("#preview").inner_text()
                pb["order_ok"] = all(k in order_txt for k in ("완료기준", "지킬 것", "[미정]", "업무 지시서"))
                pb["order_wide"] = page.evaluate("""() => {
                  const g = document.getElementById('presetGrid'), c = document.querySelector('[data-preset="order"]');
                  return !!(g && c) && c.getBoundingClientRect().width >= g.clientWidth - 2;
                }""")
                # v1.4.0 — the seven "Claude expert" presets: the pre-mortem
                # fills the six-month failure brief, and the last card of the
                # expert group spans its row the same way.
                pb["experts"] = page.evaluate("() => document.querySelectorAll('#expertGrid [data-preset]').length")
                page.locator('[data-preset="premortem"]').click()
                page.wait_for_timeout(150)
                pm_txt = page.locator("#preview").inner_text()
                pb["premortem_ok"] = all(k in pm_txt for k in ("6개월", "실패 원인 5", "예방 조치"))
                pb["premortem_on"] = page.locator('[data-preset="premortem"]').get_attribute("aria-pressed")
                pb["expert_wide"] = page.evaluate("""() => {
                  const g = document.getElementById('expertGrid'), c = document.querySelector('#expertGrid [data-preset="pareto"]');
                  return !!(g && c) && c.getBoundingClientRect().width >= g.clientWidth - 2;
                }""")
                # v1.5.0 — the shop owners' AI search check (GEO) fills the
                # ten-question brief and keeps the made-up facts as [확인 필요].
                page.locator('[data-preset="geo"]').click()
                page.wait_for_timeout(150)
                geo_txt = page.locator("#preview").inner_text()
                pb["geo_ok"] = all(k in geo_txt for k in ("질문 10개", "점검표", "[확인 필요]", "보장"))
                pb["geo_on"] = page.locator('[data-preset="geo"]').get_attribute("aria-pressed")
            except Exception as e:
                failures.append("PROMPTBUILDER: could not observe (%s)" % short_err(str(e)))
            pb_ok = (
                pb.get("presets") == 19 and pb.get("experts") == 11
                and (pb.get("preview") or "").startswith("## 역할")
                and "## 할 일" in (pb.get("preview") or "")
                and "## 지킬 것" in (pb.get("preview") or "")
                and "## 톤·분량" in (pb.get("preview") or "")
                and pb.get("has_content") and pb.get("has_tone")
                and "복사 준비 완료" in (pb.get("count2") or "")
                and (pb.get("warn2") or "") == ""
                and "복사했어요" in (pb.get("toast") or "")
                and pb.get("order_ok") and pb.get("order_wide")
                and pb.get("premortem_ok") and pb.get("premortem_on") == "true" and pb.get("expert_wide")
                and pb.get("geo_ok") and pb.get("geo_on") == "true"
            )
            if pb and not pb_ok:
                failures.append("PROMPTBUILDER: preset/chip/copy did not work (presets=%r content=%r tone=%r count=%r toast=%r order=%r wide=%r experts=%r premortem=%r/%r expert_wide=%r geo=%r/%r)"
                                % (pb.get("presets"), pb.get("has_content"), pb.get("has_tone"),
                                   pb.get("count2"), pb.get("toast"), pb.get("order_ok"), pb.get("order_wide"),
                                   pb.get("experts"), pb.get("premortem_ok"), pb.get("premortem_on"), pb.get("expert_wide"), pb.get("geo_ok"), pb.get("geo_on")))
            if pb_errs:
                failures.append("PROMPTBUILDER: %d console/page error(s): %s" % (len(pb_errs), short_err(pb_errs[0])))
                pb_ok = False
            detail["promptbuilder"] = {"ok": pb_ok, **pb, "errors": [short_err(e) for e in pb_errs]}
            page.close()
            ctx.close()

            # 6b. 06-exam-maker smoke — the paper has to be real: a preset fills
            #     the settings, the same source makes the same exam twice, grading
            #     scores a correct paper at 100, the wrong-only filter keeps the
            #     misses, the print paper carries questions + OMR + answer key,
            #     a three-item 4지선다 asks before switching to OX, and a #e= link
            #     restores the same material.
            em = {}
            em_detail = {"ok": True}
            ctx = browser.new_context(viewport={"width": 390, "height": 844}, locale=KO_LOCALE)
            ctx.add_init_script("try { localStorage.clear(); } catch (e) {}")
            page = ctx.new_page()
            em_errs = []
            page.on("console", lambda m: em_errs.append(m.text) if m.type == "error" else None)
            page.on("pageerror", lambda e: em_errs.append(str(e)))
            try:
                page.goto(base + EM_PATH, wait_until="load", timeout=30000)
                page.wait_for_timeout(350)
                em["heads"] = page.evaluate(
                    "() => ({gtag: !!document.querySelector('script[src*=\"googletagmanager.com/gtag/js?id=G-SLP33NQ8TS\"]'),"
                    " adsense: !!document.querySelector('meta[name=\"google-adsense-account\"][content=\"ca-pub-4329093663684341\"]'),"
                    " css: !!document.querySelector('link[href*=\"brand.css\"]')})")
                # v1.1.0 — the sample presets sit inside "고급 설정", so a
                # visitor (and this check) opens it before pressing one.
                page.evaluate("() => { const d = document.getElementById('advSettings'); if (d) d.open = true; }")
                page.wait_for_timeout(120)
                em["steps"] = page.evaluate("() => document.querySelectorAll('.step-card').length")
                em["drop"] = page.evaluate("() => !!document.getElementById('drop') && !!document.getElementById('ocrFile')")
                page.locator('#presetChips [data-preset="0"]').click()
                page.wait_for_timeout(150)
                em["preset_count"] = page.locator('#countChips [data-count="20"]').get_attribute("aria-pressed")
                em["preset_mode"] = page.locator('#modeChips [data-mode="blank"]').get_attribute("aria-pressed")
                page.locator("#makeBtn").click()
                page.wait_for_timeout(250)
                em["meta"] = page.locator("#sheetMeta").inner_text().strip()
                em["q1"] = page.evaluate("() => [...document.querySelectorAll('#sheet .q-stem')].map(e => e.innerText)")
                page.locator("#makeBtn").click()
                page.wait_for_timeout(200)
                em["q2"] = page.evaluate("() => [...document.querySelectorAll('#sheet .q-stem')].map(e => e.innerText)")
                em["seed_same"] = bool(em["q1"]) and em["q1"] == em["q2"]
                # answer everything correctly, then grade
                page.evaluate(JS_ANSWER_ALL)
                page.locator("#gradeBtn").click()
                page.wait_for_timeout(250)
                em["score"] = page.locator("#score").inner_text().strip()
                # one wrong answer → wrong-only keeps that one
                page.evaluate(
                    "() => { const i = document.querySelector('#sheet .q-blank');"
                    " if (!i) return false; i.value = 'zzz-not-an-answer';"
                    " i.dispatchEvent(new Event('input', {bubbles: true})); return true; }")
                page.locator("#gradeBtn").click()
                page.wait_for_timeout(250)
                em["score_wrong"] = page.locator("#score").inner_text().strip()
                page.locator("#wrongOnlyBtn").click()
                page.wait_for_timeout(150)
                em["visible_after_filter"] = page.evaluate(
                    "() => [...document.querySelectorAll('#sheet .q')].filter(e => !e.hidden).length")
                page.locator("#wrongOnlyBtn").click()
                # print paper: Markup comes from the app's own builder
                page.evaluate("() => { if (!document.getElementById('printSheet').innerText.trim()) window.buildPrintSheet(); }")
                em["print_text"] = page.locator("#printSheet").inner_text().strip()
                # three items + 4지선다 → asks first, then OX in one press
                page.reload(wait_until="load")
                page.wait_for_timeout(300)
                page.locator("#src").fill("가-설명 하나\n나-설명 둘\n다-설명 셋")
                page.locator('#modeChips [data-mode="mcq"]').click()
                page.locator("#makeBtn").click()
                page.wait_for_timeout(200)
                em["notice_shown"] = page.evaluate("() => !document.getElementById('makeNotice').hidden")
                page.locator("#switchOxBtn").click()
                page.wait_for_timeout(200)
                em["ox_count"] = page.evaluate("() => document.querySelectorAll('#sheet .q').length")
                em["ox_mode"] = page.evaluate("() => (document.getElementById('sheetMeta').textContent || '').slice(0, 2)")
            except Exception as e:
                failures.append("EXAMMAKER: could not observe (%s)" % short_err(str(e)))
                em_detail["ok"] = False
            page.close()
            ctx.close()

            # #e= restore in its own context: a shared link must open the same paper
            share = {}
            try:
                ctx = browser.new_context(viewport={"width": 390, "height": 844}, locale=KO_LOCALE)
                ctx.add_init_script("try { localStorage.clear(); } catch (e) {}")
                page = ctx.new_page()
                payload = {"v": 1, "t": "가-설명 하나\n나-설명 둘\n다-설명 셋", "m": "blank", "n": "10",
                           "sh": True, "h": True, "d": True, "ttl": "공유 시험지"}
                enc = base64.urlsafe_b64encode(json.dumps(payload).encode()).decode().rstrip("=")
                page.goto(base + EM_PATH + "#e=" + enc, wait_until="load", timeout=30000)
                page.wait_for_timeout(400)
                share["src"] = page.locator("#src").input_value()
                share["questions"] = page.evaluate("() => document.querySelectorAll('#sheet .q').length")
                share["title"] = page.locator("#sheetTitle").input_value()
                share["ok"] = share["src"] == payload["t"] and share["questions"] == 3 and share["title"] == "공유 시험지"
                page.close()
                ctx.close()
            except Exception as e:
                failures.append("EXAMMAKER share: could not observe (%s)" % short_err(str(e)))
                share["ok"] = False

            em_ok = (
                em.get("heads", {}).get("gtag") and em.get("heads", {}).get("adsense")
                and em.get("heads", {}).get("css")
                and em.get("steps") == 2 and em.get("drop")
                and em.get("preset_count") == "true" and em.get("preset_mode") == "true"
                and "문제" in (em.get("meta") or "")
                and em.get("seed_same")
                and "100" in (em.get("score") or "")
                and em.get("visible_after_filter") == 1
                and "정답지" in (em.get("print_text") or "") and "답안 격자" in (em.get("print_text") or "")
                and em.get("notice_shown") and em.get("ox_count") == 3
                and share.get("ok")
            )
            if em and not em_ok:
                failures.append("EXAMMAKER: smoke failed (meta=%r seed_same=%r score=%r filter=%r notice=%r ox=%r share=%r)"
                                % (em.get("meta"), em.get("seed_same"), em.get("score"),
                                   em.get("visible_after_filter"), em.get("notice_shown"),
                                   em.get("ox_count"), share.get("ok")))
                em_detail["ok"] = False
            if em_errs:
                failures.append("EXAMMAKER: %d console/page error(s): %s" % (len(em_errs), short_err(em_errs[0])))
                em_detail["ok"] = False
            em["print_text"] = (em.get("print_text") or "")[:200]
            em["q1"] = (em.get("q1") or [])[:2]
            em["q2"] = (em.get("q2") or [])[:2]
            em_detail.update({"got": em, "share": share, "errors": [short_err(e) for e in em_errs]})
            detail["exammaker"] = em_detail

            # 6c. 10-severance-leave regression — a preset only fills the form
            #     (no result until 계산), the fixed severance and leave-pay
            #     figures, a <1-year stay gives 0 with its reason, a swapped
            #     date pair is refused, and a #s= link opens on the same result.
            sev = {}
            sev_errs = []
            ctx = browser.new_context(viewport={"width": 390, "height": 844}, locale=KO_LOCALE)
            ctx.add_init_script("try { localStorage.clear(); } catch (e) {}")
            page = ctx.new_page()
            page.on("console", lambda m: sev_errs.append(m.text) if m.type == "error" else None)
            page.on("pageerror", lambda e: sev_errs.append(str(e)))
            try:
                page.goto(base + SEV_PATH, wait_until="load", timeout=30000)
                page.wait_for_timeout(350)
                sev["heads"] = page.evaluate(
                    "() => ({gtag: !!document.querySelector('script[src*=\"googletagmanager.com/gtag/js?id=G-SLP33NQ8TS\"]'),"
                    " adsense: !!document.querySelector('meta[name=\"google-adsense-account\"][content=\"ca-pub-4329093663684341\"]')})")
                sev["presets"] = page.evaluate("() => document.querySelectorAll('[data-preset]').length")
                page.locator('[data-preset="y5"]').click()
                page.wait_for_timeout(150)
                sev["after_preset"] = page.evaluate(JS_SEV_RESULT)
                page.locator("#calcBtn").click()
                page.wait_for_timeout(250)
                sev["y5"] = page.evaluate(JS_SEV_RESULT)
                page.locator('[data-preset="leave"]').click()
                page.locator("#calcBtn").click()
                page.wait_for_timeout(250)
                sev["leave"] = page.evaluate(JS_SEV_RESULT)
                page.locator("#tabSev").click()
                page.locator("#hire").fill("2026-01-02")
                page.locator("#end").fill("2026-12-31")
                page.locator("#monthly").fill("3000000")
                page.locator("#calcBtn").click()
                page.wait_for_timeout(200)
                sev["under1y"] = page.evaluate(JS_SEV_RESULT)
                sev["comma"] = page.locator("#monthly").input_value()
                page.locator("#hire").fill("2026-12-31")
                page.locator("#end").fill("20260102")
                page.locator("#calcBtn").click()
                page.wait_for_timeout(200)
                sev["swapped"] = page.evaluate(JS_SEV_RESULT)
                payload = {"v": 1, "t": "sev", "hire": "2021-12-01", "end": "2026-11-30", "monthly": "3500000",
                           "ordinary": "2800000", "bonus": "3500000", "hours": "8"}
                enc = base64.urlsafe_b64encode(json.dumps(payload).encode()).decode().rstrip("=")
                page.goto(base + SEV_PATH + "#s=" + enc, wait_until="load", timeout=30000)
                page.reload(wait_until="load")
                page.wait_for_timeout(350)
                sev["shared"] = page.evaluate(JS_SEV_RESULT)
            except Exception as e:
                failures.append("SEVERANCE: could not observe (%s)" % short_err(str(e)))
            y5 = (sev.get("y5") or {}).get("stats") or []
            lv = (sev.get("leave") or {}).get("stats") or []
            u1 = sev.get("under1y") or {}
            sw = sev.get("swapped") or {}
            sh = (sev.get("shared") or {}).get("stats") or []
            want = [SEV_EXPECT["gross"], SEV_EXPECT["tax"], SEV_EXPECT["local"], SEV_EXPECT["net"]]
            sev_ok = (
                (sev.get("heads") or {}).get("gtag") and (sev.get("heads") or {}).get("adsense")
                and sev.get("presets") == 5
                and (sev.get("after_preset") or {}).get("hidden") is True
                and y5 == want and (sev.get("y5") or {}).get("basis", 0) >= 10
                and len(lv) == 4 and lv[2] == SEV_EXPECT["leave_left"] and lv[3] == SEV_EXPECT["leave_pay"]
                and u1.get("stats", [None])[0] == "0원" and "1년 미만" in (u1.get("notes") or "")
                and sev.get("comma") == "3,000,000"
                and sw.get("hidden") is True and "입사일보다 빠릅니다" in (sw.get("err") or "")
                and sh == want
            )
            if sev and not sev_ok:
                failures.append("SEVERANCE: regression failed (preset_hidden=%r y5=%r leave=%r under1y=%r swapped_err=%r shared=%r)"
                                % ((sev.get("after_preset") or {}).get("hidden"), y5, lv,
                                   u1.get("stats"), sw.get("err"), sh))
            if sev_errs:
                failures.append("SEVERANCE: %d console/page error(s): %s" % (len(sev_errs), short_err(sev_errs[0])))
                sev_ok = False
            detail["severance"] = {"ok": bool(sev_ok), "got": sev, "expected": SEV_EXPECT,
                                   "errors": [short_err(e) for e in sev_errs]}
            page.close()
            ctx.close()

            # 6d. 11-life-leak-quiz flow — five answers in, a fixed type out, three
            #     real tool links, a card that actually drew, a #a= link that opens
            #     the same type and a retake that goes back to question 1.
            leak = {}
            leak_errs = []
            ctx = browser.new_context(viewport={"width": 390, "height": 844}, locale=KO_LOCALE)
            ctx.add_init_script("try { localStorage.clear(); } catch (e) {}")
            page = ctx.new_page()
            page.on("console", lambda m: leak_errs.append(m.text) if m.type == "error" else None)
            page.on("pageerror", lambda e: leak_errs.append(str(e)))
            try:
                page.goto(base + LEAK_PATH, wait_until="load", timeout=30000)
                page.wait_for_timeout(350)
                leak["heads"] = page.evaluate(
                    "() => ({gtag: !!document.querySelector('script[src*=\"googletagmanager.com/gtag/js?id=G-SLP33NQ8TS\"]'),"
                    " adsense: !!document.querySelector('meta[name=\"google-adsense-account\"][content=\"ca-pub-4329093663684341\"]')})")
                leak["options"] = page.locator(".opt").count()
                for i in LEAK_ANSWERS:
                    page.locator(".opt").nth(i).click()
                    page.wait_for_timeout(140)
                page.wait_for_timeout(250)
                leak["result"] = page.evaluate(JS_LEAK_RESULT)
                leak["share"] = page.evaluate("() => window.LeakApp.shareText()")
                page.locator("#retakeBtn").click()
                page.wait_for_timeout(250)
                leak["retake"] = page.evaluate(
                    "() => ({quiz: !document.getElementById('quiz').hidden,"
                    " result: document.getElementById('result').hidden,"
                    " q: (document.getElementById('qTitle').textContent || '').trim().slice(0, 14)})")
            except Exception as e:
                failures.append("LEAKQUIZ: could not observe (%s)" % short_err(str(e)))
            page.close()
            ctx.close()

            opened = {}
            try:
                ctx = browser.new_context(viewport={"width": 390, "height": 844}, locale=KO_LOCALE)
                ctx.add_init_script("try { localStorage.clear(); } catch (e) {}")
                page = ctx.new_page()
                page.goto(base + LEAK_PATH + "#a=" + ".".join(str(i) for i in LEAK_ANSWERS),
                          wait_until="load", timeout=30000)
                page.wait_for_timeout(400)
                opened = page.evaluate(JS_LEAK_RESULT)
                page.close()
                ctx.close()
            except Exception as e:
                failures.append("LEAKQUIZ share: could not observe (%s)" % short_err(str(e)))

            res = leak.get("result") or {}
            share_text = leak.get("share") or ""
            leak_ok = (
                (leak.get("heads") or {}).get("gtag") and not (leak.get("heads") or {}).get("adsense")
                and leak.get("options") == 4
                and res.get("hidden") is False and res.get("quizHidden") is True
                and res.get("type") == LEAK_EXPECT["type"]
                and res.get("name") == LEAK_EXPECT["name"]
                and res.get("stats") == LEAK_EXPECT["stats"]
                and res.get("tools") == LEAK_EXPECT["tools"]
                and res.get("chips") == 5
                and (res.get("card") or 0) > 50000
                and LEAK_EXPECT["name"] in share_text
                and "#a=" + ".".join(str(i) for i in LEAK_ANSWERS) in share_text
                and (leak.get("retake") or {}).get("quiz") is True
                and (leak.get("retake") or {}).get("result") is True
                and opened.get("type") == LEAK_EXPECT["type"]
            )
            if leak and not leak_ok:
                failures.append("LEAKQUIZ: flow failed (options=%r type=%r name=%r stats=%r tools=%r chips=%r card=%r retake=%r share_link=%r)"
                                % (leak.get("options"), res.get("type"), res.get("name"), res.get("stats"),
                                   res.get("tools"), res.get("chips"), res.get("card"),
                                   leak.get("retake"), opened.get("type")))
            if leak_errs:
                failures.append("LEAKQUIZ: %d console/page error(s): %s" % (len(leak_errs), short_err(leak_errs[0])))
                leak_ok = False
            leak["result"] = res
            leak["share_text"] = share_text[:160]
            detail["leakquiz"] = {"ok": bool(leak_ok), "got": leak, "opened": opened,
                                  "expected": LEAK_EXPECT, "errors": [short_err(e) for e in leak_errs]}

            # 6e. 12-before-too-late — the default set is fixed, a short answer
            #     gets one follow-up, a break comes after question 5, the book
            #     prints one A4 page per question without overflow, the card
            #     draws, the .ics repeats weekly x4, the link carries question ids
            #     only, a refused or missing microphone falls back to notes, a
            #     fake microphone really records, and a received pack opens.
            bf = {}
            bf_errs = []
            def bf_page(c, url):
                pg = c.new_page()
                pg.on("console", lambda m: bf_errs.append(m.text) if m.type == "error" else None)
                pg.on("pageerror", lambda e: bf_errs.append(str(e)))
                pg.goto(url, wait_until="load", timeout=30000)
                pg.wait_for_timeout(350)
                return pg
            try:
                ctx = browser.new_context(viewport={"width": 390, "height": 844}, locale=KO_LOCALE)
                ctx.add_init_script("try { if (!sessionStorage.getItem('qa')) { localStorage.clear(); sessionStorage.setItem('qa', '1'); } } catch (e) {}")
                page = bf_page(ctx, base + BEFORE_PATH)
                bf["heads"] = page.evaluate(
                    "() => ({gtag: !!document.querySelector('script[src*=\"googletagmanager.com/gtag/js?id=G-SLP33NQ8TS\"]'),"
                    " adsense: !!document.querySelector('meta[name=\"google-adsense-account\"][content=\"ca-pub-4329093663684341\"]')})")
                bf["ids"] = page.evaluate("() => window.BeforeApp.state().ids")
                bf["list"] = page.locator("#qList li").count()
                bf["paid_hidden"] = page.evaluate("() => document.getElementById('kitBtn').hidden && document.getElementById('partnerBtn').hidden")
                page.locator("#startBtn").click()
                page.wait_for_timeout(250)
                bf["q1"] = page.locator("#dQ").inner_text().strip()
                bf["q_font"] = page.evaluate("() => parseFloat(getComputedStyle(document.getElementById('dQ')).fontSize)")
                bf["next_off"] = page.locator("#nextBtn").is_disabled()
                page.locator("#answer").fill("부산 바닷가 집")
                page.locator("#nextBtn").click()
                page.wait_for_timeout(150)
                bf["follow"] = page.locator("#followBox").is_visible()
                bf["step_after_follow"] = page.evaluate("() => window.BeforeApp.state().step")
                page.locator("#nextBtn").click()
                page.wait_for_timeout(150)
                bf["step2"] = page.evaluate("() => window.BeforeApp.state().step")
                page.locator("#answer").fill("가" * 45)
                page.locator("#nextBtn").click()
                page.wait_for_timeout(150)
                bf["step3"] = page.evaluate("() => window.BeforeApp.state().step")
                page.reload(wait_until="load")
                page.wait_for_timeout(350)
                bf["resume"] = page.locator("#resumeBtn").is_visible()
                page.locator("#resumeBtn").click()
                page.wait_for_timeout(200)
                for _ in range(3):
                    page.locator("#skipBtn").click()
                    page.wait_for_timeout(120)
                bf["rest"] = page.locator("#rest").is_visible()
                page.locator("#stopBtn").click()
                page.wait_for_timeout(250)
                bf["done"] = page.locator("#done").is_visible()
                bf["sum"] = page.locator("#doneSum").inner_text().strip()
                bf["book"] = page.evaluate("() => window.BeforeApp.buildBook()")
                page.emulate_media(media="print")
                bf["pages"] = page.evaluate(
                    "() => [...document.querySelectorAll('#book .bk-page')].map(e => ({h: Math.round(e.getBoundingClientRect().height),"
                    " over: e.scrollHeight > e.clientHeight + 1}))")
                page.emulate_media(media="screen")
                bf["card"] = len(page.evaluate("() => document.getElementById('cardCanvas').toDataURL('image/png')"))
                bf["ics"] = page.evaluate("() => window.BeforeApp.icsText()")
                bf["share"] = page.evaluate("() => window.BeforeApp.shareText()")
                page.close()
                ctx.close()
                # A refused microphone: the browser answers NotAllowedError, exactly
                # what a visitor pressing "Block" produces (headless Chromium would
                # otherwise report a missing device instead).
                ctx = browser.new_context(viewport={"width": 390, "height": 844}, locale=KO_LOCALE)
                ctx.add_init_script("try { localStorage.clear(); if (navigator.mediaDevices) navigator.mediaDevices.getUserMedia ="
                                    " () => Promise.reject(new DOMException('Permission denied', 'NotAllowedError')); } catch (e) {}")
                page = bf_page(ctx, base + BEFORE_PATH)
                page.locator("#startBtn").click()
                page.locator("#recBtn").click()
                page.wait_for_timeout(4200)
                bf["denied"] = page.locator("#recMsg").inner_text().strip()
                page.locator("#answer").fill("녹음 없이 적은 답")
                bf["denied_next"] = page.locator("#nextBtn").is_enabled()
                page.close()
                ctx.close()
                # A browser without MediaRecorder (old iOS Safari).
                ctx = browser.new_context(viewport={"width": 320, "height": 640}, locale=KO_LOCALE)
                ctx.add_init_script("try { delete window.MediaRecorder; window.MediaRecorder = undefined; localStorage.clear(); } catch (e) {}")
                page = bf_page(ctx, base + BEFORE_PATH)
                page.locator("#startBtn").click()
                page.locator("#recBtn").click()
                page.wait_for_timeout(200)
                bf["unsupported"] = page.locator("#recMsg").inner_text().strip()
                page.close()
                # A received question pack.
                page = bf_page(ctx, base + BEFORE_PATH + "#p=father.child-01.leg-02")
                bf["pack"] = page.evaluate("() => ({banner: !document.getElementById('packBanner').hidden,"
                                           " n: document.querySelectorAll('#qList li').length, rel: window.BeforeApp.state().rel})")
                page.close()
                ctx.close()
            except Exception as e:
                failures.append("BEFORE: could not observe (%s)" % short_err(str(e)))
            # A real (fake-device) microphone: a separate Chromium with a fake mic.
            try:
                mic = pw.chromium.launch(args=["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"])
                ctx = mic.new_context(viewport={"width": 390, "height": 844}, locale=KO_LOCALE)
                ctx.add_init_script("try { localStorage.clear(); } catch (e) {}")
                page = bf_page(ctx, base + BEFORE_PATH)
                page.locator("#startBtn").click()
                page.locator("#recBtn").click()
                page.wait_for_timeout(5200)
                page.locator("#recStop").click()
                page.wait_for_timeout(700)
                bf["rec"] = page.evaluate("() => ({shown: !document.getElementById('recDone').hidden,"
                                          " name: document.getElementById('recDoneLink').getAttribute('download'),"
                                          " href: document.getElementById('recDoneLink').href.slice(0, 5),"
                                          " next: !document.getElementById('nextBtn').disabled})")
                page.close()
                ctx.close()
                mic.close()
            except Exception as e:
                failures.append("BEFORE record: could not observe (%s)" % short_err(str(e)))

            pages_ok = len(bf.get("pages") or []) == 13 and all(p["h"] <= A4_PX + 2 and not p["over"] for p in bf.get("pages") or [])
            rec = bf.get("rec") or {}
            checks = {
                "heads": (bf.get("heads") or {}).get("gtag") and (bf.get("heads") or {}).get("adsense"),
                "set": bf.get("ids") == BEFORE_IDS and bf.get("list") == 12,
                "paid_hidden": bf.get("paid_hidden") is True,
                "deck": bf.get("q1") == "어릴 때 살던 집은 어떤 집이었어요?" and (bf.get("q_font") or 0) >= 28 and bf.get("next_off") is True,
                "follow": bf.get("follow") is True and bf.get("step_after_follow") == 0 and bf.get("step2") == 1 and bf.get("step3") == 2,
                "resume": bf.get("resume") is True,
                "break": bf.get("rest") is True,
                "done": bf.get("done") is True and "질문 12개" in (bf.get("sum") or ""),
                "book": bf.get("book") == 13 and pages_ok,
                "card": (bf.get("card") or 0) > 50000,
                "ics": "RRULE:FREQ=WEEKLY;COUNT=4" in (bf.get("ics") or "") and "T190000" in (bf.get("ics") or ""),
                "share": "#p=mother.child-03.child-04." in (bf.get("share") or ""),
                "denied": "녹음 없이도 괜찮아요" in (bf.get("denied") or "") and bf.get("denied_next") is True,
                "unsupported": "지원하지 않아요" in (bf.get("unsupported") or ""),
                "pack": bf.get("pack") == {"banner": True, "n": 2, "rel": "father"},
                "record": rec.get("shown") is True and rec.get("href") == "blob:" and rec.get("next") is True
                          and bool(re.match(r"^엄마_\d{4}-\d\d-\d\d_child-03\.(webm|m4a|ogg)$", rec.get("name") or "")),
            }
            bad = [k for k, v in checks.items() if not v]
            if bf and bad:
                failures.append("BEFORE: flow failed %s (ids=%r follow=%r/%r/%r rest=%r sum=%r book=%r pages=%r card=%r denied=%r unsupported=%r pack=%r rec=%r)"
                                % (bad, bf.get("ids"), bf.get("follow"), bf.get("step_after_follow"), bf.get("step2"),
                                   bf.get("rest"), bf.get("sum"), bf.get("book"), (bf.get("pages") or [])[:2],
                                   bf.get("card"), bf.get("denied"), bf.get("unsupported"), bf.get("pack"), rec))
            if bf_errs:
                failures.append("BEFORE: %d console/page error(s): %s" % (len(bf_errs), short_err(bf_errs[0])))
            bf.pop("ics", None)
            detail["before"] = {"ok": bool(bf) and not bad and not bf_errs, "checks": checks, "got": bf,
                                "errors": [short_err(e) for e in bf_errs]}

            # 6f. 13-card-video-maker — the five example cards (9:16 x 3 s) become
            #     a real video file within the total length + 3 s and download
            #     under monomint-card-video-YYYYMMDD; an empty card stops the
            #     make with a message and the 81st character is refused; every
            #     shape x transition records once at its own size; a browser
            #     without MediaRecorder gets the one-line note and PNG cards.
            cv = {}
            cv_errs = []
            def cv_page(c, url):
                pg = c.new_page()
                pg.on("console", lambda m: cv_errs.append(m.text) if m.type == "error" else None)
                pg.on("pageerror", lambda e: cv_errs.append(str(e)))
                pg.goto(url, wait_until="load", timeout=30000)
                pg.wait_for_timeout(300)
                return pg
            try:
                ctx = browser.new_context(viewport={"width": 390, "height": 844}, locale=KO_LOCALE, accept_downloads=True)
                ctx.add_init_script("try { if (!sessionStorage.getItem('qa')) { localStorage.clear(); sessionStorage.setItem('qa', '1'); } } catch (e) {}")
                page = cv_page(ctx, base + CVM_PATH)
                cv["init"] = page.evaluate(JS_CVM_INIT)
                page.locator("#makeBtn").click()
                page.wait_for_selector("#result:not([hidden])", timeout=40000)
                cv["res"] = page.evaluate(JS_CVM_RESULT)
                cv["video"] = page.evaluate(JS_CVM_VIDEO)
                with page.expect_download(timeout=15000) as dl:
                    page.locator("#dlLink").click()
                cv["download"] = dl.value.suggested_filename
                page.locator("#againBtn").click()
                second = page.locator("#cardList .ce").nth(1)
                second.locator(".ce-title").fill("")
                second.locator(".ce-body").fill("")
                page.locator("#makeBtn").click()
                page.wait_for_timeout(250)
                cv["empty"] = page.evaluate("() => ({msg: document.getElementById('makeMsg').textContent,"
                                            " shown: !document.getElementById('makeMsg').hidden,"
                                            " bad: document.querySelectorAll('.ce.is-bad').length,"
                                            " recording: !document.getElementById('progress').hidden})")
                second.locator(".ce-body").fill("\uac00" * 81)
                page.wait_for_timeout(150)
                cv["long"] = page.evaluate("() => { const li = document.querySelectorAll('#cardList .ce')[1];"
                                           " return {len: Array.from(li.querySelector('.ce-body').value).length,"
                                           " count: li.querySelector('.ce-count').textContent}; }")
                matrix = []
                for ratio in ("9:16", "1:1", "4:5"):
                    for tr in CVM_TRANSITIONS:
                        r = page.evaluate("([r, t]) => window.CardVideoApp.exportOnce(r, t, 2)", [ratio, tr])
                        r.update({"ratio": ratio, "transition": tr})
                        matrix.append(r)
                cv["matrix"] = matrix
                page.close()
                ctx.close()
            except Exception as e:
                failures.append("CARDVIDEO: could not observe (%s)" % short_err(str(e)))
            try:
                ctx = browser.new_context(viewport={"width": 390, "height": 844}, locale=KO_LOCALE, accept_downloads=True)
                ctx.add_init_script("try { localStorage.clear(); window.MediaRecorder = undefined; } catch (e) {}")
                page = cv_page(ctx, base + CVM_PATH)
                page.locator("#makeBtn").click()
                page.wait_for_timeout(200)
                cv["fallback"] = page.evaluate("() => ({shown: !document.getElementById('fallback').hidden,"
                                               " text: document.getElementById('fallback').innerText,"
                                               " result: !document.getElementById('result').hidden})")
                with page.expect_download(timeout=15000) as dl:
                    page.locator("#pngBtn").click()
                cv["png"] = dl.value.suggested_filename
                page.wait_for_timeout(2200)
                page.close()
                ctx.close()
            except Exception as e:
                failures.append("CARDVIDEO fallback: could not observe (%s)" % short_err(str(e)))
            init = cv.get("init") or {}
            res = cv.get("res") or {}
            mtx = cv.get("matrix") or []
            cv_checks = {
                "heads": init.get("gtag") is True and init.get("adsense") is False,
                "start": init.get("cards") == 5 and init.get("trust") is True and init.get("rec") is True
                         and init.get("ratio") == "9:16" and init.get("sec") == 3 and init.get("watermark") is True
                         and (init.get("w"), init.get("h")) == CVM_DIMS["9:16"],
                "export": res.get("shown") is True and res.get("href") == "blob:" and (res.get("size") or 0) > 20000
                          and 0 < (res.get("ms") or 0) <= (15 + 3) * 1000
                          and bool(re.match(r"^(MP4|WEBM) · 15초 · ", res.get("meta") or "")),
                "file": bool(re.match(r"^monomint-card-video-\d{8}\.(mp4|webm)$", cv.get("download") or "")),
                "cross": res.get("tools") == ["../../apps/05-prompt-builder/"],
                "empty": (cv.get("empty") or {}).get("shown") is True and "2번 카드가 비어 있어요" in ((cv.get("empty") or {}).get("msg") or "")
                         and (cv.get("empty") or {}).get("bad") == 1 and (cv.get("empty") or {}).get("recording") is False,
                "limit": cv.get("long") == {"len": 80, "count": "80/80"},
                "matrix": len(mtx) == 9 and all((m.get("size") or 0) > 10000 and (m.get("w"), m.get("h")) == CVM_DIMS[m["ratio"]]
                                                and 0 < (m.get("ms") or 0) <= (m.get("total", 6) + 3) * 1000 for m in mtx),
                "fallback": (cv.get("fallback") or {}).get("shown") is True and (cv.get("fallback") or {}).get("result") is False
                            and "지원하지 않아요" in ((cv.get("fallback") or {}).get("text") or "")
                            and cv.get("png") == "monomint-card-01.png",
            }
            cv_bad = [k for k, v in cv_checks.items() if not v]
            if cv and cv_bad:
                failures.append("CARDVIDEO: flow failed %s (init=%r res=%r file=%r empty=%r long=%r matrix=%r fallback=%r png=%r)"
                                % (cv_bad, init, res, cv.get("download"), cv.get("empty"), cv.get("long"),
                                   [(m.get("ratio"), m.get("transition"), m.get("w"), m.get("h"), m.get("size"), m.get("ms")) for m in mtx],
                                   cv.get("fallback"), cv.get("png")))
            vid = cv.get("video") or {}
            if cv and (vid.get("w"), vid.get("h")) != CVM_DIMS["9:16"]:
                warnings.append("CARDVIDEO: the result <video> reports %r (expected 1080x1920 metadata)" % (vid,))
            if cv_errs:
                failures.append("CARDVIDEO: %d console/page error(s): %s" % (len(cv_errs), short_err(cv_errs[0])))
            detail["cardvideo"] = {"ok": bool(cv) and not cv_bad and not cv_errs, "checks": cv_checks, "got": cv,
                                   "errors": [short_err(e) for e in cv_errs]}

            # 6g. invisible-work (spec §7-6 QA) — the stage toggles of all 36
            #     tasks survive a reload; the receipt button stays off until a
            #     compare; this device's #p= link opens in a second browser with
            #     the code filled in and compares from there; a fixed partner code
            #     gives fixed counts and the five to hand over; the receipt image
            #     carries no initials unless the box is on; the 80mm print sheet
            #     fits its width and the A4 sheet carries the five cards.
            iw = {}
            iw_errs = []
            def iw_page(c, url):
                pg = c.new_page()
                pg.on("console", lambda m: iw_errs.append(m.text) if m.type == "error" else None)
                pg.on("pageerror", lambda e: iw_errs.append(str(e)))
                pg.goto(url, wait_until="load", timeout=30000)
                pg.wait_for_timeout(350)
                return pg
            try:
                ctx = browser.new_context(viewport={"width": 390, "height": 844}, locale=KO_LOCALE)
                ctx.add_init_script("try { if (!sessionStorage.getItem('qa')) { localStorage.clear(); sessionStorage.setItem('qa', '1'); } } catch (e) {}")
                page = iw_page(ctx, base + IW_PATH)
                iw["heads"] = page.evaluate(
                    "() => ({gtag: !!document.querySelector('script[src*=\"googletagmanager.com/gtag/js?id=G-SLP33NQ8TS\"]'),"
                    " adsense: !!document.querySelector('meta[name=\"google-adsense-account\"][content=\"ca-pub-4329093663684341\"]'),"
                    " pack: document.getElementById('packBtn').hidden})")
                iw["check_hidden"] = page.locator("#check").is_hidden()
                page.locator("#modeTwo").click()
                page.wait_for_timeout(150)
                iw["tasks"] = page.locator("#areas .task").count()
                iw["buttons"] = page.locator("#areas .stp").count()
                iw["receipt_off"] = page.locator("#receiptBtn").is_disabled() and page.locator("#receipt").is_hidden()
                page.evaluate("() => document.querySelectorAll('#areas .stp').forEach(b => b.click())")
                page.wait_for_timeout(150)
                iw["pressed"] = page.locator('#areas .stp[aria-pressed="true"]').count()
                iw["count"] = page.locator("#doneNum").inner_text().strip()
                page.reload(wait_until="load")
                page.wait_for_timeout(350)
                iw["pressed_after"] = page.locator('#areas .stp[aria-pressed="true"]').count()
                iw["mode_after"] = page.evaluate("() => window.InvisibleApp.state().mode")
                my_code = page.evaluate("() => window.InvisibleApp.code()")
                iw["my_code"] = my_code
                iw["my_sum"] = page.evaluate("(c) => window.Invisible.decode(c).counts.reduce((a, b) => a + b, 0)", my_code)
                partner = page.evaluate("() => window.Invisible.encode(window.InvisibleData.TASKS.map(t => t.area === 'planning' ? 1 : 0))")
                page.locator("#theirCode").fill(partner)
                page.evaluate("() => { const i = document.getElementById('initIn'); i.value = 'QZ'; i.dispatchEvent(new Event('input')); }")
                page.locator("#compareBtn").click()
                page.wait_for_timeout(250)
                iw["receipt_on"] = page.locator("#receipt").is_visible() and page.locator("#receiptBtn").is_enabled()
                iw["rc"] = page.evaluate("() => { const r = window.InvisibleApp.receipt(); return r && {carried: r.carried,"
                                         " unowned: r.unowned.length, overlap: r.overlap.length, handover: r.handover}; }")
                iw["hand_cards"] = page.locator("#hoList li").count()
                iw["drawn_off"] = page.evaluate("() => window.InvisibleApp.drawnText().join(' | ')")
                iw["png"] = len(page.evaluate("() => document.getElementById('receiptCanvas').toDataURL('image/png')"))
                page.locator("#initOn").check()
                page.wait_for_timeout(150)
                iw["drawn_on"] = page.evaluate("() => window.InvisibleApp.drawnText().join(' | ')")
                page.locator("#initOn").uncheck()
                page.wait_for_timeout(100)
                page.evaluate("() => window.InvisibleApp.preparePrint('80')")
                page.emulate_media(media="print")
                iw["print80"] = page.evaluate(
                    "() => { const s = document.getElementById('printSheet'); const r = s.getBoundingClientRect();"
                    " const over = [...s.querySelectorAll('*')].filter(e => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow !== 'visible').length;"
                    " const wide = [...s.querySelectorAll('*')].filter(e => e.getBoundingClientRect().right > r.right + 1).length;"
                    " return {w: Math.round(r.width), h: Math.round(r.height), over: over, wide: wide}; }")
                page.evaluate("() => window.InvisibleApp.preparePrint('a4')")
                iw["printA4"] = page.evaluate(
                    "() => ({cards: document.querySelectorAll('#printSheet .ps-card').length,"
                    " shown: getComputedStyle(document.querySelector('#printSheet .ps-cards')).display !== 'none'})")
                page.emulate_media(media="screen")
                page.close()
                # The other device: open this device's link, nothing checked yet.
                ctx2 = browser.new_context(viewport={"width": 320, "height": 640}, locale=KO_LOCALE)
                ctx2.add_init_script("try { if (!sessionStorage.getItem('qa')) { localStorage.clear(); sessionStorage.setItem('qa', '1'); } } catch (e) {}")
                page = iw_page(ctx2, base + IW_PATH + "#p=" + my_code)
                iw["link"] = page.evaluate("() => ({filled: document.getElementById('theirCode').value, banner: !document.getElementById('packIn').hidden,"
                                           " mode: window.InvisibleApp.state().mode})")
                page.locator("#compareBtn").click()
                page.wait_for_timeout(150)
                iw["link_empty"] = page.locator("#cmpMsg").inner_text().strip()
                iw["link_still_off"] = page.locator("#receiptBtn").is_disabled()
                page.locator("#areas .stp").first.click()
                page.locator("#compareBtn").click()
                page.wait_for_timeout(250)
                iw["link_rc"] = page.evaluate("() => { const r = window.InvisibleApp.receipt(); return r && {carried: r.carried,"
                                              " unowned: r.unowned.length, overlap: r.overlap.length}; }")
                page.close()
                ctx2.close()
                ctx.close()
            except Exception as e:
                failures.append("INVISIBLE: could not observe (%s)" % short_err(str(e)))
            rc = iw.get("rc") or {}
            p80 = iw.get("print80") or {}
            iw_checks = {
                "heads": (iw.get("heads") or {}).get("gtag") and (iw.get("heads") or {}).get("adsense")
                         and (iw.get("heads") or {}).get("pack") is True,
                "start": iw.get("check_hidden") is True and iw.get("tasks") == 36 and iw.get("buttons") == IW_EXPECT["pressed"],
                "receipt_off": iw.get("receipt_off") is True,
                "toggles": iw.get("pressed") == IW_EXPECT["pressed"] and iw.get("count") == "36",
                "persist": iw.get("pressed_after") == IW_EXPECT["pressed"] and iw.get("mode_after") == "two",
                "code": bool(re.match(r"^1[A-Za-z0-9_-]{12}$", iw.get("my_code") or "")) and iw.get("my_sum") == IW_EXPECT["pressed"],
                "compare": iw.get("receipt_on") is True and rc.get("carried") == IW_EXPECT["carried"]
                           and rc.get("unowned") == IW_EXPECT["unowned"] and rc.get("overlap") == IW_EXPECT["overlap"],
                "handover": rc.get("handover") == IW_EXPECT["handover"] and iw.get("hand_cards") == 5,
                "no_name": "QZ" not in (iw.get("drawn_off") or "QZ") and "QZ" in (iw.get("drawn_on") or ""),
                "png": (iw.get("png") or 0) > 30000,
                "print80": 0 < (p80.get("w") or 0) <= MM80_PX + 2 and p80.get("over") == 0 and p80.get("wide") == 0,
                "printA4": (iw.get("printA4") or {}).get("cards") == 6 and (iw.get("printA4") or {}).get("shown") is True,
                "link": (iw.get("link") or {}).get("filled") == iw.get("my_code") and (iw.get("link") or {}).get("banner") is True
                        and (iw.get("link") or {}).get("mode") == "two",
                "link_guard": "체크해 주세요" in (iw.get("link_empty") or "") and iw.get("link_still_off") is True,
                "link_compare": iw.get("link_rc") == {"carried": IW_EXPECT["pressed"] + 1, "unowned": 0, "overlap": 1},
            }
            iw_bad = [k for k, v in iw_checks.items() if not v]
            if iw and iw_bad:
                failures.append("INVISIBLE: flow failed %s (tasks=%r buttons=%r pressed=%r/%r count=%r code=%r rc=%r cards=%r p80=%r a4=%r link=%r empty=%r link_rc=%r)"
                                % (iw_bad, iw.get("tasks"), iw.get("buttons"), iw.get("pressed"), iw.get("pressed_after"),
                                   iw.get("count"), iw.get("my_code"), rc, iw.get("hand_cards"), p80, iw.get("printA4"),
                                   iw.get("link"), iw.get("link_empty"), iw.get("link_rc")))
            if iw_errs:
                failures.append("INVISIBLE: %d console/page error(s): %s" % (len(iw_errs), short_err(iw_errs[0])))
            detail["invisible"] = {"ok": bool(iw) and not iw_bad and not iw_errs, "checks": iw_checks, "got": iw,
                                   "errors": [short_err(e) for e in iw_errs]}

            # 6h. pension-tax-refund — the example (총급여 4,800만, 연금저축
            #     400만) shows 660,000원 in the 16.5% band with 500만원 of room
            #     worth 825,000원; "다른 소득도 있음" at 4,800만 moves to 13.2%
            #     (528,000원); 900만+300만 tells the 300만 over the line; a
            #     결정세액 of 50만 caps the refund at 550,000원; the band table
            #     has five rows and marks one column; the copy text carries the
            #     amount; no console errors. Nothing is stored.
            ptr = {}
            ptr_errs = []
            try:
                ctx = browser.new_context(viewport={"width": 320, "height": 640}, locale=KO_LOCALE)
                page = ctx.new_page()
                page.on("console", lambda m: ptr_errs.append(m.text) if m.type == "error" else None)
                page.on("pageerror", lambda e: ptr_errs.append(str(e)))
                page.goto(base + PTR_PATH, wait_until="load", timeout=30000)
                page.wait_for_timeout(350)
                ptr["first"] = page.evaluate(JS_PTR_READ)
                ptr["copy"] = page.evaluate("() => window.PensionApp.copyText()")
                page.locator("#kindIncome").click()
                page.wait_for_timeout(100)
                ptr["income"] = page.evaluate(JS_PTR_READ)
                page.locator("#kindWage").click()
                page.locator("#pensionIn").fill("900")
                page.locator("#irpIn").fill("300")
                page.wait_for_timeout(100)
                ptr["over"] = page.evaluate(JS_PTR_READ)
                page.locator("#moreBox summary").click()
                page.locator("#taxIn").fill("50")
                page.wait_for_timeout(100)
                ptr["capped"] = page.evaluate(JS_PTR_READ)
                page.locator("#taxIn").fill("")
                page.locator("#isaIn").fill("3000")
                page.wait_for_timeout(100)
                ptr["isa"] = page.evaluate(JS_PTR_READ)
                page.locator("#resetBtn").click()
                page.wait_for_timeout(100)
                ptr["reset"] = page.evaluate(JS_PTR_READ)
                ptr["stored"] = page.evaluate("() => Object.keys(localStorage).filter(k => k.indexOf('pension') >= 0)")
                ptr["scroll"] = page.evaluate(JS_SCROLL)
                page.close()
                ctx.close()
            except Exception as e:
                failures.append("PENSION: could not observe (%s)" % short_err(str(e)))
            f = ptr.get("first") or {}
            tips = " ".join(f.get("tips") or [])
            ptr_checks = {
                "first": f.get("num") == "660,000원" and "16.5%" in (f.get("band") or "") and f.get("rows") == 6
                         and "500만원" in tips and "825,000원" in tips and f.get("wage") == "true",
                "table": f.get("tbl") == 5 and f.get("mine") == [1],
                "copy": "660,000원" in (ptr.get("copy") or "") and "16.5%" in (ptr.get("copy") or ""),
                "income": (ptr.get("income") or {}).get("num") == "528,000원" and "13.2%" in ((ptr.get("income") or {}).get("band") or "")
                          and "종합소득금액" in ((ptr.get("income") or {}).get("label") or "") and (ptr.get("income") or {}).get("mine") == [2],
                "over": (ptr.get("over") or {}).get("num") == "1,485,000원" and "300만원" in " ".join((ptr.get("over") or {}).get("tips") or []),
                "capped": (ptr.get("capped") or {}).get("num") == "550,000원",
                "isa": (ptr.get("isa") or {}).get("num") == "1,980,000원" and (ptr.get("isa") or {}).get("rows") == 7,
                "reset": (ptr.get("reset") or {}).get("num") == "660,000원",
                "no_store": ptr.get("stored") == [],
                "scroll": bool(ptr.get("scroll")) and ptr["scroll"][0] <= ptr["scroll"][1] + 1,
            }
            ptr_bad = [k for k, v in ptr_checks.items() if not v]
            if ptr and ptr_bad:
                failures.append("PENSION: flow failed %s (first=%r income=%r over=%r capped=%r isa=%r copy=%r)"
                                % (ptr_bad, f, (ptr.get("income") or {}).get("num"), (ptr.get("over") or {}).get("num"),
                                   (ptr.get("capped") or {}).get("num"), (ptr.get("isa") or {}).get("num"), ptr.get("copy")))
            if ptr_errs:
                failures.append("PENSION: %d console/page error(s): %s" % (len(ptr_errs), short_err(ptr_errs[0])))
            detail["pension"] = {"ok": bool(ptr) and not ptr_bad and not ptr_errs, "checks": ptr_checks, "got": ptr,
                                 "errors": [short_err(e) for e in ptr_errs]}

            # 6i. cheongyak-score — the example (기혼, 만 36세, 무주택 6년,
            #     부양가족 3명, 통장 8년) scores 44점 (14 + 20 + 10) with a
            #     +3 next-year tip; 미혼 27세 drops 무주택 to 0 with its tip;
            #     "집이 있음" disables the years field; a 15-year spouse
            #     account adds 3점 to a 4-year account (6 → 9); 84점 at the
            #     top; the scale table has 7 rows and marks one; four FAQ
            #     items; the copy text carries the score; nothing is stored.
            cys = {}
            cys_errs = []
            try:
                ctx = browser.new_context(viewport={"width": 320, "height": 640}, locale=KO_LOCALE)
                page = ctx.new_page()
                page.on("console", lambda m: cys_errs.append(m.text) if m.type == "error" else None)
                page.on("pageerror", lambda e: cys_errs.append(str(e)))
                page.goto(base + CYS_PATH, wait_until="load", timeout=30000)
                page.wait_for_timeout(350)
                cys["first"] = page.evaluate(JS_CYS_READ)
                cys["copy"] = page.evaluate("() => window.CheongyakApp.copyText()")
                page.locator("#mSingle").click()
                page.locator("#ageIn").fill("27")
                page.wait_for_timeout(100)
                cys["young"] = page.evaluate(JS_CYS_READ)
                page.locator("#resetBtn").click()
                page.locator("#hYes").click()
                page.wait_for_timeout(100)
                cys["owns"] = page.evaluate(JS_CYS_READ)
                page.locator("#resetBtn").click()
                page.locator("#accYIn").fill("4")
                page.locator("#moreBox summary").click()
                page.locator("#spYIn").fill("15")
                page.wait_for_timeout(100)
                cys["spouse"] = page.evaluate(JS_CYS_READ)
                page.locator("#ageIn").fill("55")
                page.locator("#homelessIn").fill("20")
                page.locator("#depIn").fill("6")
                page.locator("#accYIn").fill("16")
                page.wait_for_timeout(100)
                cys["max"] = page.evaluate(JS_CYS_READ)
                page.locator("#resetBtn").click()
                page.wait_for_timeout(100)
                cys["reset"] = page.evaluate(JS_CYS_READ)
                cys["stored"] = page.evaluate("() => Object.keys(localStorage).filter(k => k.indexOf('cheongyak') >= 0)")
                cys["scroll"] = page.evaluate(JS_SCROLL)
                page.close()
                ctx.close()
            except Exception as e:
                failures.append("CHEONGYAK: could not observe (%s)" % short_err(str(e)))
            f = cys.get("first") or {}
            g = lambda k: cys.get(k) or {}
            cys_checks = {
                "first": f.get("num") == "44점" and f.get("parts") == ["14 / 32점", "20 / 35점", "10 / 17점"]
                         and "3점 올라 47점" in " ".join(f.get("tips") or []) and f.get("faq") == 4,
                "table": f.get("tbl") == 7 and f.get("mine") == [4],
                "copy": "44점" in (cys.get("copy") or "") and "84점" in (cys.get("copy") or ""),
                "young": g("young").get("parts", [""])[0] == "0 / 32점" and "만 30세" in " ".join(g("young").get("tips") or []),
                "owns": g("owns").get("homelessOff") is True and g("owns").get("num") == "30점",
                "spouse": g("spouse").get("parts", ["", "", ""])[2] == "9 / 17점" and "+3점" in (g("spouse").get("spouse") or ""),
                "max": g("max").get("num") == "84점",
                "reset": g("reset").get("num") == "44점" and g("reset").get("homelessOff") is False,
                "no_store": cys.get("stored") == [],
                "scroll": bool(cys.get("scroll")) and cys["scroll"][0] <= cys["scroll"][1] + 1,
            }
            cys_bad = [k for k, v in cys_checks.items() if not v]
            if cys and cys_bad:
                failures.append("CHEONGYAK: flow failed %s (first=%r young=%r owns=%r spouse=%r max=%r scroll=%r)"
                                % (cys_bad, f, g("young").get("parts"), g("owns").get("num"), g("spouse").get("parts"),
                                   g("max").get("num"), cys.get("scroll")))
            if cys_errs:
                failures.append("CHEONGYAK: %d console/page error(s): %s" % (len(cys_errs), short_err(cys_errs[0])))
            detail["cheongyak"] = {"ok": bool(cys) and not cys_bad and not cys_errs, "checks": cys_checks, "got": cys,
                                   "errors": [short_err(e) for e in cys_errs]}

            # 6j. gift-money — the example (결혼식 · 직장 동료 · 친함 · 참석 1명)
            #     shows 10만원; a close friend with one more person shows
            #     15만~25만원 (추천 20만원); 봉투만 drops to 5만~10만원 and hides
            #     the head count; 장례식 shows 賻儀 and hides both rows; 설날
            #     용돈 for 3 elementary children totals 9만~15만원 (12만원); a
            #     greeting copy shows the toast; the share card and text carry
            #     the amount; reset returns 10만원; nothing is stored.
            gm = {}
            gm_errs = []
            try:
                ctx = browser.new_context(viewport={"width": 320, "height": 640}, locale=KO_LOCALE)
                page = ctx.new_page()
                page.on("console", lambda m: gm_errs.append(m.text) if m.type == "error" else None)
                page.on("pageerror", lambda e: gm_errs.append(str(e)))
                page.goto(base + GM_PATH, wait_until="load", timeout=30000)
                page.wait_for_timeout(350)
                gm["first"] = page.evaluate(JS_GM_READ)
                page.locator("#relSel").select_option("friend")
                page.locator("#peoplePlus").click()
                page.wait_for_timeout(100)
                gm["friend"] = page.evaluate(JS_GM_READ)
                page.locator("#attendNo").click()
                page.wait_for_timeout(100)
                gm["envonly"] = page.evaluate(JS_GM_READ)
                page.locator('.occ button[data-occ="funeral"]').click()
                page.wait_for_timeout(100)
                gm["funeral"] = page.evaluate(JS_GM_READ)
                page.locator('.occ button[data-occ="seol"]').click()
                page.locator("#peopleIn").fill("3")
                page.wait_for_timeout(100)
                gm["seol"] = page.evaluate(JS_GM_READ)
                gm["share"] = page.evaluate("() => window.GiftApp.shareText()")
                page.locator("#greets button").first.click()
                page.wait_for_timeout(250)
                gm["toast"] = page.evaluate("() => { const t = document.getElementById('toast'); return t.hidden ? '' : t.textContent.trim(); }")
                page.locator("#resetBtn").click()
                page.wait_for_timeout(100)
                gm["reset"] = page.evaluate(JS_GM_READ)
                gm["stored"] = page.evaluate("() => Object.keys(localStorage).filter(k => k.indexOf('gift') >= 0)")
                gm["scroll"] = page.evaluate(JS_SCROLL)
                page.close()
                ctx.close()
            except Exception as e:
                failures.append("GIFT: could not observe (%s)" % short_err(str(e)))
            f = gm.get("first") or {}
            g = lambda k: gm.get(k) or {}
            gm_checks = {
                "first": f.get("range") == "10만원" and f.get("pick") == "추천 10만원" and f.get("greets") == 3
                         and f.get("env") == "祝 結婚" and f.get("attendRow") is True and f.get("card") == "10만원",
                "table": f.get("rows") == 5 and f.get("mine") == 1 and g("seol").get("rows") == 6,
                "friend": g("friend").get("range") == "15만~25만원" and g("friend").get("pick") == "추천 20만원",
                "envonly": g("envonly").get("range") == "5만~10만원" and g("envonly").get("peopleRow") is False,
                "funeral": g("funeral").get("env") == "賻儀" and not g("funeral").get("attendRow") and not g("funeral").get("peopleRow"),
                "seol": g("seol").get("range") == "9만~15만원" and "12만원" in (g("seol").get("pick") or "") and g("seol").get("rel") == "elem",
                "share": "9만~15만원" in (gm.get("share") or "") and "gift-money" in (gm.get("share") or ""),
                "toast": bool(gm.get("toast")),
                "reset": g("reset").get("range") == "10만원" and g("reset").get("env") == "祝 結婚",
                "no_store": gm.get("stored") == [],
                "scroll": bool(gm.get("scroll")) and gm["scroll"][0] <= gm["scroll"][1] + 1,
            }
            gm_bad = [k for k, v in gm_checks.items() if not v]
            if gm and gm_bad:
                failures.append("GIFT: flow failed %s (first=%r friend=%r envonly=%r funeral=%r seol=%r toast=%r scroll=%r)"
                                % (gm_bad, f, g("friend").get("range"), g("envonly").get("range"), g("funeral").get("env"),
                                   g("seol"), gm.get("toast"), gm.get("scroll")))
            if gm_errs:
                failures.append("GIFT: %d console/page error(s): %s" % (len(gm_errs), short_err(gm_errs[0])))
            detail["gift"] = {"ok": bool(gm) and not gm_bad and not gm_errs, "checks": gm_checks, "got": gm,
                              "errors": [short_err(e) for e in gm_errs]}

            # 6l. 16-post-precheck — on each channel the example fills the form
            #     and gives its fixed total (threads 66 · instagram 84 ·
            #     youtube 88 · blog 76) with 5 items, at least one fix line,
            #     3 rewrites and the reference-score line; items are labelled
            #     공식+가정 or 가정 only; the title box shows only on YouTube and
            #     blog; the Threads counter reads "/ 500자"; the unconfirmed
            #     Instagram tag cap and Naver rule are notes, not deductions; a
            #     copy shows the toast; nothing typed is stored or sent (a marker
            #     never appears in a request), no request leaves for a host other
            #     than this site or the shared Google ad/analytics tags, and no
            #     screen text promises reach. ?lang=en gives the English example
            #     total (56) and the English reference line.
            pp = {}
            pp_errs = []
            pp_reqs = []
            pp_mark = "mmqamarker7316"
            try:
                ctx = browser.new_context(viewport={"width": 390, "height": 844}, locale=KO_LOCALE)
                page = ctx.new_page()
                page.on("console", lambda m: pp_errs.append(m.text) if m.type == "error" else None)
                page.on("pageerror", lambda e: pp_errs.append(str(e)))
                page.on("request", lambda r: pp_reqs.append((r.url, r.post_data or "")))
                page.goto(base + PP_PATH, wait_until="load", timeout=30000)
                page.wait_for_timeout(350)
                pp["first"] = page.evaluate(JS_PP_READ)
                for ch in ("threads", "instagram", "youtube", "blog"):
                    page.locator('.chs button[data-ch="%s"]' % ch).click()
                    page.locator("#exampleBtn").click()
                    page.wait_for_timeout(150)
                    pp[ch] = page.evaluate(JS_PP_READ)
                page.locator('.chs button[data-ch="threads"]').click()
                page.locator("#clearBtn").click()
                page.wait_for_timeout(100)
                pp["cleared"] = page.evaluate(JS_PP_READ)
                page.locator("#bodyIn").fill(pp_mark + " 처음 3가지\n어떠세요?")
                page.locator("#tagsIn").fill("#" + pp_mark)
                page.locator("#topicIn").fill(pp_mark + "주제")
                page.wait_for_timeout(150)
                pp["typed"] = page.evaluate(JS_PP_READ)
                pp["split_short"] = page.evaluate(JS_PP_SPLIT)
                page.locator("#copyBtn").click()
                page.wait_for_timeout(250)
                pp["toast"] = page.evaluate("() => { const t = document.getElementById('toast'); return t.hidden ? '' : t.textContent.trim(); }")
                # 긴 글 자동 나누기: a Threads post over 500 shows numbered parts
                # that each fit 500 with nothing lost; a part copies; YouTube
                # never splits the same text.
                page.locator("#bodyIn").fill(PP_LONG % pp_mark)
                page.wait_for_timeout(150)
                pp["split"] = page.evaluate(JS_PP_SPLIT)
                page.evaluate("() => { document.getElementById('toast').hidden = true; }")
                page.locator('#splits button[data-split="0"]').click()
                page.wait_for_timeout(250)
                pp["split_toast"] = page.evaluate("() => { const t = document.getElementById('toast'); return t.hidden ? '' : t.textContent.trim(); }")
                pp["split_scroll"] = page.evaluate(JS_SCROLL)
                page.locator('.chs button[data-ch="youtube"]').click()
                page.wait_for_timeout(150)
                pp["split_yt"] = page.evaluate(JS_PP_SPLIT)
                page.locator('.chs button[data-ch="threads"]').click()
                page.wait_for_timeout(150)
                pp["stored"] = page.evaluate("(m) => [localStorage, sessionStorage].some(s => Object.keys(s).some(k => (k + (s.getItem(k) || '')).indexOf(m) >= 0))", pp_mark)
                pp["text"] = page.evaluate("() => document.body.innerText")
                pp["scroll"] = page.evaluate(JS_SCROLL)
                page.wait_for_timeout(800)
                page.close()
                ctx.close()
                ctx = browser.new_context(viewport={"width": 390, "height": 844}, locale="en-US")
                page = ctx.new_page()
                page.on("console", lambda m: pp_errs.append(m.text) if m.type == "error" else None)
                page.on("pageerror", lambda e: pp_errs.append(str(e)))
                page.goto(base + PP_PATH + "?lang=en", wait_until="load", timeout=30000)
                page.wait_for_timeout(350)
                page.locator("#exampleBtn").click()
                page.wait_for_timeout(150)
                pp["en"] = page.evaluate(JS_PP_READ)
                page.close()
                ctx.close()
            except Exception as e:
                failures.append("POSTCHECK: could not observe (%s)" % short_err(str(e)))
            g = lambda k: pp.get(k) or {}
            from urllib.parse import urlparse
            own_host = urlparse(base).hostname
            google_re = re.compile(r"(^|\.)(google|googleapis|gstatic|googlesyndication|googletagmanager|google-analytics|doubleclick|googleadservices|googleusercontent|adtrafficquality|withgoogle)\.[a-z.]+$|\.google$")
            pp_hosts = sorted(set(urlparse(u).hostname or "" for u, _d in pp_reqs if u.startswith("http")))
            pp_foreign = [h for h in pp_hosts if h != own_host and not google_re.search(h)]
            pp_leak = [u[:80] for u, d in pp_reqs if pp_mark in u or pp_mark in d]
            promise_re = re.compile(r"노출\s*(?:증가|보장|폭발)|조회수\s*(?:폭발|보장|늘려)|떡상|보장합니다|guaranteed|go viral")
            def pp_ok(k):
                r = g(k)
                return (r.get("total") == PP_EXPECT[k] and r.get("items") == 5 and r.get("fixes", 0) >= 1
                        and len(r.get("alts") or []) == 3 and r.get("disclaimer") == "참고용 점수이며 플랫폼 공식 점수가 아닙니다"
                        and all(b in ("공식+가정", "가정") for b in (r.get("bases") or [])) and len(r.get("bases") or []) == 5)
            pp_checks = {
                "first": g("first").get("empty") is True and g("first").get("total") == "\u2013" and g("first").get("titleRow") is False,
                "threads": pp_ok("threads") and g("threads").get("titleRow") is False and "/ 500자" in (g("threads").get("bodyCnt") or "")
                           and "th_tags" in (g("threads").get("codes") or []) and g("threads").get("srcs", 0) >= 1,
                "instagram": pp_ok("instagram") and g("instagram").get("titleRow") is False and "bait" in (g("instagram").get("codes") or [])
                             and "ig_tags" in (g("instagram").get("notes") or []),
                "youtube": pp_ok("youtube") and g("youtube").get("titleRow") is True and "yt_shown" in (g("youtube").get("notes") or [])
                           and "/ 100자" in (g("youtube").get("titleCnt") or "") and "/ 5,000자" in (g("youtube").get("bodyCnt") or ""),
                "blog": pp_ok("blog") and g("blog").get("titleRow") is True
                        and set(["naver_repeat", "tistory"]) <= set(g("blog").get("notes") or []),
                "cleared": g("cleared").get("empty") is True,
                "typed": (g("typed").get("total") or "").isdigit() and g("typed").get("empty") is False,
                "toast": bool(pp.get("toast")),
                "no_store": pp.get("stored") is False,
                "no_leak": bool(pp_reqs) and not pp_leak,
                "hosts": not pp_foreign,
                "no_promise": bool(pp.get("text")) and not promise_re.search(pp.get("text") or ""),
                "en": g("en").get("total") == PP_EXPECT_EN["threads"] and g("en").get("disclaimer") == "A reference score, not an official platform score"
                      and len(g("en").get("alts") or []) == 3,
                "scroll": bool(pp.get("scroll")) and pp["scroll"][0] <= pp["scroll"][1] + 1,
                "split_short": g("split_short").get("shown") is False and g("split_short").get("parts") == 0,
                "split": g("split").get("shown") is True and (g("split").get("parts") or 0) >= 2
                         and all(n <= 500 for n in (g("split").get("lens") or [999])) and g("split").get("numbered") is True
                         and g("split").get("cnts") == g("split").get("parts") == g("split").get("btns")
                         and "500" in (g("split").get("lede") or "")
                         and g("split").get("joined") == re.sub(r"\s+", "", PP_LONG % pp_mark),
                "split_copy": bool(pp.get("split_toast")),
                "split_scroll": bool(pp.get("split_scroll")) and pp["split_scroll"][0] <= pp["split_scroll"][1] + 1,
                "split_yt": g("split_yt").get("shown") is False,
            }
            pp_bad = [k for k, v in pp_checks.items() if not v]
            if pp and pp_bad:
                failures.append("POSTCHECK: flow failed %s (totals=%r en=%r foreign=%r leak=%r toast=%r scroll=%r)"
                                % (pp_bad, [g(k).get("total") for k in ("threads", "instagram", "youtube", "blog")],
                                   g("en").get("total"), pp_foreign, pp_leak[:2], pp.get("toast"), pp.get("scroll")))
            if pp_errs:
                failures.append("POSTCHECK: %d console/page error(s): %s" % (len(pp_errs), short_err(pp_errs[0])))
            detail["postcheck"] = {"ok": bool(pp) and not pp_bad and not pp_errs, "checks": pp_checks,
                                   "hosts": pp_hosts, "errors": [short_err(e) for e in pp_errs]}

            # 6m. 17-mind-tests — the first screen shows three quizzes; the talk
            #     quiz asks 8 questions with 4 options each; answering A every
            #     time gives the straight shooter (tie goes to the type picked
            #     first) with the "just for fun, not a diagnosis" line, a
            #     1080x1080 card, one tool link inside apps/ and the two other
            #     quizzes; the share link opened in a fresh page shows the same
            #     result with the "take this quiz" button, and that button
            #     starts the same quiz; copy shows the toast; nothing is stored;
            #     no request leaves for a host other than this site or the
            #     shared Google ad/analytics tags; no screen text claims to be
            #     scientific or names a trade-marked test. ?lang=en gives the
            #     English type name.
            # NO.24 meeting-cost v2.1.4 (1220-138): the two sliders above the tool drive the real
            # inputs — a ClipBrief share link (n=9) starts 참석 인원 at 9명, sliding it to 12 sets
            # #people and the rate line to 12명, and sliding 시급 to 40,000 switches to 시급 직접
            # and sets #hourly. The formula is untouched; only the wiring is checked.
            mc = {}
            try:
                ctx = browser.new_context(viewport={"width": 390, "height": 844}, locale=KO_LOCALE)
                page = ctx.new_page()
                page.goto(base + "apps/meeting-cost/#mode=cost&n=9&pay=7000&s=1", wait_until="load", timeout=30000)
                page.wait_for_timeout(300)
                read = ("() => ({ people: document.getElementById('people').value, slider: document.getElementById('attendeesSlider').value,"
                        " label: document.getElementById('attendeesSliderVal').textContent, rate: document.getElementById('rateLine').textContent,"
                        " hourly: document.getElementById('hourly').value, unit: document.getElementById('unitHourly').getAttribute('aria-pressed') })")
                mc["start"] = page.evaluate(read)
                page.evaluate("() => { const s = document.getElementById('attendeesSlider'); s.value = '12'; s.dispatchEvent(new Event('input', { bubbles: true })); }")
                page.wait_for_timeout(150)
                mc["people"] = page.evaluate(read)
                page.evaluate("() => { const s = document.getElementById('hourlySlider'); s.value = '40000'; s.dispatchEvent(new Event('input', { bubbles: true })); }")
                page.wait_for_timeout(150)
                mc["hourly"] = page.evaluate(read)
                page.close()
                ctx.close()
                # v2.1.5 (1220-139): opening the page must not overwrite the hourly box — a fresh
                # page keeps the default 19936, and a 시급 직접 share link keeps its own 25000.
                # New context: the slider steps above saved 40000 to this page's local storage.
                ctx = browser.new_context(viewport={"width": 390, "height": 844}, locale=KO_LOCALE)
                page = ctx.new_page()
                page.goto(base + "apps/meeting-cost/", wait_until="load", timeout=30000)
                page.wait_for_timeout(300)
                mc["fresh"] = page.evaluate(read)
                page.close()
                page = ctx.new_page()
                page.goto(base + "apps/meeting-cost/#mode=cost&n=4&u=hourly&hr=25000&s=1", wait_until="load", timeout=30000)
                page.wait_for_timeout(300)
                mc["shared_hr"] = page.evaluate(read)
                page.close()
                ctx.close()
            except Exception as e:
                failures.append("MEETINGCOST: could not observe the top sliders (%s)" % short_err(str(e)))
            if mc:
                st_, pp_, hr_ = mc.get("start") or {}, mc.get("people") or {}, mc.get("hourly") or {}
                if not (st_.get("slider") == "9" and st_.get("label") == "9명"):
                    failures.append("MEETINGCOST: share link n=9 but slider %r" % (st_,))
                if not (pp_.get("people") == "12" and pp_.get("label") == "12명" and str(pp_.get("rate") or "").startswith("12명")):
                    failures.append("MEETINGCOST: 참석 인원 slider not wired to #people %r" % (pp_,))
                if not (hr_.get("hourly") == "40000" and hr_.get("unit") == "true" and "40,000원" in str(hr_.get("rate") or "")):
                    failures.append("MEETINGCOST: 시급 slider not wired to #hourly %r" % (hr_,))
                fr_, sh_ = mc.get("fresh") or {}, mc.get("shared_hr") or {}
                if fr_.get("hourly") != "19936":
                    failures.append("MEETINGCOST: hourly box overwritten on open, reads %r (default 19936)" % (fr_.get("hourly"),))
                if not (sh_.get("hourly") == "25000" and "25,000원" in str(sh_.get("rate") or "")):
                    failures.append("MEETINGCOST: 시급 share link hr=25000 not kept %r" % (sh_,))
            mt = {}
            mt_errs = []
            mt_reqs = []
            try:
                ctx = browser.new_context(viewport={"width": 390, "height": 844}, locale=KO_LOCALE)
                page = ctx.new_page()
                page.on("console", lambda m: mt_errs.append(m.text) if m.type == "error" else None)
                page.on("pageerror", lambda e: mt_errs.append(str(e)))
                page.on("request", lambda r: mt_reqs.append(r.url))
                page.goto(base + MT_PATH, wait_until="load", timeout=30000)
                page.wait_for_timeout(350)
                mt["first"] = page.evaluate(JS_MT_READ)
                page.locator('.test-card[data-test="talk"]').click()
                page.wait_for_timeout(100)
                mt["q1"] = page.evaluate(JS_MT_READ)
                for _i in range(8):
                    page.locator('#opts .opt[data-opt="0"]').click()
                    page.wait_for_timeout(60)
                mt["res"] = page.evaluate(JS_MT_READ)
                mt["url"] = page.evaluate("() => window.MindApp.shareUrl()")
                mt["share"] = page.evaluate("() => window.MindApp.shareText()")
                page.locator("#copyBtn").click()
                page.wait_for_timeout(250)
                mt["toast"] = page.evaluate("() => { const t = document.getElementById('toast'); return t.hidden ? '' : t.textContent.trim(); }")
                mt["stored"] = page.evaluate("() => localStorage.length + sessionStorage.length")
                mt["text"] = page.evaluate("() => document.body.innerText")
                mt["scroll"] = page.evaluate(JS_SCROLL)
                page.close()
                page = ctx.new_page()
                page.on("console", lambda m: mt_errs.append(m.text) if m.type == "error" else None)
                page.on("pageerror", lambda e: mt_errs.append(str(e)))
                page.on("request", lambda r: mt_reqs.append(r.url))
                page.goto(mt["url"], wait_until="load", timeout=30000)
                page.wait_for_timeout(350)
                mt["shared"] = page.evaluate(JS_MT_READ)
                page.locator("#tryBtn").click()
                page.wait_for_timeout(100)
                mt["tried"] = page.evaluate(JS_MT_READ)
                page.wait_for_timeout(800)
                page.close()
                ctx.close()
                ctx = browser.new_context(viewport={"width": 390, "height": 844}, locale="en-US")
                page = ctx.new_page()
                page.on("console", lambda m: mt_errs.append(m.text) if m.type == "error" else None)
                page.on("pageerror", lambda e: mt_errs.append(str(e)))
                page.goto(base + MT_PATH + "?lang=en", wait_until="load", timeout=30000)
                page.wait_for_timeout(350)
                page.locator('.test-card[data-test="talk"]').click()
                for _i in range(8):
                    page.locator('#opts .opt[data-opt="0"]').click()
                    page.wait_for_timeout(60)
                mt["en"] = page.evaluate(JS_MT_READ)
                page.close()
                ctx.close()
            except Exception as e:
                failures.append("MINDTESTS: could not observe (%s)" % short_err(str(e)))
            m_ = lambda k: mt.get(k) or {}
            from urllib.parse import urlparse
            mt_host = urlparse(base).hostname
            mt_google = re.compile(r"(^|\.)(google|googleapis|gstatic|googlesyndication|googletagmanager|google-analytics|doubleclick|googleadservices|googleusercontent|adtrafficquality|withgoogle)\.[a-z.]+$|\.google$")
            mt_hosts = sorted(set(urlparse(u).hostname or "" for u in mt_reqs if u.startswith("http")))
            mt_foreign = [h for h in mt_hosts if h != mt_host and not mt_google.search(h)]
            mt_claim = re.compile(r"MBTI|16\s*personalit|애니어그램|에니어그램|enneagram|과학적|scientific|정확히|정확한|정확도", re.I)
            mt_checks = {
                "first": m_("first").get("pick") is True and m_("first").get("quiz") is False and m_("first").get("result") is False
                         and m_("first").get("tests") == 3,
                "question": m_("q1").get("quiz") is True and m_("q1").get("num") == "1" and m_("q1").get("total") == "8"
                            and m_("q1").get("opts") == 4,
                "result": m_("res").get("result") is True and m_("res").get("name") == MT_EXPECT["ko"]
                          and "진단이 아닙니다" in (m_("res").get("fun") or "") and m_("res").get("shared") is False,
                "card": m_("res").get("card") == [1080, 1080],
                "tool": (m_("res").get("tool") or "").startswith("../") and m_("res").get("more") == 2,
                "share": "#t=talk&a=0.0.0.0.0.0.0.0" in (mt.get("url") or "") and MT_EXPECT["ko"] in (mt.get("share") or ""),
                "shared_open": m_("shared").get("result") is True and m_("shared").get("name") == MT_EXPECT["ko"]
                               and m_("shared").get("shared") is True and m_("shared").get("tryBtn") is True,
                "try": m_("tried").get("quiz") is True and m_("tried").get("num") == "1" and not m_("tried").get("hash"),
                "toast": bool(mt.get("toast")),
                "no_store": mt.get("stored") == 0,
                "hosts": bool(mt_reqs) and not mt_foreign,
                "no_claim": bool(mt.get("text")) and not mt_claim.search(mt.get("text") or ""),
                "en": m_("en").get("name") == MT_EXPECT["en"] and "not a medical" in (m_("en").get("fun") or ""),
                "scroll": bool(mt.get("scroll")) and mt["scroll"][0] <= mt["scroll"][1] + 1,
            }
            mt_bad = [k for k, v in mt_checks.items() if not v]
            if mt and mt_bad:
                failures.append("MINDTESTS: flow failed %s (name=%r shared=%r en=%r url=%r foreign=%r toast=%r scroll=%r)"
                                % (mt_bad, m_("res").get("name"), m_("shared").get("name"), m_("en").get("name"),
                                   (mt.get("url") or "")[-40:], mt_foreign, mt.get("toast"), mt.get("scroll")))
            if mt_errs:
                failures.append("MINDTESTS: %d console/page error(s): %s" % (len(mt_errs), short_err(mt_errs[0])))
            detail["mindtests"] = {"ok": bool(mt) and not mt_bad and not mt_errs, "checks": mt_checks,
                                   "hosts": mt_hosts, "errors": [short_err(e) for e in mt_errs]}

            # 6n. 18-yearend-docs — buttons only, no input field; the first
            #     screen has no documents, the copy button is off and the fixed
            #     lines (ask 126, last years' dates) are there. 2nd grade:
            #     arts yes, subject no. 3rd grade under 9: arts yes. 3rd grade
            #     9 or older: arts no and no academy document. Preschool:
            #     subject yes. Glasses adds its card with issuer / paper / due.
            #     Copy shows the toast; the list text names no refund and no
            #     amount but the 300만 원 cap; nothing is stored; no request
            #     leaves for a host other than this site or the shared Google
            #     ad/analytics tags.
            yd = {}
            yd_errs = []
            yd_reqs = []
            try:
                ctx = browser.new_context(viewport={"width": 390, "height": 844}, locale=KO_LOCALE)
                page = ctx.new_page()
                page.on("console", lambda m: yd_errs.append(m.text) if m.type == "error" else None)
                page.on("pageerror", lambda e: yd_errs.append(str(e)))
                page.on("request", lambda r: yd_reqs.append(r.url))
                page.goto(base + YD_PATH, wait_until="load", timeout=30000)
                page.wait_for_timeout(350)
                yd["first"] = page.evaluate(JS_YD_READ)
                page.locator('#stageBtns [data-stage="elem12"]').click()
                page.locator('#acadBtns [data-acad="arts"]').click()
                page.locator('#acadBtns [data-acad="subject"]').click()
                page.wait_for_timeout(80)
                yd["g2"] = page.evaluate(JS_YD_READ)
                page.locator('#stageBtns [data-stage="elem3u9"]').click()
                page.wait_for_timeout(80)
                yd["g3u9"] = page.evaluate(JS_YD_READ)
                page.locator('#stageBtns [data-stage="elem3plus"]').click()
                page.wait_for_timeout(80)
                yd["g3plus"] = page.evaluate(JS_YD_READ)
                page.locator('#stageBtns [data-stage="preschool"]').click()
                page.locator('#sitBtns [data-sit="glasses"]').click()
                page.wait_for_timeout(80)
                yd["pre"] = page.evaluate(JS_YD_READ)
                yd["text"] = page.evaluate("() => window.YearEndApp.text()")
                page.locator("#copyBtn").click()
                page.wait_for_timeout(250)
                yd["toast"] = page.evaluate("() => { const t = document.getElementById('toast'); return t.hidden ? '' : t.textContent.trim(); }")
                yd["stored"] = page.evaluate("() => localStorage.length + sessionStorage.length")
                yd["scroll"] = page.evaluate(JS_SCROLL)
                page.locator("#resetBtn").click()
                page.wait_for_timeout(80)
                yd["reset"] = page.evaluate(JS_YD_READ)
                page.wait_for_timeout(800)
                page.close()
                ctx.close()
            except Exception as e:
                failures.append("YEAREND: could not observe (%s)" % short_err(str(e)))
            y_ = lambda k: yd.get(k) or {}
            from urllib.parse import urlparse
            yd_host = urlparse(base).hostname
            yd_google = re.compile(r"(^|\.)(google|googleapis|gstatic|googlesyndication|googletagmanager|google-analytics|doubleclick|googleadservices|googleusercontent|adtrafficquality|withgoogle)\.[a-z.]+$|\.google$")
            yd_hosts = sorted(set(urlparse(u).hostname or "" for u in yd_reqs if u.startswith("http")))
            yd_foreign = [h for h in yd_hosts if h != yd_host and not yd_google.search(h)]
            yd_money = [m for m in re.findall(r"\d[\d,.]*\s*(?:만\s*|천\s*|억\s*)?원", yd.get("text") or "") if m.replace(" ", "") != "300만원"]
            yd_checks = {
                "first": y_("first").get("count") == "0" and y_("first").get("docs") == [] and y_("first").get("empty") is True
                         and y_("first").get("copyOff") is True and y_("first").get("acad") is False,
                "fixed": "126" in y_("first").get("check", "") and "예년 기준" in y_("first").get("sched", "")
                         and "126" in y_("first").get("disc", ""),
                "no_fields": y_("first").get("fields") == 0,
                "grade2": y_("g2").get("acad") is True and y_("g2").get("verdicts") == {"arts": "yes", "subject": "no"}
                          and "academy" in y_("g2").get("docs", []),
                "under9": y_("g3u9").get("verdicts", {}).get("arts") == "yes" and y_("g3u9").get("verdicts", {}).get("subject") == "no",
                "nine_plus": y_("g3plus").get("verdicts") == {"arts": "no", "subject": "no"} and "academy" not in y_("g3plus").get("docs", []),
                "preschool": y_("pre").get("verdicts", {}).get("subject") == "yes"
                             and y_("pre").get("docs", [])[:1] == ["academy"] and "glasses" in y_("pre").get("docs", [])
                             and all(n == 3 for n in y_("pre").get("rows", [])) and y_("pre").get("copyOff") is False,
                "list_text": bool(yd.get("text")) and "환급액" not in (yd.get("text") or "") and not yd_money
                             and "예년 기준" in (yd.get("text") or ""),
                "toast": bool(yd.get("toast")),
                "no_store": yd.get("stored") == 0,
                "reset": y_("reset").get("count") == "0" and y_("reset").get("acad") is False,
                "hosts": bool(yd_reqs) and not yd_foreign,
                "scroll": bool(yd.get("scroll")) and yd["scroll"][0] <= yd["scroll"][1] + 1,
            }
            yd_bad = [k for k, v in yd_checks.items() if not v]
            if yd and yd_bad:
                failures.append("YEAREND: flow failed %s (g2=%r g3u9=%r g3plus=%r pre=%r money=%r foreign=%r toast=%r)"
                                % (yd_bad, y_("g2").get("verdicts"), y_("g3u9").get("verdicts"), y_("g3plus").get("verdicts"),
                                   y_("pre").get("docs"), yd_money[:2], yd_foreign, yd.get("toast")))
            if yd_errs:
                failures.append("YEAREND: %d console/page error(s): %s" % (len(yd_errs), short_err(yd_errs[0])))
            detail["yearend"] = {"ok": bool(yd) and not yd_bad and not yd_errs, "checks": yd_checks,
                                 "hosts": yd_hosts, "errors": [short_err(e) for e in yd_errs]}

            # 6k. 14-demo-recorder — a refused screen share says so with no
            #     error; a 3 s test video opened as a file reaches the editor;
            #     a second zoom at the same moment is refused, an overlap made
            #     by editing blocks the make until it is deleted; the caption
            #     stops at 40 characters; the video is made within its length
            #     + 5 s under monomint-demo-YYYYMMDD; every shape x background
            #     records once at its own size; a browser without screen
            #     capture gets the computer note and keeps the file path.
            dr = {}
            dr_errs = []
            def dr_page(c, url):
                pg = c.new_page()
                pg.on("console", lambda m: dr_errs.append(m.text) if m.type == "error" else None)
                pg.on("pageerror", lambda e: dr_errs.append(str(e)))
                pg.goto(url, wait_until="load", timeout=30000)
                pg.wait_for_timeout(300)
                return pg
            try:
                ctx = browser.new_context(viewport={"width": 390, "height": 844}, locale=KO_LOCALE, accept_downloads=True)
                ctx.add_init_script(
                    "try { localStorage.clear();"
                    " const deny = () => Promise.reject(new DOMException('denied', 'NotAllowedError'));"
                    " if (navigator.mediaDevices) { navigator.mediaDevices.getDisplayMedia = deny; }"
                    " else { Object.defineProperty(navigator, 'mediaDevices', {value: {getDisplayMedia: deny}}); }"
                    " } catch (e) {}")
                page = dr_page(ctx, base + DR_PATH)
                dr["init"] = page.evaluate(JS_DR_INIT)
                page.locator("#recBtn").click()
                page.wait_for_timeout(400)
                dr["denied"] = page.evaluate("() => ({shown: !document.getElementById('srcMsg').hidden,"
                                             " msg: document.getElementById('srcMsg').textContent.trim(),"
                                             " edit: !document.getElementById('edit').hidden})")
                dr["made"] = page.evaluate(JS_DR_SOURCE)
                page.wait_for_selector("#edit:not([hidden])", timeout=15000)
                page.wait_for_timeout(300)
                dr["source"] = page.evaluate("() => window.DemoApp.source()")
                page.locator("#zoomAdd").click()
                page.wait_for_timeout(150)
                page.locator("#zoomAdd").click()
                page.wait_for_timeout(150)
                dr["again"] = page.evaluate("() => ({rows: document.querySelectorAll('#zoomList .zm').length,"
                                            " msg: document.getElementById('zoomMsg').textContent.trim()})")
                page.evaluate("() => new Promise(r => { const v = document.getElementById('srcVideo');"
                              " const d = window.DemoApp.source().duration;"
                              " v.addEventListener('seeked', () => r(), {once: true}); v.currentTime = Math.max(0, d - 1); setTimeout(r, 2000); })")
                page.locator("#zoomAdd").click()
                page.wait_for_timeout(150)
                dr["two"] = page.evaluate("() => window.DemoApp.state().zooms")
                second = page.locator("#zoomList .zm").nth(1).locator(".zf-start")
                second.fill("1")
                second.dispatch_event("change")
                page.wait_for_timeout(150)
                page.locator("#makeBtn").click()
                page.wait_for_timeout(300)
                dr["blocked"] = page.evaluate("() => ({msg: document.getElementById('makeMsg').textContent.trim(),"
                                              " bad: document.querySelectorAll('#zoomList .zm.is-bad').length,"
                                              " result: !document.getElementById('result').hidden,"
                                              " making: !document.getElementById('progress').hidden})")
                page.locator("#zoomList .zm").nth(1).locator(".zm-del").click()
                page.wait_for_timeout(150)
                page.locator("#capIn").fill("가" * 45)
                page.wait_for_timeout(150)
                dr["caption"] = page.evaluate("() => ({len: Array.from(document.getElementById('capIn').value).length,"
                                              " state: Array.from(window.DemoApp.state().caption).length,"
                                              " count: document.getElementById('capCount').textContent.trim()})")
                page.locator("#makeBtn").click()
                page.wait_for_selector("#result:not([hidden])", timeout=40000)
                dr["res"] = page.evaluate(JS_DR_RESULT)
                dr["zooms"] = len(page.evaluate("() => window.DemoApp.state().zooms"))
                with page.expect_download(timeout=15000) as dl:
                    page.locator("#dlLink").click()
                dr["download"] = dl.value.suggested_filename
                matrix = []
                for ratio in ("16:9", "9:16", "1:1"):
                    for bg in ("ink", "mint", "dusk"):
                        r = page.evaluate("([r, b]) => window.DemoApp.exportOnce(r, b)", [ratio, bg])
                        r.update({"ratio": ratio, "bg": bg})
                        matrix.append(r)
                dr["matrix"] = matrix
                page.close()
                ctx.close()
            except Exception as e:
                failures.append("DEMO: could not observe (%s)" % short_err(str(e)))
            try:
                ctx = browser.new_context(viewport={"width": 390, "height": 844}, locale=KO_LOCALE)
                ctx.add_init_script("try { localStorage.clear();"
                                    " if (navigator.mediaDevices) { navigator.mediaDevices.getDisplayMedia = undefined; } } catch (e) {}")
                page = dr_page(ctx, base + DR_PATH)
                dr["mobile"] = page.evaluate(JS_DR_INIT)
                dr["mobile"]["fileShown"] = page.evaluate("() => { const l = document.getElementById('fileLbl');"
                                                          " return !!l && l.getBoundingClientRect().height > 0; }")
                page.close()
                ctx.close()
            except Exception as e:
                failures.append("DEMO mobile: could not observe (%s)" % short_err(str(e)))
            dinit = dr.get("init") or {}
            dres = dr.get("res") or {}
            dsrc = dr.get("source") or {}
            dmtx = dr.get("matrix") or []
            dmob = dr.get("mobile") or {}
            dur = dsrc.get("duration") or 0
            dr_dims = {"16:9": (1920, 1080), "9:16": (1080, 1920), "1:1": (1080, 1080)}
            two = dr.get("two") or []
            dr_checks = {
                "heads": dinit.get("gtag") is True and dinit.get("adsense") is False,
                "start": dinit.get("trust") is True and dinit.get("note") is False and dinit.get("rec") is True
                         and dinit.get("capture") is True and dinit.get("make") is True and dinit.get("edit") is False
                         and (dinit.get("state") or {}).get("ratio") == "16:9" and (dinit.get("state") or {}).get("watermark") is True,
                "denied": (dr.get("denied") or {}).get("shown") is True and "취소" in ((dr.get("denied") or {}).get("msg") or "")
                          and (dr.get("denied") or {}).get("edit") is False,
                "source": dsrc.get("ready") is True and 2 <= dur <= 4.5 and (dsrc.get("w"), dsrc.get("h")) == (640, 360),
                "again": (dr.get("again") or {}).get("rows") == 1 and "이미 줌 구간" in ((dr.get("again") or {}).get("msg") or ""),
                "second": len(two) == 2,
                "blocked": "겹쳐요" in ((dr.get("blocked") or {}).get("msg") or "") and (dr.get("blocked") or {}).get("bad", 0) >= 1
                           and (dr.get("blocked") or {}).get("result") is False and (dr.get("blocked") or {}).get("making") is False,
                "caption": (dr.get("caption") or {}).get("len") == 40 and (dr.get("caption") or {}).get("state") == 40,
                "export": dres.get("shown") is True and dres.get("href") == "blob:" and (dres.get("size") or 0) > 10000
                          and 0 < (dres.get("ms") or 0) <= (dur + 5) * 1000 and dr.get("zooms") == 1
                          and bool(re.match(r"^(MP4|WEBM) · ", dres.get("meta") or "")),
                "file": bool(re.match(r"^monomint-demo-\d{8}\.(mp4|webm)$", dr.get("download") or "")),
                "cross": dres.get("tools") == ["../../apps/05-prompt-builder/"],
                "matrix": len(dmtx) == 9 and all((m.get("size") or 0) > 5000 and (m.get("w"), m.get("h")) == dr_dims[m["ratio"]]
                                                and 0 < (m.get("ms") or 0) <= ((m.get("total") or dur) + 5) * 1000 for m in dmtx),
                "mobile": dmob.get("note") is True and "PC 크롬·엣지" in (dmob.get("noteText") or "") and dmob.get("rec") is False
                          and dmob.get("capture") is False and dmob.get("fileShown") is True,
            }
            dr_bad = [k for k, v in dr_checks.items() if not v]
            if dr and dr_bad:
                failures.append("DEMO: flow failed %s (init=%r denied=%r source=%r again=%r two=%r blocked=%r caption=%r res=%r file=%r matrix=%r mobile=%r)"
                                % (dr_bad, dinit, dr.get("denied"), dsrc, dr.get("again"), two, dr.get("blocked"), dr.get("caption"),
                                   dres, dr.get("download"),
                                   [(m.get("ratio"), m.get("bg"), m.get("w"), m.get("h"), m.get("size"), m.get("ms")) for m in dmtx],
                                   dmob))
            if dr_errs:
                failures.append("DEMO: %d console/page error(s): %s" % (len(dr_errs), short_err(dr_errs[0])))
            detail["demo"] = {"ok": bool(dr) and not dr_bad and not dr_errs, "checks": dr_checks, "got": dr,
                              "errors": [short_err(e) for e in dr_errs]}

            # 6l. 15-ai-tool-router — before a purpose nothing is picked; 글쓰기 ·
            #     0원 shows three free picks (claude, gemini, chatgpt), each with
            #     a checked date and an https official link in a new tab, under
            #     the "가격은 기준일 기준" note; every purpose x budget gives at
            #     least one pick and 0원 only free plans; 이미지 · 3만 원 이하
            #     reaches midjourney; a date 60+ days later marks picks stale;
            #     the table filters to free plans and sorts by name; copy shows
            #     the toast; no horizontal scroll at 320.
            rt = {}
            rt_errs = []
            try:
                ctx = browser.new_context(viewport={"width": 320, "height": 640}, locale=KO_LOCALE)
                page = ctx.new_page()
                page.on("console", lambda m: rt_errs.append(m.text) if m.type == "error" else None)
                page.on("pageerror", lambda e: rt_errs.append(str(e)))
                page.goto(base + RT_PATH, wait_until="load", timeout=30000)
                page.wait_for_selector('html[data-ready="1"]', timeout=10000)
                rt["first"] = page.evaluate(JS_RT_READ)
                page.locator('#purposeBtns [data-purpose="write"]').click()
                page.wait_for_timeout(150)
                rt["write"] = page.evaluate(JS_RT_READ)
                rt["grid"] = page.evaluate(JS_RT_GRID)
                page.locator('#purposeBtns [data-purpose="image"]').click()
                page.locator('#budgetSeg [data-budget="30k"]').click()
                page.wait_for_timeout(100)
                rt["image30"] = page.evaluate("() => window.RouterApp.picks().map(x => x.id)")
                page.locator('#purposeBtns [data-purpose="write"]').click()
                page.locator('#budgetSeg [data-budget="free"]').click()
                page.evaluate("() => window.RouterApp.setToday('2027-03-01')")
                page.wait_for_timeout(100)
                rt["stale"] = page.evaluate(JS_RT_READ)
                page.evaluate("() => window.RouterApp.setToday(new Date().toISOString().slice(0, 10))")
                page.locator("#scopeSel").select_option("all")
                page.wait_for_timeout(100)
                rt["all"] = page.evaluate("() => document.querySelectorAll('#cmpBody tr[data-id]').length")
                page.locator("#freeOnly").check()
                page.wait_for_timeout(100)
                rt["free_rows"] = page.evaluate("() => Array.from(document.querySelectorAll('#cmpBody tr[data-id]')).map(r => r.getAttribute('data-id'))")
                page.locator('#sortSeg [data-sort="name"]').click()
                page.wait_for_timeout(100)
                rt["name_rows"] = page.evaluate("() => Array.from(document.querySelectorAll('#cmpBody tr[data-id] th')).map(t => t.textContent.trim())")
                rt["name_want"] = page.evaluate("(n) => n.slice().sort((x, y) => x.localeCompare(y, 'ko'))", rt["name_rows"])
                rt["paid_ids"] = page.evaluate("() => window.RouterApp.data().tools.filter(t => !(t.free && t.free.has)).map(t => t.id)")
                page.locator("#copyBtn").click()
                page.wait_for_timeout(300)
                rt["toast"] = page.evaluate("() => { const t = document.getElementById('toast'); return t.hidden ? '' : t.textContent.trim(); }")
                rt["text"] = page.evaluate("() => window.RouterApp.text()")
                rt["scroll"] = page.evaluate(JS_SCROLL)
                page.close()
                ctx.close()
            except Exception as e:
                failures.append("ROUTER: could not observe (%s)" % short_err(str(e)))
            r1 = rt.get("first") or {}
            rw = rt.get("write") or {}
            rs = rt.get("stale") or {}
            grid = rt.get("grid") or []
            names = rt.get("name_rows") or []
            rt_checks = {
                "empty_first": r1.get("empty") is True and not r1.get("picks"),
                "write_free": [p.get("id") for p in rw.get("picks", [])] == ["claude", "gemini", "chatgpt"]
                              and [k.get("kind") for k in (rw.get("api") or [])] == ["free"] * 3,
                "basis": rw.get("basis") is True and "기준일" in rw.get("basisText", ""),
                "dated_links": len(rw.get("picks", [])) == 3 and all(p.get("date") and (p.get("link") or "").startswith("https://")
                                                                      and p.get("blank") == "_blank" for p in rw.get("picks", [])),
                "grid_all": len(grid) == 24 and all(c.get("n", 0) >= 1 for c in grid),
                "grid_free": all(set(c.get("kinds", [])) <= {"free"} for c in grid if c.get("b") == "free"),
                "image30": "midjourney" in (rt.get("image30") or []),
                "stale": bool(rs.get("picks")) and all(p.get("stale") for p in rs.get("picks", [])),
                "table": (rt.get("all") or 0) >= 14 and bool(rt.get("free_rows"))
                         and not set(rt.get("free_rows") or []) & set(rt.get("paid_ids") or []),
                "sort_name": bool(names) and names == rt.get("name_want"),
                "toast": bool(rt.get("toast")),
                "text": "claude" in (rt.get("text") or "").lower() or "Claude" in (rt.get("text") or ""),
                "scroll": bool(rt.get("scroll")) and rt["scroll"][0] <= rt["scroll"][1] + 1,
            }
            rt_bad = [k for k, v in rt_checks.items() if not v]
            if rt and rt_bad:
                failures.append("ROUTER: flow failed %s (write=%r grid_short=%r image30=%r rows=%r names=%r toast=%r scroll=%r)"
                                % (rt_bad, [p.get("id") for p in rw.get("picks", [])],
                                   [c for c in grid if c.get("n", 0) < 1][:3], rt.get("image30"),
                                   rt.get("free_rows"), names, rt.get("toast"), rt.get("scroll")))
            if rt_errs:
                failures.append("ROUTER: %d console/page error(s): %s" % (len(rt_errs), short_err(rt_errs[0])))
            detail["router"] = {"ok": bool(rt) and not rt_bad and not rt_errs, "checks": rt_checks, "got": rt,
                                "errors": [short_err(e) for e in rt_errs]}

            # 6p. 27 색·대비 공방 (color-contrast) — the default MonoMint pair is
            #     14.04:1; #777777 on white is 4.48:1 (large AA only) and the
            #     nearest passing text color #767676 applies in one click; rgb()
            #     input works, bad input is refused without changing the result,
            #     AAA on a mid-gray background says no color reaches it (best
            #     5.32:1); gradient and shadow CSS build and copy; nothing is
            #     stored and no request leaves for a non-Google host.
            cc = {}
            cc_errs = []
            cc_reqs = []
            cc_en = {}
            try:
                ctx = browser.new_context(viewport={"width": 320, "height": 640}, locale=KO_LOCALE)
                ctx.add_init_script("try { localStorage.clear(); } catch (e) {}")
                ctx.add_init_script("try { Object.defineProperty(navigator, 'clipboard', { value: { writeText: function (t) { window.__copied = t; return Promise.resolve(); } }, configurable: true }); } catch (e) {}")
                page = ctx.new_page()
                page.on("console", lambda m: cc_errs.append(m.text) if m.type == "error" else None)
                page.on("pageerror", lambda e: cc_errs.append(str(e)))
                page.on("request", lambda r: cc_reqs.append(r.url))
                page.goto(base + CC_PATH, wait_until="load", timeout=30000)
                page.wait_for_timeout(350)
                cc["first"] = page.evaluate(JS_CC_READ)
                page.locator("#fgText").fill("#777777")
                page.locator("#bgText").fill("#ffffff")
                page.wait_for_timeout(220)
                cc["gray"] = page.evaluate(JS_CC_READ)
                page.locator("#fgApply").click()
                page.wait_for_timeout(220)
                cc["applied"] = page.evaluate(JS_CC_READ)
                page.locator("#fgText").fill("not-a-color")
                page.wait_for_timeout(200)
                cc["invalid"] = page.evaluate(JS_CC_READ)
                page.locator("#fgText").fill("rgb(255, 255, 255)")
                page.locator("#bgText").fill("#000000")
                page.wait_for_timeout(220)
                cc["rgb"] = page.evaluate(JS_CC_READ)
                page.locator("#tgt7").click()
                page.locator("#fgText").fill("#38f2c7")
                page.locator("#bgText").fill("#808080")
                page.wait_for_timeout(220)
                cc["aaa"] = page.evaluate(JS_CC_READ)
                page.locator("#tgt45").click()
                page.locator("#bgText").fill("#060809")
                page.locator("#fgText").fill("#38f2c7")
                page.wait_for_timeout(200)
                page.locator("#swapBtn").click()
                page.wait_for_timeout(200)
                cc["swapped"] = page.evaluate(JS_CC_READ)
                page.locator("#gTypeRadial").click()
                page.wait_for_timeout(160)
                cc["radial"] = page.evaluate(JS_CC_READ)
                page.locator("#gTypeLinear").click()
                page.locator('#gradPresets [data-grad="mint-ink"]').click()
                page.wait_for_timeout(200)
                cc["grad_preset"] = page.evaluate(JS_CC_READ)
                page.locator("#copyGradBtn").click()
                page.wait_for_timeout(220)
                cc["copied_grad"] = page.evaluate("() => window.__copied || ''")
                cc["toast"] = page.evaluate("() => { const t = document.getElementById('toast'); return t.hidden ? '' : t.textContent.trim(); }")
                page.locator('#shadowPresets [data-shadow="card"]').click()
                page.wait_for_timeout(200)
                cc["shadow_card"] = page.evaluate(JS_CC_READ)
                page.locator('#shadowPresets [data-shadow="inset-line"]').click()
                page.wait_for_timeout(200)
                cc["shadow_inset"] = page.evaluate(JS_CC_READ)
                page.locator("#copyShadowBtn").click()
                page.wait_for_timeout(220)
                cc["copied_shadow"] = page.evaluate("() => window.__copied || ''")
                cc["stored"] = page.evaluate("() => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); o[k] = localStorage.getItem(k) || ''; } return o; }")
                cc["scroll"] = page.evaluate(JS_SCROLL)
                page.close()
                ctx.close()
            except Exception as e:
                failures.append("CONTRAST: could not observe (%s)" % short_err(str(e)))
            try:
                ctx = browser.new_context(viewport={"width": 390, "height": 844}, locale="en-US")
                page = ctx.new_page()
                page.goto(base + CC_PATH + "?lang=en", wait_until="load", timeout=30000)
                page.wait_for_timeout(300)
                cc_en = page.evaluate(JS_CC_READ)
                page.close()
                ctx.close()
            except Exception as e:
                failures.append("CONTRAST EN: could not observe (%s)" % short_err(str(e)))
            from urllib.parse import urlparse as _cc_urlparse
            c_ = lambda k: cc.get(k) or {}
            cc_host = _cc_urlparse(base).hostname
            cc_google = re.compile(r"(^|\.)(google|googleapis|gstatic|googlesyndication|googletagmanager|google-analytics|doubleclick|googleadservices|googleusercontent|adtrafficquality|withgoogle)\.[a-z.]+$|\.google$")
            cc_hosts = sorted(set(_cc_urlparse(u).hostname or "" for u in cc_reqs if u.startswith("http")))
            cc_foreign = [h for h in cc_hosts if h != cc_host and not cc_google.search(h)]
            c_app = lambda k: (c_(k).get("app") or {})
            cc_badges = lambda k: c_(k).get("badges") or {}
            cc_checks = {
                "default": c_("first").get("ratio") == "14.04:1" and cc_badges("first") == {"na": "true", "naa": "true", "la": "true", "laa": "true", "ui": "true"} and "통과" in (c_("first").get("passText") or "") and c_("first").get("gradCss") == CC_DEFAULT_CSS and c_("first").get("shadowCss") == CC_SHADOW_CSS,
                "gray": c_("gray").get("ratio") == "4.48:1" and cc_badges("gray") == {"na": "false", "naa": "false", "la": "true", "laa": "false", "ui": "true"} and c_("gray").get("fgSugHex") == "#767676" and c_("gray").get("fgApply") is True and "4.54" in (c_("gray").get("fgSugRatio") or ""),
                "apply": c_app("applied").get("fg") == "#767676" and c_("applied").get("fgText") == "#767676" and c_("applied").get("fgPick") == "#767676" and c_app("applied").get("ratio") == 4.54 and cc_badges("applied").get("na") == "true" and bool(c_("applied").get("toast")),
                "invalid": c_("invalid").get("invalidFg") == "true" and "색을 읽지 못했어요" in (c_("invalid").get("err") or "") and c_app("invalid").get("fg") == "#767676",
                "rgb": c_app("rgb").get("fg") == "#ffffff" and c_app("rgb").get("bg") == "#000000" and c_("rgb").get("ratio") == "21.00:1" and cc_badges("rgb").get("naa") == "true" and c_("rgb").get("invalidFg") == "false" and c_("rgb").get("err") == "",
                "aaa": c_app("aaa").get("fgSug", {}).get("ok") is False and c_app("aaa").get("fgSug", {}).get("unreachable") is True and "7:1" in (c_("aaa").get("fgSugMsg") or "") and "5.32" in (c_("aaa").get("fgSugMsg") or "") and c_("aaa").get("fgApply") is False,
                "swap": c_("swapped").get("fgText") == "#060809" and c_("swapped").get("bgText") == "#38f2c7" and c_app("swapped").get("ratio") == 14.04,
                "radial": c_("radial").get("gradCss") == "background: radial-gradient(circle at 50% 50%, #38f2c7 0%, #060809 100%);" and c_("radial").get("gAngleOff") is True,
                "grad_preset": c_("grad_preset").get("gradCss") == "background: linear-gradient(160deg, #38f2c7 0%, #0d1217 100%);" and c_("grad_preset").get("gAngleOff") is False,
                "copy_grad": bool(c_("copied_grad")) and c_("copied_grad") == c_("grad_preset").get("gradCss") and bool(cc.get("toast")),
                "shadow_card": c_("shadow_card").get("shadowCss") == CC_SHADOW_CARD and c_app("shadow_card").get("sInset") is False,
                "shadow_inset": c_("shadow_inset").get("shadowCss") == "box-shadow: inset 0px 1px 0px 0px rgba(56, 242, 199, 0.25);" and c_app("shadow_inset").get("sInset") is True,
                "copy_shadow": bool(cc.get("copied_shadow")) and cc.get("copied_shadow") == c_("shadow_inset").get("shadowCss"),
                "no_store": all(k == "monomint.lang" for k in (cc.get("stored") or {})),
                "hosts": bool(cc_reqs) and not cc_foreign,
                "scroll": bool(cc.get("scroll")) and cc["scroll"][0] <= cc["scroll"][1] + 1,
                "en": (cc_en.get("app") or {}).get("lang") == "en" and "Pass" in (cc_en.get("passText") or "") and cc_en.get("ratio") == "14.04:1" and cc_en.get("gradCss") == CC_DEFAULT_CSS,
            }
            cc_bad_keys = [k for k, v in cc_checks.items() if not v]
            if cc and cc_bad_keys:
                failures.append("CONTRAST: flow failed %s (first=%r gray=%r applied=%r invalid=%r aaa=%r grad=%r shadow=%r stored=%r foreign=%r en=%r)"
                                % (cc_bad_keys, c_("first").get("ratio"), c_("gray").get("fgSugHex"), c_("applied").get("fgText"),
                                   c_("invalid").get("err"), c_("aaa").get("fgSugMsg"), c_("grad_preset").get("gradCss"),
                                   c_("shadow_inset").get("shadowCss"), cc.get("stored"), cc_foreign, cc_en.get("ratio")))
            if cc_errs:
                failures.append("CONTRAST: %d console/page error(s): %s" % (len(cc_errs), short_err(cc_errs[0])))
            detail["contrast"] = {"ok": bool(cc) and not cc_bad_keys and not cc_errs, "checks": cc_checks,
                                  "hosts": cc_hosts, "errors": [short_err(e) for e in cc_errs]}

            # 6q. 28 정규식 정리소 (regex-studio) — the email preset finds two
            #     addresses and highlights them; capture groups fill the table
            #     and $2:$1 the replace preview; without g only the first match;
            #     named groups name the columns; an invalid pattern reports a
            #     syntax error; a nested-repetition pattern warns on short input
            #     and is blocked over 4,000 chars; a preset fills pattern, flags
            #     and sample; copy works; nothing is stored; no foreign host.
            rx = {}
            rx_errs = []
            rx_reqs = []
            rx_en = {}
            try:
                ctx = browser.new_context(viewport={"width": 320, "height": 640}, locale=KO_LOCALE)
                ctx.add_init_script("try { localStorage.clear(); } catch (e) {}")
                ctx.add_init_script("try { Object.defineProperty(navigator, 'clipboard', { value: { writeText: function (t) { window.__copied = t; return Promise.resolve(); } }, configurable: true }); } catch (e) {}")
                page = ctx.new_page()
                page.on("console", lambda m: rx_errs.append(m.text) if m.type == "error" else None)
                page.on("pageerror", lambda e: rx_errs.append(str(e)))
                page.on("request", lambda r: rx_reqs.append(r.url))
                page.goto(base + RX_PATH, wait_until="load", timeout=30000)
                page.wait_for_timeout(350)
                rx["first"] = page.evaluate(JS_RX_READ)
                page.locator("#pattern").fill("(\\d+)-(\\d+)")
                page.locator("#testText").fill("12-34 and 56-789")
                page.locator("#replaceIn").fill("$2:$1")
                page.wait_for_timeout(260)
                rx["groups"] = page.evaluate(JS_RX_READ)
                page.locator("#flagG").uncheck()
                page.wait_for_timeout(220)
                rx["nog"] = page.evaluate(JS_RX_READ)
                page.locator("#flagG").check()
                page.locator("#pattern").fill("(?<y>\\d{4})-(?<m>\\d{2})")
                page.locator("#testText").fill("2027-01 and 2026-12")
                page.locator("#replaceIn").fill("$<y>/$<m>")
                page.wait_for_timeout(260)
                rx["named"] = page.evaluate(JS_RX_READ)
                page.locator("#pattern").fill("(")
                page.wait_for_timeout(260)
                rx["invalid"] = page.evaluate(JS_RX_READ)
                page.locator("#pattern").fill(RX_RISKY)
                page.locator("#testText").fill("a" * 5000)
                page.locator("#replaceIn").fill("")
                page.wait_for_timeout(320)
                rx["blocked"] = page.evaluate(JS_RX_READ)
                page.locator("#testText").fill("aaa")
                page.wait_for_timeout(260)
                rx["risky_short"] = page.evaluate(JS_RX_READ)
                page.locator('#presetChips [data-preset="phone"]').click()
                page.wait_for_timeout(260)
                rx["phone"] = page.evaluate(JS_RX_READ)
                page.locator("#replaceIn").fill("$&")
                page.wait_for_timeout(220)
                rx["phone_keep"] = page.evaluate(JS_RX_READ)
                page.locator("#copyReplaceBtn").click()
                page.wait_for_timeout(220)
                rx["copied"] = page.evaluate("() => window.__copied || ''")
                rx["toast"] = page.evaluate("() => { const t = document.getElementById('toast'); return t.hidden ? '' : t.textContent.trim(); }")
                rx["stored"] = page.evaluate("() => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); o[k] = localStorage.getItem(k) || ''; } return o; }")
                rx["scroll"] = page.evaluate(JS_SCROLL)
                page.close()
                ctx.close()
            except Exception as e:
                failures.append("REGEXSTUDIO: could not observe (%s)" % short_err(str(e)))
            try:
                ctx = browser.new_context(viewport={"width": 390, "height": 844}, locale="en-US")
                page = ctx.new_page()
                page.goto(base + RX_PATH + "?lang=en", wait_until="load", timeout=30000)
                page.wait_for_timeout(350)
                rx_en = page.evaluate(JS_RX_READ)
                page.close()
                ctx.close()
            except Exception as e:
                failures.append("REGEXSTUDIO EN: could not observe (%s)" % short_err(str(e)))
            from urllib.parse import urlparse as _rx_urlparse
            r_ = lambda k: rx.get(k) or {}
            rx_host = _rx_urlparse(base).hostname
            rx_google = re.compile(r"(^|\.)(google|googleapis|gstatic|googlesyndication|googletagmanager|google-analytics|doubleclick|googleadservices|googleusercontent|adtrafficquality|withgoogle)\.[a-z.]+$|\.google$")
            rx_hosts = sorted(set(_rx_urlparse(u).hostname or "" for u in rx_reqs if u.startswith("http")))
            rx_foreign = [h for h in rx_hosts if h != rx_host and not rx_google.search(h)]
            rx_app = lambda k: (r_(k).get("app") or {})
            rx_en_app = (rx_en.get("app") or {})
            rx_en_explain = " | ".join(" ".join(x) for x in (rx_en.get("explainFirst") or []))
            rx_checks = {
                "first": r_("first").get("pattern") == RX_EMAIL_PATTERN and rx_app("first").get("count") == 2 and r_("first").get("marks") == ["hello@monomint.kr", "support@example.com"] and r_("first").get("kind") == "ok" and "매치 2개" in (r_("first").get("status") or "") and r_("first").get("copyOff") is False and r_("first").get("explainCount", 0) >= 4,
                "first_table": r_("first").get("heads") == ["#", "전체"] and r_("first").get("rows") == [["1", "hello@monomint.kr"], ["2", "support@example.com"]],
                "first_replace": bool(r_("first").get("hlText")) and r_("first").get("replaceOut") == r_("first").get("hlText").replace("hello@monomint.kr", "").replace("support@example.com", ""),
                "groups": r_("groups").get("heads") == ["#", "전체", "그룹 1", "그룹 2"] and r_("groups").get("rows") == [["1", "12-34", "12", "34"], ["2", "56-789", "56", "789"]] and r_("groups").get("replaceOut") == "34:12 and 789:56" and r_("groups").get("marks") == ["12-34", "56-789"],
                "nog": r_("nog").get("rows") == [["1", "12-34", "12", "34"]] and r_("nog").get("marks") == ["12-34"] and r_("nog").get("replaceOut") == "34:12 and 56-789",
                "named": r_("named").get("heads") == ["#", "전체", "그룹 1 (y)", "그룹 2 (m)"] and r_("named").get("rows") == [["1", "2027-01", "2027", "01"], ["2", "2026-12", "2026", "12"]] and r_("named").get("replaceOut") == "2027/01 and 2026/12",
                "invalid": r_("invalid").get("kind") == "err" and "정규식 오류" in (r_("invalid").get("status") or "") and r_("invalid").get("copyOff") is True and r_("invalid").get("replaceOut") == "" and r_("invalid").get("explainEmpty") is True,
                "blocked": r_("blocked").get("kind") == "warn" and rx_app("blocked").get("blocked") is True and rx_app("blocked").get("count") == 0 and "겹친 반복" in (r_("blocked").get("warn") or "") and r_("blocked").get("marks") == [] and r_("blocked").get("copyOff") is True,
                "risky_short": rx_app("risky_short").get("blocked") is False and rx_app("risky_short").get("count") == 1 and r_("risky_short").get("marks") == ["aaa"] and "겹친 반복" in (r_("risky_short").get("warn") or ""),
                "phone": r_("phone").get("pattern") == RX_PHONE_PATTERN and rx_app("phone").get("count") == 2 and r_("phone").get("marks") == ["010-1234-5678", "01198765432"] and rx_app("phone").get("presetId") == "phone",
                "keep_all": bool(r_("phone").get("hlText")) and r_("phone_keep").get("replaceOut") == r_("phone").get("hlText") and r_("phone_keep").get("copyOff") is False,
                "copy": bool(rx.get("copied")) and rx.get("copied") == r_("phone_keep").get("replaceOut") and bool(rx.get("toast")),
                "no_store": all(k == "monomint.lang" for k in (rx.get("stored") or {})),
                "hosts": bool(rx_reqs) and not rx_foreign,
                "scroll": bool(rx.get("scroll")) and rx["scroll"][0] <= rx["scroll"][1] + 1,
                "en": rx_en_app.get("lang") == "en" and "match(es)" in (rx_en.get("status") or "") and "digit" in rx_en_explain.lower() and rx_en_app.get("count") == 2,
            }
            rx_bad_keys = [k for k, v in rx_checks.items() if not v]
            if rx and rx_bad_keys:
                failures.append("REGEXSTUDIO: flow failed %s (first=%r groups=%r named=%r invalid=%r blocked=%r phone=%r copied=%r stored=%r foreign=%r en=%r)"
                                % (rx_bad_keys, r_("first").get("status"), r_("groups").get("rows"), r_("named").get("rows"),
                                   r_("invalid").get("status"), r_("blocked").get("status"), r_("phone").get("marks"),
                                   rx.get("copied"), rx.get("stored"), rx_foreign, rx_en.get("status")))
            if rx_errs:
                failures.append("REGEXSTUDIO: %d console/page error(s): %s" % (len(rx_errs), short_err(rx_errs[0])))
            detail["regexstudio"] = {"ok": bool(rx) and not rx_bad_keys and not rx_errs, "checks": rx_checks,
                                     "hosts": rx_hosts, "errors": [short_err(e) for e in rx_errs]}

            # 7. English mode (?lang=en): the portal and 05 must really answer in
            #    English — <html lang>, the CTA / the daily-prompt button, and for
            #    05 a preset that builds "## Role" — and the English layout must
            #    hold the same three widths with 0 console errors and 0 horizontal
            #    scroll. Any Hangul left on the visible English page is reported
            #    (a dictionary gap, not a crash).
            en_detail = {"ok": True, "pages": []}
            for width, height in VIEWPORTS:
                ctx = browser.new_context(viewport={"width": width, "height": height}, locale="en-US")
                for path, sel, expect in EN_TARGETS:
                    page = ctx.new_page()
                    seen = []
                    page.on("console", lambda m: seen.append(m.text) if m.type == "error" else None)
                    page.on("pageerror", lambda e: seen.append(str(e)))
                    rec = {"path": path, "width": width, "lang": None, "text": None,
                           "scroll": None, "taps": [], "errors": [], "hangul": None}
                    try:
                        page.goto(base + path, wait_until="load", timeout=30000)
                        page.wait_for_timeout(500)
                        rec["lang"] = page.evaluate("document.documentElement.lang")
                        rec["text"] = page.locator(sel).first.inner_text().strip()
                        rec["scroll"] = page.evaluate(JS_SCROLL)
                        rec["taps"] = page.evaluate(JS_TAPS) if width in MOBILE else []
                        rec["hangul"] = page.evaluate(JS_HANGUL)
                        if path.startswith(PB_PATH) and width == 390:
                            page.locator('[data-preset="mail"]').click()
                            page.wait_for_timeout(200)
                            rec["preview"] = page.locator("#preview").inner_text().strip()[:40]
                            rec["count"] = page.locator("#qualityCount").inner_text().strip()
                            rec["warn"] = page.locator("#qualityWarn").inner_text().strip()
                            if not rec["preview"].startswith("## Role"):
                                failures.append("EN PROMPTBUILDER: preview starts %r, not '## Role'"
                                                % rec.get("preview"))
                                en_detail["ok"] = False
                            if (rec.get("count") or "") not in ("Draft", "Ready to copy"):
                                failures.append("EN PROMPTBUILDER: quality count %r is not English"
                                                % (rec.get("count")))
                                en_detail["ok"] = False
                        if path.startswith(SEV_PATH + "?") and width == 390:
                            page.locator('[data-preset="y5"]').click()
                            page.locator("#calcBtn").click()
                            page.wait_for_timeout(250)
                            rec["sev"] = page.evaluate(JS_SEV_RESULT)
                            if (rec["sev"].get("stats") or [None])[0] != "\u20a918,760,273":
                                failures.append("EN SEVERANCE: gross reads %r, expected '\u20a918,760,273'"
                                                % ((rec["sev"].get("stats") or [None])[0]))
                                en_detail["ok"] = False
                        if path.startswith(EM_PATH) and width == 390:
                            page.evaluate("() => { const d = document.getElementById('advSettings'); if (d) d.open = true; }")
                            page.wait_for_timeout(120)
                            page.locator('#presetChips [data-preset="1"]').click()
                            page.wait_for_timeout(150)
                            page.locator("#makeBtn").click()
                            page.wait_for_timeout(250)
                            rec["em_meta"] = page.locator("#sheetMeta").inner_text().strip()
                            rec["em_msg"] = page.locator("#makeMsg").inner_text().strip()
                            if "questions" not in (rec.get("em_meta") or ""):
                                failures.append("EN EXAMMAKER: sheet meta %r is not English"
                                                % (rec.get("em_meta")))
                                en_detail["ok"] = False
                            if "questions" not in (rec.get("em_msg") or ""):
                                failures.append("EN EXAMMAKER: make message %r is not English"
                                                % (rec.get("em_msg")))
                                en_detail["ok"] = False
                    except Exception as e:
                        failures.append("EN %s %dpx: could not observe (%s)" % (path or "/", width, short_err(str(e))))
                        en_detail["ok"] = False
                        page.close()
                        continue
                    errs = [short_err(x) for x in seen]
                    rec["errors"] = errs
                    if errs:
                        failures.append("EN %s %dpx: %d console/page error(s): %s" % (path or "/", width, len(errs), errs[0]))
                        en_detail["ok"] = False
                    if rec["lang"] != "en":
                        failures.append("EN %s %dpx: <html lang>=%r" % (path or "/", width, rec["lang"]))
                        en_detail["ok"] = False
                    if rec["text"] != expect:
                        failures.append("EN %s %dpx: %s reads %r, expected %r"
                                        % (path or "/", width, sel, rec["text"], expect))
                        en_detail["ok"] = False
                    if rec["scroll"][0] > rec["scroll"][1] + 1:
                        failures.append("EN %s %dpx: horizontal scroll %dpx wide in %dpx viewport"
                                        % (path or "/", width, rec["scroll"][0], rec["scroll"][1]))
                        en_detail["ok"] = False
                    if rec["taps"]:
                        desc = ", ".join("%s %sx%s" % (t["el"], t["w"], t["h"]) for t in rec["taps"][:3])
                        warnings.append("EN tap<44 %s %dpx: %d element(s) - %s" % (path or "/", width, len(rec["taps"]), desc))
                    if rec["hangul"] and rec["hangul"]["left"]:
                        warnings.append("EN %s %dpx: %d Hangul character(s) left on screen - %r"
                                        % (path or "/", width, rec["hangul"]["left"], rec["hangul"]["snippet"]))
                    en_detail["pages"].append(rec)
                    page.close()
                ctx.close()
            detail["en"] = en_detail

            # 4f. Portal cards — equal columns, nothing clipped, no wrapped bar
            #     (v1.0.1: the shared portal.css used to split the desktop row
            #     1.15fr 1.15fr .78fr, which squeezed the third card and cut its
            #     bottom-bar pills — the game site's 04 card showed it first).
            card_detail = {"ok": True, "views": []}
            for width, height in ((320, 640), (390, 844), (600, 900), (720, 900),
                                  (900, 900), (1024, 900), (1280, 900)):
                ctx = browser.new_context(viewport={"width": width, "height": height}, locale=KO_LOCALE)
                page = ctx.new_page()
                rec = {"width": width}
                try:
                    page.goto(base, wait_until="load", timeout=30000)
                    page.wait_for_timeout(300)
                    rec.update(page.evaluate(JS_CARDS))
                except Exception as e:
                    failures.append("CARDS %dpx: could not observe (%s)" % (width, short_err(str(e))))
                    card_detail["ok"] = False
                    page.close()
                    ctx.close()
                    continue
                if rec.get("count", 0) < 13:
                    failures.append("CARDS %dpx: found %s cards, expected 13" % (width, rec.get("count")))
                    card_detail["ok"] = False
                if not rec.get("equal"):
                    failures.append("CARDS %dpx: card widths in one row differ by %spx %s"
                                    % (width, rec.get("row_delta"), rec.get("widths")))
                    card_detail["ok"] = False
                if rec.get("overflow"):
                    o = rec["overflow"][0]
                    failures.append("CARDS %dpx: %d element(s) cross the card edge - %s \"%s\" right %s > %s"
                                    % (width, len(rec["overflow"]), o["el"], o["text"], o["right"], o["card_right"]))
                    card_detail["ok"] = False
                if rec.get("clipped"):
                    o = rec["clipped"][0]
                    failures.append("CARDS %dpx: %d pill label(s) wider than the pill - %s \"%s\" %s>%s"
                                    % (width, len(rec["clipped"]), o["el"], o["text"], o["sw"], o["cw"]))
                    card_detail["ok"] = False
                shape = rec.get("shape") or []
                bad_tags = [x for x in shape if x.get("tags") != 3]
                if bad_tags:
                    failures.append("CARDS %dpx: card %d has %d chips, expected 3"
                                    % (width, bad_tags[0]["card"], bad_tags[0]["tags"]))
                    card_detail["ok"] = False
                bad_lines = [x for x in shape if x.get("lines") != 3 or x.get("cut", 0) > 0]
                if bad_lines:
                    failures.append("CARDS %dpx: card %d description is %d lines (cut %d), expected 3"
                                    % (width, bad_lines[0]["card"], bad_lines[0]["lines"], bad_lines[0]["cut"]))
                    card_detail["ok"] = False
                if shape and not all(x.get("art") for x in shape):
                    failures.append("CARDS %dpx: %d card(s) have no preview strip"
                                    % (width, len([x for x in shape if not x.get("art")])))
                    card_detail["ok"] = False
                hs = [x.get("h") for x in shape]
                if hs and max(hs) - min(hs) > 1:
                    failures.append("CARDS %dpx: card heights differ by %dpx %s"
                                    % (width, max(hs) - min(hs), hs))
                    card_detail["ok"] = False
                if rec.get("wrapped"):
                    failures.append("CARDS %dpx: bottom-bar pills fell on two rows in card(s) %s"
                                    % (width, [w["card"] for w in rec["wrapped"]]))
                    card_detail["ok"] = False
                card_detail["views"].append(rec)
                page.close()
                ctx.close()
            detail["cards"] = card_detail
        finally:
            browser.close()
            pw.stop()
    finally:
        if srv is not None:
            srv.shutdown()
            srv.server_close()

    result = "PASS" if not failures else "FAIL"
    return {
        "mode": mode,
        "base": base,
        "duration_s": round(time.time() - started, 1),
        "rows": rows,
        "portal": detail.get("portal", {}),
        "calc": detail["calc"],
        "promptbuilder": detail.get("promptbuilder", {}),
        "exammaker": detail.get("exammaker", {}),
        "severance": detail.get("severance", {}),
        "leakquiz": detail.get("leakquiz", {}),
        "before": detail.get("before", {}),
        "cardvideo": detail.get("cardvideo", {}),
        "postcheck": detail.get("postcheck", {}),
        "mindtests": detail.get("mindtests", {}),
        "yearend": detail.get("yearend", {}),
        "contrast": detail.get("contrast", {}),
        "regexstudio": detail.get("regexstudio", {}),
        "en": detail.get("en", {}),
        "cards": detail.get("cards", {}),
        "http": detail["http"],
        "pages": detail["pages"],
        "result": result,
        "fails": failures,
        "warnings": warnings,
    }


def print_table(rep):
    lines = []
    header = "%-38s %-8s %-7s %-6s %-6s %-6s %-8s %s" % ("PAGE", "390", "320", "1280", "errors", "scroll", "taps<44", "pill")
    lines.append(header)
    for r in rep["rows"]:
        lines.append("%-38s %-8s %-7s %-6s %-6s %-6s %-8s %s" % (
            r["page"], r["views"].get("390", "-"), r["views"].get("320", "-"), r["views"].get("1280", "-"),
            r["errors"], r["scroll"], r["taps"], r["pill"]))
    po = rep.get("portal", {})
    lines.append("PORTAL cards         %s" % ("ok" if po.get("ok") else "FAIL"))
    c = rep["calc"]
    if c.get("got"):
        lines.append("CALC 2026/2027       %s / %s  %s" % (c["got"].get("2026"), c["got"].get("2027"), "ok" if c.get("ok") else "FAIL"))
    else:
        lines.append("CALC 2026/2027       - / -  FAIL")
    pb = rep.get("promptbuilder", {})
    lines.append("PROMPTBUILDER preset %s" % ("ok" if pb.get("ok") else "FAIL"))
    em = rep.get("exammaker", {})
    lines.append("EXAMMAKER paper      %s" % ("ok" if em.get("ok") else "FAIL"))
    sv = rep.get("severance", {})
    lines.append("SEVERANCE 10         %s" % ("ok" if sv.get("ok") else "FAIL"))
    lq = rep.get("leakquiz", {})
    lines.append("LEAKQUIZ 11          %s" % ("ok" if lq.get("ok") else "FAIL"))
    bq = rep.get("before", {})
    lines.append("BEFORE 12            %s" % ("ok" if bq.get("ok") else "FAIL"))
    cvr = rep.get("cardvideo", {})
    lines.append("CARDVIDEO 13         %s" % ("ok" if cvr.get("ok") else "FAIL"))
    ppr = rep.get("postcheck", {})
    lines.append("POSTCHECK 20         %s" % ("ok" if ppr.get("ok") else "FAIL"))
    mtr = rep.get("mindtests", {})
    lines.append("MINDTESTS 21         %s" % ("ok" if mtr.get("ok") else "FAIL"))
    ydr = rep.get("yearend", {})
    lines.append("YEAREND 22           %s" % ("ok" if ydr.get("ok") else "FAIL"))
    ccr = rep.get("contrast", {})
    lines.append("CONTRAST 27          %s" % ("ok" if ccr.get("ok") else "FAIL"))
    rxr = rep.get("regexstudio", {})
    lines.append("REGEXSTUDIO 28       %s" % ("ok" if rxr.get("ok") else "FAIL"))
    en = rep.get("en", {})
    if en.get("pages"):
        bad = [p for p in en["pages"] if p["lang"] != "en" or p["text"] is None
               or p["errors"] or (p["scroll"] and p["scroll"][0] > p["scroll"][1] + 1)]
        lines.append("EN ?lang=en          %s (%d views)" % ("ok" if not bad else "FAIL", len(en["pages"])))
    cd = rep.get("cards", {})
    if cd.get("views"):
        delta = max((v.get("row_delta") or 0) for v in cd["views"])
        lines.append("CARDS portal equal   %s (%d widths, max Δ%s px)"
                     % ("ok" if cd.get("ok") else "FAIL", len(cd["views"]), delta))
    lines.append("RESULT               %s" % rep["result"])
    if rep["fails"]:
        lines.append("")
        for f in rep["fails"]:
            lines.append("FAIL  " + f)
    if rep["warnings"]:
        lines.append("")
        for w in rep["warnings"]:
            lines.append("WARN  " + w)
    lines.append("(%s, %.1fs)" % (rep["base"], rep["duration_s"]))
    return "\n".join(lines)


def main(argv=None):
    ap = argparse.ArgumentParser(description="One reusable verification run for the MonoMint Tools pages.")
    ap.add_argument("--live", action="store_true", help="check the published GitHub Pages site instead of a local server")
    ap.add_argument("--json", action="store_true", help="print a machine-readable summary instead of the table")
    args = ap.parse_args(argv)

    prepare_env()
    try:
        rep = run(live=args.live)
    except ObservationError as e:
        print("QA could not observe: %s" % e, file=sys.stderr)
        return 2
    except Exception as e:  # noqa: BLE001 - any hard failure is an observation failure
        print("QA could not observe: %s" % short_err(str(e)), file=sys.stderr)
        return 2

    if args.json:
        print(json.dumps(rep, ensure_ascii=False, indent=2))
    else:
        print(print_table(rep))
    return 0 if rep["result"] == "PASS" else 1


if __name__ == "__main__":
    sys.exit(main())
