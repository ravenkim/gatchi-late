/**
 * 2D 지도 바탕 타일 — Esri World Dark Gray Base(키 없음). 서울은 16단계까지 있어 그 위로는 늘려 쓴다.
 * CARTO basemaps는 2026-12 기준 키를 요구해("API KEY REQUIRED" 그림) 바꿨다. 테마와 상관없이 어두운 지도 하나만 쓴다(2026-12-18 밤 요청).
 * 쓰는 곳: 일반 사용자 상권·행사장 2D 지도(tonight/Flow.tsx), 공고 상세 위치 약도(BizNotice.tsx, 2026-12-19).
 * Z = 소수 줌, (cmx, cmy) = 가운데의 메르카토르 좌표(0~1). 화면 w×h를 덮는 타일만 돌려준다. 출처: docs/data-sources.md
 */
export const TILE_MAX_Z = 16;
export function useBaseTiles(Z: number, cmx: number, cmy: number, w: number, h: number) {
  const tz = Math.max(0, Math.min(TILE_MAX_Z, Math.round(Z)));
  const size = 256 * 2 ** (Z - tz);
  const n = 2 ** tz;
  const fx = cmx * n, fy = cmy * n;
  const out: { key: string; url: string; x: number; y: number; size: number }[] = [];
  for (let ty = Math.floor(fy - h / 2 / size); ty <= Math.floor(fy + h / 2 / size); ty++) {
    if (ty < 0 || ty >= n) continue;
    for (let tx = Math.floor(fx - w / 2 / size); tx <= Math.floor(fx + w / 2 / size); tx++) {
      const wx = ((tx % n) + n) % n;
      out.push({ key: `${tz}/${tx}/${ty}`, url: `https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/${tz}/${ty}/${wx}`, x: w / 2 + (tx - fx) * size, y: h / 2 + (ty - fy) * size, size });
    }
  }
  return out;
}

/** k(px/m)에 맞는 소수 줌과 가운데의 메르카토르 좌표(0~1) */
export function tileView(center: { lat: number; lon: number }, k: number) {
  const r = (center.lat * Math.PI) / 180;
  return {
    Z: Math.log2(156_543.034 * Math.cos(r) * k),
    cmx: (center.lon + 180) / 360,
    cmy: (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2,
  };
}
