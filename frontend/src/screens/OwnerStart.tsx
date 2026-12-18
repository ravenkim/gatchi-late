// 사장님 첫 페이지(2026-12-18 저녁) — 가게부터 묻지 않는다. 할 일 셋(이벤트 참여 · 주변 사장님들과 시작 · 행사 일정 둘러보기)과
// 연장영업 효과 · 세금 혜택을 보여 주고(OwnerChoice), 고르면 바로 그 화면으로 간다.
// 가게 정하기(OwnerStart)는 신청 화면의 '내 가게 정하기'를 눌렀을 때만: 1. 가게 지역(주소 검색 또는 내 위치) → 2. 상호와 주소.
// 삼청동 밖 지역을 고르면 막지 않고 가장 가까운 상권으로 바로 연다 — 가게 목록이 없으니 2단계는 상호와 업종만 묻는다(lib/place.ts).
// 위치(GPS)는 누른 뒤에만 묻고 서버로 보내지 않는다(lib/geo.ts). 상호·가게는 이 기기에만 둔다(lib/owner.ts).
// 화면 정의: docs/screens.md §4.0
import { ArrowLeft, CalendarDays, Check, Flag, LocateFixed, MapPin, Search, Store, Users } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Ask } from "@/app/Ask";
import { Page } from "@/app/bits";
import { cn } from "@/lib/utils";
import { locate, useGeo } from "../lib/geo";
import { distLabel, type LatLon } from "../lib/nearby";
import { ADDR_MAX, askShop, inPilot, NAME_MAX, nearestRow, PUB_CAT, regions, setOwner, setOwnerRegion, setStart, shopsNear, type Start } from "../lib/owner";
import { MIN_TEAMS } from "../lib/match";
import { economy, extension, hourLabel, manwon, perHour, total, wonH } from "../lib/model";
import { popRetAt } from "../lib/live";
import { PILOT } from "../lib/place";
import { Dot, Money } from "@/app/bits";
import { shopById } from "../store";
import { useLive } from "../useLive";
import { catsOf, KIND, placeOf } from "../lib/place";
import { search } from "../lib/search";
import { demo } from "../store";
import { href, setMyShop } from "../sync";

type Picked = LatLon & { name: string; gps?: boolean };

export function OwnerStart() {
  const [region, setRegion] = useState<Picked | null>(null);
  const back = () => setRegion(null);
  return <Page>{!region ? <RegionStep onPick={setRegion} /> : inPilot(region) ? <ShopStep region={region} back={back} /> : <RegionShopStep region={region} back={back} />}</Page>;
}

