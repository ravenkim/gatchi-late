// 막차 조각 — 역 검색(집·목적지), 집까지 가장 늦게 나서도 되는 길. 오늘 밤 흐름과 막차 탭이 같이 쓴다.
import { BusFront, Search, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NaverLink } from "@/app/bits";
import { cn } from "@/lib/utils";
import type { LatLon } from "../../lib/nearby";
import { nightBusFrom, nightRoutes } from "../../lib/nightBus";
import { search } from "../../lib/search";
import { allStations, clock, leftLabel, LINE_COLOR, MIN_PER_STOP, plusMin, SPARE_MIN, stationNames, type RouteResult, type StationNow } from "../../lib/transit";

/** 지금 탈 수 있는 막차 중 가장 늦은 것 */
export const lastBest = (st: StationNow[]) => st.filter((s) => s.latest).sort((a, b) => b.latest!.left - a.latest!.left)[0];

const DEST_KEY = "gatchi-late-recent-dest";
export function recentDest(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(DEST_KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string" && allStations[x]) : [];
  } catch {
    return [];
  }
}
export function saveDest(d: string) {
  try {
    localStorage.setItem(DEST_KEY, JSON.stringify([d, ...recentDest().filter((x) => x !== d)].slice(0, 3)));
  } catch {
    /* 저장 못 해도 됨 */
  }
}
const STN_ITEMS = stationNames.map((name) => ({ name, cat: allStations[name].join("·") }));

