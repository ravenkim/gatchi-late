// 기업 — 팝업 공고 보고 입찰 (#/biz, 내 입찰 ?tab=mine). 대문 기업 배너로 들어온다. 정의: docs/screens.md §6.2 · product-plan.md §12
// 공고 두 가지: 서울시·자치구 기간 공고(빈 점포, 1주·1달) · 사장님 오늘 밤 공고(늦게 여는 가게 앞, 그 밤 하루)
// 높은 입찰 순으로 '기업 자리' 수만큼 낙찰(시장가, 낸 값 그대로). 공고·입찰은 이 기기에만(lib/notices.ts)
import { ArrowRight, Building2, CalendarRange, Gavel, MoonStar, Printer } from "lucide-react";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Chips, Dot, Empty, Page, PageHead } from "@/app/bits";
import { bidState, closeText, demoHistory, isOpen, isSettled, MAX_BRAND, periodText, placeBid, standing, withdrawBid, wonText, ymd, type Bid, type BidState, type Notice } from "../lib/notices";
import { href, useSync } from "../sync";
import { useLiveBoard } from "../useBoard";
import { NoticeDetail } from "./BizNotice";

type Filter = "all" | "term" | "night";
const FILTER: Record<Filter, string> = { all: "전체", term: "기간 공고", night: "오늘 밤" };
/** 내 입찰의 세 묶음 — 진행 중(마감 전) · 낙찰(운영 전·운영 중) · 완료(기간이 끝남 · 낙찰 못 함) */
const STATES: readonly BidState[] = ["open", "won", "done"];
const STATE: Record<BidState, { label: string; empty: string }> = {
  open: { label: "진행 중", empty: "진행 중인 입찰이 없어요" },
  won: { label: "낙찰", empty: "낙찰받은 입찰이 없어요" },
  done: { label: "완료", empty: "끝난 입찰이 없어요" },
};

/** 기간 입찰가의 하루당 값 — 만 원 단위, 소수 한 자리 (예: 900만 원 ÷ 7밤 → "128.6만 원") */
const perNight = (v: number, nights: number) => `${(v / nights / 10_000).toLocaleString("ko-KR", { maximumFractionDigits: 1 })}만 원`;

/** 입찰가 칸 — 숫자와 소수점만 남기고 천 단위 쉼표를 찍는다 (예: "1234" → "1,234", "12.5" → "12.5") */
const commas = (v: string) => {
  const [int = "", ...rest] = v.replace(/[^\d.]/g, "").split(".");
  const head = int.replace(/^0+(?=\d)/, "").replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return rest.length ? `${head || "0"}.${rest.join("").slice(0, 1)}` : head;
};