/** 사장님 첫 페이지 — 가게는 묻지 않는다. 할 일 셋 중에서 고르고, 아래에서 연장영업 효과와 세금 혜택을 먼저 본다 (2026-12-18 저녁) */
const CHOICES: { key: Start; icon: typeof Users; title: string; body: string }[] = [
  { key: "lead", icon: Flag, title: "주변 사장님들과 시작하기", body: `합의한 가게를 테마 하나로 묶어 대표로 한 번에 신청해요. 대표 포함 ${MIN_TEAMS}곳이면 켜져요.` },
  { key: "join", icon: Users, title: "우리 동네 이벤트 참여하기", body: "먼저 시작한 사장님들의 테마에 우리 가게도 추가로 신청해요. 이미 켜진 테마면 바로 함께 켜져요." },
  { key: "look", icon: CalendarDays, title: "주변 행사 일정 둘러보기", body: "오늘 근처에서 열리는 서울시 행사와 밤 야경명소를 봐요. 늦게 열 이유가 되는 날을 찾아요." },
];
/** 첫 페이지의 예시 숫자 — 삼청동 예시 가게가 평소 마감(21시) 뒤 24시까지 열 때. 신청 화면과 같은 계산(lib/model.ts) */
const EX = { close: 21, until: 24 };
const r100 = (v: number) => Math.round(v / 100) * 100;
export function OwnerChoice() {
  const live = useLive();
  const m = PILOT.model;
  const shop = shopById.get(demo.me);
  const store = PILOT.perStore[shop?.cat ?? "기타"] ?? PILOT.perStore["기타"];
  const at = popRetAt(live, m.popRet);
  const hours = EX.until - EX.close;
  const rows = (n: number) => extension(m, store, EX.close, EX.until, n, 0, at);
  const alone = perHour(total(rows(1)), hours);
  const tog = rows(MIN_TEAMS);
  const together = perHour(total(tog), hours);
  // 세금 혜택 — 더 열어 생긴 매출에 붙는 부가세(매출세액 − 의제매입세액)가 상한이다. 세목·폭은 정해지지 않았다
  const sales = tog.reduce((a, r) => a + r.sales, 0);
  const tax = r100(economy(sales, m.foodCostRate).vat);
  const go = (k: Start) => {
    setStart(k);
    if (k === "look") location.hash = href("/owner", null, "near");
  };
  const [main, ...rest] = CHOICES;
  return (
    <Page>
      <div className="mx-auto grid max-w-2xl grid-cols-[minmax(0,1fr)] gap-3">
        <Ask pose="wave" title="사장님, 오늘 밤 무엇부터 할까요?">
          <p className="mt-1 wrap-text text-[15px] text-muted-foreground">혼자 늦게 열면 손님이 적어요. 동네 가게가 같이 열어야 골목이 켜져요.</p>
        </Ask>

        {/* 할 일 — 맨 위 하나만 크게(시작하기), 나머지 둘은 한 묶음 목록 */}
        <ul className="grid gap-2" aria-label="할 일 고르기">
          <li>
            <button type="button" onClick={() => go(main.key)} className="press flex min-h-20 w-full items-center gap-4 rounded-3xl bg-primary px-5 py-4 text-left text-primary-foreground hover:bg-primary/90">
              <main.icon className="size-6 shrink-0" aria-hidden />
              <span className="min-w-0 flex-1">
                <b className="block wrap-text text-xl tracking-tight">{main.title}</b>
                <span className="mt-0.5 block wrap-text text-sm text-primary-foreground/80">{main.body}</span>
              </span>
            </button>
          </li>
          <li>
            <ul className="divide-y divide-border rounded-3xl border border-border bg-card">
              {rest.map((c) => (
                <li key={c.key}>
                  <button type="button" onClick={() => go(c.key)} className="press flex min-h-16 w-full items-center gap-4 px-5 py-3.5 text-left first:rounded-t-3xl last:rounded-b-3xl hover:bg-secondary/60">
                    <c.icon className="size-5 shrink-0 text-muted-foreground" aria-hidden />
                    <span className="min-w-0 flex-1">
                      <b className="block wrap-text text-base">{c.title}</b>
                      <span className="block wrap-text text-sm text-muted-foreground">{c.body}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </li>
        </ul>

        {/* 연장영업 효과 — 사장님 시급 = 남는 돈 ÷ 더 여는 시간. 이 페이지에서 가장 큰 숫자 */}
        <section aria-labelledby="h-earn-first" className="mt-5 px-1">
          <h3 id="h-earn-first" className="wrap-text text-lg font-bold tracking-tight">연장영업하면 이만큼 효과가 있어요</h3>
          <p className="mt-3 wrap-text text-sm font-medium text-muted-foreground">
            {MIN_TEAMS}곳이 같이 {hourLabel(EX.until)}까지 열면, 사장님 시급 시간당
          </p>
          <Money value={together} text={wonH(together)} size="xl" label={`${MIN_TEAMS}곳이 같이 열 때 사장님 시급, 시간당`} />
          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-medium text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <Dot className="bg-[var(--alone)]" /> 혼자 열면 시간당
            </span>
            <Money value={alone} text={wonH(alone)} size="md" label="혼자 열 때 사장님 시급" />
          </p>
          <p className="mt-2 wrap-text text-xs leading-5 text-muted-foreground">
            삼청동 {shop?.kind ?? "외식"} 가게 평균으로, 알바 없이 {hours}시간 더 열 때 남는 돈 ÷ {hours}시간이에요. 최저시급은 {m.wage.toLocaleString("ko-KR")}원. 내 동네·업종으로는 신청 화면에서 다시 계산해요.
          </p>

          {/* 세금 혜택 — 카드 없이 한 문단. 제도 제안이 확정됐다고 보고 받는 것으로 보여 준다(요청).
              숫자는 늘어난 부가세(상한)이고, 폭은 정해지지 않았다고 문장으로 밝힌다 */}
          <h3 id="h-tax-first" className="mt-7 wrap-text text-lg font-bold tracking-tight">세금 혜택은 이만큼 드려요!</h3>
          <p className="mt-1 wrap-text text-[15px] leading-7" aria-labelledby="h-tax-first">
            연장영업한 하룻밤에 최대 <b className="text-xl tabular-nums">약 {tax.toLocaleString("ko-KR")}원</b>. <span className="text-muted-foreground">{MIN_TEAMS}곳 이상이 함께 연 골목의 가게가 대상이에요.</span>
          </p>
          <p className="mt-1 wrap-text text-xs leading-5 text-muted-foreground">
            더 열어서 생긴 매출 {manwon(sales, false)}에 붙는 부가세만큼이에요. 이 범위 안에서 깎아 드리고, 세목과 폭은 실증 뒤에 서울시·자치구와 정해요.
          </p>
        </section>

        <p className="mt-4 px-1 wrap-text text-sm text-muted-foreground">로그인이나 가게 등록 없이 삼청동 예시 가게로 바로 해 볼 수 있어요. 내 동네와 가게는 다음 화면의 '내 가게 정하기'에서 정해요.</p>
      </div>
    </Page>
  );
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
  const hits = useMemo(() => (q.trim() ? search(q, regions, 8) : []), [q]);
  const pick = onPick;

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

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <button type="button" onClick={() => askShop(false)} className="inline-flex min-h-11 items-center gap-1.5 justify-self-start rounded-full px-2 text-sm font-medium text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> 신청 화면으로 돌아가기
      </button>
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

/** 2. (삼청동 밖) 상호와 업종 — 가게 목록을 따로 준비하지 않은 상권은 고르는 순간 열린다. 동 이름·내 위치로 골랐으면 가장 가까운 상권 */
function RegionShopStep({ region, back }: { region: Picked; back(): void }) {
  const { row } = useMemo(() => nearestRow(region), [region]);
  const place = useMemo(() => placeOf(row.cd), [row]);
  const cats = useMemo(() => (place ? catsOf(place) : []), [place]);
  const [name, setName] = useState("");
  const [cat, setCat] = useState<string | null>(null);
  const [addr, setAddr] = useState(`${row.gu} ${row.dong}`);
  const [detail, setDetail] = useState("");
  const [pub, setPub] = useState(false);
  const hasPub = cats.includes(PUB_CAT);
  const [miss, setMiss] = useState(false);
  const start = () => {
    // 상호가 비었으면 버튼을 꺼 두지 않고, 눌렀을 때 무엇이 빠졌는지 알려 준다
    if (!name.trim()) return askName(setMiss);
    if (cat && place) setOwnerRegion(name, row.cd, cat, { addr, detail, pub });
  };

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <button type="button" onClick={back} className="inline-flex min-h-11 w-max items-center gap-1.5 rounded-full pr-3 text-sm font-medium text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> 지역 다시 고르기
      </button>
      <Steps n={2} />
      <Ask pose="cheer" title="가게 이름과 업종을 알려 주세요">
        <p className="mt-1 wrap-text text-[15px] text-muted-foreground">
          <b className="text-foreground">{row.name}</b> 상권({row.gu} {row.dong})으로 열게요. 상호와 업종만 알려 주시면 동네 사장님들과 바로 연장영업을 신청할 수 있어요.
        </p>
        <form
          className="mt-3 grid grid-cols-[minmax(0,1fr)] gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            start();
          }}
        >
          <label className="grid gap-1">
            <span className="text-sm font-semibold">상호</span>
            <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={NAME_MAX} placeholder="예: 우리 동네 국숫집" autoFocus id={NAME_ID} aria-invalid={miss && !name.trim()} className="h-12 rounded-2xl text-base" />
            {miss && !name.trim() && <NameMiss />}
          </label>
          <fieldset className="grid gap-1">
            <legend className="mb-1 text-sm font-semibold">업종</legend>
            <div className="flex flex-wrap gap-2">
              {cats.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-pressed={cat === c}
                  onClick={() => {
                    setCat(c);
                    if (c === PUB_CAT) setPub(true);
                  }}
                  className={cn("min-h-11 rounded-full border px-4 text-sm font-semibold", cat === c ? "border-primary bg-primary text-primary-foreground" : "border-border hover:border-foreground/40")}
                >
                  {KIND[c] ?? c}
                </button>
              ))}
            </div>
            {!place && <p className="px-1 text-sm text-muted-foreground">이 상권의 매출 자료가 없어요. 다른 동네로 찾아 주세요.</p>}
          </fieldset>
          <AddrFields addr={addr} setAddr={setAddr} detail={detail} setDetail={setDetail} gps={!!region.gps} />
          <PubCheck
            pub={pub}
            setPub={(v) => {
              setPub(v);
              if (v && hasPub) setCat(PUB_CAT);
            }}
          />
          <Button type="submit" size="lg" disabled={!cat || !place} className="h-auto min-h-12 gap-2 rounded-full py-2 text-base whitespace-normal">
            <Store className="size-5 shrink-0" aria-hidden /> <span className="wrap-text">{!cat ? "업종을 골라 주세요" : name.trim() ? `${row.name}에서 시작하기` : "상호를 적고 시작하기"}</span>
          </Button>
          <p className="wrap-text text-xs text-muted-foreground">손익은 이 상권의 업종 평균으로 계산해요(상권분석서비스 {demo.meta.quarter}). 상호는 이 기기에만 저장해요.</p>
        </form>
      </Ask>
    </div>
  );
}

