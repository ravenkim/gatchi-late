// 서울시·자치구 — 팝업 공고 현황 (#/seoul?tab=popup). 정의: docs/product-plan.md §12 · docs/screens.md §6.1
// 2026-12-19: 한 장에 다 있던 화면을 셋으로 나눴다.
//   현황(여기) — 공고 하나가 한 줄인 목록(표, 탭으로 나누지 않음) + 단계별 수. 줄을 누르면 진행 상세(?notice=<id>)
//   진행 상세 — 기업 공고 상세(BizNotice.tsx NoticeDetail)의 약도·부스·조건 + 오른쪽 진행 카드(단계 · 입찰 순위 · 공고 내리기)
//   공고 추가 — [공고 추가하기] → #/seoul?tab=post (SeoulPopupAdd.tsx: 켜진 상권 고르기 → 빈 점포·기간 공고)
// 공고는 이 기기에만(lib/notices.ts). 예시 이력(팝업 진행 중 · 끝남)도 함께 보여 단계가 어떻게 바뀌는지 알 수 있게 한다.
import { ArrowRight, Check, Megaphone, Plus, Trash2 } from "lucide-react";
import { useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Page, PageHead } from "@/app/bits";
import { CITY_STEPS, cityStage, cityStep, closeText, demoHistory, periodText, removeNotice, standing, wonText, ymd, type Bid, type CityStage, type Notice } from "../lib/notices";
import { href, useSync } from "../sync";
import { useLiveBoard } from "../useBoard";
import { NoticeDetail } from "./BizNotice";

const STAGE: Record<CityStage, { label: string; line: (n: Notice) => string }> = {
  open: { label: "기업 모집 중", line: (n) => `기업이 미리 신청하는 중이에요 · ${closeText(n)}` },
  ready: { label: "낙찰 확정", line: (n) => `모집이 끝나 낙찰이 정해졌어요 · 첫 밤 ${periodText(n).split(" ~ ")[0]}` },
  running: { label: "팝업 진행 중", line: () => "낙찰된 기업이 빈 점포에서 팝업을 열고 있어요" },
  done: { label: "끝남", line: () => "팝업 기간이 끝났어요" },
  nobid: { label: "유찰", line: () => "모집 마감까지 입찰이 없었어요. 조건을 바꿔 다시 공고해요" },
};
/** 현황 목록 순서 — 손이 가는 공고(모집 중)부터 */
const ORDER: CityStage[] = ["open", "ready", "running", "nobid", "done"];

/** 기업 '내 입찰' 예시 이력의 내 입찰은 서울시 화면에서 기업 이름 대신 "예시 기업"으로 */
const brandOf = (n: Notice, b: Bid) => (n.demo && b.mine ? "예시 기업" : b.brand);

