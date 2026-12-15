// 관제 — 삼청로 3D 디지털 트윈 (#/twin). 서울시 관제 화면용, 데스크톱 우선(1440~1920), 390 폭에서도 쓸 수 있게.
// 장면(Cesium)은 src/twin/scene.ts — 여기서 동적 import해 다른 화면 번들에는 cesium이 들어가지 않는다.
// 정적 파일(Workers 등)은 public/cesium/ (scripts/copy-cesium.mjs). ion은 쓰지 않는다.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  Activity,
  ArrowDownAZ,
  ArrowDownToDot,
  ArrowDownWideNarrow,
  Building,
  ChevronDown,
  ChevronUp,
  CircleDot,
  ExternalLink,
  Hourglass,
  Keyboard,
  Layers as LayersIcon,
  Lightbulb,
  Map as MapIcon,
  Maximize,
  Minimize,
  Orbit,
  PanelRightClose,
  PanelRightOpen,
  Pause,
  Play,
  RotateCcw,
  Route,
  Search,
  Store,
  Thermometer,
  X,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { demo, shopById, type Shop } from "../store";
import { useSync } from "../sync";
import { openAtLeast, resolve } from "../lib/match";
import { hourLabel } from "../lib/model";
import { useLive } from "../useLive";
import type { Layers, Preset, RGBA, ShopView, Theme, TwinScene } from "../twin/scene";

const H_MIN = 21, H_MAX = 26, H_DEFAULT = 22, STEP_MS = 1200;
const SHOPS = demo.alley.shops;
const GLASS = "bg-card/80 backdrop-blur-md border border-border text-foreground rounded-xl shadow-lg";

// ── 테마: CSS 변수(어떤 색 문법이든) → RGBA ────────────────────────────
let probe: CanvasRenderingContext2D | null = null;
function toRGBA(css: string, fallback: string): RGBA {
  probe ??= Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d", { willReadFrequently: true });
  if (!probe) return [128, 128, 128, 255];
  const paint = (v: string) => {
    probe!.clearRect(0, 0, 1, 1);
    probe!.fillStyle = "#000";
    probe!.fillStyle = v; // 못 읽는 값이면 이전 값(#000)이 남는다
    probe!.fillRect(0, 0, 1, 1);
    return Array.from(probe!.getImageData(0, 0, 1, 1).data) as RGBA;
  };
  const v = css.trim();
  if (v && CSS.supports("color", v)) return paint(v);
  return paint(fallback);
}
function readTheme(): Theme {
  const root = document.documentElement;
  const cs = getComputedStyle(root);
  const v = (name: string, fb: string) => toRGBA(cs.getPropertyValue(name), fb);
  const background = v("--background", "#0e0d0c");
  const lumBg = (0.2126 * background[0] + 0.7152 * background[1] + 0.0722 * background[2]) / 255;
  return {
    lit: v("--lit", "#f2b33d"),
    background,
    foreground: v("--foreground", "#fafaf9"),
    muted: v("--muted-foreground", "#b4aea8"),
    border: v("--border", "#2e2b28"),
    dot: v("--dot", "#5c5853"),
    street: v("--street", "#4a4641"),
    light: root.dataset.theme === "day" || lumBg > 0.6,
  };
}

function webglOK() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

