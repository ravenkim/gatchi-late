// 관제 — 핫플 지역 3D (#/twin?area=POI014). 삼청동 골목 관제(Twin.tsx)와 같은 장면에 그 지역의 실제 건물·지형·도로를 그린다.
// 핫플 지역에는 '같이 늦게' 약속이 없으므로 가게·빛기둥 대신 상권 밤 매출·실시간 혼잡·근처 역 막차·오늘 행사를 본다.
import { ChevronDown, ChevronUp, Flame, MapPinned, PartyPopper, Plus, Trash2, TrainFront, Users } from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { spots, type Spot } from "../lib/area";
import { pct } from "../lib/model";
import { howFar } from "../lib/geo";
import { meters, nearbyEvents } from "../lib/nearby";
import { clock, leftLabel, LINE_COLOR, stationsNow } from "../lib/transit";
import { href, useSync } from "../sync";
import { areas3d, type Area3D } from "../twin/areas";
import { removeCustom, useCustomAreas, type CustomArea } from "../twin/customAreas";
import { spotPOIs } from "../twin/pois";
import type { ShopView } from "../twin/scene";
import { Alley3D } from "../ui/Alley3D";
import { useArea, useEvents } from "../useCity";

const GLASS = "bg-card/80 backdrop-blur-md border border-border text-foreground rounded-xl shadow-lg";
const PANEL_W = 392;

const ADD = "__add";

/** 관제 지역 고르기 — 삼청동 골목(같이 늦게) + 핫플 3D 8곳 + 이 기기에서 추가한 지역 · 맨 끝 '지역 추가' */
export function AreaSwitch({ value }: { value: string }) {
  const { room } = useSync();
  const custom = useCustomAreas();
  const go = (v: string) => (location.hash = href("/twin", room, null, v === "samcheong" ? undefined : { area: v }).slice(1));
  // 골목 추가는 따로 페이지(#/twin?tab=add) — 보던 지역을 area로 붙여 두어 뒤로 가면 그리로 돌아온다
  const toAdd = () => (location.hash = href("/twin", room, "add", value === "samcheong" ? undefined : { area: value }).slice(1));
  return (
    <>
      <div className="mt-1.5 flex items-center gap-1.5">
        <label className="flex min-w-0 flex-1 items-center gap-1.5 text-xs text-muted-foreground">
          <MapPinned className="size-3.5 shrink-0" aria-hidden />
          <span className="sr-only">관제할 지역</span>
          <select
            value={value}
            onChange={(e) => (e.target.value === ADD ? toAdd() : go(e.target.value))}
            className="min-h-11 min-w-0 flex-1 rounded-lg border border-border bg-background/70 px-2 text-sm font-semibold text-foreground"
          >
            <option value="samcheong">삼청로 · 같이 늦게 골목</option>
            {areas3d.map((a) => (
              <option key={a.code} value={a.code}>
                {a.name}
              </option>
            ))}
            {custom.length > 0 && (
              <optgroup label="추가한 지역">
                {custom.map((a) => (
                  <option key={a.code} value={a.code}>
                    {a.name}
                  </option>
                ))}
              </optgroup>
            )}
            <option value={ADD}>＋ 골목 추가…</option>
          </select>
        </label>
        <button
          type="button"
          onClick={toAdd}
          aria-label="관제할 골목 추가"
          title="골목 추가"
          className="grid size-11 shrink-0 place-items-center rounded-lg border border-border bg-background/70 text-foreground hover:bg-secondary"
        >
          <Plus className="size-4" aria-hidden />
        </button>
      </div>
    </>
  );
}

/** 관제 목록에 올릴 상권 — 지역 가운데에서 이 안 (상자 900m보다 조금 넓게, 3D는 받침대 가장자리로 당겨 보여 준다) */
const SPOT_M = 800;