export function SeoulPopup({ notice = null }: { notice?: string | null }) {
  const { room } = useSync();
  const board = useLiveBoard();
  const day = ymd(new Date());
  const history = useMemo(() => demoHistory(new Date()), [day]);
  const all = [...board.notices, ...history.notices];
  const bidsOf = (n: Notice) => board.bids[n.id] ?? history.bids[n.id] ?? [];
  const stageOf = (n: Notice) => cityStage(n, bidsOf(n));
  // 한 줄에 공고 하나 — 탭으로 나누지 않고 단계 순서대로 쌓는다(2026-12-19 요청 "리스트가 줄로 있어야")
  const list = [...all].sort((a, b) => ORDER.indexOf(stageOf(a)) - ORDER.indexOf(stageOf(b)) || a.closes - b.closes);
  const countOf = (k: CityStage) => all.filter((n) => stageOf(n) === k).length;
  const backHref = href("/seoul", room, "popup");
  const addHref = href("/seoul", room, "post");

  // 진행 상세 — 없는 공고(내렸거나 기간이 지남)면 현황으로 떨어진다
  const picked = notice ? all.find((n) => n.id === notice) : null;
  if (picked) return <NoticeDetail who="city" n={picked} room={room} backHref={backHref} bidCard={<Progress key={picked.id} n={picked} bids={bidsOf(picked)} room={room} backHref={backHref} />} />;

  return (
    <Page>
      <PageHead
        icon={<Megaphone className="size-6 text-muted-foreground" aria-hidden />}
        title="팝업 공고"
        sub="올린 빈 점포 공고가 어디까지 왔는지 봐요. 공고를 누르면 진행 상세가 열려요"
        right={
          <Button asChild size="lg">
            <a href={addHref}>
              <Plus className="size-4" aria-hidden /> 공고 추가하기
            </a>
          </Button>
        }
      />

      {list.length ? (
        <section aria-labelledby="sp-list" className="overflow-hidden rounded-3xl border border-border bg-card">
          <h2 id="sp-list" className="flex flex-wrap items-baseline gap-x-3 gap-y-1 border-b border-border px-4 py-3 md:px-5">
            <span className="font-semibold">공고 {all.length}건</span>
            <span className="wrap-text text-sm font-normal text-muted-foreground tabular-nums">
              {ORDER.filter((k) => countOf(k) > 0)
                .map((k) => `${STAGE[k].label} ${countOf(k)}`)
                .join(" · ")}
            </span>
          </h2>
          {/* 표 머리 — 넓은 화면에서만. 좁은 화면은 한 줄 안에서 위아래로 쌓인다 */}
          <div aria-hidden className={`hidden border-b border-border px-5 py-2 text-xs font-semibold text-muted-foreground md:grid ${COLS}`}>
            <span>골목</span>
            <span>팝업 기간</span>
            <span>진행</span>
            <span className="text-right">입찰</span>
            <span />
          </div>
          <ul className="divide-y divide-border" aria-label="팝업 공고">
            {list.map((n) => (
              <Row key={n.id} n={n} bids={bidsOf(n)} detail={href("/seoul", room, "popup", { notice: n.id })} />
            ))}
          </ul>
        </section>
      ) : (
        <div className="rounded-3xl border border-border bg-card p-6 text-center">
          <p className="wrap-text font-semibold">아직 올린 공고가 없어요</p>
          <p className="mt-1 wrap-text text-sm text-muted-foreground">사장님들이 켠 상권을 골라 빈 점포 공고를 내 보세요.</p>
          <Button asChild className="mt-4">
            <a href={addHref}>
              <Plus className="size-4" aria-hidden /> 공고 추가하기
            </a>
          </Button>
        </div>
      )}

      <p className="mt-4 text-sm text-muted-foreground wrap-text">
        공고는 이 기기에만 저장돼요. 예시 공고와 예시 입찰도 함께 보여요.{" "}
        <a className="font-semibold text-foreground underline underline-offset-4" href={href("/biz", room)}>
          기업 화면에서 보기
        </a>
      </p>
    </Page>
  );
}

/** 넓은 화면 표 칸 — 골목 · 기간 · 진행 · 입찰 · 화살표 */
const COLS = "md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1.1fr)_minmax(0,0.9fr)_1.25rem] md:items-center md:gap-4";

/** 현황 한 줄 — 줄 전체가 진행 상세로 가는 링크 */
function Row({ n, bids, detail }: { n: Notice; bids: readonly Bid[]; detail: string }) {
  const stage = cityStage(n, bids);
  const st = standing(n, bids);
  const step = cityStep(stage);
  return (
    <li>
      <a href={detail} className={`press grid grid-cols-[minmax(0,1fr)_1.25rem] items-center gap-x-3 gap-y-1.5 px-4 py-3.5 hover:bg-accent md:px-5 ${COLS}`}>
        <span className="min-w-0">
          <span className="block wrap-text font-semibold">
            {n.areaName}
            {n.gu && <span className="ml-1.5 text-sm font-normal text-muted-foreground">{n.gu}</span>}
            {n.demo && <span className="ml-1.5 text-xs font-normal text-muted-foreground">예시</span>}
          </span>
          <span className="block wrap-text text-sm text-muted-foreground tabular-nums">
            빈 점포 {n.spots.length}곳 · 기업 {n.brandSlots}자리
          </span>
        </span>
        <ArrowRight className="size-4 text-muted-foreground md:hidden" aria-hidden />
        <span className="col-span-2 wrap-text text-sm tabular-nums md:col-span-1">{periodText(n)}</span>
        <span className="col-span-2 grid gap-1.5 md:col-span-1">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <StageTag stage={stage} />
            {stage === "open" && <span className="wrap-text text-xs text-muted-foreground">{closeText(n)}</span>}
          </span>
          <span className="flex max-w-48 gap-1" aria-label={`진행 ${step + 1} / ${CITY_STEPS.length}`}>
            {CITY_STEPS.map((s, i) => (
              <span key={s} className={`h-1.5 flex-1 rounded-full ${i <= step ? "bg-primary" : "bg-secondary"}`} aria-hidden />
            ))}
          </span>
        </span>
        <span className="col-span-2 wrap-text text-sm tabular-nums md:col-span-1 md:text-right">
          <b className="font-semibold">{bids.length}건</b>
          {st.top !== null && <span className="text-muted-foreground"> · 최고 {wonText(st.top)}</span>}
        </span>
        <ArrowRight className="hidden size-4 text-muted-foreground md:block" aria-hidden />
      </a>
    </li>
  );
}

