// semver 대체(이 묶음 전용). 공식 SDK(@apps-in-toss/web-framework)가 쓰는 두 함수만 같은 뜻으로 제공합니다.
// semver 패키지는 CommonJS라 번들러 없이 브라우저에서 불러올 수 없어서, 새 라이브러리를 넣지 않고 직접 씁니다.
// 쓰는 곳: isMinVersionSupported → gte(coerce(currentVersion) ?? currentVersion, minVersion)
function parts(v) {
  const m = String(v == null ? '' : v).match(/(\d+)(?:\.(\d+))?(?:\.(\d+))?/);
  return m ? [Number(m[1]), Number(m[2] || 0), Number(m[3] || 0)] : null;
}
export function coerce(v) {
  const p = parts(v);
  return p ? p.join('.') : null;
}
export function gte(a, b) {
  const A = parts(a), B = parts(b);
  if (!A || !B) return false;
  for (let i = 0; i < 3; i++) if (A[i] !== B[i]) return A[i] > B[i];
  return true;
}
