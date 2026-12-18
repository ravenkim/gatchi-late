// 서울시·자치구 — 팝업 공고 (앵커 팝업). 정의: docs/product-plan.md §12 · docs/screens.md §6.1
// 순서(2026-12-18): 사장님들이 테마로 먼저 켠다 → ① 활성화된 상권 보기 → ② 그중에서 골목 고르기(지원 지역 선정) → ③ 그 골목 빈 점포에 기업 공모 내기 (CityFlow)
// 골목을 추가하고(#/twin?tab=add) 그 골목의 빈 점포와 기간(1주·1달)을 정해 공고하면, 기업이 기업 화면(#/biz)에서 입찰한다.
// 사장님은 늦게 여는 밤마다 자기 가게 앞 자리를 '오늘 밤' 공고로 내놓을 수 있다(사장님 화면).
// 나누는 순서: ① 골목 가게 ② 동네 마켓 셀러(가게 없는 주민, 추첨·보조) ③ 기업(시장가) — 아래 미리 보기는 한 밤 기준
import { ArrowRight, Building2, Check, Dices, MapPlus, Megaphone, Radar, Store, Trash2, Users } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Dot, Page, PageHead, Panel } from "@/app/bits";
import { deviceSeed, fairSort } from "../lib/fair";
import { MIN_TEAMS, resolve } from "../lib/match";
import { hourLabel, pct } from "../lib/model";
import { useOwner, useRegionPledges } from "../lib/owner";
import { areaCode } from "../lib/regionMap";
import { dayLabel, periodDays, themeGroups, type ThemeGroup } from "../lib/theme";
import { kstDate } from "../lib/events";
import { DEMO_AREA, DEMO_LIT_SHOPS, DEMO_THEMES, demoUntil } from "../lib/tonightDemo";
import { closeText, isOpen, periodText, removeNotice, standing, wonText, type Notice } from "../lib/notices";
import { LOCAL_SHARE, allocate, type Applicant, type Rules, type Tier } from "../lib/popup";
import { demo } from "../store";
import { href, useSync } from "../sync";
import { useLiveBoard } from "../useBoard";

const A = demo.alley;
const GU = demo.seoul.rows.find((r) => r.cd === A.cd)?.gu ?? A.gu;
/** 가정 — 화면과 슬라이드에 "(가정)"으로 밝힌다 */
const RULES = { localShare: LOCAL_SHARE, localFee: 100_000, subsidyRate: 0.3, subsidyCap: 0.5 } as const;

// 데모 신청자·입찰가 — 실제 신청이 아니다
const LOCALS: Applicant[] = [
  { id: "l1", tier: "local", label: "수제 디저트 · 주민 셀러", gu: GU },
  { id: "l2", tier: "local", label: "도자기 소품 · 공예 작가", gu: GU },
  { id: "l3", tier: "local", label: "독립출판 책 · 주민 셀러", gu: GU },
  { id: "l4", tier: "local", label: "전통주 안주 · 먹거리 판매대", gu: GU },
  { id: "l5", tier: "local", label: "꽃다발 · 주민 셀러", gu: "마포구" },
  { id: "l6", tier: "local", label: "핸드드립 커피 · 주민 셀러", gu: "성북구" },
];
const BRANDS: Applicant[] = [
  { id: "b1", tier: "brand", label: "음료 브랜드 체험관", bid: 420_000 },
  { id: "b2", tier: "brand", label: "주류 브랜드 시음", bid: 350_000 },
  { id: "b3", tier: "brand", label: "카드사 야간 라운지", bid: 300_000 },
  { id: "b4", tier: "brand", label: "뷰티 브랜드 팝업", bid: 260_000 },
];

const TIER: Record<Tier, { label: string; icon: typeof Store; how: string }> = {
  alley: { label: "골목 가게", icon: Store, how: "무조건 먼저 · 자리료 없음" },
  local: { label: "동네 마켓 셀러", icon: Users, how: `가게 없이 마켓처럼 장사해 보려는 ${GU} 주민 · 추첨 · 자리료 일부 보조` },
  brand: { label: "기업", icon: Building2, how: "남은 자리 · 시장가(높은 입찰 순)" },
};
const SLOT_OPTS = [4, 6, 8];
const ALLEY_OPTS = [0, 1, 2, 3];
const won = (v: number) => `${v.toLocaleString("ko-KR")}원`;
const short = (n: string) => n.replace(/\(.*\)$/, "").trim();

