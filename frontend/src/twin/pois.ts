// 지역 3D 표지판 — 일반 사용자 '오늘 밤' 지역 3D와 서울시 관제 지역 3D가 같이 쓴다.
import type { CityEvent } from "../lib/events";
import { nearbyEvents, nearbySpots, type LatLon } from "../lib/nearby";
import { openTonightNear, untilLabel } from "../lib/tonightDemo";
import { clock, leftLabel, LINE_COLOR, type RouteResult, type StationNow } from "../lib/transit";
import type { POI } from "./scene";

/** 지역 3D 표지판 — 근처 역(막차를 켰을 때, 집 방향 시각) · 오늘 행사 · 야경 · 오늘 밤 여는 가게·팝업(예시) */
export function spotPOIs(spot: LatLon, events: CityEvent[], st: StationNow[], route: RouteResult | null, venue?: CityEvent | null): POI[] {
  const out: POI[] = [];
  // 행사로 들어왔으면 그 행사장을 맨 먼저, 크게
  if (venue && typeof venue.lat === "number")
    out.push({ id: `ev-${venue.id}`, kind: "event", lat: venue.lat, lon: venue.lon!, title: venue.title.replace(/^\[[^\]]*\]\s*/, ""), tag: "행사장", lines: [venue.place], big: true });
  const names = new Set<string>();
  for (const s of st) {
    if (names.has(s.st.name) || names.size >= 4) continue; // 가까운 역 4곳까지 — 좁은 화면에서 표지판이 겹치지 않게
    names.add(s.st.name);
    out.push({ id: `st-${s.st.id}`, kind: "subway", lat: s.st.lat, lon: s.st.lon, title: `${s.st.name}역`, tag: s.st.line, color: LINE_COLOR[s.st.line], dist: s.m, lines: [stationLabel(s, route)] });
  }
  for (const { item: e, m } of nearbyEvents(events, spot, 1200).filter((x) => x.item.id !== venue?.id).slice(0, venue ? 2 : 3))
    out.push({ id: `ev-${e.id}`, kind: "event", lat: e.lat!, lon: e.lon!, title: e.title.replace(/^\[[^\]]*\]\s*/, ""), tag: e.festival ? "축제" : e.cat.split(/[-/]/)[0], dist: m, lines: [e.place] });
  for (const { item: n, m } of nearbySpots(spot, 1500).slice(0, 2))
    out.push({ id: `nv-${n.id}`, kind: "night", lat: n.lat, lon: n.lon, title: n.name, tag: "야경", dist: m, lines: [n.hours.slice(0, 18)] });
  // 오늘 밤 여는 가게·팝업 (성수역 근처 예시) — 가까운 가게 2곳, 팝업 1곳까지 (표지판이 겹치지 않게)
  const open = openTonightNear(spot, 900);
  for (const { item: o, m } of [...open.filter((x) => x.item.kind === "shop").slice(0, 2), ...open.filter((x) => x.item.kind === "popup").slice(0, 1)])
    out.push({ id: `ot-${o.id}`, kind: o.kind, lat: o.lat, lon: o.lon, title: o.name, tag: o.kind === "shop" ? "오늘 연장" : "팝업", dist: m, lines: [`${untilLabel(o.until)}까지 · ${o.host ?? o.what} (예시)`] });
  return out;
}
/** 역 이름표 한 줄 — 집이 있으면 집 방향 막차 */
export function stationLabel(s: StationNow, route: RouteResult | null) {
  const r = route?.routes.find((x) => x.from.st.name === s.st.name);
  if (r) return r.train.left >= 0 ? `집 ${r.train.est ? "늦어도 " : ""}${clock(r.train.t)}${r.via ? ` · ${r.via.name} 환승` : ""}` : "집 가는 막차 끝";
  return s.latest ? `막차 ${clock(s.latest.t)}${s.latest.left <= 120 ? ` · ${leftLabel(s.latest.left)} 남음` : ` ${s.latest.dest}행`}` : "오늘 막차 끝";
}