function useMedia(q: string) {
  const [m, setM] = useState(() => typeof matchMedia !== "undefined" && matchMedia(q).matches);
  useEffect(() => {
    const mq = matchMedia(q);
    const on = () => setM(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, [q]);
  return m;
}

const hms = (t: number) => new Date(t).toLocaleTimeString("ko-KR", { hour12: false, hour: "2-digit", minute: "2-digit", second: "2-digit" });
const shopName = (s: Shop) => `${s.addr} ${s.kind}`;
const naver = (s: Shop) => `https://map.naver.com/p/search/${encodeURIComponent("삼청동 " + s.addr)}`;

type FeedItem = { k: number; t: string; id: string; text: string; on: boolean };
const LAYER_DEFS: { key: keyof Layers; label: string; icon: ReactNode }[] = [
  { key: "buildings", label: "건물", icon: <Building /> },
  { key: "shops", label: "가게 점", icon: <CircleDot /> },
  { key: "pillars", label: "빛기둥", icon: <Zap /> },
  { key: "streets", label: "도로", icon: <Route /> },
  { key: "basemap", label: "지도 배경", icon: <MapIcon /> },
];
const KEYS: [string, string][] = [
  ["R", "처음 시점"],
  ["F", "성립 가게"],
  ["T", "위에서"],
  ["P", "재생"],
  ["1–6", "21시~새벽 2시"],
  ["L", "패널"],
  ["Esc", "닫기"],
];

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

function IconBtn({ label, tip, onClick, pressed, disabled, children, className }: { label: string; tip?: ReactNode; onClick(): void; pressed?: boolean; disabled?: boolean; children: ReactNode; className?: string }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label={label}
          aria-pressed={pressed}
          disabled={disabled}
          onClick={onClick}
          className={cn("rounded-lg text-foreground", pressed === false && "text-muted-foreground opacity-70", pressed && "bg-accent", className)}
        >
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent side="right">{tip ?? label}</TooltipContent>
    </Tooltip>
  );
}

export function Twin() {
  const rootRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<HTMLDivElement>(null);
  const creditsRef = useRef<HTMLDivElement>(null);
  const sliderRef = useRef<HTMLDivElement>(null);
  const twin = useRef<TwinScene | null>(null);
  const reduced = useMedia("(prefers-reduced-motion: reduce)");
  const mobile = !useMedia("(min-width: 768px)");

  const sync = useSync();
  const live = useLive();
  const [hour, setHour] = useState(H_DEFAULT);
  const [playing, setPlaying] = useState(false);
  const [orbiting, setOrbiting] = useState(false);
  const [state, setState] = useState<"loading" | "ready" | "nogl">(() => (webglOK() ? "loading" : "nogl"));
  const [selected, setSelected] = useState<string | null>(null);
  const [layers, setLayers] = useState<Layers>({ buildings: true, shops: true, pillars: true, streets: true, basemap: true });
  const [panel, setPanel] = useState(true);
  const [sheet, setSheet] = useState(false); // 모바일 아래 패널 펼침
  const [layersOpen, setLayersOpen] = useState(false); // 모바일 레이어 줄
  const [query, setQuery] = useState("");
  const [sortAZ, setSortAZ] = useState(false);
  const [full, setFull] = useState(false);
  const [feed, setFeed] = useState<FeedItem[]>([]);

  // ── 약속 → 가게 상태 ──
  const result = useMemo(() => resolve(sync.pledges), [sync.pledges]);
  const pledged = useMemo(() => new Set(sync.pledges.map((p) => p.shop)), [sync.pledges]);
  const views = useMemo(() => {
    const m = new Map<string, ShopView>();
    for (const s of SHOPS) {
      const u = result.get(s.id);
      m.set(s.id, u !== undefined ? { status: u >= hour ? "lit" : "closed", until: u } : { status: pledged.has(s.id) ? "waiting" : "none" });
    }
    return m;
  }, [result, pledged, hour]);
  const litCount = openAtLeast(result, hour);
  const waitingCount = sync.pledges.filter((p) => !result.has(p.shop)).length;
  const litShops = useMemo(() => SHOPS.filter((s) => views.get(s.id)?.status === "lit"), [views]);

  // ── 변화 기록: 약속이 바뀌어 점등·소등된 가게 ──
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
      items.push({ k: ++seq.current, t, id, on: true, text: `${shopName(s)} · ${hourLabel(u)} ${was === undefined ? "점등" : "변경"}` });
    }
    for (const [id] of before) {
      const s = shopById.get(id);
      if (s && !result.has(id)) items.push({ k: ++seq.current, t, id, on: false, text: `${shopName(s)} · 소등` });
    }
    if (items.length) setFeed((f) => [...items.reverse(), ...f].slice(0, 8));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resultKey]);

  // ── 장면 만들기 (StrictMode 두 번 마운트에도 하나만) ──
  useEffect(() => {
    if (state === "nogl" || !mapRef.current || !creditsRef.current) return;
    let disposed = false;
    (window as unknown as { CESIUM_BASE_URL: string }).CESIUM_BASE_URL = `${import.meta.env.BASE_URL}cesium/`;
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
  useEffect(() => void twin.current?.setSelected(selected), [selected, state]);

  // 첫 시점: 성립 가게 중심에서 비스듬히, 그다음 천천히 회전(모션 줄이기면 안 함)
  const started = useRef(false);
  useEffect(() => {
    if (state !== "ready" || started.current) return;
    started.current = true;
    twin.current?.fly("lit", true);
    if (!reduced) {
      const t = setTimeout(() => twin.current?.setOrbit(true), 1500);
      return () => clearTimeout(t);
    }
  }, [state, reduced]);

  // 재생: 1.2초마다 한 시간씩
  useEffect(() => {
    if (!playing || reduced) return;
    const t = setInterval(() => setHour((h) => (h >= H_MAX ? H_MIN : h + 1)), STEP_MS);
    return () => clearInterval(t);
  }, [playing, reduced]);
  useEffect(() => {
    if (reduced) setPlaying(false);
  }, [reduced]);

  // 슬라이더 손잡이에 이름 (Radix는 단일 값 손잡이에 aria-label을 안 넘긴다)
  useEffect(() => {
    const th = sliderRef.current?.querySelector('[role="slider"]');
    th?.setAttribute("aria-label", "시각");
    th?.setAttribute("aria-valuetext", hourLabel(hour));
  }, [hour]);

  // 전체 화면
  useEffect(() => {
    const on = () => setFull(document.fullscreenElement === rootRef.current);
    document.addEventListener("fullscreenchange", on);
    return () => document.removeEventListener("fullscreenchange", on);
  }, []);
  const toggleFull = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void rootRef.current?.requestFullscreen?.().catch(() => {});
  }, []);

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
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable)) return;
      const k = e.key.toLowerCase();
      if (k === "r") fly("alley");
      else if (k === "f") fly("lit");
      else if (k === "t") fly("top");
      else if (k === "p") !reduced && setPlaying((p) => !p);
      else if (k === "l") setPanel((p) => !p);
      else if (k === "escape") setSelected(null);
      else if (/^[1-6]$/.test(k)) setHour(H_MIN + Number(k) - 1);
      else return;
      e.preventDefault();
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [fly, reduced]);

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
      <div className="grid h-[calc(100dvh-56px)] w-full place-items-center bg-background p-6 text-foreground">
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
      <Kpi icon={<Lightbulb className="text-lit" />} value={litCount} unit="곳" label="점등" accent />
      <Kpi icon={<Hourglass />} value={waitingCount} unit="곳" label="대기" />
      <Kpi icon={<Store />} value={sync.pledges.length} unit={`/${SHOPS.length}`} label="참여" />
      <Kpi icon={<Thermometer />} value={live?.congest ?? "—"} unit={live?.weather ? `${Math.round(live.weather.temp)}°` : ""} label={live ? "혼잡" : "혼잡"} title={live ? `${live.area.name} 실시간 혼잡도` : undefined} />
    </div>
  );

  return (
    <TooltipProvider delayDuration={200}>
      <div ref={rootRef} className="relative h-[calc(100dvh-56px)] w-full overflow-hidden bg-background text-foreground [&:fullscreen]:h-dvh">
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

        {/* 왼쪽 위: 제목 · LIVE · 큰 숫자 */}
        <div className={cn(GLASS, "absolute left-3 top-3 z-10 px-3.5 py-2.5 md:left-4 md:top-4 md:px-4 md:py-3")}>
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
        </div>

        {/* 왼쪽 도구: 시점 · 회전 · 전체 화면 · 레이어 */}
        <div className="absolute left-3 top-[104px] z-10 flex flex-col gap-2 md:left-4 md:top-[128px]">
          <div className={cn(GLASS, "flex gap-0.5 p-1 md:flex-col")} role="toolbar" aria-label="시점">
            <IconBtn label="전체 골목" tip="전체 골목 (R)" onClick={() => fly("alley")}>
              <RotateCcw />
            </IconBtn>
            <IconBtn label="성립 가게" tip="성립 가게 (F)" onClick={() => fly("lit")}>
              <Lightbulb />
            </IconBtn>
            <IconBtn label="위에서" tip="위에서 (T)" onClick={() => fly("top")}>
              <ArrowDownToDot />
            </IconBtn>
            <IconBtn label="자동 회전" tip={reduced ? "모션 줄이기 설정으로 꺼짐" : "자동 회전"} pressed={orbiting} disabled={reduced} onClick={() => twin.current?.setOrbit(!orbiting)}>
              <Orbit />
            </IconBtn>
            <IconBtn label={full ? "전체 화면 끝내기" : "전체 화면"} onClick={toggleFull}>
              {full ? <Minimize /> : <Maximize />}
            </IconBtn>
            <IconBtn label="레이어" pressed={layersOpen} onClick={() => setLayersOpen((o) => !o)} className="md:hidden">
              <LayersIcon />
            </IconBtn>
            <IconBtn
              label="단축키"
              className="hidden md:inline-flex"
              onClick={() => {}}
              tip={
                <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5">
                  {KEYS.map(([k, d]) => (
                    <div key={k} className="contents">
                      <dt className="font-mono font-semibold">{k}</dt>
                      <dd>{d}</dd>
                    </div>
                  ))}
                </dl>
              }
            >
              <Keyboard />
            </IconBtn>
          </div>
          <div className={cn(GLASS, "gap-0.5 p-1 md:flex md:flex-col", layersOpen ? "flex" : "hidden")} role="toolbar" aria-label="레이어">
            {LAYER_DEFS.map((d) => (
              <IconBtn key={d.key} label={d.label} pressed={layers[d.key]} onClick={() => setLayers((l) => ({ ...l, [d.key]: !l[d.key] }))}>
                {d.icon}
              </IconBtn>
            ))}
          </div>
        </div>

        {/* 크레딧 (Cesium이 채운다) */}
        <div ref={creditsRef} className={cn("absolute bottom-[144px] right-2 z-10 w-[min(480px,70%)] text-right text-[10px] leading-tight text-muted-foreground opacity-80 md:bottom-[92px] [&_.cesium-widget-credits]:static [&_.cesium-widget-credits]:block [&_.cesium-widget-credits]:text-[10px] [&_.cesium-credit-expand-link]:hidden [&_a]:underline [&_img]:inline [&_img]:h-3 [&_img]:align-middle", panelW)} />

        {/* 오른쪽 패널 (데스크톱) · 아래 시트 (모바일) */}
        <aside
          aria-label="관제 패널"
          className={cn(
            GLASS,
            "absolute z-20 flex flex-col overflow-hidden",
            "inset-x-2 bottom-[76px] md:inset-x-auto md:bottom-4 md:right-4 md:top-4",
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
            {live && <span className="truncate text-xs text-muted-foreground">{live.congest}{live.weather ? ` · ${Math.round(live.weather.temp)}°` : ""}</span>}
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

            {/* 변화 기록 */}
            <section aria-label="변화 기록" className="rounded-lg border border-border/70 p-2">
              <h2 className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                <Activity className="size-3.5" aria-hidden="true" /> 변화
              </h2>
              <ol className="space-y-0.5 text-xs" aria-live="polite">
                {feed.length === 0 && <li className="py-1 text-muted-foreground">—</li>}
                {feed.map((f) => (
                  <li key={f.k}>
                    <button type="button" onClick={() => pick(f.id)} className="flex min-h-8 w-full items-center gap-2 rounded-md px-1 text-left hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring">
                      <Marker status={f.on ? "lit" : "none"} />
                      <span className="min-w-0 flex-1 truncate">{f.text}</span>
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
                        <span className="min-w-0 flex-1 truncate">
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
          <div className={cn(GLASS, "absolute inset-x-2 bottom-[148px] z-30 p-3 md:inset-x-auto md:bottom-[92px] md:left-[84px] md:w-80")} role="dialog" aria-label={shopName(sel)}>
            <div className="flex items-start gap-2">
              <Marker status={selView.status} className="mt-1.5" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{sel.addr}</p>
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

        {/* 아래: 시각 */}
        <div className={cn(GLASS, "absolute inset-x-2 bottom-2 z-20 flex h-[64px] items-center gap-2 px-2 md:left-4 md:bottom-4 md:gap-4 md:px-3", panelW)}>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="ghost" size="icon" className="rounded-lg" aria-label={playing ? "멈춤" : "재생"} aria-pressed={playing} disabled={reduced} onClick={() => setPlaying((p) => !p)}>
                {playing ? <Pause /> : <Play />}
              </Button>
            </TooltipTrigger>
            <TooltipContent>{reduced ? "모션 줄이기 설정으로 꺼짐" : playing ? "멈춤 (P)" : "시간 흐름 재생 (P)"}</TooltipContent>
          </Tooltip>
          <span className="w-[68px] shrink-0 text-center text-base font-bold tabular-nums md:w-[76px] md:text-lg" aria-hidden="true">
            {hourLabel(hour)}
          </span>
          <div ref={sliderRef} className="flex h-11 min-w-0 flex-1 flex-col justify-center">
            <Slider min={H_MIN} max={H_MAX} step={1} value={[hour]} onValueChange={(v) => setHour(v[0])} aria-label="시각" className="[&_[data-slot=slider-range]]:bg-lit [&_[data-slot=slider-thumb]]:size-5 [&_[data-slot=slider-thumb]]:border-lit" />
            <div className="mt-1.5 flex justify-between px-0.5 text-[10px] tabular-nums text-muted-foreground" aria-hidden="true">
              {Array.from({ length: H_MAX - H_MIN + 1 }, (_, i) => (
                <span key={i}>{H_MIN + i > 24 ? H_MIN + i - 24 : H_MIN + i}</span>
              ))}
            </div>
          </div>
          {/* 범례 */}
          <ul className="hidden shrink-0 items-center gap-3 text-xs text-muted-foreground lg:flex" aria-label="범례">
            <li className="flex items-center gap-1.5">
              <Marker status="lit" /> 점등
            </li>
            <li className="flex items-center gap-1.5">
              <Marker status="waiting" /> 대기
            </li>
            <li className="flex items-center gap-1.5">
              <Marker status="none" /> 없음
            </li>
          </ul>
        </div>
      </div>
    </TooltipProvider>
  );
}

function Kpi({ icon, value, unit, label, accent, title }: { icon: ReactNode; value: ReactNode; unit?: string; label: string; accent?: boolean; title?: string }) {
  return (
    <div className="rounded-lg border border-border/70 bg-background/40 px-2 py-2 md:px-3" title={title}>
      <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground [&_svg]:size-3.5" aria-hidden="true">
        {icon}
        <span className="truncate">{label}</span>
      </div>
      <p className="mt-0.5 flex items-baseline gap-0.5">
        <span className={cn("truncate text-lg font-bold tabular-nums md:text-2xl", accent && "text-lit")}>{value}</span>
        {unit && <span className="text-xs text-muted-foreground">{unit}</span>}
        <span className="sr-only"> {label}</span>
      </p>
    </div>
  );
}
