// 기업 — 공고 상세 (#/biz?notice=<공고 id>). 공고 카드의 [상세 보기]로 들어온다. 정의: docs/screens.md §6.2
// 위치 약도 + 부스(빈 점포) 상세 + 공고 조건, 옆에 입찰 카드.
// 약도: 바탕은 Esri 회색 지도 타일을 흑백으로(src/lib/baseTiles.ts, 2026-12-19). 삼청동(demo.alley.streets)과 3D 지도가 있는 지역(src/data/areas/*.json · 관제에서 추가한 곳)은 큰길 이름을 얹고, 실제 도로(OSM)는 타일을 못 받을 때의 밑그림. 그 밖은 거리 동그라미를 얹는다. 가장 가까운 역은 실제 좌표(서울교통공사).
// 빈 점포의 정확한 위치와 시설 정보(전면 폭 · 전기 · 수도 …)는 예시다 — 실제 공고에는 자치구·상인회가 조사한 값이 들어간다.
import { ArrowLeft, Box, CalendarRange, ExternalLink, MapPinned, TrainFront } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { naverUrl, Page } from "@/app/bits";
import landmarks from "../data/landmarks.json";
import { areaOf, spotByCd } from "../lib/area";
import { alleyCenter, distLabel, meters, walkMin, type LatLon } from "../lib/nearby";
import { closeText, periodText, wonText, type Notice, type Spot } from "../lib/notices";
import { stations } from "../lib/transit";
import { tileView, useBaseTiles } from "../lib/baseTiles";
import { demo } from "../store";
import { href } from "../sync";
import { areas3d, loadArea3D } from "../twin/areas";
import { useCustomAreas } from "../twin/customAreas";

const W = 640, H = 400;
/** 바탕 지도 위 글자 — 테두리를 둘러 길·건물 위에서도 읽히게 */
const HALO = { paintOrder: "stroke", stroke: "var(--muted)", strokeWidth: 4, strokeLinejoin: "round" } as const;
const M_LAT = 111_320;
const mLon = (lat: number) => 111_320 * Math.cos((lat * Math.PI) / 180);

/** 공고 지역의 가운데 좌표 — 삼청동 · 핫플 · 상권(S/D + 상권 코드) · 관제에서 추가한 지역 */
function useCenter(n: Notice): LatLon | null {
  const custom = useCustomAreas();
  if (n.area === "samcheong") return alleyCenter;
  const hot = areaOf(n.area);
  if (hot) return hot.center;
  const row = spotByCd.get(n.area.slice(1));
  if (row) return { lat: row.lat, lon: row.lon };
  const c = custom.find((a) => a.code === n.area);
  return c ? { lat: (c.bbox.north + c.bbox.south) / 2, lon: (c.bbox.west + c.bbox.east) / 2 } : null;
}

type Geo = { streets: { name?: string; major?: boolean; pts: number[][] }[]; marks: { name: string; lat: number; lon: number }[] };
const SAMCHEONG_GEO: Geo = { streets: demo.alley.streets, marks: landmarks.items };
/** 약도에 깔 실제 도로 — 삼청동은 바로, 3D 지도가 있는 지역은 그 데이터를 받아서. 없으면 null (방향·거리 약도) */
function useGeo(n: Notice): Geo | null {
  const custom = useCustomAreas();
  const key = n.area === "samcheong" ? null : (areas3d.find((a) => a.code === n.area) ?? custom.find((a) => a.code === n.area))?.key ?? null;
  const [got, setGot] = useState<{ key: string; geo: Geo } | null>(null);
  useEffect(() => {
    if (!key) return;
    let on = true;
    loadArea3D(key)
      .then((d) => on && setGot({ key, geo: { streets: d.streets, marks: d.landmarks.items } }))
      .catch(() => {});
    return () => {
      on = false;
    };
  }, [key]);
  if (n.area === "samcheong") return SAMCHEONG_GEO;
  return got && got.key === key ? got.geo : null;
}
/** 이 공고 지역을 3D로 볼 수 있으면 그 주소의 area 값 */
function use3dArea(n: Notice): string | null {
  const custom = useCustomAreas();
  return areas3d.some((a) => a.code === n.area) || custom.some((a) => a.code === n.area) ? n.area : null;
}

