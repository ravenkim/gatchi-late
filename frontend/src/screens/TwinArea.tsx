// 관제 — 핫플 지역 3D (#/twin?area=POI014). 삼청동 골목 관제(Twin.tsx)와 같은 장면에 그 지역의 실제 건물·지형·도로를 그린다.
// 상권 밤 매출·실시간 혼잡·근처 역 막차·오늘 행사에 더해, 손님 화면과 같은 '오늘 밤 여는 가게'(사장님들이 연 테마·행사 동참·팝업, lib/spotEvents.ts)를 본다.
// 2026-12-18 밤: 맨 위 '지금 켜진 상권'(누르면 그 상권 3D로) · 상권별 '사장님들이 신청한 이벤트'(묶음마다 펼치면 가게 목록) · 3D에 묶음별 색 구역.
import { Building, ChevronDown, ChevronUp, Flame, PartyPopper, Radio, Route, Sparkles, Store, Trash2, TrainFront, Users } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { TooltipProvider } from "@/components/ui/tooltip";
import { DataLayers, IconBtn, TimeBar, ToolSep, TwinTools, useFullscreen, useTwinKeys, useTwinTime, type LayerDef } from "./TwinControls";
import { cn } from "@/lib/utils";
import { spots, type Spot } from "../lib/area";
import { pct } from "../lib/model";
import { howFar } from "../lib/geo";
import { meters, nearbyEvents, type LatLon } from "../lib/nearby";
import { useSpotEvents, type SpotEvent } from "../lib/spotEvents";
import { useLitAreas, type LitArea } from "../lib/litAreas";
import { publicShopsOf, SEONGSU_PUBLIC_SOURCE, useAddedShops, type PublicShop } from "../lib/addedShops";
import { untilLabel } from "../lib/tonightDemo";
import { clock, leftLabel, LINE_COLOR, stationsNow } from "../lib/transit";
import { href, useSync } from "../sync";
import type { Area3D } from "../twin/areas";
import { removeCustom, type CustomArea } from "../twin/customAreas";
import { eventLayer, spotPOIs } from "../twin/pois";
import type { Layers, ShopView, TwinScene, Zone } from "../twin/scene";
import { Alley3D } from "../ui/Alley3D";
import { useArea, useEvents } from "../useCity";

const GLASS = "bg-card/80 backdrop-blur-md border border-border text-foreground rounded-xl shadow-lg";
const PANEL_W = 392;
/** 지역 3D 레이어 — 가게 점은 삼청로 골목에만 있어 뺀다 */
// 도구 줄 레이어 — 건물 · 도로. 가게는 카드의 '가게 데이터' 두 버튼(DataLayers)이 맡는다: 사장님 신청 가게(layers.shops — 켜진 예시 가게 기둥·이름표·이벤트 구역)와
// 공공 데이터 가게(layers.public — 음식점 인허가 전체, 기본 꺼짐) (2026-12-19)
const NO_ZONES: Zone[] = [];
const AREA_LAYERS: LayerDef[] = [
  { key: "buildings", label: "건물", icon: <Building /> },
  { key: "streets", label: "도로", icon: <Route /> },
];

/** 관제 도구 줄 끝 — 3D에 지하철역(막차)·근처 행사를 보일지 (기본 꺼짐, 2026-12-18 밤 요청 "위쪽에 지하철과 행사 지도 토글 넣어줘").
 *  2026-12-19 요청 "지하철과 행사도 첫줄 버튼으로 올려줘" — 스위치 줄을 따로 두지 않고 TwinTools의 extra로 첫 줄 아이콘 버튼(누름 상태)이 된다 */
export function MapToggles({ train, setTrain, events, setEvents }: { train: boolean; setTrain: (v: boolean) => void; events: boolean; setEvents: (v: boolean) => void }) {
  return (
    <>
      <ToolSep />
      <IconBtn label="지하철 막차" tip={train ? "지하철 막차 숨기기" : "지하철 막차 보이기"} pressed={train} onClick={() => setTrain(!train)}>
        <TrainFront />
      </IconBtn>
      <IconBtn label="근처 행사" tip={events ? "근처 행사 숨기기" : "근처 행사 보이기"} pressed={events} onClick={() => setEvents(!events)}>
        <PartyPopper />
      </IconBtn>
    </>
  );
}