function StageTag({ stage }: { stage: CityStage }) {
  const on = stage === "open" || stage === "running";
  return (
    <span className={`shrink-0 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${on ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground"}`}>
      {STAGE[stage].label}
    </span>
  );
}

/** 진행 상세 오른쪽 카드 — 진행 단계 · 입찰 순위 · 버튼 */
function Progress({ n, bids, room, backHref }: { n: Notice; bids: readonly Bid[]; room: string | null; backHref: string }) {
  const stage = cityStage(n, bids);
  const step = cityStep(stage);
  const st = standing(n, bids);
  const closed = stage !== "open";
  return (
    <li className="grid gap-5 rounded-3xl border border-border bg-card p-5">
      <div>
        <StageTag stage={stage} />
        <p className="mt-2 wrap-text text-lg font-bold">{STAGE[stage].line(n)}</p>
      </div>

      <section aria-labelledby="sp-steps">
        <h2 id="sp-steps" className="mb-2 text-sm font-semibold text-muted-foreground">
          진행 단계
        </h2>
        <ol className="grid gap-1.5">
          {CITY_STEPS.map((s, i) => {
            const done = i < step || (stage === "done" && i === step);
            const on = i === step && !done;
            return (
              <li key={s} aria-current={on ? "step" : undefined} className="flex min-h-9 items-center gap-2.5">
                <span className={`flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold tabular-nums ${on ? "bg-primary text-primary-foreground" : done ? "bg-foreground text-background" : "border border-border text-muted-foreground"}`}>
                  {done ? <Check className="size-3.5" aria-hidden /> : i + 1}
                </span>
                <span className={`wrap-text ${on ? "font-semibold" : done ? "" : "text-muted-foreground"}`}>
                  {s}
                  {on && stage === "nobid" && <span className="text-muted-foreground"> · 유찰</span>}
                  {i === 1 && <span className="text-sm text-muted-foreground"> · {closeText(n)}</span>}
                  {i === 3 && <span className="text-sm text-muted-foreground"> · {periodText(n)}</span>}
                </span>
              </li>
            );
          })}
        </ol>
      </section>

      <section aria-labelledby="sp-bids">
        <h2 id="sp-bids" className="mb-2 flex flex-wrap items-baseline justify-between gap-x-2 text-sm font-semibold text-muted-foreground">
          <span>입찰 순위</span>
          <span className="tabular-nums">
            {bids.length}건 · 기업 {n.brandSlots}자리
          </span>
        </h2>
        {st.sorted.length ? (
          <ol className="grid gap-1.5">
            {st.sorted.map((b, i) => {
              const win = i < n.brandSlots;
              return (
                <li key={b.id} className="grid grid-cols-[1.75rem_minmax(0,1fr)_auto] items-center gap-2 rounded-xl bg-secondary px-3 py-2">
                  <span className="font-semibold tabular-nums">{i + 1}</span>
                  <span className="min-w-0 wrap-text">
                    {brandOf(n, b)}
                    {win && <span className="ml-1.5 rounded-full border border-border px-1.5 text-xs font-semibold">{closed ? "낙찰" : "낙찰권"}</span>}
                  </span>
                  <span className="text-right font-semibold tabular-nums">{wonText(b.amount)}</span>
                </li>
              );
            })}
          </ol>
        ) : (
          <p className="wrap-text rounded-xl bg-secondary px-3 py-2.5 text-sm text-muted-foreground">아직 입찰이 없어요. 최소 입찰가는 {wonText(n.minBid)}예요.</p>
        )}
        {!closed && st.sorted.length > 0 && (
          <p className="mt-2 wrap-text text-sm text-muted-foreground">마감 때 높은 입찰 순으로 기업 {n.brandSlots}자리가 낙찰돼요. 지금 낙찰권에 들려면 {wonText(st.toWin)} 이상이에요.</p>
        )}
      </section>

      <div className="flex flex-wrap gap-2">
        <Button asChild variant="outline">
          <a href={href("/biz", room, null, { notice: n.id })}>기업 화면에서 보기</a>
        </Button>
        {!n.demo && (
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              removeNotice(n.id);
              location.hash = backHref;
            }}
          >
            <Trash2 className="size-4" aria-hidden /> 공고 내리기
          </Button>
        )}
      </div>
    </li>
  );
}
