// 서울시·자치구 — 연장영업 신청 승인 (2026-12-18 저녁). 정의: docs/screens.md §6.2
// 사장님들이 테마로 묶어 올린 신청을 보고 승인한다. 대표 포함 4곳이 모이면(성립) 승인 대기로 올라오고,
// 서울시가 승인하면 그때 손님 화면·관제에 켜진다(lib/lit.ts, 2026-12-18 밤). 승인한 가게는 세금 혜택 대상이고, 승인한 상권은 팝업 공고(빈 점포 기업 공모)로 이어진다.
// 신청 = 삼청동(실제 약속) · 이 기기 사장님이 연 상권 · 성수 예시 3건(lib/seongsuDemo.ts — 처음부터 승인된 예시, 2026-12-18 밤에 신청 구조대로 다시 넣음). 승인 상태는 로컬 모드면 이 기기, 방 모드의 삼청동 신청은 서버(lib/approvals.ts).
import { ArrowRight, BadgeCheck, Check, RotateCcw, Stamp, X } from "lucide-react";
import { useMemo } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dot, Empty, Page, PageHead, Panel } from "@/app/bits";
import { approvalKey, decide, useApprovals, type Decision } from "../lib/approvals";
import { decisionOf, PRE_APPROVED } from "../lib/lit";
import { kstDate } from "../lib/events";
import { cookLabel, perkLabel, typeLabel, useMateInfo } from "../lib/mates";
import { MIN_TEAMS, resolve, type Pledge } from "../lib/match";
import { hourLabel } from "../lib/model";
import { regionMates, regionShopId, useOwner, useRegionPledges } from "../lib/owner";
import { periodLabel, themeGroups } from "../lib/theme";
import { demo, shopById } from "../store";
import { demoPledges, demoShopById, DEMO_GROUPS, SEAT_LABEL } from "../lib/seongsuDemo";
import { href, useSync } from "../sync";

const A = demo.alley;
const short = (name: string) => name.replace(/\(.*\)$/, "");
const rowOf = (cd: string) => demo.seoul.rows.find((r) => r.cd === cd);

