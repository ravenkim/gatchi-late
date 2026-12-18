// 서울시·자치구 — 연장영업 신청 승인 (2026-12-18 저녁). 정의: docs/screens.md §6.2
// 사장님들이 테마로 묶어 올린 신청을 보고 승인한다. 켜지는 것(대표 포함 4곳)은 사장님들끼리 정하고,
// 서울시는 켜진 신청을 확인해 세금 혜택 대상으로 승인한다 → 승인한 상권은 팝업 공고(빈 점포 기업 공모)로 이어진다.
// 신청 = 삼청동(실제 약속) · 이 기기 사장님이 연 상권 · 성수 예시(lib/tonightDemo.ts). 승인 상태는 이 기기에만(lib/approvals.ts).
import { ArrowRight, BadgeCheck, Check, RotateCcw, Stamp, X } from "lucide-react";
import { useMemo } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dot, Empty, Page, PageHead, Panel } from "@/app/bits";
import { approvalKey, decide, useApprovals, type Decision } from "../lib/approvals";
import { kstDate } from "../lib/events";
import { useMateInfo } from "../lib/mates";
import { MIN_TEAMS, resolve, type Pledge } from "../lib/match";
import { hourLabel } from "../lib/model";
import { regionMates, regionShopId, useOwner, useRegionPledges } from "../lib/owner";
import { periodLabel, themeGroups } from "../lib/theme";
import { DEMO_LIT_SHOPS, DEMO_THEMES, demoUntil } from "../lib/tonightDemo";
import { demo, shopById } from "../store";
import { href, useSync } from "../sync";

const A = demo.alley;
const short = (name: string) => name.replace(/\(.*\)$/, "");
const rowOf = (cd: string) => demo.seoul.rows.find((r) => r.cd === cd);

type ShopLine = { name: string; sub: string; lead: boolean };
/** 신청 한 건 — lit: 지금 켜진 가게 수(0이면 아직 모집 중) */
type App = { key: string; area: string; gu: string; theme: string; lead: string; shops: ShopLine[]; n: number; lit: number; until: number; period: string; demo: boolean };

