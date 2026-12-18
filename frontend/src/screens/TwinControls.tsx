// 관제 3D 도구 — 시점·회전·전체 화면·레이어 버튼 줄 + 시각(21시~새벽 2시) 막대.
// 왼쪽 세로 도구 막대와 아래 시간 막대를 따로 띄우던 것을 왼쪽 위 카드 하나에 넣는다(2026-12-19 요청 "좌랑 하단에 있는 기능 상단에 넣어줘 패널 하나만 있게끔").
// 삼청로 골목 관제(Twin.tsx)와 모든 지역 3D 관제(TwinArea.tsx)가 같이 쓴다.
import { useCallback, useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { ArrowDownToDot, Keyboard, Lightbulb, Maximize, Minimize, Orbit, Pause, Play, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { hourLabel } from "../lib/model";
import type { Layers } from "../twin/scene";

export const H_MIN = 21, H_MAX = 26, H_DEFAULT = 22;
const STEP_MS = 1200;

export const KEYS: [string, string][] = [
  ["R", "처음 시점"],
  ["F", "켜진 가게"],
  ["T", "위에서"],
  ["P", "재생"],
  ["1–6", "21시~새벽 2시"],
  ["L", "패널"],
  ["Esc", "닫기"],
];

export function useMedia(q: string) {
  const [m, setM] = useState(() => typeof matchMedia !== "undefined" && matchMedia(q).matches);
  useEffect(() => {
    const mq = matchMedia(q);
    const on = () => setM(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, [q]);
  return m;
}

/** 시각 + 재생(1.2초마다 한 시간씩). 모션 줄이기면 재생을 끈다 */
export function useTwinTime() {
  const reduced = useMedia("(prefers-reduced-motion: reduce)");
  const [hour, setHour] = useState(H_DEFAULT);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    if (!playing || reduced) return;
    const t = setInterval(() => setHour((h) => (h >= H_MAX ? H_MIN : h + 1)), STEP_MS);
    return () => clearInterval(t);
  }, [playing, reduced]);
  useEffect(() => {
    if (reduced) setPlaying(false);
  }, [reduced]);
  return { hour, setHour, playing, setPlaying, reduced };
}

/** 관제 화면 전체(카드·패널 포함)를 전체 화면으로 */
export function useFullscreen(ref: RefObject<HTMLElement | null>) {
  const [full, setFull] = useState(false);
  useEffect(() => {
    const on = () => setFull(document.fullscreenElement === ref.current);
    document.addEventListener("fullscreenchange", on);
    return () => document.removeEventListener("fullscreenchange", on);
  }, [ref]);
  const toggle = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void ref.current?.requestFullscreen?.().catch(() => {});
  }, [ref]);
  return { full, toggle };
}

/** 단축키 R · F · T · P · 1–6 (+ 화면마다 더할 것) */
export function useTwinKeys(on: { home(): void; lit(): void; top(): void; play(): void; hour(h: number): void; extra?: (k: string) => boolean }) {
  const ref = useRef(on);
  ref.current = on;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable)) return;
      const k = e.key.toLowerCase();
      const h = ref.current;
      if (k === "r") h.home();
      else if (k === "f") h.lit();
      else if (k === "t") h.top();
      else if (k === "p") h.play();
      else if (/^[1-6]$/.test(k)) h.hour(H_MIN + Number(k) - 1);
      else if (!h.extra?.(k)) return;
      e.preventDefault();
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, []);
}

export function IconBtn({ label, tip, onClick, pressed, disabled, children, className, side = "bottom" }: { label: string; tip?: ReactNode; onClick(): void; pressed?: boolean; disabled?: boolean; children: ReactNode; className?: string; side?: "top" | "right" | "bottom" | "left" }) {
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
      <TooltipContent side={side}>{tip ?? label}</TooltipContent>
    </Tooltip>
  );
}

/** 도구 줄 칸막이 */
// 좁은 폰(344px)에서는 칸막이를 빼서 버튼 7개가 한 줄에 들어가게 한다
export const ToolSep = () => <span aria-hidden className="mx-0.5 hidden h-6 w-px shrink-0 bg-border sm:block" />;

export type LayerDef = { key: keyof Layers; label: string; icon: ReactNode };

/** 도구 한 줄 — 위에서 · 자동 회전 | 건물 · 도로 · 가게 점 | 지하철 · 행사 (2026-12-19 요청 "위에서, 자동회전, 건물, 도로, 가게점만 남겨 첫줄",
 *  같은 날 "지하철과 행사도 첫줄 버튼으로 올려줘" — extra로 MapToggles를 받는다). 좁은 폰에서는 다음 줄로 넘긴다.
 *  처음 시점·켜진 가게·전체 화면·단축키 버튼과 반딧불 레이어는 뺐다 — 단축키(R·F·T·P·1–6·L·Esc)는 그대로 듣는다 */
