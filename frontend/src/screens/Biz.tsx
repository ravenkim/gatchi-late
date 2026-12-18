// 기업 — 팝업 공고 보고 입찰 (#/biz, 내 입찰 ?tab=mine). 대문 기업 배너로 들어온다. 정의: docs/screens.md §6.2 · product-plan.md §12
// 공고: 서울시·자치구 기간 공고(빈 점포, 1주·1달). 기업은 모집 마감 전에 미리 신청(입찰)한다 — '오늘 밤' 가게 앞 공고는 2026-12-18 밤에 뺐다
// 위에 기업명 칸을 따로 두고, 열린 공고는 목록 바로 위에서 지역 · 마감일(이날까지 마감되는 공고, shadcn 달력)로 거른다
// 높은 입찰 순으로 '기업 자리' 수만큼 낙찰(시장가, 낸 값 그대로). 공고·입찰은 이 기기에만(lib/notices.ts)
import { ArrowRight, Building2, CalendarDays, CalendarRange, Gavel, Printer } from "lucide-react";
import { useMemo, useState } from "react";
import { ko } from "react-day-picker/locale";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Chips, Empty, Page, PageHead } from "@/app/bits";
import { bidState, closeText, demoHistory, isOpen, isSettled, MAX_BRAND, periodText, placeBid, standing, withdrawBid, wonText, ymd, type Bid, type BidState, type Notice } from "../lib/notices";
import { href, useSync } from "../sync";
import { useLiveBoard } from "../useBoard";
import { NoticeDetail } from "./BizNotice";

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
  // 필터 — 지역(공고에 있는 지역만) · 마감일(이날까지 모집이 끝나는 공고)
  const [region, setRegion] = useState("");
  const [until, setUntil] = useState("");
  const regions = [...new Set(board.notices.map((n) => n.areaName))].sort((a, b) => a.localeCompare(b, "ko"));
  const mineOnly = tab === "mine";
  const [state, setState] = useState<BidState>("open");
  // 내 입찰 = 지금 공고판에서 내가 낸 것 + 예시 이력(낙찰 · 완료)
  const day = ymd(new Date());
  const history = useMemo(() => demoHistory(new Date()), [day]);
  const bidsOf = (n: Notice) => board.bids[n.id] ?? history.bids[n.id] ?? [];
  const mine = [...board.notices, ...history.notices].filter((n) => bidsOf(n).some((b) => b.mine));
  const byState = (k: BidState) => mine.filter((n) => bidState(n, bidsOf(n)) === k);
  const list = mineOnly ? byState(state) : board.notices.filter((n) => (!region || n.areaName === region) && (!until || ymd(new Date(n.closes)) <= until));
  const filtered = !!(region || until);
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
        sub={mineOnly ? "진행 중 · 낙찰 · 완료로 나눠 봐요. 끝난 팝업은 영수증을 뽑을 수 있어요" : "서울시 골목의 빈 점포(1주·1달) 공고예요. 모집 마감 전에 미리 신청하면, 마감 때 높은 입찰 순으로 기업 자리만큼 낙찰돼요"}
      />

      {!mineOnly && (
        <section aria-labelledby="biz-brand" className="mb-6 grid gap-3 rounded-3xl border border-border bg-card p-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] md:items-center md:p-5">
          <div className="min-w-0">
            <h2 id="biz-brand" className="flex items-center gap-2 text-base font-bold">
              <Building2 className="size-4 shrink-0 text-muted-foreground" aria-hidden /> 기업명
            </h2>
            <p className="mt-0.5 wrap-text text-sm text-muted-foreground">입찰에 이 이름이 붙어요. 이 기기에 기억해요.</p>
          </div>
          <input aria-labelledby="biz-brand" value={brand} onChange={(e) => setBrand(e.target.value)} maxLength={MAX_BRAND} placeholder="예: 야간 음료 체험관" className="min-h-11 w-full min-w-0 rounded-lg border border-border bg-background px-3 text-base font-semibold" />
        </section>
      )}

      {mineOnly && (
        <div className="mb-5">
          <Chips value={state} options={STATES} format={(k) => `${STATE[k].label} ${byState(k).length}`} onChange={setState} label="입찰 상태" />
        </div>
      )}

      {!mineOnly && (
        <div className="mb-4 flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
          <p className="text-[15px] font-semibold" aria-live="polite">
            {filtered ? `조건에 맞는 공고 ${list.length}건` : `열린 공고 ${list.length}건`}
          </p>
          <div className="flex w-full flex-wrap items-end gap-2 sm:w-auto">
            <label className="grid min-w-0 flex-1 basis-36 gap-1 sm:flex-none">
              <span className="text-[13px] font-medium text-muted-foreground">지역</span>
              <select value={region} onChange={(e) => setRegion(e.target.value)} className="min-h-11 min-w-0 rounded-lg border border-border bg-background px-3 text-base sm:w-44">
                <option value="">전체 지역</option>
                {regions.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </label>
            <div className="grid min-w-0 flex-1 basis-44 gap-1 sm:flex-none">
              <span className="text-[13px] font-medium text-muted-foreground">모집 마감</span>
              <UntilPicker value={until} today={day} onChange={setUntil} />
            </div>
            {filtered && (
              <Button type="button" variant="ghost" size="lg" onClick={() => (setRegion(""), setUntil(""))}>
                필터 지우기
              </Button>
            )}
          </div>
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
        <Empty pose="sleep" title={filtered ? "고른 조건에 맞는 공고가 없어요" : "지금 열린 공고가 없어요"}>
          {filtered ? (
            <div className="mt-4">
              <Button type="button" variant="outline" onClick={() => (setRegion(""), setUntil(""))}>
                필터 지우기
              </Button>
            </div>
          ) : (
            "서울시가 골목 빈 점포 공고를 올리면 여기에 떠요."
          )}
        </Empty>
      )}
    </Page>
  );
}

