import { defineConfig } from "@apps-in-toss/web-framework/config";

// 출처: https://developers-apps-in-toss.toss.im/ai-vibe-coding/tutorials/webview.md
//       https://developers-apps-in-toss.toss.im/documentation/integration/props.md
// appName은 앱인토스 콘솔에 등록한 이름과 같아야 업로드할 수 있어요.
export default defineConfig({
  appName: "monomint-leak-check",
  webView: {},
  // 결과 문구 복사(navigator.clipboard.writeText)에 쓰는 권한만 선언합니다.
  permissions: [{ name: "clipboard", access: "write" }],
  webBundleDir: "dist",
});
