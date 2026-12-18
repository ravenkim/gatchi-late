// 관제 '지역 추가'에서 고를 수 있는 곳 — 앱에 이미 있는 데이터만 쓴다.
//  - 행정구 25곳 · 행정동 268곳: 서울시 상권분석서비스 저녁 외식 상권 480곳의 구·동 (동 가운데 = 그 동 상권들의 외식 점포 수 가중 평균)
//  - 핫플 121곳: 서울 실시간 도시데이터 장소 (실시간 혼잡도 함께)
//  - 상권 480곳: 같은 상권 영역 가운데
// 구는 900m 상자에 다 들어오지 않으므로 고르면 그 구의 동·상권으로 좁혀 보여 준다.
import { spots } from "../lib/area";
import { findIn, hotspots, normalize, search } from "../lib/search";
import type { LatLon } from "../lib/nearby";

export type Place = {
  /** 주소의 area 값 — 핫플 POI###, 동 D+대표 상권 코드, 상권 S+상권 코드. 구는 null(좁히기만) */
  code: string | null;
  name: string;
  /** 검색에 같이 쓰는 분류 — 동·상권은 구 이름이라 "마포구"로 치면 그 구의 동·상권이 나온다 */
  cat: string;
  sub: string;
  kind: "gu" | "dong" | "hot" | "spot";
  center: LatLon;
};

const r6 = (v: number) => +v.toFixed(6);
const KIND_ORDER: Record<Place["kind"], number> = { gu: 0, dong: 1, hot: 2, spot: 3 };

function build(): Place[] {
  const byDong = new Map<string, typeof spots>();
  for (const s of spots) {
    const k = `${s.gu} ${s.dong}`;
    byDong.set(k, [...(byDong.get(k) ?? []), s]);
  }
  const dongs: Place[] = [...byDong.entries()].map(([k, ss]) => {
    const w = ss.reduce((n, s) => n + Math.max(1, s.stores), 0);
    const lat = ss.reduce((n, s) => n + s.lat * Math.max(1, s.stores), 0) / w;
    const lon = ss.reduce((n, s) => n + s.lon * Math.max(1, s.stores), 0) / w;
    const top = [...ss].sort((a, b) => b.stores - a.stores || a.cd.localeCompare(b.cd))[0];
    const closed = ss.filter((s) => s.closed).length;
    return { code: `D${top.cd}`, name: ss[0].dong, cat: ss[0].gu, sub: `${k.split(" ")[0]} · 상권 ${ss.length}곳${closed ? ` · 유동인구 대비 매출이 적은 상권 ${closed}곳` : ""}`, kind: "dong", center: { lat: r6(lat), lon: r6(lon) } };
  });
  const gus = new Map<string, { n: number; lat: number; lon: number }>();
  for (const d of dongs) {
    const g = gus.get(d.cat) ?? { n: 0, lat: 0, lon: 0 };
    gus.set(d.cat, { n: g.n + 1, lat: g.lat + d.center.lat, lon: g.lon + d.center.lon });
  }
  const guList: Place[] = [...gus.entries()].map(([gu, g]) => ({ code: null, name: gu, cat: "행정구", sub: `동 ${g.n}곳 보기`, kind: "gu", center: { lat: r6(g.lat / g.n), lon: r6(g.lon / g.n) } }));
  const hot: Place[] = hotspots
    .filter((h) => typeof h.lat === "number" && typeof h.lon === "number")
    .map((h) => ({ code: h.code, name: h.name, cat: h.cat, sub: `핫플 · ${h.cat} · 실시간 혼잡`, kind: "hot", center: { lat: h.lat!, lon: h.lon! } }));
  const sp: Place[] = spots.map((s) => ({ code: `S${s.cd}`, name: s.name, cat: s.gu, sub: `${s.gu} ${s.dong} · ${s.type}${s.closed ? " · 유동인구 대비 매출이 적은 상권" : ""}`, kind: "spot", center: { lat: s.lat, lon: s.lon } }));
  return [...guList, ...dongs, ...hot, ...sp];
}

let all: Place[] | null = null;
export const places = () => (all ??= build());
export const placeByCode = (code: string) => places().find((p) => p.code === code);

/** 자동완성 — 이름(초성·치다 만 글자 포함)·구 이름으로 찾는다. 이름 앞머리 → 이름 가운데 → 구 이름으로만 맞은 것, 같은 묶음 안은 구 → 동 → 핫플 → 상권. 빈 검색어면 구 목록 */
export function searchPlaces(q: string, limit = 30): Place[] {
  const list = places();
  const nq = normalize(q);
  if (!nq) return list.filter((p) => p.kind === "gu").sort((a, b) => a.name.localeCompare(b.name, "ko"));
  const band = (p: Place) => {
    const at = findIn(normalize(p.name), nq);
    return at === 0 ? 0 : at > 0 ? 1 : 2;
  };
  return search(q, list)
    .map((p, i) => ({ p, i, b: band(p) }))
    .sort((a, b) => a.b - b.b || KIND_ORDER[a.p.kind] - KIND_ORDER[b.p.kind] || a.i - b.i)
    .slice(0, limit)
    .map((x) => x.p);
}
