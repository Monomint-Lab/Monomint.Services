/* 사진 용량 줄이기 — 목표 KB 맞추기 (순수 계산 로직, 서버·네트워크 없음)
 * 브라우저: <script src="shrink.js"> 후 window.PhotoShrink 사용
 * Node:     require('./shrink.js')
 *
 * encode(scale, quality) 는 Promise<{bytes, blob, w, h}> 를 돌려주는 함수입니다.
 * 호출하는 쪽(index.html)이 캔버스에 그려 JPG로 인코딩한 결과를 넘깁니다.
 */
(function (root) {
  'use strict';

  var Q_MIN = 0.05;   // 이보다 낮은 화질은 알아볼 수 없어 쓰지 않습니다
  var Q_MAX = 0.92;   // 처음 시도하는 최고 화질
  var Q_STEPS = 7;    // 화질 이분 탐색 횟수 (정밀도 약 0.3% 안쪽)
  var SCALE_STEP = 0.8;
  var MIN_SIDE = 64;  // 가장 짧은 변이 이보다 작아지면 더 줄이지 않습니다

  // 1 KB = 1,024 바이트 기준
  function kbToBytes(kb) { return Math.round(kb * 1024); }

  // 목표 바이트 이하로 맞추기. 화질을 먼저 낮추고, 그래도 안 되면 크기를 줄입니다.
  // 반환: {ok, bytes, blob, w, h, scale, quality, targetBytes}
  //   ok=false 이면 목표를 못 맞춘 것이며, 가장 작게 만든 결과를 함께 돌려줍니다.
  async function fitToTarget(width, height, targetBytes, encode) {
    var scale = 1;
    var smallest = null;

    while (true) {
      var lowest = await encode(scale, Q_MIN);
      lowest.scale = scale; lowest.quality = Q_MIN;
      smallest = lowest;

      if (lowest.bytes <= targetBytes) {
        // 이 크기에서는 맞는 화질이 있음 → 가장 높은 화질을 이분 탐색
        var best = lowest;
        var top = await encode(scale, Q_MAX);
        if (top.bytes <= targetBytes) {
          best = top; best.scale = scale; best.quality = Q_MAX;
        } else {
          var lo = Q_MIN, hi = Q_MAX;
          for (var i = 0; i < Q_STEPS; i++) {
            var mid = (lo + hi) / 2;
            var m = await encode(scale, mid);
            if (m.bytes <= targetBytes) {
              lo = mid; best = m; best.scale = scale; best.quality = mid;
            } else {
              hi = mid;
            }
          }
        }
        return finish(best, true, targetBytes, width, height);
      }

      // 최저 화질로도 큼 → 크기를 줄여 다시 시도
      if (Math.min(width, height) * scale * SCALE_STEP < MIN_SIDE) break;
      scale *= SCALE_STEP;
    }
    return finish(smallest, false, targetBytes, width, height);
  }

  function finish(r, ok, targetBytes, width, height) {
    return {
      ok: ok,
      bytes: r.bytes,
      blob: r.blob,
      w: r.w,
      h: r.h,
      scale: r.scale,
      quality: r.quality,
      targetBytes: targetBytes,
      originalW: width,
      originalH: height
    };
  }

  var api = { kbToBytes: kbToBytes, fitToTarget: fitToTarget, Q_MIN: Q_MIN, Q_MAX: Q_MAX, MIN_SIDE: MIN_SIDE };
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.PhotoShrink = api;
})(typeof window !== 'undefined' ? window : globalThis);