/** 상호 칸 — 비운 채 시작을 누르면 그 칸으로 돌아가 이유를 보여 준다 (버튼만 꺼져 있으면 왜 안 넘어가는지 알 수 없다) */
const NAME_ID = "owner-name";
function askName(setMiss: (v: boolean) => void) {
  setMiss(true);
  document.getElementById(NAME_ID)?.focus();
}
const NameMiss = () => (
  <span role="alert" className="wrap-text text-sm font-medium text-negative">
    상호를 적어 주세요. 손님 화면에 이 이름으로 보여요.
  </span>
);

/** 주소 고쳐 적기 + 상세 주소 — 위치로 정한 주소는 틀릴 수 있어 고칠 수 있게 한다 */
function AddrFields({ addr, setAddr, detail, setDetail, gps }: { addr: string; setAddr(v: string): void; detail: string; setDetail(v: string): void; gps: boolean }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="grid gap-1">
        <span className="text-sm font-semibold">
          주소 <span className="font-normal text-muted-foreground">· {gps ? "위치로 찾은 주소예요. 틀리면 고쳐 주세요" : "틀리면 고쳐 주세요"}</span>
        </span>
        <Input value={addr} onChange={(e) => setAddr(e.target.value)} maxLength={ADDR_MAX} placeholder="도로명 주소" autoComplete="street-address" className="h-12 rounded-2xl text-base" />
      </label>
      <label className="grid gap-1">
        <span className="text-sm font-semibold">
          상세 주소 <span className="font-normal text-muted-foreground">· 층 · 호수 (선택)</span>
        </span>
        <Input value={detail} onChange={(e) => setDetail(e.target.value)} maxLength={ADDR_MAX} placeholder="예: 2층 201호" autoComplete="address-line2" className="h-12 rounded-2xl text-base" />
      </label>
    </div>
  );
}

