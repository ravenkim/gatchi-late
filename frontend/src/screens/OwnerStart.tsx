// 사장님 첫 방문 — 로그인이 없으니 반디가 묻는다: 1. 가게 지역(주소 검색 또는 내 위치) → 2. 상호와 주소 → 그다음 약속 화면.
// 위치(GPS)는 누른 뒤에만 묻고 서버로 보내지 않는다(lib/geo.ts). 상호·가게는 이 기기에만 둔다(lib/owner.ts).
// 화면 정의: docs/screens.md §4.0
import { ArrowLeft, Check, LocateFixed, MapPin, Search, Store } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Ask } from "@/app/Ask";
import { Page } from "@/app/bits";
import { cn } from "@/lib/utils";
import { locate, useGeo } from "../lib/geo";
import { alleyCenter, distLabel, meters, type LatLon } from "../lib/nearby";
import { inPilot, NAME_MAX, regions, setOwner, shopsNear } from "../lib/owner";
import { search } from "../lib/search";
import { demo } from "../store";
import { setMyShop } from "../sync";

type Picked = LatLon & { name: string; gps?: boolean };

export function OwnerStart() {
  const [region, setRegion] = useState<Picked | null>(null);
  return <Page>{region ? <ShopStep region={region} back={() => setRegion(null)} /> : <RegionStep onPick={setRegion} />}</Page>;
}

function Steps({ n }: { n: 1 | 2 }) {
  return (
    <ol className="mb-3 flex flex-wrap gap-1.5 text-xs font-semibold" aria-label="처음 설정">
      {["가게 지역", "상호·주소"].map((t, i) => (
        <li key={t} aria-current={i + 1 === n ? "step" : undefined} className={cn("rounded-full border px-2.5 py-1", i + 1 === n ? "border-foreground/40 bg-secondary text-foreground" : "border-border text-muted-foreground")}>
          {i + 1} {t}
        </li>
      ))}
    </ol>
  );
}