/** 역 입력 — 역 이름(초성도 됨) 자동완성 + 최근 3곳 */
export function DestPicker({ value, onPick, placeholder = "예: 연신내", label = "집 근처 지하철역 (초성도 돼요)", autoFocus = false }: { value: string; onPick: (d: string) => void; placeholder?: string; label?: string; autoFocus?: boolean }) {
  const [q, setQ] = useState(value);
  const [open, setOpen] = useState(false);
  useEffect(() => setQ(value), [value]);
  const hits = q.trim() && q !== value ? search(q.replace(/역$/, ""), STN_ITEMS, 6) : [];
  const recents = recentDest().filter((d) => d !== value);
  const choose = (d: string) => {
    setQ(d);
    setOpen(false);
    if (d) saveDest(d);
    onPick(d);
  };
  return (
    <div className="relative">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (hits[0]) choose(hits[0].name);
        }}
        className="relative"
      >
        <Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          placeholder={placeholder}
          aria-label={label}
          autoFocus={autoFocus}
          autoComplete="off"
          className="h-12 rounded-full bg-secondary pr-12 pl-12 text-base"
        />
        {q && (
          <Button type="button" variant="ghost" size="icon" className="absolute top-1/2 right-0.5 -translate-y-1/2" onClick={() => choose("")} aria-label="역 지우기">
            <X className="size-4" aria-hidden />
          </Button>
        )}
      </form>
      {open && hits.length > 0 && (
        <ul className="absolute inset-x-0 top-full z-30 mt-1 overflow-hidden rounded-2xl border border-border bg-popover p-1 shadow-xl" role="listbox" aria-label="역 고르기">
          {hits.map((h) => (
            <li key={h.name}>
              <button type="button" role="option" aria-selected={false} onMouseDown={(e) => e.preventDefault()} onClick={() => choose(h.name)} className="flex min-h-11 w-full items-center gap-2 rounded-xl px-3 text-left hover:bg-accent">
                <span className="font-medium">{h.name}역</span>
                <span className="ml-auto flex gap-1">
                  {allStations[h.name].slice(0, 3).map((l) => (
                    <span key={l} className="rounded-md px-1.5 text-[11px] font-bold text-white" style={{ background: LINE_COLOR[l] ?? "#777" }}>{l}</span>
                  ))}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {!q && recents.length > 0 && (
        <p className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
          최근
          {recents.map((d) => (
            <button key={d} type="button" onClick={() => choose(d)} className="press min-h-8 rounded-full border border-border px-3 font-medium text-foreground">{d}</button>
          ))}
        </p>
      )}
    </div>
  );
}

const LineTag = ({ line }: { line: string }) => (
  <span className="shrink-0 rounded-md px-1.5 text-[11px] font-bold text-white" style={{ background: LINE_COLOR[line] ?? "#777" }}>{line}</span>
);

/** 집까지 — 가장 늦게 탈 수 있는 역·열차, 나서야 할 시각 (한 번 갈아타는 길까지) */
export function RouteBox({ route, from = "여기서", center }: { route: RouteResult; from?: string; center?: LatLon }) {
  const [best, ...rest] = route.routes;
  const bus = center && <NightBusLine center={center} home={route.dest} className="mt-3 border-t border-border pt-3" />;
  if (!best)
    return (
      <div className="mt-3 rounded-2xl bg-secondary p-4 text-sm">
        <p>
          근처 역에서 <b>{route.dest}역</b>({route.lines.join("·")})까지 한 번 갈아타서 가는 막차를 못 찾았어요.
        </p>
        <p className="mt-1 text-muted-foreground">두 번 이상 갈아타야 할 수 있어요. 길찾기로 확인해 주세요.</p>
        <NaverLink query={`${route.dest}역`} label="네이버 지도" className="mt-1" />
        {bus}
      </div>
    );
  if (best.train.left < 0)
    return (
      <div className="mt-3 rounded-2xl bg-secondary p-4 text-sm">
        <p><b>오늘 {route.dest}까지 가는 막차는 끝났어요</b> — 심야버스·택시를 이용하세요.</p>
        {center ? <NightBusLine center={center} home={route.dest} ended className="mt-2" /> : <NaverLink query={`${route.dest}역`} label="네이버 지도" className="mt-1" />}
      </div>
    );
  const leave = plusMin(best.train.t, -(best.from.walk + SPARE_MIN));
  return (
    <div className="mt-3 rounded-2xl border border-border bg-secondary/60 p-4" aria-live="polite">
      <p className="text-xs font-semibold text-muted-foreground">집({route.dest})까지 — {from} 가장 늦게 나서도 되는 길</p>
      <p className="mt-1 flex flex-wrap items-baseline gap-x-2 text-lg font-bold">
        <LineTag line={best.from.st.line} />
        {best.from.st.name}역 {best.train.est && <span className="text-sm font-semibold text-muted-foreground">늦어도</span>}
        <span className="tabular-nums">{clock(best.train.t)}</span>
        <span className="wrap-text">{best.train.est ? `${best.train.dest} 방면` : `${best.train.dest}행`}</span>
      </p>
      {best.via && (
        <p className="mt-1 flex flex-wrap items-baseline gap-x-1.5 text-[15px]">
          <span className="text-muted-foreground">→ {best.via.name}에서 갈아타기</span>
          <LineTag line={best.via.line} />
          <b className="tabular-nums">{clock(best.via.train.t)}</b> {best.via.train.dest}행 <span className="text-xs text-muted-foreground">(막차)</span>
        </p>
      )}
      <p className="mt-0.5 text-sm text-muted-foreground tabular-nums">
        {best.stops}정거장 · 약 {best.ride}분 · 도착 약 {best.via ? plusMin(best.via.train.t, best.via.stops * MIN_PER_STOP) : plusMin(best.train.t, best.ride)}
      </p>
      <p className="mt-2 text-[15px]">
        {best.leaveIn >= 0 ? (
          <>{from} <b className="tabular-nums">{leave}</b>엔 나서세요 <span className="text-muted-foreground">· 역까지 걸어서 {best.from.walk}분 + 여유 {SPARE_MIN}분{best.leaveIn <= 120 && ` · ${leftLabel(best.leaveIn)} 남음`}</span></>
        ) : (
          <><b>지금 바로 나서야 해요</b> <span className="text-muted-foreground">· 역까지 걸어서 {best.from.walk}분</span></>
        )}
      </p>
      {rest.length > 0 && (
        <ul className="mt-2 grid gap-0.5 text-sm text-muted-foreground">
          {rest.slice(0, 3).map((r) => (
            <li key={r.from.st.id} className={cn("wrap-text tabular-nums", r.train.left < 0 && "line-through")}>
              또는 {r.from.st.name}역 {r.train.est ? "늦어도 " : ""}{clock(r.train.t)}{r.via ? ` → ${r.via.name} 갈아타기` : ` ${r.train.dest}행`} · 걸어서 {r.from.walk}분
            </li>
          ))}
        </ul>
      )}
      {bus}
    </div>
  );
}

/**
 * 심야버스 한 줄 — 여기서 가장 가까운 N버스 정류장. 집 역 근처에도 서는 노선이 있으면 그 정류장을 먼저.
 * 정류장 순서·배차는 데이터에 없어 방향과 시각은 길찾기로 넘긴다 (src/lib/nightBus.ts).
 */
export function NightBusLine({ center, home, ended = false, className }: { center: LatLon; home?: string; ended?: boolean; className?: string }) {
  const nb = nightBusFrom(center, home);
  if (!nb) return null; // 걸어갈 곳에 정류장이 없으면 줄을 두지 않는다
  return (
    <div className={cn("text-sm", className)}>
      <p className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
        <BusFront className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        <span className="font-semibold">{ended ? "심야버스" : "막차를 놓치면 심야버스"}</span>
        {nb.routes.slice(0, 3).map((r) => (
          <span key={r} className="rounded-md border border-border px-1.5 text-xs font-bold whitespace-nowrap">
            {r} <span className="font-normal text-muted-foreground">{nightRoutes[r]}</span>
          </span>
        ))}
      </p>
      <p className="mt-1 wrap-text text-muted-foreground">
        {nb.stop.name} 정류장까지 걸어서 {nb.walk}분
        {home && (nb.toHome ? ` · ${home}역 근처에도 서요` : ` · ${home}역 근처에 서는 노선은 없어요`)}
        {" · "}방향·배차는 길찾기로 확인
      </p>
      <NaverLink query={`${nb.stop.name} 정류장`} label="정류장 지도" />
    </div>
  );
}