export function SeoulPopup() {
  const sync = useSync();
  const lit = resolve(sync.pledges);
  const open = lit.size > 0;
  const board = useLiveBoard();
  const terms = board.notices.filter((n) => n.kind === "term");
  const nights = board.notices.filter((n) => n.kind === "night");
  const addHref = href("/twin", sync.room, "add");
  const [slots, setSlots] = useState(6);
  const [nAlley, setNAlley] = useState(2);
  const [round, setRound] = useState(1);

  // 골목 가게 신청 — 오늘 같이 여는(성립) 가게부터. 가게 이름은 쓰지 않고 도로명 주소로
  const alleyApplicants = useMemo<Applicant[]>(() => {
    const byId = new Map(A.shops.map((s) => [s.id, s]));
    const ids = [...lit.keys(), ...A.shops.map((s) => s.id)].filter((id, i, xs) => xs.indexOf(id) === i && byId.has(id));
    return ids.slice(0, 3).map((id) => {
      const s = byId.get(id)!;
      return { id, tier: "alley", label: `${s.addr} · ${s.kind}${lit.has(id) ? " · 오늘 같이 열어요" : ""}` };
    });
  }, [lit]);

  const rules: Rules = { slots, gu: GU, ...RULES, seed: `${deviceSeed()}:${round}` };
  const res = allocate(rules, [...alleyApplicants.slice(0, nAlley), ...LOCALS, ...BRANDS]);

  // 다음 후보 — 닫히는 골목 점수 상위 (같은 점수대 안 순서는 기기마다, lib/fair.ts)
  const next = useMemo(() => fairSort(demo.seoul.rows.filter((r) => r.closed && r.cd !== A.cd), (r) => r.score, (r) => r.cd, 10).slice(0, 5), []);

  return (
    <Page>
      <PageHead
        icon={<Megaphone className="size-6 text-muted-foreground" aria-hidden />}
        title="팝업 공고"
        sub="사장님들이 테마로 켠 상권을 보고, 그중에서 골라, 빈 점포와 기간(1주·1달)을 정해 기업 공모를 내요"
        right={
          <Button asChild size="lg">
            <a href={addHref}>
              <MapPlus className="size-4" aria-hidden /> 골목 추가하고 공고 내기
            </a>
          </Button>
        }
      />

      <CityFlow terms={terms} bids={board.bids} />

      <Panel id="h-terms" title="기간 공고 · 서울시·자치구" meta={`${terms.length}건`} className="mb-4">
        <ul className="grid gap-2 md:grid-cols-2">
          {terms.map((n) => (
            <NoticeRow key={n.id} n={n} bids={board.bids[n.id] ?? []} />
          ))}
        </ul>
        <p className="mt-3 text-sm text-muted-foreground wrap-text">
          공고는 이 기기에만 저장돼요.{" "}
          <a className="font-semibold text-foreground underline underline-offset-4" href={href("/biz", sync.room)}>
            기업 화면에서 보기
          </a>
        </p>
      </Panel>

      <Panel id="h-nights" title="오늘 밤 · 사장님 가게 앞" meta={`${nights.length}건`} className="mb-4">
        <div role="status" className="mb-3 flex items-start gap-2 text-[15px]">
          {open ? (
            <>
              <Dot className="mt-1.5 bg-lit" />
              <p className="wrap-text">
                오늘 밤 {A.name} <b className="text-lit tabular-nums">{lit.size}곳</b>이 같이 늦게 열어요 — 이 가게들은 매일 가게 앞 자리를 그 밤 공고로 내놓을 수 있어요
              </p>
            </>
          ) : (
            <>
              <Dot className="mt-1.5 bg-dot" />
              <p className="wrap-text">
                아직 {A.name}에 켜진 가게가 없어요. 상인 {MIN_TEAMS}곳이 약속해 성립하거나 행사 근처 가게가 동참하면, 그 가게가 가게 앞 자리를 오늘 밤 공고로 낼 수 있어요
              </p>
            </>
          )}
        </div>
        {nights.length > 0 && (
          <ul className="grid gap-2 md:grid-cols-2">
            {nights.map((n) => (
              <NoticeRow key={n.id} n={n} bids={board.bids[n.id] ?? []} />
            ))}
          </ul>
        )}
      </Panel>

      <h2 className="mt-8 mb-3 text-lg font-semibold">자리 나누는 순서 · 한 밤 미리 보기</h2>
      <div className="grid gap-4 lg:grid-cols-12 lg:items-start">
        <div className="grid gap-4 lg:col-span-5">
          <Panel id="h-rule" title="나누는 순서">
            <ol className="grid gap-3">
              {(Object.keys(TIER) as Tier[]).map((t, i) => {
                const T = TIER[t];
                return (
                  <li key={t} className="flex items-start gap-3">
                    <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-secondary">
                      <T.icon className="size-5" aria-hidden />
                    </span>
                    <span className="min-w-0">
                      <span className="block font-semibold">
                        {i + 1}. {T.label}
                      </span>
                      <span className="block text-sm text-muted-foreground wrap-text">{T.how}</span>
                    </span>
                  </li>
                );
              })}
            </ol>
            <p className="mt-4 text-sm text-muted-foreground wrap-text">
              골목 가게가 쓰고 남은 자리는 3분의 1이 동네 마켓 셀러, 나머지가 기업, 한쪽이 모자라면 다른 쪽이 가져가요. 기업 낙찰금의 {pct(RULES.subsidyRate)}로 동네 자리료를 {pct(RULES.subsidyCap)}까지 보조하고, 남으면 상인회 공동 기금으로 가요.
            </p>
          </Panel>

          <Panel id="h-sim" title="오늘 밤 해 보기">
            <Choice label="열 자리" opts={SLOT_OPTS} value={slots} onChange={setSlots} unit="자리" />
            <Choice label="골목 가게 신청" opts={ALLEY_OPTS} value={nAlley} onChange={setNAlley} unit="곳" />
            <Button variant="outline" className="mt-1 w-full" onClick={() => setRound(round + 1)}>
              <Dices className="size-4" aria-hidden /> 마켓 셀러 다시 추첨 <span className="text-muted-foreground tabular-nums">· {round}회차</span>
            </Button>
          </Panel>
        </div>

        <Panel
          className="lg:col-span-7"
          id="h-seats"
          title="한 밤 자리 나누기 (미리 보기)"
          meta={`${res.seats.length} / ${slots}자리`}
        >
          <ol className="grid gap-2" aria-live="polite">
            {res.seats.map((s) => {
              const T = TIER[s.who.tier];
              return (
                <li key={s.who.id} className="grid grid-cols-[2.75rem_minmax(0,1fr)_auto] items-center gap-3 rounded-2xl bg-secondary p-3">
                  <span className="flex size-11 items-center justify-center rounded-xl bg-card font-semibold tabular-nums" aria-label={`${s.n}번 자리`}>
                    {s.n}
                  </span>
                  <span className="min-w-0">
                    <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <T.icon className="size-3.5 shrink-0" aria-hidden />
                      {T.label}
                    </span>
                    <span className="block line-clamp-2 wrap-text font-medium">{s.who.label}</span>
                  </span>
                  <span className="text-right text-sm tabular-nums">
                    {s.who.tier === "alley" ? (
                      <span className="font-semibold">무료</span>
                    ) : s.who.tier === "local" ? (
                      <>
                        <span className="block font-semibold">{won(s.pays)}</span>
                        <span className="block text-xs text-muted-foreground">보조 {won(s.subsidy)}</span>
                      </>
                    ) : (
                      <>
                        <span className="block font-semibold">{won(s.pays)}</span>
                        <span className="block text-xs text-muted-foreground">낙찰</span>
                      </>
                    )}
                  </span>
                </li>
              );
            })}
          </ol>

          <dl className="mt-4 grid grid-cols-3 gap-2">
            <Fig k="기업 낙찰금" v={won(res.brandTotal)} />
            <Fig k="셀러 자리료 보조" v={won(res.pool - res.fund)} />
            <Fig k="상인회 기금" v={won(res.fund)} />
          </dl>

          <div className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
            <Others title="추첨 대기" xs={res.waiting.map((a, i) => `${i + 1}. ${a.label}`)} empty="없음" />
            <Others title="입찰에서 밀림" xs={res.outbid.map((a) => `${a.label} · ${won(a.bid ?? 0)}`)} empty="없음" />
            {res.outside.length > 0 && <Others title={`${GU} 밖이라 신청 대상 아님`} xs={res.outside.map((a) => `${a.label} · ${a.gu}`)} empty="" />}
          </div>
          <p className="mt-4 text-xs text-muted-foreground wrap-text">
            데모 — 신청자와 입찰가는 예시이고, 마켓 셀러 자리료 {won(RULES.localFee)}/밤 · 보조 비율 · 나누는 비율은 가정이에요. 실제 빈 점포는 자치구·상인회 조사로 확인해요.
          </p>
        </Panel>
      </div>

      <Panel className="mt-4" id="h-next" title="아직 켜지지 않은 후보 골목" meta="닫히는 골목 점수 상위 · 누르면 골목 추가">
        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
          {next.map((r) => (
            <li key={r.cd}>
              <a href={href("/twin", sync.room, "add", { spot: r.cd })} className="press block h-full rounded-2xl bg-secondary p-3 hover:bg-accent">
                <span className="line-clamp-2 wrap-text font-semibold">{short(r.name)}</span>
                <span className="block text-xs text-muted-foreground">{r.gu}</span>
                <span className="mt-1 block text-sm tabular-nums">
                  사람 {pct(r.popRet)} <ArrowRight className="inline size-3.5 text-muted-foreground" aria-label="에서" /> 매출 {pct(r.salesRet)}
                </span>
                <span className="mt-2 flex items-center gap-1 text-sm font-semibold">
                  <MapPlus className="size-4" aria-hidden /> 골목 추가하고 공고 내기
                </span>
              </a>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-sm text-muted-foreground wrap-text">
          밤에 사람은 남는데 매출이 빠지는 골목일수록 팝업 자리의 값어치가 커요.{" "}
          <a className="font-semibold text-foreground underline underline-offset-4" href={href("/seoul", sync.room)}>
            닫히는 골목 전체 보기
          </a>
        </p>
      </Panel>
    </Page>
  );
}

// ── 사장님들이 켠 상권에서 고르기 — ① 활성화된 상권 보기 ② 골목 고르기 ③ 빈 점포 기업 공모 ─────────────
// 활성화된 상권 = 오늘 사장님들이 테마로 묶어 신청해 켜진 상권: 삼청동(실제 약속) · 이 기기 사장님이 연 상권 · 성수 예시(lib/tonightDemo.ts)
/** 테마 한 줄 — 기간을 정했으면 끝나는 날까지 */
const themeText = (g: ThemeGroup) => (periodDays(g.to, kstDate(Date.now())) > 1 ? `${g.theme} (${dayLabel(g.to!)}까지)` : g.theme);
type Hot = { cd: string; name: string; gu: string; themes: string[]; shops: number; until: number; area: string; twin: string; demo?: true };
const STEPS = ["활성화된 상권 보기", "골목 고르기", "빈 점포 기업 공모"];
const rowOf = (cd: string) => demo.seoul.rows.find((r) => r.cd === cd);

function CityFlow({ terms, bids }: { terms: Notice[]; bids: Record<string, { amount: number }[]> }) {
  const sync = useSync();
  const owner = useOwner();
  const myCd = owner?.region?.cd ?? "";
  const regionPledges = useRegionPledges(myCd);
  const [pick, setPick] = useState<string | null>(null);
  const hots = useMemo<Hot[]>(() => {
    const out: Hot[] = [];
    const lit = resolve(sync.pledges);
    if (lit.size > 0) {
      out.push({ cd: A.cd, name: A.name, gu: GU, themes: themeGroups(sync.pledges, lit).filter((g) => g.lit > 0).map(themeText), shops: lit.size, until: Math.max(...lit.values()), area: "samcheong", twin: href("/twin", sync.room) });
    }
    const mine = resolve(regionPledges);
    const row = rowOf(myCd);
    if (mine.size > 0 && row) {
      out.push({ cd: myCd, name: short(row.name), gu: row.gu, themes: themeGroups(regionPledges, mine).map(themeText), shops: mine.size, until: Math.max(...mine.values()), area: areaCode(myCd), twin: href("/twin", sync.room, null, { area: areaCode(myCd) }) });
    }
    for (const [cd, n] of DEMO_LIT_SHOPS) {
      const r = rowOf(cd);
      if (!r || out.some((x) => x.cd === cd)) continue;
      out.push({ cd, name: short(r.name), gu: r.gu, themes: DEMO_THEMES.has(cd) ? [DEMO_THEMES.get(cd)!] : [], shops: n, until: demoUntil(cd), area: areaCode(cd), twin: href("/twin", sync.room, null, { area: DEMO_AREA }), demo: true });
    }
    return out;
  }, [sync.pledges, sync.room, regionPledges, myCd]);
  const sel = hots.find((h) => h.cd === pick);
  const noticed = sel ? terms.find((n) => n.area === sel.area) : undefined;
  const step = sel ? 3 : 1;

  return (
    <Panel id="h-flow" title="사장님들이 켠 상권에서 고르기" meta={`오늘 ${hots.length}곳`} className="mb-4">
      <ol className="mb-3 flex flex-wrap gap-1.5" aria-label="순서">
        {STEPS.map((label, i) => {
          const done = i + 1 < step;
          const on = i + 1 === step;
          return (
            <li key={label} aria-current={on ? "step" : undefined} className={`flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-sm font-semibold ${on ? "border-primary bg-primary text-primary-foreground" : done ? "border-border text-foreground" : "border-border text-muted-foreground"}`}>
              {done ? <Check className="size-3.5" aria-hidden /> : <span className="tabular-nums">{i + 1}</span>}
              <span className="wrap-text">{label}</span>
            </li>
          );
        })}
      </ol>
      <p className="mb-3 wrap-text text-sm text-muted-foreground">
        사장님들이 테마로 묶어 신청해 오늘 밤 켜진 상권이에요. 손님이 모이는 곳을 골라 지원 지역으로 선정하고, 그 골목 빈 점포에 기업 팝업을 공모해요.
      </p>
      {hots.length === 0 ? (
        <p className="wrap-text rounded-2xl bg-secondary px-4 py-3 text-sm text-muted-foreground">아직 켜진 상권이 없어요. 대표 사장님이 {MIN_TEAMS}곳을 묶어 신청하면 여기에 올라와요.</p>
      ) : (
        <ul className="grid gap-2 md:grid-cols-3" aria-label="오늘 사장님들이 켠 상권">
          {hots.map((h) => (
            <li key={h.cd}>
              <button
                type="button"
                aria-pressed={pick === h.cd}
                onClick={() => setPick(pick === h.cd ? null : h.cd)}
                className={`press flex h-full min-h-16 w-full items-start gap-3 rounded-2xl border p-3 text-left ${pick === h.cd ? "border-foreground/50 bg-secondary" : "border-border hover:border-foreground/40"}`}
              >
                <Dot className="mt-1.5 bg-lit" />
                <span className="min-w-0 flex-1">
                  <span className="block wrap-text font-semibold">
                    {h.name} <span className="text-sm font-normal text-muted-foreground">{h.gu}{h.demo ? " · 예시" : ""}</span>
                  </span>
                  {h.themes.length > 0 && <span className="block line-clamp-2 wrap-text text-sm">{h.themes.join(" · ")}</span>}
                  <span className="block text-xs text-muted-foreground tabular-nums">
                    가게 {h.shops}곳 · {hourLabel(h.until)}까지
                  </span>
                </span>
                {pick === h.cd && <Check className="mt-0.5 size-4 shrink-0" aria-hidden />}
              </button>
            </li>
          ))}
        </ul>
      )}
      {sel && (
        <div className="mt-3 rounded-2xl border border-border p-4" aria-live="polite">
          <p className="wrap-text font-semibold">
            {sel.name}
            {sel.themes.length > 0 && <span className="font-normal text-muted-foreground"> · {sel.themes.join(" · ")}</span>}
          </p>
          <p className="mt-1 wrap-text text-sm text-muted-foreground">
            {noticed
              ? `이미 빈 점포 ${noticed.spots.length}곳을 공모 중이에요 · 입찰 ${bids[noticed.id]?.length ?? 0}건 · ${closeText(noticed)}`
              : "지원 지역으로 선정하고, 이 골목 빈 점포와 기간(1주·1달)을 정해 기업 공모를 내요. 기업은 기업 화면에서 입찰해요."}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button asChild variant="outline">
              <a href={sel.twin}>
                <Radar className="size-4" aria-hidden /> 3D 관제에서 보기
              </a>
            </Button>
            {noticed ? (
              <Button asChild>
                <a href={href("/biz", sync.room, null, { notice: noticed.id })}>
                  공모 현황 보기 <ArrowRight className="size-4" aria-hidden />
                </a>
              </Button>
            ) : (
              <Button asChild>
                <a href={sel.area === "samcheong" ? href("/twin", sync.room, "add") : href("/twin", sync.room, "add", { spot: sel.cd })}>
                  <Megaphone className="size-4" aria-hidden /> 선정하고 빈 점포 공모 내기
                </a>
              </Button>
            )}
          </div>
        </div>
      )}
    </Panel>
  );
}

/** 공고 한 줄 — 서울시가 보는 입찰 현황 */
function NoticeRow({ n, bids }: { n: Notice; bids: { id: string; brand: string; amount: number; at: number; mine?: true }[] }) {
  const st = standing(n, bids);
  const open = isOpen(n);
  return (
    <li className="grid gap-1 rounded-2xl bg-secondary p-3 text-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-x-2">
        <p className="wrap-text text-base font-semibold">
          {n.areaName}
          {n.gu && <span className="ml-1.5 text-sm font-normal text-muted-foreground">{n.gu}</span>}
        </p>
        {n.demo && <span className="text-xs text-muted-foreground">예시</span>}
      </div>
      <p className="wrap-text text-muted-foreground">{periodText(n)}</p>
      <p className="line-clamp-2 wrap-text">{n.spots.map((x) => [x.addr, x.floor, x.size].filter(Boolean).join(" ")).join(" · ")}</p>
      <p className="wrap-text tabular-nums">
        {n.kind === "term" ? `빈 점포 ${n.spots.length}곳 중 기업 ${n.brandSlots}자리` : "가게 앞 1자리"} · 최소 {wonText(n.minBid)}
      </p>
      <p className="wrap-text tabular-nums">
        입찰 <b className="font-semibold">{bids.length}건</b>
        {st.top !== null && <> · 최고 <b className="font-semibold">{wonText(st.top)}</b></>} · <span className={open ? "" : "text-muted-foreground"}>{closeText(n)}</span>
      </p>
      {!n.demo && n.kind === "term" && (
        <button type="button" onClick={() => removeNotice(n.id)} className="-ml-2 inline-flex min-h-11 items-center gap-1.5 self-start rounded-lg px-2 font-semibold text-muted-foreground hover:bg-card hover:text-foreground">
          <Trash2 className="size-4" aria-hidden /> 공고 내리기
        </button>
      )}
    </li>
  );
}

function Choice({ label, opts, value, onChange, unit }: { label: string; opts: number[]; value: number; onChange: (v: number) => void; unit: string }) {
  return (
    <div className="mb-3">
      <p className="mb-1.5 text-sm font-medium text-muted-foreground">{label}</p>
      <div className="flex rounded-full border border-border p-0.5" role="group" aria-label={label}>
        {opts.map((o) => (
          <button
            key={o}
            type="button"
            aria-pressed={value === o}
            onClick={() => onChange(o)}
            className={`flex min-h-11 flex-1 items-center justify-center rounded-full px-2 text-sm font-semibold tabular-nums ${value === o ? "bg-foreground text-background" : "text-muted-foreground"}`}
          >
            {o}
            {unit}
          </button>
        ))}
      </div>
    </div>
  );
}

function Fig({ k, v }: { k: string; v: ReactNode }) {
  return (
    <div className="rounded-xl bg-secondary px-2.5 py-2 sm:px-3">
      <dt className="text-xs text-muted-foreground wrap-text">{k}</dt>
      <dd className="text-sm font-semibold tabular-nums sm:text-base">{v}</dd>
    </div>
  );
}

function Others({ title, xs, empty }: { title: string; xs: string[]; empty: string }) {
  return (
    <div>
      <p className="font-semibold">{title}</p>
      {xs.length ? (
        <ul className="mt-1 grid gap-0.5 text-muted-foreground">
          {xs.map((x) => (
            <li key={x} className="wrap-text">{x}</li>
          ))}
        </ul>
      ) : (
        <p className="mt-1 text-muted-foreground">{empty}</p>
      )}
    </div>
  );
}