/** 가장 가까운 지하철역 (2~9호선, 실제 좌표) */
function nearestStation(c: LatLon) {
  let best: { name: string; line: string; lat: number; lon: number; m: number } | null = null;
  for (const s of stations) {
    const m = meters(c, s);
    if (!best || m < best.m) best = { name: s.name, line: s.line, lat: s.lat, lon: s.lon, m };
  }
  return best;
}

/** 자리마다 약도 위 좌표 — 삼청동 빈 점포는 삼청로를 따라(예시), 다른 골목은 가운데 둘레(예시) */
function pinsOf(n: Notice, c: LatLon): LatLon[] {
  const A = demo.alley;
  if (n.area === "samcheong") {
    const road = A.streets
      .filter((s) => s.name === "삼청로")
      .flatMap((s) => s.pts)
      .sort((a, b) => b[1] - a[1]);
    if (road.length > 4)
      return n.spots.map((_, i) => {
        const p = road[Math.round(((i + 1) / (n.spots.length + 1)) * (road.length - 1))];
        return { lat: p[1] - 0.00012, lon: p[0] + (i % 2 ? -0.00028 : 0.00028) }; // 큰길에서 한 칸 들어간 골목
      });
  }
  const R = 70; // 가운데에서 70m 둘레
  return n.spots.map((s, i) => {
    if (typeof s.lat === "number" && typeof s.lon === "number") return { lat: s.lat, lon: s.lon };
    const a = (i / Math.max(1, n.spots.length)) * Math.PI * 2 + 0.6;
    return { lat: c.lat + (Math.sin(a) * R) / M_LAT, lon: c.lon + (Math.cos(a) * R) / mLon(c.lat) };
  });
}

/** 부스 시설 정보 — 예시. 주소·층·면적만 공고에서 온다 */
function boothOf(_n: Notice, s: Spot, i: number): [string, string][] {
  return [
    ["층 · 면적", [s.floor ?? "1층", s.size ?? "30㎡"].join(" · ")],
    ["전면 폭", `${[4.5, 3.8, 5.2][i % 3]}m · 통유리`],
    ["천장 높이", "2.7m"],
    ["전기", i % 2 ? "3kW · 단상 220V" : "5kW · 단상 220V"],
    ["수도 · 배수", i % 2 ? "없음 (생수 반입)" : "있음"],
    ["화장실", "건물 공용"],
    ["운영 시간", "18시 ~ 24시 · 주변 가게와 함께"],
    ["반입 · 설치", "첫 밤 전날 14~18시"],
    ["철거", "마지막 밤 다음 날 정오까지"],
    ["간판", "유리면 시트 · 배너 가능, 외벽 타공 불가"],
  ];
}

