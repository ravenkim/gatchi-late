// 관제 '골목 추가' 페이지 (#/twin?tab=add[&area=돌아갈 지역][&spot=바로 만들 상권]) — 구·동·핫플·상권을 자동완성으로 찾아 고르면 그 자리 900m 상자의 3D(건물·도로·지형)를 브라우저에서 바로 만든다.
// 다 만들면(이미 있으면 바로) 2단계 '팝업 공고 내기'(빈 점포·기간, screens/PopupPost.tsx)로 이어진다. 공고 없이 3D로만 볼 수도 있다.
// 데이터: src/twin/places.ts(고를 곳) · src/twin/areaBuild.ts(OSM·AWS 지형) · src/twin/customAreas.ts(이 기기에 저장)
import { ArrowLeft, Check, Loader2, MapPinned, Search, X } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { href, useSync } from "../sync";
import { areas3d } from "../twin/areas";
import { buildArea, type BuildStep } from "../twin/areaBuild";
import { saveCustom, useCustomAreas } from "../twin/customAreas";
import { placeByCode, searchPlaces, type Place } from "../twin/places";
import { PopupPost } from "./PopupPost";

const STEPS: { key: BuildStep; label: string }[] = [
  { key: "osm", label: "건물·도로 받는 중 (OpenStreetMap)" },
  { key: "terrain", label: "지형 받는 중 (AWS Terrain Tiles)" },
  { key: "save", label: "이 기기에 저장" },
];
const KIND: Record<Place["kind"], string> = { gu: "구", dong: "동", hot: "핫플", spot: "상권" };

type Job = { place: Place; step: BuildStep; error?: string; retry?: string };

/** 관제 지역 주소 — area 없이면 첫 화면(성수카페거리 3D), 삼청동 골목은 area=samcheong */
const twinHref = (room: string | null, area?: string | null) => href("/twin", room, null, area ? { area } : undefined);

