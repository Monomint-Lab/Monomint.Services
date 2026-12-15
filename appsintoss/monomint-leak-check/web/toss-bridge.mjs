// 토스 앱 안에서만 공식 SDK 기능을 씁니다. 일반 브라우저에서는 window.MMToss.inToss가 false라
// 원본 동작(이미지 내려받기·OS 공유/클립보드)을 그대로 씁니다.
// 근거: File.saveBase64, Share.createLink, Share.sendMessage (앱인토스 공식 문서, 2026-12-16 확인)
import { File, Share } from '@apps-in-toss/web-framework';

const APP_PATH = 'intoss://monomint-leak-check';

window.MMToss = {
  inToss: typeof window !== 'undefined' && window.ReactNativeWebView != null,
  // dataUrl: canvas.toDataURL('image/png')
  saveImage(dataUrl, fileName) {
    const data = String(dataUrl).split(',')[1] || '';
    return File.saveBase64({ data, fileName, mimeType: 'image/png' });
  },
  async shareLink(message) {
    const link = await Share.createLink({ path: APP_PATH });
    await Share.sendMessage({ message: message + '\n' + link });
  },
};