function Sketch({ n, center }: { n: Notice; center: LatLon }) {
  const geo = useGeo(n);
  const real = !!geo; // 실제 도로가 있는 곳
  const pins = pinsOf(n, center);
  const st = nearestStation(center);
  // 보이는 범위(m) — 자리들이 다 들어오게, 역이 가까우면 역까지
  const mx = mLon(center.lat);
  const cx = pins.reduce((a, p) => a + p.lon, 0) / pins.length, cy = pins.reduce((a, p) => a + p.lat, 0) / pins.length;
  const far = Math.max(...pins.map((p) => Math.hypot((p.lon - cx) * mx, (p.lat - cy) * M_LAT)), 0);
  const stM = st ? Math.hypot((st.lon - cx) * mx, (st.lat - cy) * M_LAT) : Infinity;
  const halfH = Math.max(far + 110, real ? 170 : Math.min(stM * 1.2, 520), 150);
  const k = H / 2 / halfH; // px per m
  const x = (lon: number) => W / 2 + (lon - cx) * mx * k;
  const y = (lat: number) => H / 2 - (lat - cy) * M_LAT * k;
  const path = (pts: number[][]) => pts.map((q, i) => `${i ? "L" : "M"}${x(q[0]).toFixed(1)},${y(q[1]).toFixed(1)}`).join("");
  // 바탕 지도 — 같은 축척(k)과 가운데로 Esri 회색 타일을 깐다(2026-12-19 요청 '약도에 흑백 지도')
  const tv = tileView({ lat: cy, lon: cx }, k);
  const tiles = useBaseTiles(tv.Z, tv.cmx, tv.cmy, W, H);
  const inView = (px: number, py: number, pad = 24) => px > pad && px < W - pad && py > pad && py < H - pad;

  // 역 — 화면 밖이면 그 방향 가장자리에 붙인다
  let sx = st ? x(st.lon) : 0, sy = st ? y(st.lat) : 0;
  const stIn = st ? inView(sx, sy, 34) : false;
  if (st && !stIn) {
    const dx = sx - W / 2, dy = sy - H / 2;
    const t = Math.min((W / 2 - 46) / Math.abs(dx || 1e-6), (H / 2 - 40) / Math.abs(dy || 1e-6));
    sx = W / 2 + dx * t;
    sy = H / 2 + dy * t;
  }
  const marks = geo
    ? geo.marks.filter((l) => inView(x(l.lon), y(l.lat), 70) && pins.every((p) => Math.hypot(x(l.lon) - x(p.lon), y(l.lat) - y(p.lat)) > 46)).slice(0, 3)
    : [];
  const bar = [200, 100, 50].find((m) => m * k < 150) ?? 50;
  // 넓게 볼수록 길을 가늘게 (삼청동 배율에서는 5 · 9 그대로)
  const wMinor = Math.max(2.5, Math.min(5, k * 5)), wMajor = Math.max(5, Math.min(9, k * 9));
  // 큰길 이름 — 이름마다 화면 안 가운데쯤 한 번, 자리·역·다른 이름과 겹치지 않는 것만 3개까지
  const names: { name: string; px: number; py: number }[] = [];
  if (geo) {
    const by = new Map<string, number[][]>();
    for (const s of geo.streets) if (s.major && s.name) by.set(s.name, [...(by.get(s.name) ?? []), ...s.pts.filter((q) => inView(x(q[0]), y(q[1]), 60))]);
    for (const [name, pts] of [...by].sort((a, b) => b[1].length - a[1].length)) {
      if (names.length >= 3 || pts.length < 3) continue;
      const q = pts[Math.floor(pts.length / 2)];
      const px = x(q[0]), py = y(q[1]) - wMajor / 2 - 5;
      const clear = (ox: number, oy: number, d: number) => Math.hypot(px - ox, py - oy) > d;
      if (pins.every((p) => clear(x(p.lon), y(p.lat), 50)) && (!st || clear(sx, sy, 76)) && names.every((o) => clear(o.px, o.py, 90)) && marks.every((l) => clear(x(l.lon), y(l.lat), 80))) names.push({ name, px, py });
    }
  }

  return (
    <figure className="overflow-hidden rounded-3xl border border-border bg-card">
      <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label={`${n.areaName} 위치 약도 — 자리 ${pins.length}곳${st ? `, 가장 가까운 역 ${st.name}역 걸어서 ${walkMin(st.m)}분` : ""}`}>
        <rect width={W} height={H} fill="var(--muted)" />
        {/* 실제 도로(OSM) — 바탕 지도를 못 받을 때(오프라인) 보이는 밑그림 */}
        {geo && (
          <g aria-hidden>
            {geo.streets.filter((s) => !s.major).map((s, i) => <path key={i} d={path(s.pts)} fill="none" stroke="var(--street-minor)" strokeWidth={wMinor} strokeLinecap="round" strokeLinejoin="round" />)}
            {geo.streets.filter((s) => s.major).map((s, i) => <path key={i} d={path(s.pts)} fill="none" stroke="var(--street)" strokeWidth={wMajor} strokeLinecap="round" strokeLinejoin="round" />)}
          </g>
        )}
        {/* 바탕 지도 — Esri 어두운 회색 타일(키 없음)을 흑백으로. 못 받으면 위 밑그림 그대로 */}
        <g aria-hidden style={{ filter: "grayscale(1)" }}>
          {tiles.map((t) => <image key={t.key} href={t.url} x={t.x} y={t.y} width={t.size + 0.5} height={t.size + 0.5} preserveAspectRatio="none" />)}
        </g>
        {geo ? (
          <>
            {names.map((o) => (
              <text key={o.name} x={o.px} y={o.py} textAnchor="middle" fontSize={13} fontWeight={600} fill="var(--muted-foreground)" style={HALO}>{o.name}</text>
            ))}
          </>
        ) : (
          <>
            {[100, 200, 400].filter((m) => m * k < H / 2 - 8).map((m) => (
              <g key={m}>
                <circle cx={x(center.lon)} cy={y(center.lat)} r={m * k} fill="none" stroke="var(--street-minor)" strokeWidth={1.5} strokeDasharray="4 6" />
                <text x={x(center.lon)} y={y(center.lat) - m * k - 5} textAnchor="middle" fontSize={12} fill="var(--muted-foreground)" style={HALO}>{m}m</text>
              </g>
            ))}
            <circle cx={x(center.lon)} cy={y(center.lat)} r={4} fill="var(--muted-foreground)" />
            <text x={x(center.lon)} y={y(center.lat) + 20} textAnchor="middle" fontSize={13} fill="var(--muted-foreground)" style={HALO}>상권 가운데</text>
          </>
        )}
        {marks.map((l) => (
          <text key={l.name} x={x(l.lon)} y={y(l.lat)} textAnchor="middle" fontSize={15} fill="var(--muted-foreground)" style={HALO}>{l.name}</text>
        ))}
        {/* 역 — 자리 가운데에서 점선으로 */}
        {st && (
          <g>
            <line x1={W / 2} y1={H / 2} x2={sx} y2={sy} stroke="var(--muted-foreground)" strokeWidth={1.5} strokeDasharray="3 6" />
            <rect x={sx - 50} y={sy - 17} width={100} height={34} rx={17} fill="var(--background)" stroke="var(--border)" />
            <text x={sx} y={sy + 6} textAnchor="middle" fontSize={16} fontWeight={700} fill="var(--foreground)">{stIn ? "" : "→ "}{st.name}역</text>
          </g>
        )}
        {pins.map((p, i) => (
          <g key={i}>
            <circle cx={x(p.lon)} cy={y(p.lat)} r={17} fill="var(--foreground)" stroke="var(--background)" strokeWidth={3} />
            <text x={x(p.lon)} y={y(p.lat) + 6} textAnchor="middle" fontSize={16} fontWeight={800} fill="var(--background)">{i + 1}</text>
          </g>
        ))}
        {/* 북쪽 · 축척 */}
        <g transform={`translate(${W - 34},34)`}>
          <path d="M0,-16 L7,6 L0,1 L-7,6 Z" fill="var(--foreground)" />
          <text y={22} textAnchor="middle" fontSize={12} fontWeight={700} fill="var(--foreground)" style={HALO}>N</text>
        </g>
        <g transform={`translate(20,${H - 22})`}>
          <path d={`M0,-6 V0 H${(bar * k).toFixed(1)} V-6`} fill="none" stroke="var(--foreground)" strokeWidth={2} />
          <text x={bar * k + 8} y={2} fontSize={12} fill="var(--foreground)" style={HALO}>{bar}m</text>
        </g>
      </svg>
      <figcaption className="grid gap-1 border-t border-border px-4 py-3 text-sm text-muted-foreground">
        <span className="wrap-text">
          지도는 실제, 빈 점포 위치는 예시예요. 지도 Powered by <a href="https://www.esri.com" target="_blank" rel="noreferrer noopener" className="underline underline-offset-2">Esri</a> · Esri, HERE, Garmin, © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer noopener" className="underline underline-offset-2">OpenStreetMap</a> contributors
        </span>
      </figcaption>
    </figure>
  );
}

