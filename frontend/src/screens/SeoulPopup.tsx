// 서울시·자치구 — 팝업 자리 (앵커 팝업). 정의: docs/product-plan.md §12 · docs/screens.md §6.1
// 골목에 연장영업 가게가 켜진 밤(상인끼리 성립 또는 행사 지역 동참)에만 빈 점포·가게 앞 자리를 연다. ① 골목 가게 ② 동네 소상공인(추첨·보조) ③ 기업(시장가)
import { ArrowRight, Building2, Dices, Store, Users } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Dot, Page, PageHead, Panel } from "@/app/bits";
import { deviceSeed, fairSort } from "../lib/fair";
import { MIN_TEAMS, resolve } from "../lib/match";
import { pct } from "../lib/model";
import { allocate, type Applicant, type Rules, type Tier } from "../lib/popup";
import { demo } from "../store";
import { href, useSync } from "../sync";

const A = demo.alley;
const GU = demo.seoul.rows.find((r) => r.cd === A.cd)?.gu ?? A.gu;
/** 가정 — 화면과 슬라이드에 "(가정)"으로 밝힌다 */
const RULES = { localShare: 0.5, localFee: 100_000, subsidyRate: 0.3, subsidyCap: 0.5 } as const;

// 데모 신청자·입찰가 — 실제 신청이 아니다
const LOCALS: Applicant[] = [
  { id: "l1", tier: "local", label: "청년 창업 · 디저트", gu: GU },
  { id: "l2", tier: "local", label: "공방 · 도자기", gu: GU },
  { id: "l3", tier: "local", label: "동네 서점 · 밤 낭독회", gu: GU },
  { id: "l4", tier: "local", label: "푸드트럭 · 전통주 안주", gu: GU },
  { id: "l5", tier: "local", label: "꽃집 · 야간 꽃다발", gu: "마포구" },
  { id: "l6", tier: "local", label: "청년 창업 · 커피", gu: "성북구" },
];
const BRANDS: Applicant[] = [
  { id: "b1", tier: "brand", label: "음료 브랜드 체험관", bid: 420_000 },
  { id: "b2", tier: "brand", label: "주류 브랜드 시음", bid: 350_000 },
  { id: "b3", tier: "brand", label: "카드사 야간 라운지", bid: 300_000 },
  { id: "b4", tier: "brand", label: "뷰티 브랜드 팝업", bid: 260_000 },
];

const TIER: Record<Tier, { label: string; icon: typeof Store; how: string }> = {
  alley: { label: "골목 가게", icon: Store, how: "무조건 먼저 · 자리료 없음" },
  local: { label: "동네 소상공인", icon: Users, how: `${GU} 신청자 중 추첨 · 자리료 일부 보조` },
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
        icon={<Store className="size-6 text-muted-foreground" aria-hidden />}
        title="팝업 자리"
        sub="골목에 늦게까지 여는 가게가 켜진 밤에만, 빈 점포와 가게 앞을 골목 가게부터 나눠요"
      />

      <div role="status" className="mb-4 flex items-start gap-2 rounded-2xl border border-border bg-card p-4 text-[15px]">
        {open ? (
          <>
            <Dot className="mt-1.5 bg-lit" />
            <p className="wrap-text">
              오늘 밤 {A.name} <b className="text-lit tabular-nums">{lit.size}곳</b>이 같이 늦게 열어요 — 팝업 자리가 열렸어요
            </p>
          </>
        ) : (
          <>
            <Dot className="mt-1.5 bg-dot" />
            <p className="wrap-text">
              아직 {A.name}에 켜진 가게가 없어요. 상인 {MIN_TEAMS}곳이 약속해 성립하거나 행사 근처 가게가 동참하면 자리가 열려요 — 아래는 미리 보기예요
            </p>
          </>
        )}
      </div>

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
              골목 가게가 쓰고 남은 자리는 동네와 기업이 절반씩(가정), 한쪽이 모자라면 다른 쪽이 가져가요. 기업 낙찰금의 {pct(RULES.subsidyRate)}(가정)로 동네 자리료를 {pct(RULES.subsidyCap)}까지(가정) 보조하고, 남으면 상인회 공동 기금으로 가요.
            </p>
          </Panel>

          <Panel id="h-sim" title="오늘 밤 해 보기">
            <Choice label="열 자리" opts={SLOT_OPTS} value={slots} onChange={setSlots} unit="자리" />
            <Choice label="골목 가게 신청" opts={ALLEY_OPTS} value={nAlley} onChange={setNAlley} unit="곳" />
            <Button variant="outline" className="mt-1 w-full" onClick={() => setRound(round + 1)}>
              <Dices className="size-4" aria-hidden /> 동네 신청자 다시 추첨 <span className="text-muted-foreground tabular-nums">· {round}회차</span>
            </Button>
          </Panel>
        </div>

        <Panel
          className="lg:col-span-7"
          id="h-seats"
          title={open ? "오늘 밤 자리" : "켜지면 이렇게 나눠요"}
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
            <Fig k="동네 자리료 보조" v={won(res.pool - res.fund)} />
            <Fig k="상인회 기금" v={won(res.fund)} />
          </dl>

          <div className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
            <Others title="추첨 대기" xs={res.waiting.map((a, i) => `${i + 1}. ${a.label}`)} empty="없음" />
            <Others title="입찰에서 밀림" xs={res.outbid.map((a) => `${a.label} · ${won(a.bid ?? 0)}`)} empty="없음" />
            {res.outside.length > 0 && <Others title={`${GU} 밖이라 신청 대상 아님`} xs={res.outside.map((a) => `${a.label} · ${a.gu}`)} empty="" />}
          </div>
          <p className="mt-4 text-xs text-muted-foreground wrap-text">
            데모 — 신청자와 입찰가는 예시이고, 동네 자리료 {won(RULES.localFee)}/밤 · 보조 비율 · 나누는 비율은 가정이에요. 실제 빈 점포는 자치구·상인회 조사로 확인해요.
          </p>
        </Panel>
      </div>

      <Panel className="mt-4" id="h-next" title="다음 팝업 후보 골목" meta="닫히는 골목 점수 상위">
        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
          {next.map((r) => (
            <li key={r.cd} className="rounded-2xl bg-secondary p-3">
              <p className="line-clamp-2 wrap-text font-semibold">{short(r.name)}</p>
              <p className="text-xs text-muted-foreground">{r.gu}</p>
              <p className="mt-1 text-sm tabular-nums">
                사람 {pct(r.popRet)} <ArrowRight className="inline size-3.5 text-muted-foreground" aria-label="에서" /> 매출 {pct(r.salesRet)}
              </p>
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