type ShopLine = { name: string; sub: string; lead: boolean };
/** 신청 한 건 — lit: 지금 켜진 가게 수(0이면 아직 모집 중) */
type App = { key: string; area: string; gu: string; theme: string; perk?: string; lead: string; shops: ShopLine[]; n: number; lit: number; until: number; period: string; demo: boolean };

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
    const lineAt = (id: string, lead: string): ShopLine => ({ name: nameAt(id), sub: [info[id]?.name ? shopById.get(id)?.addr : "", typeLabel(info[id]?.type), info[id]?.kind || shopById.get(id)?.kind, cookLabel(info[id]?.cook), perkLabel(info[id]?.perk)].filter(Boolean).join(" · "), lead: id === lead });
    for (const g of themeGroups(sync.pledges, resolve(sync.pledges))) {
      const seed = sync.pledges.find((p) => p.shop === g.lead)?.by !== "guest";
      out.push({ key: approvalKey(A.cd, g), area: A.name, gu: A.gu, theme: g.theme, perk: g.perk, lead: nameAt(g.lead), shops: g.shops.map((id) => lineAt(id, g.lead)), n: g.shops.length, lit: g.lit, until: g.until, period: periodLabel(g.to, today, g.from), demo: seed });
    }
    // 이 기기 사장님이 삼청동 밖 상권에서 올린 신청 — 함께하는 가게는 적은 가게명
    const row = rowOf(myCd);
    if (row && owner?.region) {
      const me = regionShopId(myCd);
      const names = regionMates(myCd);
      const lineOf = (p: Pledge): ShopLine =>
        p.shop === me
          ? { name: owner.name, sub: [`${row.gu} ${row.dong}`, typeLabel(info[me]?.type), perkLabel(info[me]?.perk)].filter(Boolean).join(" · "), lead: true }
          : { name: names[Number(p.shop.slice(me.length + 2))] ?? "함께하는 가게", sub: [info[p.shop]?.addr, typeLabel(info[p.shop]?.type), info[p.shop]?.kind, cookLabel(info[p.shop]?.cook), perkLabel(info[p.shop]?.perk)].filter(Boolean).join(" · "), lead: false };
      for (const g of themeGroups(regionPledges, resolve(regionPledges))) {
        out.push({ key: approvalKey(myCd, g), area: short(row.name), gu: row.gu, theme: g.theme, perk: g.perk, lead: owner.name, shops: regionPledges.filter((p) => g.shops.includes(p.shop)).map(lineOf), n: g.shops.length, lit: g.lit, until: g.until, period: periodLabel(g.to, today, g.from), demo: false });
      }
    }
    // 성수·삼청동 예시 — 대표 사장님들이 4곳 이상 묶어 올린 신청(성수 하이볼 골목은 기업 팝업 2 · 동네 마켓 1까지 7곳) (지어낸 가게, "예시")
    for (const cd of new Set(DEMO_GROUPS.map((g) => g.cd))) {
      const r = rowOf(cd);
      if (!r || cd === myCd) continue;
      const ps = demoPledges(cd);
      for (const g of themeGroups(ps, resolve(ps))) {
        const shopLine = (id: string): ShopLine => {
          const d = demoShopById.get(id)!;
          return { name: d.name, sub: [d.seat ? SEAT_LABEL[d.seat] : typeLabel(d.type), d.kind, perkLabel(d.perk)].filter(Boolean).join(" · "), lead: id === g.lead };
        };
        out.push({ key: approvalKey(cd, g), area: short(r.name), gu: r.gu, theme: g.theme, perk: g.perk, lead: demoShopById.get(g.lead)?.name ?? "", shops: g.shops.map(shopLine), n: g.shops.length, lit: g.lit, until: g.until, period: periodLabel(g.to, today, g.from), demo: true });
      }
    }
    return out;
  }, [sync.pledges, regionPledges, myCd, owner, info, today]);

  // 처리 상태 — 기록이 먼저, 없으면 처음부터 승인된 예시, 그 밖에는 성립했으면 승인 대기 · 아니면 모집 중(이 화면에는 안 보임). 화면은 신청 내역 · 승인 내역 · 반려 내역 세 칸뿐 (2026-12-18 밤)
  const decided = (a: App) => decisionOf(a.key, approvals);
  const stateOf = (a: App): Decision["state"] | "wait" | "open" => decided(a) ?? (a.lit > 0 ? "wait" : "open");
  const waiting = apps.filter((a) => stateOf(a) === "wait");
  const okd = apps.filter((a) => decided(a) === "ok");
  const nod = apps.filter((a) => decided(a) === "no");
  const room = sync.room;

  return (
    <Page>
      <PageHead
        icon={<Stamp className="size-6 text-muted-foreground" aria-hidden />}
        title="신청 승인"
        sub="사장님들이 이벤트로 묶어 올린 연장영업 신청을 확인하고 승인해요. 승인하면 그때 손님 화면에 켜지고, 그 가게들이 세금 혜택 대상이 돼요"
      />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
        <Panel id="h-wait" title="신청 내역" meta={`${waiting.length}건`}>
          {waiting.length === 0 ? (
            <Empty title="지금은 승인할 신청이 없어요">사장님들이 대표 포함 {MIN_TEAMS}곳을 모으면 여기에 올라와요</Empty>
          ) : (
            <ul className="divide-y divide-border" aria-label="신청 내역">
              {waiting.map((a) => (
                <AppCard key={a.key} a={a} state="wait" room={room} />
              ))}
            </ul>
          )}
          <p className="mt-3 wrap-text text-xs leading-5 text-muted-foreground">
            대표 포함 {MIN_TEAMS}곳이 모이면 여기로 올라와요. 실제 사업에서는 참여 업체 조건(업종·위생·영업 신고 등)이 생길 수 있어, 서울시가 확인하고 승인해야 손님 화면에 켜져요. {room ? "승인 기록은 이 방의 모든 기기에 같이 보여요 (데모)." : "승인 기록은 이 기기에만 저장돼요 (데모)."}
          </p>
        </Panel>

        <Panel id="h-ok" title="승인 내역" meta={`${okd.length}건`}>
          {okd.length === 0 ? (
            <p className="wrap-text text-sm text-muted-foreground">아직 승인한 신청이 없어요. 신청 내역에서 승인하면 여기로 옮겨져요.</p>
          ) : (
            <ul className="divide-y divide-border" aria-label="승인 내역">
              {okd.map((a) => (
                <AppCard key={a.key} a={a} state="ok" room={room} pre={!approvals[a.key] && PRE_APPROVED.has(a.key)} />
              ))}
            </ul>
          )}
          {okd.length > 0 && (
            <Button asChild variant="outline" className="mt-3 h-auto min-h-11 rounded-full py-2 whitespace-normal">
              <a href={href("/seoul", sync.room, "post")}>
                <span className="wrap-text">승인한 상권의 빈 점포에 기업 공모 내기</span> <ArrowRight className="size-4 shrink-0" aria-hidden />
              </a>
            </Button>
          )}
        </Panel>

        <Panel id="h-no" title="반려 내역" meta={`${nod.length}건`}>
          {nod.length === 0 ? (
            <p className="wrap-text text-sm text-muted-foreground">반려한 신청이 없어요. 신청 내역에서 반려하면 여기로 옮겨져요.</p>
          ) : (
            <ul className="divide-y divide-border" aria-label="반려 내역">
              {nod.map((a) => (
                <AppCard key={a.key} a={a} state="no" room={room} />
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </Page>
  );
}

/** pre: 처음부터 승인된 예시 — 되돌릴 기록이 없어 버튼을 두지 않는다 */
function AppCard({ a, state, room, pre = false }: { a: App; state: Decision["state"] | "wait" | "open"; room: string | null; pre?: boolean }) {
  // 손님에게 켜진 것은 성립하고 승인된 신청뿐 — 불빛 색은 그때만
  const on = a.lit > 0 && state === "ok";
  return (
    <li className="py-5 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
        <div className="min-w-0 flex-1 basis-48">
          <h3 className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <Dot className={on ? "bg-lit" : "bg-dot"} />
            <span className="wrap-text text-[17px] font-semibold">{a.theme}</span>
            {a.demo && <span className="text-xs font-medium text-muted-foreground">예시</span>}
          </h3>
          <p className="mt-0.5 wrap-text text-sm text-muted-foreground">
            {a.area} · {a.gu}
            {a.lead ? ` · 대표 ${a.lead}` : ""}
            {a.perk ? ` · 혜택 ${a.perk}` : ""}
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
        {a.n}곳 신청 · {on ? `${a.lit}곳 켜짐` : a.lit > 0 ? `${a.lit}곳 모임` : `${Math.max(0, MIN_TEAMS - a.n)}곳 더 필요`} · {hourLabel(a.until)}까지 · {a.period}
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
            <Button className="min-h-11 rounded-full px-5" onClick={() => decide(a.key, "ok", Date.now(), room)}>
              <Check className="size-4" aria-hidden /> 승인
            </Button>
            <Button variant="outline" className="min-h-11 rounded-full px-5" onClick={() => decide(a.key, "no", Date.now(), room)}>
              <X className="size-4" aria-hidden /> 반려
            </Button>
          </>
        )}
        {state === "ok" && (
          <>
            <span className="min-w-0 flex-1 basis-40 wrap-text text-sm font-medium">{pre ? "처음부터 승인된 예시예요. 손님 화면에 켜져 있어요." : "손님 화면에 켜졌고, 세금 혜택 대상이에요. 사장님 화면에 '승인 완료'로 보여요."}</span>
            {!pre && (
              <Button variant="outline" className="min-h-11 rounded-full px-4" onClick={() => decide(a.key, null, Date.now(), room)}>
                <RotateCcw className="size-4" aria-hidden /> 승인 취소
              </Button>
            )}
          </>
        )}
        {state === "no" && (
          <>
            <span className="min-w-0 flex-1 basis-40 wrap-text text-sm font-medium">반려했어요. 손님 화면에 켜지지 않고, 사장님 화면에 '반려'로 보여요.</span>
            <Button variant="outline" className="min-h-11 rounded-full px-4" onClick={() => decide(a.key, null, Date.now(), room)}>
              <RotateCcw className="size-4" aria-hidden /> 다시 검토
            </Button>
          </>
        )}
      </div>
    </li>
  );
}