/** 1. 가게가 있는 지역 — 동네·상권 이름 검색 또는 내 위치 */
function RegionStep({ onPick }: { onPick(p: Picked): void }) {
  const geo = useGeo();
  const [q, setQ] = useState("");
  const [want, setWant] = useState(false);
  const [far, setFar] = useState<Picked | null>(null);
  const hits = useMemo(() => (q.trim() ? search(q, regions, 8) : []), [q]);
  const pick = (p: Picked) => (inPilot(p) ? onPick(p) : setFar(p));

  useEffect(() => {
    if (want && geo.status === "on" && geo.pos) {
      setWant(false);
      pick({ name: "내 위치", lat: geo.pos.lat, lon: geo.pos.lon, gps: true });
    }
  }, [want, geo]); // eslint-disable-line react-hooks/exhaustive-deps

  const note =
    !want ? null
    : geo.status === "asking" ? "위치 확인 중…"
    : geo.status === "denied" ? "위치 권한이 꺼져 있어요 — 동네 이름으로 찾아 주세요"
    : geo.status === "unavailable" ? "위치를 찾지 못했어요 — 동네 이름으로 찾아 주세요"
    : geo.status === "outside" ? "서울 밖이에요 — 동네 이름으로 찾아 주세요"
    : null;

  if (far)
    return (
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
        <Steps n={1} />
        <Ask pose="think" title="이 동네는 아직 준비 중이에요">
          <p className="mt-1 wrap-text text-[15px] text-muted-foreground">
            {far.gps ? "지금 계신 곳" : <b className="text-foreground">{far.name}</b>}은 삼청동 골목에서 {distLabel(meters(far, alleyCenter))} 떨어져 있어요. 같이 늦게는 지금 <b className="text-foreground">삼청동 골목 음식점 {demo.alley.shops.length}곳</b>에서 시범 운영 중이에요.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button className="h-11 rounded-full px-5" onClick={() => onPick({ name: "삼청동", ...alleyCenter })}>
              삼청동 골목으로 해 볼게요
            </Button>
            <Button variant="outline" className="h-11 rounded-full px-5" onClick={() => setFar(null)}>
              다른 동네 찾기
            </Button>
          </div>
        </Ask>
      </div>
    );

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <Steps n={1} />
      <Ask pose="wave" title="사장님, 가게가 어디에 있나요?">
        <p className="mt-1 wrap-text text-[15px] text-muted-foreground">로그인 없이 이 기기에만 저장해요. 동네·상권 이름으로 찾거나 지금 위치로 정해 주세요.</p>
        <div className="mt-3 grid gap-2">
          <label className="relative block">
            <span className="sr-only">동네·상권 이름</span>
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="예: 삼청동" autoFocus className="h-12 rounded-2xl pl-9 text-base" />
          </label>
          {hits.length > 0 && (
            <ul className="grid gap-1" aria-label="찾은 지역">
              {hits.map((r) => (
                <li key={r.key}>
                  <button type="button" onClick={() => pick(r)} className="flex min-h-11 w-full flex-wrap items-baseline gap-x-2 rounded-xl px-3 py-2 text-left hover:bg-secondary">
                    <b className="wrap-text">{r.name}</b>
                    <span className="text-xs text-muted-foreground">{r.cat}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {q.trim() && !hits.length && <p className="px-1 text-sm text-muted-foreground">찾는 동네가 없어요. 동 이름(예: 삼청동)으로 찾아 주세요.</p>}
          <Button
            variant="outline"
            className="h-12 justify-start gap-2 rounded-2xl px-4 text-base"
            disabled={geo.status === "asking"}
            onClick={() => {
              setWant(true);
              if (geo.status === "on" && geo.pos) pick({ name: "내 위치", lat: geo.pos.lat, lon: geo.pos.lon, gps: true });
              else locate();
            }}
          >
            <LocateFixed className="size-5" aria-hidden /> 지금 위치로 정하기
          </Button>
          {note && <p className="px-1 text-sm text-muted-foreground" aria-live="polite">{note}</p>}
        </div>
      </Ask>
    </div>
  );
}

/** 2. 상호와 주소 — 주소는 그 지역 골목 가게 가운데서 고른다(가까운 순, 도로명 검색) */
function ShopStep({ region, back }: { region: Picked; back(): void }) {
  const [name, setName] = useState("");
  const [q, setQ] = useState("");
  const near = useMemo(() => shopsNear(region), [region]);
  const [pick, setPick] = useState<string | null>(() => (region.gps && near[0] && near[0].m <= 40 ? near[0].s.id : null));
  const list = useMemo(() => {
    if (!q.trim()) return near.slice(0, 6);
    const hit = new Set(search(q, near.map((x) => ({ ...x, name: x.s.addr, cat: x.s.kind }))).map((x) => x.s.id));
    return near.filter((x) => hit.has(x.s.id)).slice(0, 8);
  }, [q, near]);
  const sel = near.find((x) => x.s.id === pick);
  const ok = name.trim().length > 0 && !!sel;
  const start = () => {
    if (!sel || !setOwner(name, sel.s.id)) return;
    setMyShop(sel.s.id);
  };

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <button type="button" onClick={back} className="inline-flex min-h-11 w-max items-center gap-1.5 rounded-full pr-3 text-sm font-medium text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> 지역 다시 고르기
      </button>
      <Steps n={2} />
      <Ask pose="cheer" title="가게 이름과 주소를 알려 주세요">
        <p className="mt-1 wrap-text text-[15px] text-muted-foreground">
          {region.gps ? "지금 위치" : region.name} 근처 골목 음식점이에요. 우리 가게 주소를 골라 주시면 손익과 약속이 이 가게 기준으로 바뀌어요.
        </p>
        <form
          className="mt-3 grid gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            start();
          }}
        >
          <label className="grid gap-1">
            <span className="text-sm font-semibold">상호</span>
            <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={NAME_MAX} placeholder="예: 삼청 국숫집" autoFocus className="h-12 rounded-2xl text-base" />
          </label>
          <fieldset className="grid gap-1">
            <legend className="mb-1 text-sm font-semibold">주소</legend>
            <label className="relative block">
              <span className="sr-only">도로명 주소 찾기</span>
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="도로명 (예: 삼청로 1)" className="h-12 rounded-2xl pl-9 text-base" />
            </label>
            <ul className="mt-1 grid gap-1" aria-label="골목 가게 주소">
              {list.map(({ s, m }) => (
                <li key={s.id}>
                  <button
                    type="button"
                    aria-pressed={pick === s.id}
                    onClick={() => setPick(s.id)}
                    className={cn("flex min-h-11 w-full items-center gap-2 rounded-xl border px-3 py-2 text-left", pick === s.id ? "border-foreground/50 bg-secondary" : "border-transparent hover:bg-secondary/60")}
                  >
                    {pick === s.id ? <Check className="size-4 shrink-0" aria-hidden /> : <MapPin className="size-4 shrink-0 text-muted-foreground" aria-hidden />}
                    <span className="min-w-0 flex-1">
                      <b className="wrap-text">{s.addr}</b>
                      <span className="block text-xs text-muted-foreground">
                        {s.kind} · {distLabel(m)}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
              {!list.length && <li className="px-1 text-sm text-muted-foreground">그 주소의 골목 음식점이 없어요.</li>}
            </ul>
          </fieldset>
          <Button type="submit" size="lg" disabled={!ok} className="h-12 gap-2 rounded-full text-base">
            <Store className="size-5" aria-hidden /> {sel ? `${sel.s.addr}로 시작하기` : "주소를 골라 주세요"}
          </Button>
          <p className="text-xs text-muted-foreground">가게 위치·업종은 종로구 음식점 인허가 데이터에서 가져왔어요. 상호는 이 기기에만 저장해요.</p>
        </form>
      </Ask>
    </div>
  );
}