const toDate = (d: string) => new Date(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, Number(d.slice(8, 10)));
/** 마감일 필터 — 이날까지 모집이 끝나는 공고만. shadcn Calendar · Popover, 오늘 전은 못 고른다 */
function UntilPicker({ value, today, onChange }: { value: string; today: string; onChange(v: string): void }) {
  const [open, setOpen] = useState(false);
  const d = value ? toDate(value) : null;
  const text = d ? `${d.getMonth() + 1}월 ${d.getDate()}일까지` : "전체 날짜";
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" aria-label={`모집 마감일 고르기 — 지금 ${text}`} className="h-auto min-h-11 w-full justify-start gap-2 rounded-lg px-3 text-left text-base font-normal whitespace-normal sm:w-48">
          <CalendarDays className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          <span className="min-w-0 wrap-text">{text}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" collisionPadding={6} className="w-auto p-0">
        <Calendar
          mode="single"
          locale={ko}
          defaultMonth={d ?? toDate(today)}
          selected={d ?? undefined}
          onSelect={(_, day) => {
            onChange(ymd(day));
            setOpen(false);
          }}
          disabled={{ before: toDate(today) }}
          className="p-2 [--cell-size:--spacing(11)]"
        />
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-3 py-2">
          <p className="min-w-0 flex-1 basis-40 wrap-text text-xs text-muted-foreground">고른 날까지 모집이 끝나는 공고만 보여요.</p>
          {value && (
            <Button type="button" size="sm" variant="outline" className="min-h-11 rounded-full px-4" onClick={() => (onChange(""), setOpen(false))}>
              날짜 지우기
            </Button>
          )}
        </div>
      </PopoverContent>
    </Popover>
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
    setMsg(err ? { ok: false, text: err } : { ok: true, text: `${wonText(v)}으로 신청했어요 · 모집 마감 때 낙찰이 정해져요` });
  };
  // 기간 전체로 입찰한다 — 하루당 값을 옆에 계산해 보여 준다
  const term = n.nights > 1;
  const day = (v: number) => (term ? ` (하루 ${perNight(v, n.nights)})` : "");
  const typed = Math.round(Number(amount.replace(/[,\s]/g, "")) * 10_000);

  return (
    <li className="flex flex-col rounded-3xl border border-border bg-card p-5">
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-semibold text-muted-foreground">
        <CalendarRange className="size-4" aria-hidden />
        {`기간 공고 · 서울시${n.gu ? ` ${n.gu}` : ""}`}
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
        <Kv k={`기업 자리 · 빈 점포 ${n.spots.length}곳 중`} v={`${n.brandSlots}자리`} />
        <Kv k={term ? `최소 입찰가 · ${n.nights}밤 전체` : "최소 입찰가"} v={`${wonText(n.minBid)}${day(n.minBid)}`} />
        <Kv k="입찰" v={`${bids.length}건${st.top !== null ? ` · 최고 ${wonText(st.top)}${day(st.top)}` : ""}`} />
        <Kv k="모집 마감" v={closeText(n)} />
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
            입찰가 (기간 전체 {n.nights}밤) · 단위 만 원
          </label>
          <div className="flex flex-wrap gap-2">
            {/* 숫자는 치는 대로 쉼표를 찍고, 칸 안 오른쪽에 단위를 보여 준다 */}
            <span className="relative block w-32 min-w-0 flex-1">
              <input id={id} inputMode="decimal" autoComplete="off" value={amount} onChange={(e) => setAmount(commas(e.target.value))} aria-describedby={`${id}-unit`} className="min-h-11 w-full min-w-0 rounded-lg border border-border bg-background pr-14 pl-3 text-right text-base font-semibold tabular-nums" />
              <span id={`${id}-unit`} className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm font-medium text-muted-foreground">만 원</span>
            </span>
            <Button type="submit" size="lg">
              {st.mine ? "신청 바꾸기" : "미리 신청하기"}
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
            {settled ? "팝업 기간이 끝났어요 · 정산 완료 (예시)" : st.mine?.win ? `낙찰됐어요 · 팝업 기간 ${periodText(n)}` : "모집이 마감됐어요"}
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