export function Biz({ tab, notice = null }: { tab: string | null; notice?: string | null }) {
  const { room } = useSync();
  const board = useLiveBoard();
  const [brand, setBrand] = useState(board.brand);
  const [filter, setFilter] = useState<Filter>("all");
  const mineOnly = tab === "mine";
  const [state, setState] = useState<BidState>("open");
  // 내 입찰 = 지금 공고판에서 내가 낸 것 + 예시 이력(낙찰 · 완료)
  const day = ymd(new Date());
  const history = useMemo(() => demoHistory(new Date()), [day]);
  const bidsOf = (n: Notice) => board.bids[n.id] ?? history.bids[n.id] ?? [];
  const mine = [...board.notices, ...history.notices].filter((n) => bidsOf(n).some((b) => b.mine));
  const byState = (k: BidState) => mine.filter((n) => bidState(n, bidsOf(n)) === k);
  const list = mineOnly ? byState(state) : board.notices.filter((n) => filter === "all" || n.kind === filter);
  const detailOf = (n: Notice) => href("/biz", room, tab, { notice: n.id });

  // 공고 상세 — 카드의 [상세 보기]. 없는 공고(지워졌거나 날짜가 지남)면 목록으로 떨어진다
  const picked = notice ? [...board.notices, ...history.notices].find((n) => n.id === notice) : null;
  if (picked)
    return <NoticeDetail n={picked} room={room} backHref={href("/biz", room, tab)} bidCard={<NoticeCard key={picked.id} n={picked} bids={bidsOf(picked)} brand={brand || board.brand} />} />;

  return (
    <Page>
      <PageHead
        icon={<Building2 className="size-6 text-muted-foreground" aria-hidden />}
        title={mineOnly ? "내 입찰" : "골목 팝업 공고"}
        sub={mineOnly ? "진행 중 · 낙찰 · 완료로 나눠 봐요. 끝난 팝업은 영수증을 뽑을 수 있어요" : "서울시 골목의 빈 점포(1주·1달)와 오늘 밤 늦게 여는 가게 앞 자리예요. 높은 입찰 순으로 기업 자리만큼 낙찰돼요"}
      />

      {!mineOnly && (
        <div className="mb-5 grid grid-cols-[minmax(0,1fr)] gap-3 rounded-3xl border border-border bg-card p-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-end md:p-5">
          <label className="grid gap-1.5">
            <span className="text-[13px] font-medium text-muted-foreground">우리 브랜드 이름 (입찰에 붙어요)</span>
            <input value={brand} onChange={(e) => setBrand(e.target.value)} maxLength={MAX_BRAND} placeholder="예: 야간 음료 체험관" className="min-h-11 min-w-0 rounded-lg border border-border bg-background px-3 text-base" />
          </label>
          <Chips value={filter} options={["all", "term", "night"] as const} format={(v) => FILTER[v]} onChange={setFilter} label="공고 종류" />
        </div>
      )}

      {mineOnly && (
        <div className="mb-5">
          <Chips value={state} options={STATES} format={(k) => `${STATE[k].label} ${byState(k).length}`} onChange={setState} label="입찰 상태" />
        </div>
      )}

      {list.length ? (
        <ul className="grid gap-4 md:grid-cols-2">
          {list.map((n) => (
            <NoticeCard key={n.id} n={n} bids={bidsOf(n)} brand={brand} detailHref={detailOf(n)} />
          ))}
        </ul>
      ) : mineOnly ? (
        <Empty pose="think" title={STATE[state].empty}>
          <div className="mt-4">
            <Button asChild variant="outline">
              <a href={href("/biz", room)}>열린 공고 보기</a>
            </Button>
          </div>
        </Empty>
      ) : (
        <Empty pose="sleep" title="지금 열린 공고가 없어요">
          오늘 밤 공고는 가게가 늦게 열기로 하면 올라와요.
        </Empty>
      )}

      <div className="mt-6 grid gap-1.5 text-sm text-muted-foreground">
        <p className="wrap-text">빈 점포는 그 골목 가게 → 같은 자치구 마켓 셀러(가게 없는 주민, 추첨) → 기업 순으로 나눠요. 기업 낙찰금 일부는 셀러 자리료 보조와 상인회 기금으로 가요.</p>
        <p className="wrap-text">판매보다 체험·시음 중심으로 열고, 방문객에게 주변 늦게 여는 가게를 안내해 주세요. 한 기업이 같은 골목을 연달아 낙찰받을 수는 없어요.</p>
        <p className="wrap-text">데모 — 예시 공고와 다른 기업 입찰가는 예시예요. 입찰은 이 기기에만 저장돼요.</p>
      </div>
    </Page>
  );
}

