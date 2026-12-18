// 관제 — 삼청로 3D 디지털 트윈 (#/twin). 서울시 관제 화면용, 데스크톱 우선(1440~1920), 390 폭에서도 쓸 수 있게.
// 장면(three.js 밤 골목 디오라마)은 src/twin/scene.ts — 여기서 동적 import해 다른 화면 번들에는 three가 들어가지 않는다.
// 지도 타일 없이 OSM 건물·도로만으로 그려 오프라인 시연에서도 같은 화면이다.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { DataLayers, IconBtn, TimeBar, TwinTools, useFullscreen, useMedia, useTwinKeys, useTwinTime, type LayerDef } from "./TwinControls";
import {
  Activity,
  ArrowDownAZ,
  ArrowDownWideNarrow,
  Building,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Hourglass,
  Lightbulb,
  PanelRightClose,
  PanelRightOpen,
  Route,
  Search,
  Sparkles,
  Store,
  Thermometer,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { TooltipProvider } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { demo, shopById, type Shop } from "../store";
import { href, useSync } from "../sync";
import { openAtLeast } from "../lib/match";
import { hourLabel } from "../lib/model";
import { useLive } from "../useLive";
import type { Layers, Preset, ShopView, TwinScene } from "../twin/scene";
import { readTheme, webglOK } from "../twin/theme";
import { areas3d } from "../twin/areas";
import { DEMO_AREA } from "../lib/seongsuDemo";
import { useCustomAreas } from "../twin/customAreas";
import { EventRow, LitAreas, MapToggles, TwinArea } from "./TwinArea";
import { SAMCHEONG, SAMCHEONG_CD } from "../lib/area";
import { useSpotEvents } from "../lib/spotEvents";
import { stationsNow } from "../lib/transit";
import { eventLayer, spotPOIs } from "../twin/pois";
import { useEvents } from "../useCity";

/** 삼청동 상권 — 손님 '핫플 보기'와 같은 이벤트 계산(lib/spotEvents.ts)에 넘긴다 */
const SAM_CDS: string[] = SAMCHEONG_CD ? [SAMCHEONG_CD] : [];
import { AddAreaPage } from "./TwinAddArea";
import { useMapJob } from "../lib/regionMap";
import { useApprovals } from "../lib/approvals";
import { litOf } from "../lib/lit";
import { SAMCHEONG_PUBLIC_N, SAMCHEONG_PUBLIC_SOURCE, useAddedShops } from "../lib/addedShops";

const SHOPS = demo.alley.shops;
const GLASS = "bg-card/80 backdrop-blur-md border border-border text-foreground rounded-xl shadow-lg";

const hms = (t: number) => new Date(t).toLocaleTimeString("ko-KR", { hour12: false, hour: "2-digit", minute: "2-digit", second: "2-digit" });
const shopName = (s: Shop) => `${s.addr} ${s.kind}`;
const naver = (s: Shop) => `https://map.naver.com/p/search/${encodeURIComponent("삼청동 " + s.addr)}`;

type FeedItem = { k: number; t: string; id: string; text: string; on: boolean };
// 도구 줄 레이어 — 건물 · 도로 · 가게 점 (반딧불 버튼은 2026-12-19에 뺐다, 반딧불은 그대로 켜져 있다)
const LAYER_DEFS: LayerDef[] = [
  { key: "buildings", label: "건물", icon: <Building /> },
  { key: "streets", label: "도로", icon: <Route /> },
];
// 가게는 카드의 '가게 데이터' 두 버튼(DataLayers)이 맡는다 — 사장님 신청 가게(약속한 골목 가게·예시 묶음) · 공공 데이터 가게(종로구 음식점 인허가 83곳, 기본 꺼짐) (2026-12-19)
/** 상태 표시 — 불빛(채움) · 대기(빈 고리) · 없음(흐린 점) */
function Marker({ status, className }: { status: ShopView["status"]; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-block size-2.5 shrink-0 rounded-full",
        status === "lit" && "bg-lit shadow-[0_0_8px_var(--lit)]",
        status === "waiting" && "border-2 border-muted-foreground",
        status === "closed" && "bg-lit/30",
        status === "none" && "bg-[var(--dot)]",
        className,
      )}
    />
  );
}