export function TwinArea({ area }: { area: Area3D }) {
  const center = useMemo(() => ({ lat: (area.bbox.south + area.bbox.north) / 2, lon: (area.bbox.west + area.bbox.east) / 2 }), [area]);
  const [focus, setFocus] = useState<Spot | null>(null);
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

  const inside = useMemo(() => spots.filter((s) => meters(s, center) <= SPOT_M).sort((a, b) => b.salesRet - a.salesRet), [center]);
  const st = useMemo(() => stationsNow(now, center, 900), [now, center]);
  const stOne = useMemo(() => st.filter((s, i) => st.findIndex((x) => x.st.name === s.st.name) === i).slice(0, 4), [st]);
  const evs = useMemo(() => nearbyEvents(events, center, 900).slice(0, 4), [events, center]);
  const pois = useMemo(() => spotPOIs(center, events, st, null), [center, events, st]);
  const noViews = useMemo(() => new Map<string, ShopView>(), []);
  const avg = inside.length ? inside.reduce((n, s) => n + s.salesRet, 0) / inside.length : null;

  const body = (
    <div className="grid gap-3 overflow-y-auto p-3">
      <div className="grid grid-cols-2 gap-2">
        <Kpi icon={<Users />} value={live?.congest ?? "—"} label={live?.ppl ? `지금 ${live.ppl.min.toLocaleString()}~${live.ppl.max.toLocaleString()}명` : /^POI/.test(area.code) ? "실시간 혼잡" : "실시간 혼잡 · 핫플 지역만"} />
        <Kpi icon={<Flame />} value={avg == null ? "—" : pct(avg)} label={`밤에 남는 매출 · 둘레 800m 상권 ${inside.length}곳 평균`} />
      </div>

      <Section title="늦게까지 붐비는 상권" icon={<Flame />} note="누르면 그 상권으로 날아가요">
        {inside.length ? (
          <ul className="grid gap-1">
            {inside.map((s) => (
              <li key={s.cd}>
                <button
                  type="button"
                  aria-pressed={focus?.cd === s.cd}
                  onClick={() => {
                    setFocus(s);
                    setSheet(false);
                  }}
                  className={cn("flex min-h-11 w-full flex-col items-start rounded-lg px-2 py-1.5 text-left hover:bg-secondary/70", focus?.cd === s.cd && "bg-secondary")}
                >
                  <span className="wrap-text text-sm font-semibold">{s.name}</span>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    밤 매출 {pct(s.salesRet)} · 사람 {pct(s.popRet)} · 외식 {s.stores}곳
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-xs text-muted-foreground">이 상자 안에 서울시 상권 영역이 없어요.</p>
        )}
      </Section>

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
        가게 약속·빛기둥은 같이 늦게 골목(삼청로)에서 봐요. 여기는 실제 건물·지형·도로 위에 상권 밤 매출(서울시 상권분석서비스)·실시간 혼잡(서울 실시간 도시데이터)·막차를 겹쳐 봅니다.
      </p>
    </div>
  );

  return (
    <div className="relative h-[calc(100dvh-114px)] w-full overflow-hidden bg-background text-foreground sm:h-[calc(100dvh-102px)]">
      <Alley3D
        key={area.key}
        area={area.key}
        areaName={area.name}
        focus={focus ?? center}
        views={noViews}
        pois={pois}
        shops={false}
        selected={null}
        onPick={() => {}}
        interactive
        inset={wide ? PANEL_W : 0}
        className="absolute inset-0 rounded-none border-0"
        fallback={<p className="grid h-full place-items-center p-6 text-sm text-muted-foreground">3D를 지원하지 않는 기기예요</p>}
      />

      {/* 왼쪽 위: 제목 · 지역 고르기 */}
      <div className={cn(GLASS, "absolute top-3 left-3 z-10 w-[min(300px,calc(100%-72px))] px-3.5 py-2.5 md:top-4 md:left-4 md:px-4 md:py-3")}>
        <h1 className="wrap-text text-sm font-semibold md:text-[15px]">{area.name} 3D 관제</h1>
        <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
          상권 {inside.length}곳{live ? ` · ${live.congest}${live.weather ? ` · ${Math.round(live.weather.temp)}°` : ""}` : ""}
        </p>
        <AreaSwitch value={area.code} />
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
            상권 {inside.length}곳 · 막차 · 행사
          </span>
          {sheet ? <ChevronDown className="size-4" aria-hidden /> : <ChevronUp className="size-4" aria-hidden />}
        </button>
        <div className={cn("min-h-0 flex-1 flex-col", sheet ? "flex" : "hidden md:flex")}>{body}</div>
      </aside>
    </div>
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