function NoticeCard({ n, bids, brand, detailHref }: { n: Notice; bids: Bid[]; brand: string; detailHref?: string }) {
  const st = standing(n, bids);
  const open = isOpen(n);
  const [amount, setAmount] = useState(() => commas(String((st.mine?.bid.amount ?? st.toWin) / 10_000)));
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [receipt, setReceipt] = useState(false);
  const settled = isSettled(n, bids);
  const id = `bid-${n.id}`;
  const submit = () => {
    const v = typed;
    const err = placeBid(n, brand, v);
    setMsg(err ? { ok: false, text: err } : { ok: true, text: `${wonText(v)}으로 입찰했어요` });
  };
  const Kind = n.kind === "term" ? CalendarRange : MoonStar;
  // 기간 공고는 기간 전체로 입찰한다 — 하루당 값을 옆에 계산해 보여 준다 (오늘 밤 공고는 하루뿐이라 없음)
  const term = n.nights > 1;
  const day = (v: number) => (term ? ` (하루 ${perNight(v, n.nights)})` : "");
  const typed = Math.round(Number(amount.replace(/[,\s]/g, "")) * 10_000);

  return (
    <li className="flex flex-col rounded-3xl border border-border bg-card p-5">
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-semibold text-muted-foreground">
        <Kind className="size-4" aria-hidden />
        {n.kind === "term" ? `기간 공고 · 서울시${n.gu ? ` ${n.gu}` : ""}` : "오늘 밤 · 늦게 여는 가게 앞"}
        {n.kind === "night" && <Dot className="bg-lit" />}
        {n.demo && <span className="font-normal">· 예시</span>}
      </p>
      <h2 className="mt-1 wrap-text text-xl font-bold tracking-tight">{n.areaName}</h2>
      <p className="wrap-text text-[15px]">{periodText(n)}</p>

      <ul className="mt-3 grid gap-1 text-sm">
        {n.spots.map((x) => (
          <li key={x.id} className="wrap-text">
            · {x.addr}
            {(x.floor || x.size) && <span className="text-muted-foreground"> {[x.floor, x.size].filter(Boolean).join(" · ")}</span>}
          </li>
        ))}
      </ul>
      {detailHref && (
        <a href={detailHref} className="press -ml-2 mt-1 inline-flex min-h-11 items-center gap-1.5 self-start rounded-lg px-2 text-sm font-semibold underline-offset-4 hover:bg-accent hover:underline">
          상세 보기 · 부스 정보 · 약도 <ArrowRight className="size-4" aria-hidden />
        </a>
      )}

      <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
        <Kv k={n.kind === "term" ? `기업 자리 · 빈 점포 ${n.spots.length}곳 중` : "기업 자리"} v={`${n.brandSlots}자리`} />
        <Kv k={term ? `최소 입찰가 · ${n.nights}밤 전체` : "최소 입찰가"} v={`${wonText(n.minBid)}${day(n.minBid)}`} />
        <Kv k="입찰" v={`${bids.length}건${st.top !== null ? ` · 최고 ${wonText(st.top)}${day(st.top)}` : ""}`} />
        <Kv k="마감" v={closeText(n)} />
      </dl>

      {st.mine && (
        <p className="mt-3 rounded-xl bg-secondary p-3 text-sm wrap-text" role="status">
          <Gavel className="mr-1 inline size-4" aria-hidden />
          내 입찰 <b className="tabular-nums">{wonText(st.mine.bid.amount)}</b>{day(st.mine.bid.amount)} · {st.mine.rank}위 ·{" "}
          <b>{st.mine.win ? (open ? "지금 낙찰권이에요" : "낙찰") : open ? `밀렸어요 — ${wonText(st.toWin)} 이상이면 낙찰권` : "낙찰 못 했어요"}</b>
        </p>
      )}

      {open ? (
        <form
          className="mt-auto grid gap-2 pt-4"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <label htmlFor={id} className="text-[13px] font-medium text-muted-foreground">
            입찰가 ({n.kind === "term" ? `기간 전체 ${n.nights}밤` : "그 밤 하루"}) · 단위 만 원
          </label>
          <div className="flex flex-wrap gap-2">
            {/* 숫자는 치는 대로 쉼표를 찍고, 칸 안 오른쪽에 단위를 보여 준다 */}
            <span className="relative block w-32 min-w-0 flex-1">
              <input id={id} inputMode="decimal" autoComplete="off" value={amount} onChange={(e) => setAmount(commas(e.target.value))} aria-describedby={`${id}-unit`} className="min-h-11 w-full min-w-0 rounded-lg border border-border bg-background pr-14 pl-3 text-right text-base font-semibold tabular-nums" />
              <span id={`${id}-unit`} className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm font-medium text-muted-foreground">만 원</span>
            </span>
            <Button type="submit" size="lg">
              {st.mine ? "입찰 바꾸기" : "입찰하기"}
            </Button>
            {st.mine && (
              <Button type="button" size="lg" variant="outline" onClick={() => (withdrawBid(n.id), setMsg(null))}>
                취소
              </Button>
            )}
          </div>
          {term && typed > 0 && (
            <p className="wrap-text text-sm text-muted-foreground tabular-nums">
              {n.nights}밤 전체 <b className="text-foreground">{wonText(typed)}</b> ÷ {n.nights}밤 = 하루 <b className="text-foreground">{perNight(typed, n.nights)}</b>
            </p>
          )}
          {msg && (
            <p className={msg.ok ? "text-sm wrap-text" : "text-sm text-negative wrap-text"} role={msg.ok ? "status" : "alert"}>
              {msg.text}
            </p>
          )}
        </form>
      ) : (
        <div className="mt-auto grid gap-2 pt-4">
          <p className="wrap-text text-sm text-muted-foreground">
            {settled ? "팝업 기간이 끝났어요 · 정산 완료 (예시)" : st.mine?.win ? `낙찰됐어요 · 팝업 기간 ${periodText(n)}` : "입찰이 마감됐어요"}
          </p>
          {settled && (
            <>
              <Button type="button" size="lg" variant="outline" className="gap-2" aria-expanded={receipt} onClick={() => setReceipt((v) => !v)}>
                <Printer className="size-4" aria-hidden /> 영수증 출력
              </Button>
              {receipt && (
                <p className="rounded-xl bg-secondary p-3 text-sm wrap-text" role="status">
                  <b>정식 오픈하면 연계될 시스템이에요.</b> 전자세금계산서(국세청 홈택스)와 결제 영수증(PG사 매출전표)을 연결해, 낙찰금 {wonText(st.mine!.bid.amount)}의 증빙을 여기서 바로 출력하게 할 계획이에요. 지금은 데모라 출력되지 않아요.
                </p>
              )}
            </>
          )}
        </div>
      )}
    </li>
  );
}

function Kv({ k, v }: { k: string; v: string }) {
  return (
    <div className="rounded-xl bg-secondary px-3 py-2">
      <dt className="wrap-text text-xs text-muted-foreground">{k}</dt>
      <dd className="wrap-text font-semibold tabular-nums">{v}</dd>
    </div>
  );
}