/** from: 들어오기 전에 보던 관제 지역 (뒤로 가면 그리로) */
export function AddAreaPage({ from, spot }: { from?: string | null; spot?: string | null }) {
  const { room } = useSync();
  const back = twinHref(room, from);
  // 다 만들었으면 2단계(팝업 공고)로
  const [ready, setReady] = useState<Place | null>(null);
  const done = (p: Place) => setReady(p);
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const [job, setJob] = useState<Job | null>(null);
  const abort = useRef<AbortController | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const listId = useId();
  const custom = useCustomAreas();
  const have = useMemo(() => new Set([...areas3d.map((a) => a.code), ...custom.map((a) => a.code)]), [custom]);
  const hits = useMemo(() => searchPlaces(q), [q]);
  useEffect(() => {
    setActive(0);
  }, [q]);
  useEffect(() => {
    // 팝업 공고 '다음 후보 골목'에서 오면(spot) 그 상권을 바로 만든다
    const p = spot ? placeByCode(`S${spot}`) : undefined;
    if (p) void pick(p);
    else input.current?.focus();
    return () => abort.current?.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pick = async (p: Place) => {
    if (!p.code) {
      // 구 → 그 구의 동·상권으로 좁힌다
      setQ(p.name);
      input.current?.focus();
      return;
    }
    if (have.has(p.code)) return done(p);
    abort.current?.abort();
    const ac = (abort.current = new AbortController());
    setJob({ place: p, step: "osm" });
    try {
      const built = await buildArea({ key: `c-${p.code}`, code: p.code, name: p.kind === "dong" ? `${p.cat} ${p.name}` : p.name, center: p.center }, (step) => setJob((j) => j && { ...j, step, retry: undefined }), ac.signal, (n, of) => setJob((j) => j && { ...j, retry: `OpenStreetMap 서버가 붐벼서 잠시 뒤 다시 받아요 (${n}/${of}번째)` }));
      setJob((j) => j && { ...j, step: "save" });
      await saveCustom(built);
      if (ac.signal.aborted) return;
      setJob(null);
      done(p);
    } catch (e) {
      if (ac.signal.aborted) return;
      setJob((j) => j && { ...j, error: (e as Error).message || "만들지 못했어요" });
    }
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (!hits.length) return;
    if (e.key === "ArrowDown") (e.preventDefault(), setActive((i) => (i + 1) % hits.length));
    else if (e.key === "ArrowUp") (e.preventDefault(), setActive((i) => (i - 1 + hits.length) % hits.length));
    else if (e.key === "Enter") (e.preventDefault(), void pick(hits[Math.min(active, hits.length - 1)]));
  };
  // 중괄호 필수 — 최신 크롬의 scrollIntoView는 Promise를 돌려줘서, 그대로 반환하면 React가 정리 함수로 불러 화면이 멈춘다
  useEffect(() => {
    document.getElementById(`${listId}-${active}`)?.scrollIntoView({ block: "nearest" });
  }, [active, listId]);

  return (
    <div className="mx-auto w-full max-w-2xl px-4 pt-4 pb-10 md:px-6 md:pt-6">
      <a
        href={back}
        onClick={(e) => {
          // 팝업 공고에서 왔든 3D 관제에서 왔든 들어온 곳으로
          if (history.length > 1) (e.preventDefault(), history.back());
        }}
        className="-ml-2 inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-muted-foreground hover:bg-secondary hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden />
        돌아가기
      </a>
      <div className="mt-2 rounded-xl border border-border bg-card">
        <div className="border-b border-border p-4 md:p-5">
          <h1 className="wrap-text text-lg font-semibold md:text-xl">골목 추가</h1>
          <p className="wrap-text mt-1 text-sm leading-relaxed text-muted-foreground">
            {ready
              ? `${ready.name} 3D 지도가 준비됐어요. 이어서 이 골목에서 열 빈 점포와 기간을 정해 기업 팝업 공고를 낼 수 있어요.`
              : "① 구·동·핫플·상권 이름으로 찾아 고르면 그 자리 900m 둘레의 3D 지도를 만들고(30초~1분, 이 기기에만 저장) ② 이어서 빈 점포와 기간을 정해 기업 팝업 공고를 내요."}
          </p>
        </div>

        {ready ? (
          <PopupPost
            key={ready.code}
            area={ready.code!}
            areaName={ready.kind === "dong" ? `${ready.cat} ${ready.name}` : ready.name}
            gu={ready.kind === "hot" ? null : ready.kind === "dong" || ready.kind === "spot" ? ready.cat : null}
            view={twinHref(room, ready.code)}
          />
        ) : job ? (
          <div className="grid gap-4 p-4 md:p-5" role="status" aria-live="polite">
            <p className="wrap-text text-sm">
              <b className="font-semibold">{job.place.name}</b> 3D 지도를 만들고 있어요
            </p>
            <ol className="grid gap-2 text-sm">
              {STEPS.map((s, i) => {
                const at = STEPS.findIndex((x) => x.key === job.step);
                const done = i < at, now = i === at;
                return (
                  <li key={s.key} className={cn("flex items-center gap-2", !done && !now && "text-muted-foreground")}>
                    {done ? <Check className="size-4 shrink-0" aria-hidden /> : now && !job.error ? <Loader2 className="size-4 shrink-0 animate-spin" aria-hidden /> : <span className="size-4 shrink-0" aria-hidden />}
                    <span className="wrap-text">{s.label}</span>
                  </li>
                );
              })}
            </ol>
            {job.retry && !job.error && <p className="wrap-text text-xs text-muted-foreground">{job.retry}</p>}
            {job.error && (
              <p className="wrap-text rounded-lg border border-destructive/40 p-3 text-sm" role="alert">
                {job.error}. 잠시 뒤 다시 해 보세요.
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              {job.error && (
                <button type="button" className="min-h-11 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground" onClick={() => void pick(job.place)}>
                  다시 시도
                </button>
              )}
              <button
                type="button"
                className="min-h-11 rounded-lg border border-border px-4 text-sm font-semibold hover:bg-secondary"
                onClick={() => {
                  abort.current?.abort();
                  setJob(null);
                }}
              >
                {job.error ? "다른 곳 고르기" : "그만두기"}
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="p-4 pb-2 md:px-5">
              <label className="flex min-h-11 items-center gap-2 rounded-lg border border-border bg-background px-3 focus-within:ring-2 focus-within:ring-ring">
                <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                <span className="sr-only">지역 이름</span>
                <input
                  ref={input}
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  onKeyDown={onKey}
                  placeholder="예: 삼청동, 종로구, ㅅㅊ"
                  role="combobox"
                  aria-expanded={hits.length > 0}
                  aria-controls={listId}
                  aria-autocomplete="list"
                  aria-activedescendant={hits.length ? `${listId}-${active}` : undefined}
                  className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground"
                />
                {q && (
                  <button type="button" onClick={() => (setQ(""), input.current?.focus())} aria-label="검색어 지우기" className="-mr-2 grid size-11 place-items-center">
                    <X className="size-4" aria-hidden />
                  </button>
                )}
              </label>
              <p className="mt-1.5 text-[11px] text-muted-foreground">{q.trim() ? `${hits.length}곳 · 구를 고르면 그 구의 동·상권이 나와요` : "서울 25개 구 · 구 이름이나 동·핫플·상권 이름을 쳐 보세요"}</p>
            </div>
            <ul id={listId} role="listbox" aria-label="찾은 지역" className="px-2 pb-4 md:px-3">
              {hits.map((p, i) => (
                <li key={`${p.kind}-${p.code ?? p.name}`} id={`${listId}-${i}`} role="option" aria-selected={i === active}>
                  <button
                    type="button"
                    tabIndex={-1}
                    onMouseEnter={() => setActive(i)}
                    onClick={() => void pick(p)}
                    className={cn("flex min-h-11 w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left", i === active && "bg-secondary")}
                  >
                    <span className="grid h-6 min-w-9 shrink-0 place-items-center rounded-md border border-border px-1 text-[11px] font-semibold text-muted-foreground">{KIND[p.kind]}</span>
                    <span className="min-w-0 flex-1">
                      <span className="wrap-text block text-sm font-semibold">{p.name}</span>
                      <span className="line-clamp-2 wrap-text text-xs text-muted-foreground">{p.sub}</span>
                    </span>
                    {p.code && have.has(p.code) && (
                      <span className="inline-flex shrink-0 items-center gap-1 text-[11px] text-muted-foreground">
                        <MapPinned className="size-3.5" aria-hidden />
                        있음
                      </span>
                    )}
                  </button>
                </li>
              ))}
              {!hits.length && <li className="wrap-text px-2 py-6 text-center text-sm text-muted-foreground">맞는 곳이 없어요. 구 이름(예: 종로구)으로 찾아보세요.</li>}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}
