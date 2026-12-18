// 사장님 '내 가게' — 골목 가게 중 우리 가게 위치를 정한다. 지도에서 누르기 · 주소·업종 검색 · 내 위치에서 가장 가까운 가게.
// 로컬 모드만 바꿀 수 있다(방 모드는 서버가 가게를 겹치지 않게 배정). 위치는 서버로 보내지 않는다(lib/geo.ts).
// 화면 정의: docs/screens.md §4.3
import { Check, LocateFixed, MapPin, Search, Store, X } from "lucide-react";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Panel } from "@/app/bits";
import { cn } from "@/lib/utils";
import { locate, useGeo } from "../lib/geo";
import { distLabel, meters } from "../lib/nearby";
import type { Result } from "../lib/match";
import { search } from "../lib/search";
import { demo, shopById, type Shop } from "../store";
import { href, setMyShop, useSync } from "../sync";
import { ownerNow, setOwner } from "../lib/owner";
import { AlleyMap } from "../ui/AlleyMap";
import { useWidth } from "../ui/useWidth";

/** 내 위치가 이보다 멀면 '골목 밖'으로 보고 고르지 않는다 */
const NEAR_M = 300;
const EMPTY: Result = new Map();
/** 방금 정한 가게 — 정하면 사장님 화면이 새 가게로 다시 그려지므로 화면 밖에 둔다 */
let justSet: string | null = null;