/** 관제 — 핫플·추가한 지역 3D (?area=POI…|D…|S…) 또는 삼청동 골목(?area=samcheong, 가게·약속) · ?tab=add는 골목 추가 페이지(&spot=상권이면 그 상권을 바로 만든다).
 *  area 없이 열면 성수카페거리 3D(예시 신청 3묶음이 있는 곳)를 먼저 띄운다(2026-12-18 밤 요청 "관제시 최초에 성수를 띄워줘") */
export function Twin({ area, spot, tab }: { area?: string | null; spot?: string | null; tab?: string | null }) {
  const custom = useCustomAreas();
  if (tab === "add") return <AddAreaPage from={area} spot={spot} />;
  if (area === "samcheong") return <AlleyTwin />;
  const code = area || DEMO_AREA;
  const a3 = areas3d.find((a) => a.code === code) ?? custom.find((a) => a.code === code);
  if (a3) return <TwinArea key={a3.code} area={a3} spot={spot} />;
  // 승인으로 켜진 상권 지도(S<상권 코드>)를 아직 만드는 중이면 삼청동으로 떨어뜨리지 않고 기다린다 (lib/regionMap.ts)
  if (area?.startsWith("S")) return <RegionMapWait cd={area.slice(1)} />;
  return <AlleyTwin />;
}

function RegionMapWait({ cd }: { cd: string }) {
  const job = useMapJob(cd);
  const { room } = useSync();
  return (
    <div className="grid min-h-[60vh] place-items-center p-6 text-center">
      <div className="max-w-sm">
        <p className="wrap-text text-lg font-semibold">{job === "failed" ? "이 상권 3D 지도를 만들지 못했어요" : job === "building" ? "이 상권 3D 지도를 만드는 중이에요" : "이 상권 3D 지도가 아직 없어요"}</p>
        <p className="mt-2 wrap-text text-sm text-muted-foreground">
          {job === "failed" ? "지도 서버가 붐빌 수 있어요. 잠시 뒤 사장님 화면에서 다시 만들어 주세요." : job === "building" ? "건물·도로(OpenStreetMap)와 지형을 받아 이 기기에서 그려요. 1분쯤 걸려요." : "서울시가 신청을 승인하면 그 상권 지도가 만들어져요."}
        </p>
        <a href={href("/twin", room, null, { area: "samcheong" })} className="mt-4 inline-flex min-h-11 items-center rounded-full border border-border px-5 text-sm font-semibold hover:bg-secondary">
          삼청로 골목 관제 보기
        </a>
      </div>
    </div>
  );
}