export function TwinTools({
  top,
  orbiting,
  setOrbit,
  reduced,
  layerDefs,
  layers,
  setLayers,
  extra,
}: {
  top(): void;
  orbiting: boolean;
  setOrbit(on: boolean): void;
  reduced: boolean;
  layerDefs: LayerDef[];
  layers: Layers;
  setLayers(f: (l: Layers) => Layers): void;
  /** 줄 끝에 더할 버튼(지하철 · 행사) */
  extra?: ReactNode;
}) {
  return (
    <div className="mt-3 flex flex-wrap items-center justify-between border-t sm:justify-start border-border/70 pt-2.5" role="toolbar" aria-label="시점과 레이어">
      <IconBtn label="위에서" tip="위에서 (T)" onClick={top}>
        <ArrowDownToDot />
      </IconBtn>
      <IconBtn label="자동 회전" tip={reduced ? "모션 줄이기 설정으로 꺼짐" : "자동 회전"} pressed={orbiting} disabled={reduced} onClick={() => setOrbit(!orbiting)}>
        <Orbit />
      </IconBtn>
      <ToolSep />
      {layerDefs.map((d) => (
        <IconBtn key={d.key} label={d.label} pressed={layers[d.key]} onClick={() => setLayers((l) => ({ ...l, [d.key]: !l[d.key] }))}>
          {d.icon}
        </IconBtn>
      ))}
      {extra}
    </div>
  );
}

/** 카드 안 시각 막대 — 윗줄 재생 · 지금 시각, 아랫줄 21시~새벽 2시 슬라이더(눈금 점 · 숫자가 손잡이 자리와 맞음) (+ 범례).
 *  2026-12-19 요청 "시간 슬라이더 깨져 있어 이쁘게": 시각 글자 칸이 48px로 고정이라 "새벽 1시"가 두 줄로 깨지고 눈금 숫자가 손잡이와 어긋나던 것을 고쳤다.
 *  불빛 색(--lit)은 켜진 가게에만 쓰므로 막대는 primary로 칠한다 */
const THUMB = 20; // 손잡이 지름(px) — Radix는 손잡이를 양 끝에서 반지름만큼 안쪽에 두므로 눈금도 같은 만큼 들인다
export function TimeBar({ hour, setHour, playing, setPlaying, reduced, legend }: { hour: number; setHour(h: number): void; playing: boolean; setPlaying(f: (p: boolean) => boolean): void; reduced: boolean; legend?: ReactNode }) {
  const sliderRef = useRef<HTMLDivElement>(null);
  // 슬라이더 손잡이에 이름 (Radix는 단일 값 손잡이에 aria-label을 안 넘긴다)
  useEffect(() => {
    const th = sliderRef.current?.querySelector('[role="slider"]');
    th?.setAttribute("aria-label", "시각");
    th?.setAttribute("aria-valuetext", hourLabel(hour));
  }, [hour]);
  const steps = Array.from({ length: H_MAX - H_MIN + 1 }, (_, i) => H_MIN + i);
  const at = (h: number) => `${((h - H_MIN) / (H_MAX - H_MIN)) * 100}%`;
  const inset = { marginInline: THUMB / 2 };
  return (
    <div className="mt-3 border-t border-border/70 pt-2.5">
      <div className="flex items-center gap-2">
        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="secondary" size="icon" className="shrink-0 rounded-full" aria-label={playing ? "멈춤" : "재생"} aria-pressed={playing} disabled={reduced} onClick={() => setPlaying((p) => !p)}>
              {playing ? <Pause className="fill-current" /> : <Play className="translate-x-px fill-current" />}
            </Button>
          </TooltipTrigger>
          <TooltipContent>{reduced ? "모션 줄이기 설정으로 꺼짐" : playing ? "멈춤 (P)" : "시간 흐름 재생 (P)"}</TooltipContent>
        </Tooltip>
        <p className="min-w-0 flex-1 leading-tight" aria-hidden="true">
          <span className="block whitespace-nowrap text-base font-bold tabular-nums">{hourLabel(hour)}</span>
          <span className="wrap-text block text-[11px] text-muted-foreground">{playing ? "한 시간씩 넘겨 보는 중" : "오늘 밤 시각"}</span>
        </p>
      </div>
      <div ref={sliderRef} className="relative mt-0.5">
        <Slider
          min={H_MIN}
          max={H_MAX}
          step={1}
          value={[hour]}
          onValueChange={(v) => setHour(v[0])}
          aria-label="시각"
          className="py-3 [&_[data-slot=slider-range]]:bg-primary [&_[data-slot=slider-thumb]]:size-5 [&_[data-slot=slider-thumb]]:border-[3px] [&_[data-slot=slider-thumb]]:border-background [&_[data-slot=slider-thumb]]:bg-primary [&_[data-slot=slider-thumb]]:shadow-md [&_[data-slot=slider-track]]:bg-foreground/15"
        />
        {/* 눈금 점 — 손잡이 자리에는 안 그린다 */}
        <div className="pointer-events-none absolute inset-y-0" style={{ left: 0, right: 0, ...inset }} aria-hidden="true">
          {steps.map((h) =>
            h === hour ? null : (
              <span key={h} className={cn("absolute top-1/2 size-1 -translate-x-1/2 -translate-y-1/2 rounded-full", h < hour ? "bg-background/80" : "bg-foreground/35")} style={{ left: at(h) }} />
            ),
          )}
        </div>
      </div>
      <div className="relative -mt-1.5 h-4 text-[11px] tabular-nums" style={inset} aria-hidden="true">
        {steps.map((h) => (
          <span key={h} className={cn("absolute -translate-x-1/2 whitespace-nowrap", h === hour ? "font-bold text-foreground" : "text-muted-foreground")} style={{ left: at(h) }}>
            {h > 24 ? h - 24 : h}
          </span>
        ))}
      </div>
      {legend}
    </div>
  );
}