export function MyShop({ me }: { me: Shop }) {
  const sync = useSync();
  const geo = useGeo();
  const [pick, setPick] = useState(me.id);
  const [q, setQ] = useState("");
  const [mapRef, mapW] = useWidth<HTMLDivElement>(600);
  const room = !!sync.room;
  const sel = shopById.get(pick) ?? me;

  const items = useMemo(() => demo.alley.shops.map((x) => ({ ...x, name: x.addr, cat: x.kind })), []);
  const hits = useMemo(() => search(q, items), [q, items]);
  const pledged = new Set(sync.pledges.map((p) => p.shop));

  // 내 위치 → 가장 가까운 골목 가게
  const nearest = useMemo(() => {
    if (geo.status !== "on" || !geo.pos) return null;
    const best = demo.alley.shops.map((x) => ({ x, m: meters(geo.pos!, x) })).sort((a, b) => a.m - b.m)[0];
    return best ?? null;
  }, [geo]);
  const [usedGeo, setUsedGeo] = useState(false);
  if (usedGeo && nearest && nearest.m <= NEAR_M && pick !== nearest.x.id) {
    setPick(nearest.x.id);
    setUsedGeo(false);
  }

  const saved = justSet === me.id && pick === me.id;
  const choose = (id: string) => {
    setPick(id);
    justSet = null;
  };
  const save = () => {
    const id = pick;
    if (setMyShop(id)) {
      justSet = id;
      const o = ownerNow();
      if (o) setOwner(o.name, id, { pub: o.pub }); // 상호·술집 여부는 그대로, 주소만 바꾼다(고쳐 적은 주소·상세 주소는 새 가게와 안 맞으니 지운다)
    }
  };

  const geoNote =
    geo.status === "asking" ? "위치를 확인하는 중…"
    : geo.status === "denied" ? "위치 권한이 꺼져 있어요. 지도나 목록에서 골라 주세요."
    : geo.status === "unavailable" ? "이 기기에서는 위치를 알 수 없어요. 지도나 목록에서 골라 주세요."
    : geo.status === "outside" ? "서울 밖이라 고를 수 없어요. 지도나 목록에서 골라 주세요."
    : nearest && nearest.m > NEAR_M ? `삼청동 골목에서 ${distLabel(nearest.m)} 떨어져 있어요. 지도나 목록에서 골라 주세요.`
    : nearest ? `가장 가까운 가게 · ${distLabel(nearest.m)}`
    : "위치는 이 기기 안에서만 쓰고 저장하지 않아요.";

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-12 lg:items-start">
      <section aria-labelledby="h-myshop" className="rounded-3xl border border-border bg-card p-5 md:p-6 lg:col-span-5">
        <h2 id="h-myshop" className="text-lg font-bold">우리 가게 위치</h2>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
          {room ? <>발표 방 <b className="text-foreground">{sync.room}</b>에서는 가게가 겹치지 않게 자동으로 배정돼요.</> : "삼청동 골목 음식점 " + demo.alley.shops.length + "곳 가운데 우리 가게를 골라 주세요. 손익·약속이 이 가게 기준으로 바뀌어요."}
        </p>

        <div className="mt-4 flex items-center gap-3 rounded-2xl bg-secondary p-4" aria-live="polite">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-background" aria-hidden>
            <Store className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-xs text-muted-foreground">{pick === me.id ? "지금 우리 가게" : "고른 가게"}</p>
            <p className="font-bold break-keep">{sel.addr} <span className="font-normal text-muted-foreground">· {sel.kind}</span></p>
          </div>
        </div>

        {room ? (
          <Button asChild variant="outline" className="mt-4 w-full">
            <a href={href("/owner", null, "shop")}>방 나가서 직접 고르기</a>
          </Button>
        ) : (
          <>
            <div className="mt-4 grid gap-2">
              <Button variant="outline" className="w-full" onClick={() => { setUsedGeo(true); locate(); }} disabled={geo.status === "asking"}>
                <LocateFixed className="size-4" aria-hidden /> 내 위치에서 가장 가까운 가게
              </Button>
              <p className="text-xs leading-relaxed text-muted-foreground">{geoNote}</p>
            </div>

            <form className="relative mt-4" role="search" onSubmit={(e) => { e.preventDefault(); if (hits[0]) choose(hits[0].id); }}>
              <Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="주소·업종 — 예: 141, 카페" aria-label="가게 주소나 업종으로 찾기 (초성도 돼요)" autoComplete="off" className="h-12 rounded-2xl pr-11 pl-12 text-base" />
              {q && (
                <button type="button" onClick={() => setQ("")} aria-label="검색어 지우기" className="absolute top-1/2 right-1 flex size-11 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground">
                  <X className="size-4" />
                </button>
              )}
            </form>
            <ul className="mt-2 max-h-72 overflow-y-auto overscroll-contain rounded-2xl border border-border" aria-label={`가게 ${hits.length}곳`}>
              {hits.length === 0 && <li className="p-4 text-sm text-muted-foreground">맞는 가게가 없어요.</li>}
              {hits.map((x) => (
                <li key={x.id} className="border-b border-border last:border-b-0">
                  <button type="button" onClick={() => choose(x.id)} aria-pressed={x.id === pick} className={cn("flex min-h-12 w-full items-center gap-3 px-4 py-2 text-left", x.id === pick && "bg-secondary")}>
                    <MapPin className={cn("size-4 shrink-0", x.id === pick ? "text-foreground" : "text-muted-foreground")} aria-hidden />
                    <span className="min-w-0 flex-1 break-keep">
                      <span className="font-semibold">{x.addr}</span> <span className="text-sm text-muted-foreground">· {x.kind}{pledged.has(x.id) && x.id !== me.id ? " · 약속함" : ""}</span>
                    </span>
                    {x.id === pick && <Check className="size-4 shrink-0" aria-label="고름" />}
                  </button>
                </li>
              ))}
            </ul>

            <Button size="lg" className="mt-4 w-full" onClick={save} disabled={pick === me.id}>
              {pick === me.id ? (saved ? "우리 가게로 정했어요" : "지금 우리 가게예요") : `${sel.addr}을 우리 가게로`}
            </Button>
            {saved && (
              <p className="mt-2 text-sm text-muted-foreground">
                <a className="font-semibold text-foreground underline underline-offset-4" href={href("/owner", null)}>약속하기</a>에서 이 가게 손익을 볼 수 있어요.
              </p>
            )}
          </>
        )}
      </section>

      <Panel className="lg:col-span-7" title="지도에서 고르기" meta={room ? undefined : "점을 누르세요"}>
        <div ref={mapRef} className="overflow-hidden rounded-2xl bg-background">
          <AlleyMap
            result={EMPTY}
            width={mapW}
            height={Math.round(Math.min(mapW * 0.75, 520))}
            meId={me.id}
            selected={pick}
            onPick={room ? undefined : choose}
            label={`삼청동 골목 지도 — 흰 고리가 ${pick === me.id ? "우리 가게" : "고른 가게와 지금 우리 가게"}`}
          />
        </div>
        <p className="mt-2 text-xs text-muted-foreground">가게 위치 · 종로구 일반·휴게음식점 인허가 · 도로 © OpenStreetMap contributors</p>
      </Panel>
    </div>
  );
}