function AlleyTwin() {
  const rootRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<HTMLDivElement>(null);
  const creditsRef = useRef<HTMLDivElement>(null);
  const twin = useRef<TwinScene | null>(null);
  const mobile = !useMedia("(min-width: 768px)");

  const sync = useSync();
  const live = useLive();
  const { hour, setHour, playing, setPlaying, reduced } = useTwinTime();
  const [orbiting, setOrbiting] = useState(false);
  const [state, setState] = useState<"loading" | "ready" | "nogl">(() => (webglOK() ? "loading" : "nogl"));
  const [selected, setSelected] = useState<string | null>(null);
  // 관제에는 위로 솟는 빛기둥을 두지 않는다(2026-12-18 밤 요청 — 켜진 가게는 점·창문 불빛으로 본다). 손님 3D(Alley3D)는 그대로 기둥이 있다
  const [layers, setLayers] = useState<Layers>({ buildings: true, shops: true, pillars: false, streets: true, fireflies: true, public: false });
  const addedN = useAddedShops().filter((p) => p.id).length;
  const [panel, setPanel] = useState(true);
  const [sheet, setSheet] = useState(false); // 모바일 아래 패널 펼침
  const [query, setQuery] = useState("");
  const [sortAZ, setSortAZ] = useState(false);
  const { full, toggle: toggleFull } = useFullscreen(rootRef);
  const [feed, setFeed] = useState<FeedItem[]>([]);

  // ── 약속 → 가게 상태 ──
  // 켜짐 = 성립 + 서울시 승인 (lib/lit.ts)
  const approvals = useApprovals();
  const result = useMemo(() => litOf(sync.pledges, approvals), [sync.pledges, approvals]);
  const pledged = useMemo(() => new Set(sync.pledges.map((p) => p.shop)), [sync.pledges]);
  const views = useMemo(() => {
    const m = new Map<string, ShopView>();
    for (const s of SHOPS) {
      const u = result.get(s.id);
      m.set(s.id, u !== undefined ? { status: u >= hour ? "lit" : "closed", until: u } : { status: pledged.has(s.id) ? "waiting" : "none" });
    }
    return m;
  }, [result, pledged, hour]);
  // 사장님들이 신청한 이벤트 — 실제 약속 + 삼청동 예시 1묶음(lib/seongsuDemo.ts). 손님 '핫플 보기'와 같은 계산이라 같은 것이 보인다
  //   (2026-12-18 밤 요청 "삼청동에도 더미데이터 나오게, 관제에서 동일하게 사용자랑"). 좌표를 아는 예시 가게만 3D 구역 + 불빛 기둥
  const samEv = useSpotEvents(SAM_CDS, { pending: true });
  const samList = useMemo(() => samEv.get(SAM_CDS[0] ?? "")?.list ?? [], [samEv]);
  // 시간 막대를 옮기면 그 시각에 닫은 예시 가게의 기둥·이름표·구역이 꺼진다 (2026-12-19)
  const evLayer = useMemo(() => eventLayer(samEv, hour), [samEv, hour]);
  const demoLitN = samList.filter((e) => e.demo && !e.pending).reduce((n, e) => n + e.shops.filter((x) => x.until >= hour).length, 0);
  const litCount = openAtLeast(result, hour) + demoLitN;
  // 지하철(막차)·근처 행사 — 왼쪽 위 토글을 켜야 3D에 보인다(기본 꺼짐, 2026-12-18 밤)
  const [trainOn, setTrainOn] = useState(false);
  const [evOn, setEvOn] = useState(false);
  const { data: cityEv } = useEvents();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);
  const st = useMemo(() => stationsNow(now, SAMCHEONG.center, 900), [now]);
  const pois = useMemo(
    // '사장님 신청 가게'를 끄면 예시 묶음 기둥·이름표도 끈다 (TwinArea와 같다)
    () => [...(layers.shops ? evLayer.pois : []), ...spotPOIs(SAMCHEONG.center, cityEv?.events ?? [], trainOn ? st : [], null, null, { events: evOn, night: false })],
    [evLayer, cityEv, st, trainOn, evOn, layers.shops],
  );
  const waitingCount = sync.pledges.filter((p) => !result.has(p.shop)).length;
  const litShops = useMemo(() => SHOPS.filter((s) => views.get(s.id)?.status === "lit"), [views]);

  // ── 변화 기록: 약속이 바뀌어 켜짐·꺼짐된 가게 ──
  const prev = useRef<Map<string, number> | null>(null);
  const seq = useRef(0);
  const resultKey = [...result].sort().join("|");
  useEffect(() => {
    const before = prev.current;
    prev.current = new Map(result);
    if (!before) return;
    const t = hms(Date.now());
    const items: FeedItem[] = [];
    for (const [id, u] of result) {
      const s = shopById.get(id);
      const was = before.get(id);
      if (!s || was === u) continue;
      items.push({ k: ++seq.current, t, id, on: true, text: `${shopName(s)} · ${hourLabel(u)} ${was === undefined ? "켜짐" : "변경"}` });
    }
    for (const [id] of before) {
      const s = shopById.get(id);
      if (s && !result.has(id)) items.push({ k: ++seq.current, t, id, on: false, text: `${shopName(s)} · 꺼짐` });
    }
    if (items.length) setFeed((f) => [...items.reverse(), ...f].slice(0, 8));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resultKey]);

  // ── 장면 만들기 (StrictMode 두 번 마운트에도 하나만) ──
  useEffect(() => {
    if (state === "nogl" || !mapRef.current || !creditsRef.current) return;
    let disposed = false;
    import("../twin/scene")
      .then((m) => {
        if (disposed || !mapRef.current || !creditsRef.current) return;
        try {
          twin.current = m.createTwin(mapRef.current, {
            credits: creditsRef.current,
            mobile: window.innerWidth < 768,
            reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches,
            onPick: (id) => setSelected(id),
            onOrbit: setOrbiting,
          });
          setState("ready");
        } catch (e) {
          console.error(e);
          setState("nogl");
        }
      })
      .catch((e) => {
        console.error(e);
        if (!disposed) setState("nogl");
      });
    return () => {
      disposed = true;
      twin.current?.destroy();
      twin.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 테마: 처음 + data-theme이 바뀔 때
  useEffect(() => {
    if (state !== "ready") return;
    const apply = () => twin.current?.setTheme(readTheme());
    apply();
    const mo = new MutationObserver(() => requestAnimationFrame(apply));
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "class", "style"] });
    return () => mo.disconnect();
  }, [state]);

  useEffect(() => void twin.current?.setShops(views, hour), [views, hour, state]);
  useEffect(() => void twin.current?.setLayers(layers), [layers, state]);
  useEffect(() => void twin.current?.setPOIs(pois), [pois, state]);
  useEffect(() => void twin.current?.setZones(layers.shops ? evLayer.zones : []), [evLayer, state, layers.shops]);
  useEffect(() => void twin.current?.setSelected(selected), [selected, state]);
  // 데스크톱 오른쪽 패널(392px / 접으면 88px)이 가리는 만큼 장면 중심을 옮긴다
  useEffect(() => void twin.current?.setInset(mobile ? 0 : panel ? 392 : 88), [panel, mobile, state]);

  // 첫 시점: 성립 가게 중심에서 비스듬히. 스스로 돌지는 않는다 — 회전은 [자동 회전] 버튼을 눌렀을 때만 (2026-12-18)
  const started = useRef(false);
  useEffect(() => {
    if (state !== "ready" || started.current) return;
    started.current = true;
    twin.current?.fly("lit", true);
  }, [state]);

  const fly = useCallback((p: Preset | { shop: string }) => twin.current?.fly(p), []);
  const pick = useCallback(
    (id: string) => {
      setSelected(id);
      fly({ shop: id });
      setSheet(false);
    },
    [fly],
  );

  // 단축키
  useTwinKeys({
    home: () => fly("alley"),
    lit: () => fly("lit"),
    top: () => fly("top"),
    play: () => !reduced && setPlaying((p) => !p),
    hour: setHour,
    extra: (k) => {
      if (k === "l") setPanel((p) => !p);
      else if (k === "escape") setSelected(null);
      else return false;
      return true;
    },
  });

  // ── 목록 ──
  const rank = (s: Shop) => {
    const v = views.get(s.id)!;
    return v.status === "lit" ? 0 : v.status === "waiting" ? 1 : v.status === "closed" ? 2 : 3;
  };
  const list = useMemo(() => {
    const q = query.trim();
    const rows = q ? SHOPS.filter((s) => `${s.addr} ${s.kind} ${s.cat}`.includes(q)) : [...SHOPS];
    return rows.sort((a, b) => (sortAZ ? a.addr.localeCompare(b.addr, "ko") : rank(a) - rank(b) || (views.get(b.id)?.until ?? 0) - (views.get(a.id)?.until ?? 0) || a.addr.localeCompare(b.addr, "ko")));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, sortAZ, views]);

  const sel = selected ? shopById.get(selected) : undefined;
  const selView = selected ? views.get(selected) : undefined;
  const summary = `삼청로 3D 지도 — ${hourLabel(hour)}에 불 켜진 가게 ${litCount}곳`;
  const syncLabel = sync.status === "ok" ? "LIVE" : sync.status === "local" ? "LOCAL" : sync.status === "loading" ? "SYNC" : "OFFLINE";
  const syncColor = sync.status === "ok" ? "var(--positive, #3fc07a)" : sync.status === "local" || sync.status === "loading" ? "var(--muted-foreground)" : "var(--destructive, #ef6b74)";
  const panelW = panel ? "md:right-[392px]" : "md:right-[88px]";

  if (state === "nogl")
    return (
      <div className="grid h-[calc(100dvh-57px)] w-full place-items-center bg-background p-6 text-foreground">
        <div className={cn(GLASS, "max-w-sm p-6 text-center")}>
          <Building className="mx-auto mb-3 size-8 text-muted-foreground" aria-hidden="true" />
          <p className="text-base font-semibold">3D를 지원하지 않는 기기예요</p>
          <a href="#/tonight" className="mt-4 inline-flex h-11 items-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground">
            오늘 밤 골목 보기
          </a>
        </div>
      </div>
    );

  const kpis = (
    <div className="grid grid-cols-4 gap-2 md:grid-cols-2">
      <Kpi icon={<Lightbulb className="text-lit" />} value={litCount} unit="곳" label="켜짐" accent />
      <Kpi icon={<Hourglass />} value={waitingCount} unit="곳" label="대기" />
      <Kpi icon={<Store />} value={sync.pledges.length} unit={`/${SHOPS.length}`} label="참여" />
      <Kpi icon={<Thermometer />} value={live?.congest ?? "—"} unit={live?.weather ? `${Math.round(live.weather.temp)}°` : ""} label={live ? "혼잡" : "혼잡"} title={live ? `${live.area.name} 실시간 혼잡도` : undefined} />
    </div>
  );

  return (
    <TooltipProvider delayDuration={200}>
      <div ref={rootRef} className="relative h-[calc(100dvh-57px)] w-full overflow-hidden bg-background text-foreground [&:fullscreen]:h-dvh">
        {/* 3D */}
        <div ref={mapRef} role="application" aria-label={summary} tabIndex={0} className="absolute inset-0 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset" />
        {state === "loading" && (
          <div className="pointer-events-none absolute inset-0 grid place-items-center" aria-live="polite">
            <span className="flex items-center gap-2 text-sm text-muted-foreground motion-safe:animate-pulse">
              <Building className="size-4" aria-hidden="true" /> 3D 불러오는 중
            </span>
          </div>
        )}
        <ul className="sr-only" aria-label={`${hourLabel(hour)}에 불 켜진 가게`}>
          {litShops.map((s) => (
            <li key={s.id}>
              {shopName(s)}, {hourLabel(views.get(s.id)!.until!)}까지
            </li>
          ))}
        </ul>

        {/* 왼쪽 위 카드 하나: 제목 · LIVE · 큰 숫자 · 도구(시점·회전·전체 화면·레이어) · 시각 · 지하철/행사 · 켜진 상권
            — 왼쪽 세로 도구 막대와 아래 시간 막대를 이 카드에 넣었다(2026-12-19 요청 "좌랑 하단에 있는 기능 상단에 넣어줘 패널 하나만 있게끔") */}
        <div className={cn(GLASS, "absolute left-2 top-2 z-10 max-h-[calc(100%-96px)] w-[calc(100%-16px)] overflow-y-auto px-2 py-2.5 sm:left-3 sm:top-3 sm:w-[min(360px,calc(100%-24px))] sm:px-3 md:left-4 md:top-4 md:max-h-[calc(100%-32px)] md:px-3.5 md:py-3")}>
          <div className="flex items-center gap-2">
            <h1 className="text-sm font-semibold md:text-[15px]">삼청로 디지털 트윈</h1>
            <span className="inline-flex items-center gap-1 rounded-full border border-border px-1.5 py-0.5 text-[10px] font-semibold tracking-wide tabular-nums" title={sync.lastOk ? `마지막 동기화 ${hms(sync.lastOk)}` : undefined}>
              <span className={cn("size-1.5 rounded-full", sync.status === "ok" && "motion-safe:animate-pulse")} style={{ background: syncColor }} aria-hidden="true" />
              {syncLabel}
              {sync.room && <span className="text-muted-foreground">· {sync.room}</span>}
            </span>
          </div>
          <p className="mt-1 flex items-baseline gap-1.5" aria-live="polite">
            <span className="text-3xl font-bold leading-none tabular-nums text-lit md:text-4xl">{litCount}</span>
            <span className="text-sm font-semibold">곳</span>
            <span className="text-xs text-muted-foreground">{hourLabel(hour)}</span>
          </p>
          <p className="mt-1 hidden items-center gap-2 text-[11px] text-muted-foreground tabular-nums sm:flex">
            {sync.lastOk && <span>{hms(sync.lastOk)}</span>}
            {live && (
              <span>
                {live.area.name} · {live.congest}
                {live.weather ? ` · ${Math.round(live.weather.temp)}°` : ""}
              </span>
            )}
          </p>
          <TwinTools
            top={() => fly("top")}
            orbiting={orbiting}
            setOrbit={(on) => twin.current?.setOrbit(on)}
            reduced={reduced}
            layerDefs={LAYER_DEFS}
            layers={layers}
            setLayers={setLayers}
            extra={<MapToggles train={trainOn} setTrain={setTrainOn} events={evOn} setEvents={setEvOn} />}
          />
          <DataLayers layers={layers} setLayers={setLayers} publicN={SAMCHEONG_PUBLIC_N} source={SAMCHEONG_PUBLIC_SOURCE} addedN={addedN} />
          <TimeBar
            hour={hour}
            setHour={setHour}
            playing={playing}
            setPlaying={setPlaying}
            reduced={reduced}
            legend={
              <ul className="mt-2 flex flex-wrap items-center gap-x-3 pb-0.5 pl-1 text-[11px] text-muted-foreground" aria-label="범례">
                <li className="flex items-center gap-1.5">
                  <Marker status="lit" /> 켜짐
                </li>
                <li className="flex items-center gap-1.5">
                  <Marker status="waiting" /> 대기
                </li>
                <li className="flex items-center gap-1.5">
                  <Marker status="none" /> 없음
                </li>
              </ul>
            }
          />
          <LitAreas current="samcheong" />
        </div>

        {/* 크레딧 (장면이 채운다) */}
        <div ref={creditsRef} className={cn("absolute bottom-[80px] right-2 z-10 max-w-[min(480px,70%)] rounded-md bg-background/70 px-1.5 py-0.5 text-right text-[10px] leading-tight text-muted-foreground md:bottom-4", panelW)} />

        {/* 오른쪽 패널 (데스크톱) · 아래 시트 (모바일) */}
        <aside
          aria-label="관제 패널"
          className={cn(
            GLASS,
            "absolute z-20 flex flex-col overflow-hidden",
            "inset-x-2 bottom-2 md:inset-x-auto md:bottom-4 md:right-4 md:top-4",
            panel ? "md:w-[360px]" : "md:w-14",
            sheet ? "max-h-[52dvh]" : "max-h-[64px] md:max-h-none",
          )}
        >
          {/* 모바일 손잡이 */}
          <button type="button" className="flex h-14 shrink-0 items-center gap-3 px-3 text-left md:hidden" aria-expanded={sheet} aria-label={sheet ? "패널 접기" : "패널 펼치기"} onClick={() => setSheet((s) => !s)}>
            <Lightbulb className="size-4 text-lit" aria-hidden="true" />
            <span className="text-sm font-semibold tabular-nums">{litCount}곳</span>
            <Hourglass className="size-4 text-muted-foreground" aria-hidden="true" />
            <span className="text-sm tabular-nums">{waitingCount}</span>
            {live && <span className="wrap-text text-xs text-muted-foreground">{live.congest}{live.weather ? ` · ${Math.round(live.weather.temp)}°` : ""}</span>}
            {sheet ? <ChevronDown className="ml-auto size-5" aria-hidden="true" /> : <ChevronUp className="ml-auto size-5" aria-hidden="true" />}
          </button>
          {/* 데스크톱 접기 */}
          <div className={cn("hidden shrink-0 items-center gap-1 p-1.5 md:flex", !panel && "flex-col")}>
            <IconBtn label={panel ? "패널 접기 (L)" : "패널 펼치기 (L)"} pressed={undefined} onClick={() => setPanel((p) => !p)}>
              {panel ? <PanelRightClose /> : <PanelRightOpen />}
            </IconBtn>
            {panel ? (
              <span className="text-sm font-semibold">관제</span>
            ) : (
              <div className="flex flex-col items-center gap-1 py-2 text-center" aria-live="polite">
                <Lightbulb className="size-4 text-lit" aria-hidden="true" />
                <span className="text-sm font-bold tabular-nums">{litCount}</span>
                <Hourglass className="mt-2 size-4 text-muted-foreground" aria-hidden="true" />
                <span className="text-sm tabular-nums">{waitingCount}</span>
              </div>
            )}
          </div>

          <div className={cn("min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-3 pb-3", panel ? "md:flex" : "md:hidden", sheet ? "flex" : "hidden")}>
            {kpis}

            {/* 사장님들이 신청한 이벤트 — 색 점 = 3D 바닥 구역 색 */}
            {samList.length > 0 && (
              <section aria-label="사장님들이 신청한 이벤트" className="rounded-lg border border-border/70 p-2">
                <h2 className="mb-1 flex flex-wrap items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                  <Store className="size-3.5" aria-hidden="true" /> 사장님들이 신청한 이벤트 {samList.length}건
                  <span className="font-normal">· 누르면 가게 목록</span>
                </h2>
                <ul className="grid gap-1">
                  {samList.map((ev) => (
                    <EventRow
                      key={ev.key}
                      ev={ev}
                      color={evLayer.colors.get(ev.key)}
                      onFly={(p) => {
                        twin.current?.fly(p);
                        setSheet(false);
                      }}
                    />
                  ))}
                </ul>
              </section>
            )}

            {/* 변화 기록 */}
            <section aria-label="변화 기록" className="rounded-lg border border-border/70 p-2">
              <h2 className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                <Activity className="size-3.5" aria-hidden="true" /> 변화
              </h2>
              <ol className="space-y-0.5 text-xs" aria-live="polite">
                {feed.length === 0 && <li className="wrap-text py-1 text-muted-foreground">가게가 약속을 켜거나 끄면 여기 떠요</li>}
                {feed.map((f) => (
                  <li key={f.k}>
                    <button type="button" onClick={() => pick(f.id)} className="flex min-h-8 w-full items-center gap-2 rounded-md px-1 text-left hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring">
                      <Marker status={f.on ? "lit" : "none"} />
                      <span className="min-w-0 flex-1 line-clamp-2 wrap-text">{f.text}</span>
                      <time className="shrink-0 tabular-nums text-muted-foreground">{f.t}</time>
                    </button>
                  </li>
                ))}
              </ol>
            </section>

            {/* 가게 목록 */}
            <section aria-label="가게 목록" className="flex min-h-0 flex-col">
              <div className="mb-1.5 flex items-center gap-1.5">
                <label className="relative flex-1">
                  <span className="sr-only">가게 찾기</span>
                  <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                  <input
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="주소·업종"
                    className="h-11 w-full rounded-lg border border-input bg-background/60 pl-9 pr-3 text-sm outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
                  />
                </label>
                <IconBtn label={sortAZ ? "상태순으로 정렬" : "주소순으로 정렬"} tip={sortAZ ? "주소순 → 상태순" : "상태순 → 주소순"} onClick={() => setSortAZ((s) => !s)}>
                  {sortAZ ? <ArrowDownAZ /> : <ArrowDownWideNarrow />}
                </IconBtn>
              </div>
              <ul className="-mx-1 min-h-0 flex-1 md:max-h-none">
                {list.map((s) => {
                  const v = views.get(s.id)!;
                  return (
                    <li key={s.id}>
                      <button
                        type="button"
                        aria-current={s.id === selected ? "true" : undefined}
                        onClick={() => pick(s.id)}
                        className={cn("flex h-11 w-full items-center gap-2.5 rounded-md px-2 text-left text-sm hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring", s.id === selected && "bg-accent")}
                      >
                        <Marker status={v.status} />
                        <span className="min-w-0 flex-1 line-clamp-2 wrap-text">
                          {s.addr} <span className="text-muted-foreground">{s.kind}</span>
                        </span>
                        <span className={cn("shrink-0 text-xs tabular-nums", v.status === "lit" ? "font-semibold text-lit" : "text-muted-foreground")}>
                          {v.until !== undefined ? hourLabel(v.until) : v.status === "waiting" ? "대기" : ""}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          </div>
        </aside>

        {/* 선택한 가게 */}
        {sel && selView && (
          <div className={cn(GLASS, "absolute inset-x-2 bottom-[80px] z-30 p-3 md:inset-x-auto md:bottom-4 md:left-4 md:w-80")} role="dialog" aria-label={shopName(sel)}>
            <div className="flex items-start gap-2">
              <Marker status={selView.status} className="mt-1.5" />
              <div className="min-w-0 flex-1">
                <p className="wrap-text text-sm font-semibold">{sel.addr}</p>
                <p className="text-xs text-muted-foreground">
                  {sel.kind}
                  {sel.cat && sel.cat !== sel.kind ? ` · ${sel.cat}` : ""}
                </p>
              </div>
              <Button variant="ghost" size="icon" className="-mr-1 -mt-1 rounded-lg" aria-label="닫기" onClick={() => setSelected(null)}>
                <X />
              </Button>
            </div>
            <p className="mt-1 text-sm">
              {selView.until !== undefined ? (
                <span className={selView.status === "lit" ? "font-semibold text-lit" : "text-muted-foreground"}>{hourLabel(selView.until)}까지</span>
              ) : selView.status === "waiting" ? (
                <span className="text-muted-foreground">대기 — 조건 미충족</span>
              ) : (
                <span className="text-muted-foreground">약속 없음</span>
              )}
            </p>
            <a href={naver(sel)} target="_blank" rel="noreferrer" className="mt-2 inline-flex h-11 items-center gap-1.5 rounded-lg px-1 text-sm font-semibold underline-offset-4 hover:underline">
              네이버 지도에서 메뉴 보기 <ExternalLink className="size-3.5" aria-hidden="true" />
            </a>
          </div>
        )}

      </div>
    </TooltipProvider>
  );
}

function Kpi({ icon, value, unit, label, accent, title }: { icon: ReactNode; value: ReactNode; unit?: string; label: string; accent?: boolean; title?: string }) {
  return (
    <div className="rounded-lg border border-border/70 bg-background/40 px-2 py-2 md:px-3" title={title}>
      <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground [&_svg]:size-3.5" aria-hidden="true">
        {icon}
        <span className="wrap-text">{label}</span>
      </div>
      <p className="mt-0.5 flex items-baseline gap-0.5">
        <span className={cn("wrap-text text-lg font-bold tabular-nums md:text-2xl", accent && "text-lit")}>{value}</span>
        {unit && <span className="text-xs text-muted-foreground">{unit}</span>}
        <span className="sr-only"> {label}</span>
      </p>
    </div>
  );
}