export function SeoulApprove() {
  const sync = useSync();
  const owner = useOwner();
  const info = useMateInfo();
  const approvals = useApprovals();
  const myCd = owner?.region?.cd ?? "";
  const regionPledges = useRegionPledges(myCd);
  const today = kstDate(Date.now());

  const apps = useMemo<App[]>(() => {
    const out: App[] = [];
    // 삼청동 — 가게 이름은 사장님이 적은 것, 없으면 도로명 주소
    const nameAt = (id: string) => (owner && !owner.region && owner.shop === id ? owner.name : info[id]?.name || shopById.get(id)?.addr || "함께하는 가게");
    const lineAt = (id: string, lead: string): ShopLine => ({ name: nameAt(id), sub: [info[id]?.name ? shopById.get(id)?.addr : "", info[id]?.kind || shopById.get(id)?.kind].filter(Boolean).join(" · "), lead: id === lead });
    for (const g of themeGroups(sync.pledges, resolve(sync.pledges))) {
      const seed = sync.pledges.find((p) => p.shop === g.lead)?.by !== "guest";
      out.push({ key: approvalKey(A.cd, g), area: A.name, gu: A.gu, theme: g.theme, lead: nameAt(g.lead), shops: g.shops.map((id) => lineAt(id, g.lead)), n: g.shops.length, lit: g.lit, until: g.until, period: periodLabel(g.to, today), demo: seed });
    }
    // 이 기기 사장님이 삼청동 밖 상권에서 올린 신청 — 함께하는 가게는 적은 가게명
    const row = rowOf(myCd);
    if (row && owner?.region) {
      const me = regionShopId(myCd);
      const names = regionMates(myCd);
      const lineOf = (p: Pledge): ShopLine =>
        p.shop === me
          ? { name: owner.name, sub: `${row.gu} ${row.dong}`, lead: true }
          : { name: names[Number(p.shop.slice(me.length + 2))] ?? "함께하는 가게", sub: [info[p.shop]?.addr, info[p.shop]?.kind].filter(Boolean).join(" · "), lead: false };
      for (const g of themeGroups(regionPledges, resolve(regionPledges))) {
        out.push({ key: approvalKey(myCd, g), area: short(row.name), gu: row.gu, theme: g.theme, lead: owner.name, shops: regionPledges.filter((p) => g.shops.includes(p.shop)).map(lineOf), n: g.shops.length, lit: g.lit, until: g.until, period: periodLabel(g.to, today), demo: false });
      }
    }
    // 예시 — 다른 상권에서 들어온 신청 (가게 목록은 없다)
    for (const [cd, theme] of DEMO_THEMES) {
      const r = rowOf(cd);
      const n = DEMO_LIT_SHOPS.get(cd) ?? 0;
      if (!r || n === 0 || cd === myCd) continue;
      out.push({ key: approvalKey(cd, { lead: "demo", theme }), area: short(r.name), gu: r.gu, theme, lead: "", shops: [], n, lit: n, until: demoUntil(cd), period: "오늘 하루", demo: true });
    }
    return out;
  }, [sync.pledges, regionPledges, myCd, owner, info, today]);

  const stateOf = (a: App): Decision["state"] | "wait" | "open" => approvals[a.key]?.state ?? (a.lit > 0 ? "wait" : "open");
  const waiting = apps.filter((a) => stateOf(a) === "wait");
  const open = apps.filter((a) => stateOf(a) === "open");
  const done = apps.filter((a) => approvals[a.key]);
  const okN = done.filter((a) => approvals[a.key].state === "ok").length;

  return (
    <Page>
      <PageHead
        icon={<Stamp className="size-6 text-muted-foreground" aria-hidden />}
        title="신청 승인"
        sub="사장님들이 테마로 묶어 올린 연장영업 신청을 확인하고 승인해요. 승인하면 그 가게들이 세금 혜택 대상이 돼요"
      />
      <p className="mb-4 flex flex-wrap gap-x-4 gap-y-1 text-sm font-medium tabular-nums" aria-live="polite">
        <span>승인 대기 {waiting.length}건</span>
        <span className="text-muted-foreground">승인 {okN}건</span>
        <span className="text-muted-foreground">반려 {done.length - okN}건</span>
        <span className="text-muted-foreground">모집 중 {open.length}건</span>
      </p>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
        <Panel id="h-wait" title="승인 대기" meta={`${waiting.length}건 · 켜진 신청`}>
          {waiting.length === 0 ? (
            <Empty title="지금은 승인할 신청이 없어요">사장님들이 대표 포함 {MIN_TEAMS}곳을 모아 켜면 여기에 올라와요</Empty>
          ) : (
            <ul className="divide-y divide-border" aria-label="승인 대기 신청">
              {waiting.map((a) => (
                <AppCard key={a.key} a={a} state="wait" />
              ))}
            </ul>
          )}
          <p className="mt-3 wrap-text text-xs leading-5 text-muted-foreground">
            켜지는 것은 사장님들끼리 정해요(대표 포함 {MIN_TEAMS}곳). 서울시는 켜진 신청이 실제 함께 여는 묶음인지 확인하고 세금 혜택 대상으로 승인해요. 승인 기록은 이 기기에만 저장돼요 (데모).
          </p>
        </Panel>

        {done.length > 0 && (
          <Panel
            id="h-done"
            title="처리한 신청"
            meta={`승인 ${okN} · 반려 ${done.length - okN}`}
          >
            <ul className="divide-y divide-border" aria-label="처리한 신청">
              {done.map((a) => (
                <AppCard key={a.key} a={a} state={approvals[a.key].state} />
              ))}
            </ul>
            {okN > 0 && (
              <Button asChild variant="outline" className="mt-3 h-auto min-h-11 rounded-full py-2 whitespace-normal">
                <a href={href("/seoul", sync.room, "popup")}>
                  <span className="wrap-text">승인한 상권의 빈 점포에 기업 공모 내기</span> <ArrowRight className="size-4 shrink-0" aria-hidden />
                </a>
              </Button>
            )}
          </Panel>
        )}

        {open.length > 0 && (
          <Panel id="h-open" title="아직 모집 중" meta={`${open.length}건 · ${MIN_TEAMS}곳이 모이면 승인 대기로`}>
            <ul className="divide-y divide-border" aria-label="모집 중인 신청">
              {open.map((a) => (
                <AppCard key={a.key} a={a} state="open" />
              ))}
            </ul>
          </Panel>
        )}
      </div>
    </Page>
  );
}