/** 가게 데이터 두 층 — 사장님이 신청한 가게(약속·불빛 기둥·이벤트 구역)와 공공 데이터 가게(음식점 인허가 전체, 회색 점)를 따로 켜고 끈다.
 *  공공 데이터는 기본 꺼짐 — 버튼을 눌러야 보인다. 사장님이 가게 추가에서 적은 가게가 공공 데이터에 없으면 이 기기 지도 데이터에 더해(lib/addedShops.ts) 밝은 점으로 같이 보인다.
 *  (2026-12-19 요청 "가져온 데이터와 사장님들이 올린 데이터 구분해서 볼 수 있게" · "전체 가게도 기본은 꺼두는 걸로 하고 버튼으로 활성화") */
export function DataLayers({ layers, setLayers, publicN, source, addedN }: { layers: Layers; setLayers(f: (l: Layers) => Layers): void; /** 이 지도 안 공공 데이터 가게 수 */ publicN: number; /** "서울시 성동구 일반·휴게음식점 인허가" */ source: string; /** 사장님이 넣어 더한 가게 수 */ addedN: number }) {
  const row = (on: boolean, key: "shops" | "public", mark: ReactNode, title: string, sub: string) => (
    <button
      type="button"
      aria-pressed={on}
      onClick={() => setLayers((l) => ({ ...l, [key]: !l[key] }))}
      className={cn("flex min-h-11 w-full items-start gap-2 rounded-lg border px-2.5 py-1.5 text-left transition-colors", on ? "border-foreground/25 bg-accent" : "border-border text-muted-foreground hover:bg-secondary/70")}
    >
      <span className="mt-1 grid size-4 shrink-0 place-items-center" aria-hidden="true">
        {mark}
      </span>
      <span className="min-w-0 flex-1">
        <span className={cn("wrap-text block text-[13px] font-semibold", on && "text-foreground")}>{title}</span>
        <span className="wrap-text block text-[11px] leading-snug text-muted-foreground">{sub}</span>
      </span>
      <span className={cn("mt-0.5 shrink-0 rounded-full px-1.5 text-[10px] font-bold", on ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground")}>{on ? "켜짐" : "꺼짐"}</span>
    </button>
  );
  return (
    <div className="mt-3 grid gap-1.5 border-t border-border/70 pt-2.5" role="group" aria-label="가게 데이터">
      {row(layers.shops, "shops", <Lightbulb className="size-4" />, "사장님 신청 가게", "같이 늦게에 신청한 가게 · 기둥과 구역")}
      {publicN + addedN > 0 &&
        row(
          layers.public,
          "public",
          <span className="size-2.5 rounded-full bg-muted-foreground" />,
          `공공 데이터 가게 ${publicN.toLocaleString()}곳`,
          `${source} · 회색 점${addedN ? ` · 사장님이 넣어 더한 가게 ${addedN}곳은 밝은 점` : ""}`,
        )}
    </div>
  );
}