/** who: 누가 보는 상세인가 — biz(기업, 오른쪽 입찰 카드) · city(서울시 팝업 공고 현황, 오른쪽 진행 카드 · 폰에서는 맨 위) */
export function NoticeDetail({ n, room, backHref, bidCard, who = "biz" }: { n: Notice; room: string | null; backHref: string; bidCard: ReactNode; who?: "biz" | "city" }) {
  const city = who === "city";
  const center = useCenter(n);
  const area3d = use3dArea(n);
  const st = center ? nearestStation(center) : null;
  const term = n.nights > 1;
  const facts: [string, string][] = [
    ["팝업 기간", periodText(n)],
    ["기업 자리", `${n.brandSlots}자리 · 빈 점포 ${n.spots.length}곳 중`],
    [term ? `최소 입찰가 · ${n.nights}밤 전체` : "최소 입찰가", `${wonText(n.minBid)}${term ? ` (하루 ${wonText(Math.round(n.minBid / n.nights))})` : ""}`],
    ["모집 마감", closeText(n)],
  ];

  return (
    <Page>
      <a href={backHref} className="press -ml-2 mb-3 inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-muted-foreground hover:bg-accent hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> {city ? "공고 현황" : "공고 목록"}
      </a>
      <header className="mb-6 md:mb-8">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-semibold text-muted-foreground">
          <CalendarRange className="size-4" aria-hidden />
          {`기간 공고 · 서울시${n.gu ? ` ${n.gu}` : ""}`}
          <span className="rounded-full border border-border px-2 py-0.5 text-xs font-semibold">예시 페이지</span>
        </p>
        <h1 className="mt-1.5 wrap-text text-[28px] leading-tight font-bold tracking-tight md:text-4xl">{n.areaName} 팝업 공고</h1>
        <p className="mt-2 wrap-text text-muted-foreground">{periodText(n)} · {city ? "기업 모집부터 낙찰, 팝업 진행까지 이 공고가 어디까지 왔는지 봐요." : "부스 정보와 위치를 보고 모집 마감 전에 미리 신청하세요."}</p>
      </header>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-8 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:gap-10">
        <div className="grid grid-cols-[minmax(0,1fr)] gap-10">
          <section aria-labelledby="nd-map">
            <h2 id="nd-map" className="mb-3 flex items-center gap-2 text-xl font-bold">
              <MapPinned className="size-5 text-muted-foreground" aria-hidden /> 위치 약도
            </h2>
            {center ? <Sketch n={n} center={center} /> : <p className="rounded-3xl border border-border bg-card p-5 wrap-text text-muted-foreground">이 골목은 좌표가 없어 약도를 그리지 못했어요. 아래 지도 링크로 확인해 주세요.</p>}
            <ul className="mt-4 grid gap-2 text-[15px]">
              {st && (
                <li className="flex items-start gap-2.5 wrap-text">
                  <TrainFront className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden />
                  <span className="min-w-0">
                    가장 가까운 역 <b>{st.name}역</b> <span className="text-muted-foreground">{st.line} · 직선 {distLabel(st.m)} · 걸어서 약 {walkMin(st.m)}분</span>
                  </span>
                </li>
              )}
              {n.spots.map((s, i) => (
                <li key={s.id} className="flex items-start gap-2.5 wrap-text">
                  <span className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full text-xs font-extrabold bg-foreground text-background`}>{i + 1}</span>
                  <span className="min-w-0">{s.addr}</span>
                </li>
              ))}
            </ul>
            <div className="mt-3 flex flex-wrap gap-2">
              <a href={naverUrl(`${n.gu ?? ""} ${n.areaName.replace(/ 인근$/, "")}`.trim())} target="_blank" rel="noreferrer" className="press inline-flex min-h-11 items-center gap-1.5 rounded-full border border-border px-4 text-sm font-semibold hover:bg-accent">
                네이버 지도에서 보기 <ExternalLink className="size-4" aria-hidden />
              </a>
              {(n.area === "samcheong" || area3d) && (
                <a href={href("/twin", room, null, { area: area3d ?? "samcheong" })} className="press inline-flex min-h-11 items-center gap-1.5 rounded-full border border-border px-4 text-sm font-semibold hover:bg-accent">
                  <Box className="size-4" aria-hidden /> 3D 지도로 보기
                </a>
              )}
            </div>
          </section>

          <section aria-labelledby="nd-booth">
            <h2 id="nd-booth" className="mb-3 flex items-center gap-2 text-xl font-bold">
              <Box className="size-5 text-muted-foreground" aria-hidden /> 부스 상세 정보
            </h2>
            <ul className="grid grid-cols-[minmax(0,1fr)] gap-4">
              {n.spots.map((s, i) => (
                <li key={s.id} className="rounded-3xl border border-border bg-card p-5">
                  <p className="flex items-start gap-2.5">
                    <span className={`mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full text-sm font-extrabold bg-foreground text-background`}>{i + 1}</span>
                    <span className="min-w-0 wrap-text text-lg font-bold">{s.addr}</span>
                  </p>
                  <dl className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-x-6 sm:grid-cols-2">
                    {boothOf(n, s, i).map(([k, v]) => (
                      <div key={k} className="flex items-baseline justify-between gap-4 border-t border-border py-2.5 text-[15px]">
                        <dt className="shrink-0 text-muted-foreground">{k}</dt>
                        <dd className="min-w-0 wrap-text text-right font-semibold">{v}</dd>
                      </div>
                    ))}
                  </dl>
                </li>
              ))}
            </ul>
            <p className="mt-3 wrap-text text-sm text-muted-foreground">시설 정보는 예시예요. 실제 공고에는 자치구·상인회가 현장에서 조사한 값과 사진이 들어가요.</p>
          </section>

          <section aria-labelledby="nd-rule">
            <h2 id="nd-rule" className="mb-3 text-xl font-bold">공고 조건</h2>
            <dl className="grid grid-cols-[minmax(0,1fr)] gap-2 sm:grid-cols-2">
              {facts.map(([k, v]) => (
                <div key={k} className="rounded-xl bg-secondary px-3 py-2.5">
                  <dt className="wrap-text text-xs text-muted-foreground">{k}</dt>
                  <dd className="wrap-text font-semibold tabular-nums">{v}</dd>
                </div>
              ))}
            </dl>
            <ul className="mt-4 grid gap-2 text-[15px] leading-relaxed text-muted-foreground">
              <li className="wrap-text">높은 입찰 순으로 기업 자리만큼 낙찰되고, 낸 값 그대로 내요.</li>
              <li className="wrap-text">판매보다 체험·시음 중심으로 열고, 방문객에게 주변 늦게 여는 가게를 안내해 주세요.</li>
              <li className="wrap-text">한 기업이 같은 골목을 연달아 낙찰받을 수는 없어요.</li>
            </ul>
          </section>
        </div>

        <aside aria-label={city ? "진행 현황" : "입찰"} className={`lg:sticky lg:top-20 ${city ? "order-first lg:order-none" : ""}`}>
          <ul className="grid grid-cols-[minmax(0,1fr)]">{bidCard}</ul>
        </aside>
      </div>
    </Page>
  );
}