function AppCard({ a, state }: { a: App; state: Decision["state"] | "wait" | "open" }) {
  return (
    <li className="py-5 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
        <div className="min-w-0 flex-1 basis-48">
          <h3 className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <Dot className={a.lit > 0 ? "bg-lit" : "bg-dot"} />
            <span className="wrap-text text-[17px] font-semibold">{a.theme}</span>
            {a.demo && <span className="text-xs font-medium text-muted-foreground">예시</span>}
          </h3>
          <p className="mt-0.5 wrap-text text-sm text-muted-foreground">
            {a.area} · {a.gu}
            {a.lead ? ` · 대표 ${a.lead}` : ""}
          </p>
        </div>
        <Badge
          className={
            state === "ok" ? "shrink-0 rounded-full bg-primary text-primary-foreground"
            : state === "no" ? "shrink-0 rounded-full border-border bg-transparent text-foreground"
            : "shrink-0 rounded-full bg-secondary text-secondary-foreground"
          }
        >
          {state === "ok" && <BadgeCheck className="size-3" aria-hidden />}
          {state === "ok" ? "승인" : state === "no" ? "반려" : state === "wait" ? "승인 대기" : "모집 중"}
        </Badge>
      </div>
      <p className="mt-2 wrap-text text-sm font-medium tabular-nums">
        {a.n}곳 신청 · {a.lit > 0 ? `${a.lit}곳 켜짐` : `${Math.max(0, MIN_TEAMS - a.n)}곳 더 필요`} · {hourLabel(a.until)}까지 · {a.period}
      </p>
      {a.shops.length > 0 && (
        <details className="mt-1">
          <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold">신청 가게 {a.shops.length}곳 보기</summary>
          <ul className="divide-y divide-border rounded-xl border border-border" aria-label={`${a.theme} 신청 가게`}>
            {a.shops.map((s, i) => (
              <li key={i} className="flex min-h-11 flex-wrap items-baseline gap-x-2 px-3 py-2">
                <span className="wrap-text text-sm font-semibold">{s.name}</span>
                {s.lead && <span className="text-xs font-semibold">대표</span>}
                {s.sub && <span className="wrap-text text-xs text-muted-foreground">{s.sub}</span>}
              </li>
            ))}
          </ul>
        </details>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {state === "wait" && (
          <>
            <Button className="min-h-11 rounded-full px-5" onClick={() => decide(a.key, "ok")}>
              <Check className="size-4" aria-hidden /> 승인
            </Button>
            <Button variant="outline" className="min-h-11 rounded-full px-5" onClick={() => decide(a.key, "no")}>
              <X className="size-4" aria-hidden /> 반려
            </Button>
          </>
        )}
        {state === "ok" && (
          <>
            <span className="min-w-0 flex-1 basis-40 wrap-text text-sm font-medium">세금 혜택 대상이에요. 사장님 화면에 '승인 완료'로 보여요.</span>
            <Button variant="outline" className="min-h-11 rounded-full px-4" onClick={() => decide(a.key, null)}>
              <RotateCcw className="size-4" aria-hidden /> 승인 취소
            </Button>
          </>
        )}
        {state === "no" && (
          <>
            <span className="min-w-0 flex-1 basis-40 wrap-text text-sm font-medium">반려했어요. 사장님 화면에 '반려'로 보여요.</span>
            <Button variant="outline" className="min-h-11 rounded-full px-4" onClick={() => decide(a.key, null)}>
              <RotateCcw className="size-4" aria-hidden /> 다시 검토
            </Button>
          </>
        )}
        {state === "open" && <span className="wrap-text text-sm text-muted-foreground">대표 포함 {MIN_TEAMS}곳이 모여 켜지면 승인할 수 있어요.</span>}
      </div>
    </li>
  );
}