/** 술집 여부 — 체크하면 손익을 주점 업종 평균으로 계산한다 */
function PubCheck({ pub, setPub }: { pub: boolean; setPub(v: boolean): void }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-2xl border border-border px-3 py-2">
      <input type="checkbox" checked={pub} onChange={(e) => setPub(e.target.checked)} className="size-5 shrink-0 accent-foreground" />
      <span className="min-w-0">
        <span className="block font-semibold">술집이에요</span>
        <span className="block wrap-text text-sm text-muted-foreground">주점 · 호프 · 바. 체크하면 손익을 주점 업종 평균으로 계산해요.</span>
      </span>
    </label>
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
  // 고른 주소는 고쳐 적을 수 있다 — 위치로 고른 주소가 틀릴 수 있고, 인허가 주소에는 층·호수가 없다
  const [addr, setAddr] = useState(() => near.find((x) => x.s.id === pick)?.s.addr ?? "");
  const [detail, setDetail] = useState("");
  const [pub, setPub] = useState(false);
  const choose = (id: string) => {
    setPick(id);
    setAddr(near.find((x) => x.s.id === id)?.s.addr ?? "");
  };
  const [miss, setMiss] = useState(false);
  const start = () => {
    if (!name.trim()) return askName(setMiss);
    // 주소를 고치지 않았으면 따로 저장하지 않는다(가게 주소 그대로)
    if (!sel || !setOwner(name, sel.s.id, { addr: addr.trim() === sel.s.addr ? undefined : addr, detail, pub })) return;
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
          className="mt-3 grid grid-cols-[minmax(0,1fr)] gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            start();
          }}
        >
          <label className="grid gap-1">
            <span className="text-sm font-semibold">상호</span>
            <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={NAME_MAX} placeholder="예: 삼청 국숫집" autoFocus id={NAME_ID} aria-invalid={miss && !name.trim()} className="h-12 rounded-2xl text-base" />
            {miss && !name.trim() && <NameMiss />}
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
                    onClick={() => choose(s.id)}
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
          {sel && <AddrFields addr={addr} setAddr={setAddr} detail={detail} setDetail={setDetail} gps={!!region.gps} />}
          <PubCheck pub={pub} setPub={setPub} />
          <Button type="submit" size="lg" disabled={!sel} className="h-auto min-h-12 gap-2 rounded-full py-2 text-base whitespace-normal">
            <Store className="size-5 shrink-0" aria-hidden /> <span className="wrap-text">{!sel ? "주소를 골라 주세요" : name.trim() ? `${sel.s.addr}로 시작하기` : "상호를 적고 시작하기"}</span>
          </Button>
          <p className="text-xs text-muted-foreground">가게 위치·업종은 종로구 음식점 인허가 데이터에서 가져왔어요. 상호는 이 기기에만 저장해요.</p>
        </form>
      </Ask>
    </div>
  );
}