/** 관제 맨 위 — 지금 켜진 상권 목록. 누르면 그 상권 3D로 넘어간다(성수 예시는 성수카페거리 3D에서 그 상권으로 날아간다).
 *  current: 지금 보고 있는 3D 지역 코드 · spot: 지금 날아가 있는 상권 */
export function LitAreas({ current, spot, overlay = false }: { current: string; spot?: string | null; /** 목록을 카드 아래로 띄운다(삼청동 관제 — 카드 아래 도구 막대를 밀어내지 않게). 처음엔 접혀 있다 */ overlay?: boolean }) {
  const { room } = useSync();
  const all = useLitAreas();
  // 동 단위로 한 줄씩 — 성수역(성수2가3동) · 성수동카페거리(성수2가1동) → '성수동' 한 줄 (2026-12-19 요청 "지금 켜진 상권 리스트에는 성수동 단위로", "동 단위로 보이게끔")
  const lits = useMemo(() => {
    // 모든 지역을 보이되(성수동 · 삼청동, 2026-12-19 요청 "여기에 성수동 삼청동 2개 있어야지") 같은 3D·같은 동은 한 줄로
    const byDong = new Map<string, LitArea[]>();
    for (const l of all) {
      const k = `${l.area}|${l.dong}`;
      byDong.set(k, [...(byDong.get(k) ?? []), l]);
    }
    return [...byDong.values()].map((ls) => ({
      ...ls[0],
      name: ls[0].dong,
      spot: ls.length > 1 ? undefined : ls[0].spot,
      themes: ls.flatMap((l) => l.themes),
      shops: ls.reduce((n, l) => n + l.shops, 0),
      until: Math.max(...ls.map((l) => l.until)),
      demo: ls.every((l) => l.demo) ? (true as const) : undefined,
    }));
  }, [all]);
  const [open, setOpen] = useState(() => !overlay && (typeof matchMedia === "undefined" || matchMedia("(min-width: 768px)").matches));
  if (!lits.length) return null;
  return (
    <div className="mt-3 border-t border-border/70 pt-2">
      <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="flex min-h-11 w-full items-center gap-1.5 text-left text-xs font-semibold">
        <Radio className="size-3.5 shrink-0 text-lit" aria-hidden />
        <span className="min-w-0 flex-1 wrap-text">지금 켜진 상권 {lits.length}곳</span>
        {open ? <ChevronUp className="size-4 shrink-0" aria-hidden /> : <ChevronDown className="size-4 shrink-0" aria-hidden />}
      </button>
      {open && (
        <ul
          className={cn("grid max-h-[40dvh] gap-0.5 overflow-y-auto", overlay && cn(GLASS, "absolute top-full left-0 z-30 mt-2 w-[min(300px,calc(100vw-24px))] p-1.5"))}
          aria-label="지금 켜진 상권 — 누르면 그 상권 3D로"
        >
          {lits.map((l) => {
            const here = l.area === current && (!l.spot || l.spot === spot);
            const to = href("/twin", room, null, { area: l.area, ...(l.spot ? { spot: l.spot } : {}) });
            return (
              <li key={l.cd}>
                <a
                  href={to}
                  aria-current={here ? "location" : undefined}
                  className={cn("flex min-h-11 items-start gap-2 rounded-lg px-1.5 py-1 hover:bg-secondary/70", here && "bg-secondary")}
                >
                  <span aria-hidden className="mt-1.5 size-2 shrink-0 rounded-full bg-lit" />
                  <span className="min-w-0 flex-1">
                    <span className="block wrap-text text-sm font-semibold">
                      {l.name} <span className="text-[11px] font-normal text-muted-foreground">{l.gu}{l.demo ? " · 예시" : ""}</span>
                    </span>
                    {l.themes.length > 0 && <span className="block line-clamp-2 wrap-text text-xs">{l.themes.join(" · ")}</span>}
                    <span className="block text-[11px] text-muted-foreground tabular-nums">가게 {l.shops}곳 · {untilLabel(l.until)}까지</span>
                  </span>
                </a>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/** 관제 목록에 올릴 상권 — 지역 가운데에서 이 안 (상자 900m보다 조금 넓게, 3D는 받침대 가장자리로 당겨 보여 준다) */
const SPOT_M = 800;
/** 관제 목록에서 뺀 상권 — 성수카페거리 3D의 성원중학교 · 성수119안전센터 (2026-12-18 밤 요청 "성원중학교도 지워" · "성수 119 안전센터도 지워도 될 거 같아") */
const HIDE_SPOTS: ReadonlySet<string> = new Set(["3110128", "3110134"]);

export function TwinArea({ area, spot }: { area: Area3D; spot?: string | null }) {
  const center = useMemo(() => ({ lat: (area.bbox.south + area.bbox.north) / 2, lon: (area.bbox.west + area.bbox.east) / 2 }), [area]);
  const [focus, setFocus] = useState<Spot | null>(() => spots.find((s) => s.cd === spot) ?? null);
  // 이벤트 줄을 누르면 그 묶음 가게들의 가운데로 날아간다(2026-12-19). 상권을 누르면 다시 상권으로
  const [at, setAt] = useState<LatLon | null>(null);
  // 맨 위 목록에서 같은 3D의 다른 상권을 누르면(&spot=) 그리로 날아간다
  useEffect(() => {
    const s = spots.find((x) => x.cd === spot);
    if (s) {
      setFocus(s);
      setAt(null);
    }
  }, [spot]);
  const [sheet, setSheet] = useState(false);
  const [wide, setWide] = useState(() => matchMedia("(min-width: 768px)").matches);
  useEffect(() => {
    const mq = matchMedia("(min-width: 768px)");
    const on = () => setWide(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);
  const { data: live } = useArea(/^POI\d{3}$/.test(area.code) ? area.code : null);
  const custom = (area as Partial<CustomArea>).custom === true;
  const { room } = useSync();
  const { data: ev } = useEvents();
  const events = useMemo(() => ev?.events ?? [], [ev]);

  const inside = useMemo(() => spots.filter((s) => !HIDE_SPOTS.has(s.cd) && meters(s, center) <= SPOT_M).sort((a, b) => b.salesRet - a.salesRet), [center]);
  const st = useMemo(() => stationsNow(now, center, 900), [now, center]);
  const stOne = useMemo(() => st.filter((s, i) => st.findIndex((x) => x.st.name === s.st.name) === i).slice(0, 4), [st]);
  const evs = useMemo(() => nearbyEvents(events, center, 900).slice(0, 4), [events, center]);
  // 지하철·행사는 왼쪽 위 토글을 켜야 3D에 보인다(기본 꺼짐). 야경은 그대로
  const [trainOn, setTrainOn] = useState(false);
  const [evOn, setEvOn] = useState(false);
  const pois = useMemo(() => spotPOIs(center, events, trainOn ? st : [], null, null, { events: evOn }), [center, events, st, trainOn, evOn]);
  const noViews = useMemo(() => new Map<string, ShopView>(), []);
  // 오늘 밤 여는 가게 — 손님 '오늘 밤' 상권 지도 아래와 같은 계산 (2026-12-18 밤 요청 "사용자한텐 보이는데 관제에서는 안 떠")
  const cds = useMemo(() => inside.map((s) => s.cd), [inside]);
  const tonight = useSpotEvents(cds, { pending: true });
  const openSpots = useMemo(() => inside.filter((s) => tonight.has(s.cd)), [inside, tonight]);
  // 같은 이벤트(테마 묶음) 가게끼리 3D 바닥 구역 + 불빛 기둥 — 묶음마다 색 하나 (twin/pois.ts eventLayer)
  const layer = useMemo(() => eventLayer(tonight), [tonight]);
  const allPois = useMemo(() => [...layer.pois, ...pois], [layer, pois]);
  const nEvents = useMemo(() => [...tonight.values()].reduce((n, t) => n + t.list.length, 0), [tonight]);
  const avg = inside.length ? inside.reduce((n, s) => n + s.salesRet, 0) / inside.length : null;

  // ── 도구 · 시각 — 삼청로 관제와 같은 카드 (2026-12-19 요청 "모든 지역 지도에서 나오게") ──
  const rootRef = useRef<HTMLDivElement>(null);
  const scene = useRef<TwinScene | null>(null);
  const [orbiting, setOrbiting] = useState(false);
  const [layers, setLayers] = useState<Layers>({ buildings: true, shops: true, pillars: false, streets: true, fireflies: false, public: false });
  // 공공 데이터 가게(이 지역 음식점 인허가) · 사장님이 넣어 더한 가게 — 받침대 안 것만 센다
  const [pub, setPub] = useState<PublicShop[]>([]);
  useEffect(() => {
    let off = false;
    void publicShopsOf(area.key).then((p) => !off && setPub(p));
    return () => void (off = true);
  }, [area.key]);
  const added = useAddedShops();
  const inArea = (p: LatLon) => p.lon >= area.bbox.west && p.lon <= area.bbox.east && p.lat >= area.bbox.south && p.lat <= area.bbox.north;
  const pubIn = useMemo(() => pub.filter(inArea), [pub, area.key]); // eslint-disable-line react-hooks/exhaustive-deps
  const addedIn = useMemo(() => added.filter(inArea), [added, area.key]); // eslint-disable-line react-hooks/exhaustive-deps
  const { hour, setHour, playing, setPlaying, reduced } = useTwinTime();
  const { full, toggle: toggleFull } = useFullscreen(rootRef);
  // 고른 시각에 이미 닫은 가게는 불빛 기둥을 끈다 (구역은 그대로 — 묶음 색이 시각마다 바뀌지 않게)
  const shownPois = useMemo(() => {
    const closed = new Set<string>();
    for (const t of tonight.values()) for (const e of t.list) for (const x of e.shops) if (x.until < hour) closed.add(`open-${x.id}`);
    // '가게 점'을 끄면 예시 가게 기둥·이름표도 끈다
    return allPois.filter((p) => !closed.has(p.id) && (layers.shops || !p.id.startsWith("open-")));
  }, [tonight, hour, allPois, layers.shops]);
  const litAt = useMemo(() => {
    const pts = [...tonight.values()].flatMap((t) => t.list).filter((e) => !e.pending).flatMap((e) => e.shops.filter((x): x is typeof x & LatLon => x.until >= hour && typeof x.lat === "number" && typeof x.lon === "number"));
    return pts.length ? { lat: pts.reduce((n, p) => n + p.lat, 0) / pts.length, lon: pts.reduce((n, p) => n + p.lon, 0) / pts.length } : null;
  }, [tonight, hour]);
  const tools = {
    home: () => scene.current?.fly(focus ?? center),
    lit: () => scene.current?.fly(litAt ?? focus ?? center),
    top: () => scene.current?.fly("top"),
  };
  useTwinKeys({ ...tools, play: () => !reduced && setPlaying((p) => !p), hour: setHour });

  const body = (
    <div className="grid gap-3 overflow-y-auto p-3">
      <div className="grid grid-cols-2 gap-2">
        <Kpi icon={<Users />} value={live?.congest ?? "—"} label={live?.ppl ? `지금 ${live.ppl.min.toLocaleString()}~${live.ppl.max.toLocaleString()}명` : /^POI/.test(area.code) ? "실시간 혼잡" : "실시간 혼잡 · 핫플 지역만"} />
        <Kpi icon={<Flame />} value={avg == null ? "—" : pct(avg)} label={`밤에 남는 매출 · 둘레 800m 상권 ${inside.length}곳 평균`} />
      </div>

      {openSpots.length > 0 && (
        <Section title={`사장님들이 신청한 이벤트 ${nEvents}건`} icon={<Store />} note="상권을 누르면 날아가요 · 이벤트를 누르면 가게 목록">
          <div className="grid gap-2">
            {openSpots.map((s) => {
              const t = tonight.get(s.cd)!;
              const shops = t.list.reduce((n, e) => n + e.shops.length, 0);
              return (
                <div key={s.cd}>
                  <button
                    type="button"
                    aria-pressed={focus?.cd === s.cd}
                    onClick={() => {
                      setFocus(s);
                      setAt(null);
                      setSheet(false);
                    }}
                    className={cn("flex min-h-11 w-full flex-wrap items-baseline gap-x-1.5 rounded-lg px-2 py-1.5 text-left hover:bg-secondary/70", focus?.cd === s.cd && "bg-secondary")}
                  >
                    <span className="wrap-text text-sm font-semibold">{s.name}</span>
                    <span className="text-[11px] text-muted-foreground tabular-nums">
                      이벤트 {t.list.length}건 · 가게 {shops}곳
                    </span>
                  </button>
                  <ul className="mt-1 grid gap-1">
                    {t.list.map((ev) => (
                      <EventRow
                        key={ev.key}
                        ev={ev}
                        color={layer.colors.get(ev.key)}
                        onFly={(p) => {
                          setAt(p);
                          setSheet(false);
                        }}
                      />
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </Section>
      )}

      {/* '늦게까지 붐비는 상권' 칸은 2026-12-19에 뺐다(요청 "이 부분 없애 줘") */}
      <Section title="근처 역 막차" icon={<TrainFront />}>
        <ul className="grid gap-1 text-sm">
          {stOne.map((s) => (
            <li key={s.st.id} className="flex min-h-8 flex-wrap items-center gap-x-2">
              <span className="rounded-md px-1.5 text-[11px] font-bold text-white" style={{ background: LINE_COLOR[s.st.line] ?? "#777" }}>
                {s.st.line}
              </span>
              <b>{s.st.name}</b>
              <span className="text-xs text-muted-foreground tabular-nums">
                {s.latest ? `막차 ${clock(s.latest.t)} ${s.latest.dest}행${s.latest.left <= 120 ? ` · ${leftLabel(s.latest.left)} 남음` : ""}` : "오늘 막차 끝"} · {howFar(s.m)}
              </span>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="오늘 행사" icon={<PartyPopper />}>
        {evs.length ? (
          <ul className="grid gap-1 text-sm">
            {evs.map(({ item: e, m }) => (
              <li key={e.id} className="wrap-text">
                <b className="font-semibold">{e.title.replace(/^\[[^\]]*\]\s*/, "")}</b>
                <span className="block text-xs text-muted-foreground">
                  {e.place} · {howFar(m)}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-xs text-muted-foreground">오늘 이 근처 행사가 없어요.</p>
        )}
      </Section>

      <p className="wrap-text px-1 text-[11px] leading-relaxed text-muted-foreground">
        가게 하나하나의 약속은 같이 늦게 골목(삼청로)에서 봐요. 여기는 실제 건물·지형·도로 위에 상권 밤 매출(서울시 상권분석서비스)·실시간 혼잡(서울 실시간 도시데이터)·막차를 겹쳐 봅니다.
      </p>
    </div>
  );

  return (
    <TooltipProvider delayDuration={200}>
    <div ref={rootRef} className="relative h-[calc(100dvh-57px)] w-full overflow-hidden bg-background text-foreground [&:fullscreen]:h-dvh">
      <Alley3D
        key={area.key}
        area={area.key}
        areaName={area.name}
        focus={at ?? focus ?? center}
        views={noViews}
        pois={shownPois}
        zones={layers.shops ? layer.zones : NO_ZONES}
        hour={hour}
        layers={layers}
        publicShops={pubIn}
        addedShops={addedIn}
        onScene={(t) => (scene.current = t)}
        onOrbit={setOrbiting}
        shops={false}
        selected={null}
        onPick={() => {}}
        interactive
        inset={wide ? PANEL_W : 0}
        className="absolute inset-0 rounded-none border-0"
        fallback={<p className="grid h-full place-items-center p-6 text-sm text-muted-foreground">3D를 지원하지 않는 기기예요</p>}
      />

      {/* 왼쪽 위 카드 하나: 제목 · 도구(시점·회전·전체 화면·레이어) · 시각 · 지하철/행사 · 지금 켜진 상권 (지역 고르기 칸은 2026-12-18 밤에 뺐다) */}
      <div className={cn(GLASS, "absolute top-2 left-2 z-10 max-h-[calc(100%-84px)] w-[calc(100%-16px)] overflow-y-auto px-2 py-2.5 sm:top-3 sm:left-3 sm:w-[min(360px,calc(100%-24px))] sm:px-3 md:top-4 md:left-4 md:max-h-[calc(100%-32px)] md:px-3.5 md:py-3")}>
        <h1 className="wrap-text text-sm font-semibold md:text-[15px]">{area.name} 3D 관제</h1>
        <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
          상권 {inside.length}곳{live ? ` · ${live.congest}${live.weather ? ` · ${Math.round(live.weather.temp)}°` : ""}` : ""}
        </p>
        <TwinTools
          {...tools}
          orbiting={orbiting}
          setOrbit={(on) => scene.current?.setOrbit(on)}
          reduced={reduced}
          layerDefs={AREA_LAYERS}
          layers={layers}
          setLayers={setLayers}
          extra={<MapToggles train={trainOn} setTrain={setTrainOn} events={evOn} setEvents={setEvOn} />}
        />
        <DataLayers layers={layers} setLayers={setLayers} publicN={pubIn.length} source={SEONGSU_PUBLIC_SOURCE} addedN={addedIn.length} />
        <TimeBar hour={hour} setHour={setHour} playing={playing} setPlaying={setPlaying} reduced={reduced} />
        <LitAreas current={area.code} spot={focus?.cd ?? spot} />
        {custom && (
          <div className="mt-1.5 flex flex-wrap items-center gap-x-2 text-[11px] text-muted-foreground">
            <span className="wrap-text min-w-0 flex-1">
              이 기기에서 추가한 지역{(area as CustomArea).fetched ? ` · ${(area as CustomArea).fetched} 받음` : ""}
              {(area as CustomArea).flat ? " · 지형 없이 평지" : ""}
            </span>
            <button
              type="button"
              className="inline-flex min-h-11 items-center gap-1 rounded-lg px-2 font-semibold text-foreground hover:bg-secondary"
              onClick={() => {
                if (!confirm(`${area.name}을(를) 관제 목록에서 뺄까요?`)) return;
                void removeCustom(area.key);
                location.hash = href("/twin", room, null).slice(1);
              }}
            >
              <Trash2 className="size-3.5" aria-hidden />
              목록에서 빼기
            </button>
          </div>
        )}
      </div>

      {/* 오른쪽 패널 (데스크톱) · 아래 시트 (모바일) */}
      <aside
        aria-label={`${area.name} 관제 패널`}
        className={cn(GLASS, "absolute z-20 flex flex-col overflow-hidden", "inset-x-2 bottom-2 md:inset-x-auto md:top-4 md:right-4 md:bottom-4 md:w-[360px]", sheet ? "max-h-[56dvh]" : "max-h-14 md:max-h-none")}
      >
        <button type="button" className="flex h-14 shrink-0 items-center gap-2 px-3 text-left md:hidden" aria-expanded={sheet} onClick={() => setSheet((s) => !s)}>
          <span className="min-w-0 flex-1 text-sm font-semibold">
            {nEvents ? `신청 이벤트 ${nEvents}건 · ` : ""}상권 {inside.length}곳 · 막차 · 행사
          </span>
          {sheet ? <ChevronDown className="size-4" aria-hidden /> : <ChevronUp className="size-4" aria-hidden />}
        </button>
        <div className={cn("min-h-0 flex-1 flex-col", sheet ? "flex" : "hidden md:flex")}>{body}</div>
      </aside>
    </div>
    </TooltipProvider>
  );
}

/** 이벤트 가게들의 가운데 — 좌표를 아는 가게(예시)만. 없으면 null */
export function eventCenter(ev: SpotEvent): LatLon | null {
  const pts = ev.shops.filter((x): x is typeof x & LatLon => typeof x.lat === "number" && typeof x.lon === "number");
  return pts.length ? { lat: pts.reduce((n, p) => n + p.lat, 0) / pts.length, lon: pts.reduce((n, p) => n + p.lon, 0) / pts.length } : null;
}

/** 신청한 이벤트 한 건 — 테마 · 대표 · 곳 수 · 마감 · 기간 · 공통 혜택, 누르면 가게 목록(종류·파는 것·혜택·몇 시까지)이 펼쳐지고 3D가 그 구역으로 날아간다(onFly, 2026-12-19).
 *  색 점 = 3D 구역 색. 승인 대기(pending)는 회색 — 불빛 색은 켜진 가게에만 */
export function EventRow({ ev, color, onFly }: { ev: SpotEvent; color?: string; onFly?: (p: LatLon) => void }) {
  const [open, setOpen] = useState(false);
  const c = eventCenter(ev);
  return (
    <li className="rounded-lg bg-secondary/60">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => {
          setOpen((o) => !o);
          if (c) onFly?.(c);
        }}
        className="flex min-h-11 w-full items-start gap-1.5 px-2 py-1.5 text-left"
      >
        <span aria-hidden className="mt-1 size-2.5 shrink-0 rounded-full" style={{ background: color ?? "var(--lit)" }} />
        <span className="min-w-0 flex-1">
          <span className="flex min-w-0 flex-wrap items-baseline gap-x-1.5">
            <span className={cn("shrink-0 rounded-md px-1.5 text-[10px] font-semibold", ev.pending ? "bg-muted-foreground text-background" : "bg-lit text-background")}>{ev.tag}</span>
            <span className="min-w-0 wrap-text text-sm font-semibold">{ev.title}</span>
            {ev.demo && <span className="shrink-0 rounded-md border border-border px-1 text-[10px] text-muted-foreground">예시</span>}
          </span>
          <span className="mt-0.5 block wrap-text text-[11px] text-muted-foreground tabular-nums">
            {ev.lead ? `대표 ${ev.lead} · ` : ""}
            {ev.shops.length}곳 · {ev.pending ? "서울시 승인 뒤 " : ""}{untilLabel(ev.until)}까지{ev.period ? ` · ${ev.period}` : ""}
          </span>
          {ev.perk && <span className="mt-0.5 block wrap-text text-xs text-positive"><span className="font-semibold">혜택</span> · {ev.perk}</span>}
        </span>
        {open ? <ChevronUp className="mt-0.5 size-4 shrink-0" aria-hidden /> : <ChevronDown className="mt-0.5 size-4 shrink-0" aria-hidden />}
      </button>
      {open && (
        <ul className="grid gap-1 px-2 pb-2" aria-label={`${ev.title} 가게 목록`}>
          {ev.shops.map((x) => (
            <li key={x.id} className="flex min-w-0 items-start gap-1.5 text-xs">
              <span aria-hidden className={cn("mt-1 size-2 shrink-0 rounded-full", ev.pending ? "bg-muted-foreground" : "bg-lit")} />
              <span className="min-w-0 flex-1">
                <span className="block wrap-text font-semibold">
                  {x.type === "popup" && <span className="mr-1 rounded bg-foreground/10 px-1 text-[10px] font-semibold">{x.badge ? "팝업" : (x.tag ?? "팝업")}</span>}
                  {x.badge && <span className="mr-1 rounded border border-current px-1 text-[10px] font-semibold">{x.badge}</span>}
                  {x.name}
                  {x.name === ev.lead && <span className="ml-1 text-[10px] font-normal text-muted-foreground">대표</span>}
                </span>
                {x.what && <span className="block wrap-text text-muted-foreground">{x.what}</span>}
                {x.perk && <span className="block wrap-text text-positive">혜택 · {x.perk}</span>}
              </span>
              <span className="shrink-0 font-semibold tabular-nums">{untilLabel(x.until)}까지</span>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

function Section({ title, icon, note, children }: { title: string; icon: ReactNode; note?: string; children: ReactNode }) {
  return (
    <section className="rounded-lg border border-border/70 p-2">
      <h2 className="mb-1 flex flex-wrap items-center gap-x-1.5 text-xs font-semibold text-muted-foreground [&_svg]:size-3.5">
        {icon}
        {title}
        {note && <span className="font-normal">· {note}</span>}
      </h2>
      {children}
    </section>
  );
}

function Kpi({ icon, value, label }: { icon: ReactNode; value: ReactNode; label: string }) {
  return (
    <div className="rounded-lg border border-border/70 p-2">
      <div className="flex items-center gap-1.5 text-muted-foreground [&_svg]:size-3.5">
        {icon}
        <span className="text-lg font-bold text-foreground tabular-nums">{value}</span>
      </div>
      <p className="wrap-text text-[11px] text-muted-foreground">{label}</p>
    </div>
  );
}
