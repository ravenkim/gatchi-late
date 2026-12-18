// 서울시 — 골목을 추가한 뒤 '팝업 공고 내기': 그 골목에서 열 빈 점포 · 기업 자리 수 · 기간(1주·1달) · 모집 마감일 · 밤 기준가(가정)
// 올리면 기업 화면(#/biz)에 기간 공고로 뜨고, 기업은 모집 마감(그날 오후 6시) 전에 미리 신청한다. 저장은 이 기기에만(lib/notices.ts). 정의: docs/screens.md §6.1
import { Check, Megaphone, Plus, X } from "lucide-react";
import { useState } from "react";
import { Chips, Field } from "@/app/bits";
import { Button } from "@/components/ui/button";
import { addDays, CLOSE_DAYS_BEFORE, closeDayError, earliestCloseDay, fromYmd, nextMonday, postTerm, TERMS, wonText, type Notice, type Term } from "../lib/notices";
import { href, useSync } from "../sync";

const MAX_SPOTS = 6;
const PER_NIGHT = [100_000, 200_000, 300_000] as const;
const md = (s: string) => {
  const d = fromYmd(s);
  return `${d.getMonth() + 1}월 ${d.getDate()}일`;
};
type Row = { addr: string; floor: string; size: string };
const blank = (): Row => ({ addr: "", floor: "1층", size: "" });
/** 모집 마감 기본값 — 첫 밤 이틀 전, 고를 수 있는 범위(오늘~첫 밤 전날) 안으로 */
const defaultClose = (from: string) => {
  const lo = earliestCloseDay();
  const d = addDays(from, -CLOSE_DAYS_BEFORE);
  return d < lo ? lo : d;
};

export function PopupPost({ area, areaName, gu, view }: { area: string; areaName: string; gu: string | null; view: string }) {
  const { room } = useSync();
  const [rows, setRows] = useState<Row[]>([blank()]);
  const [slots, setSlots] = useState(1);
  const [term, setTerm] = useState<Term>("month");
  const [from, setFromRaw] = useState(() => nextMonday(new Date()));
  const [closeDay, setCloseDay] = useState(() => defaultClose(nextMonday(new Date())));
  // 첫 밤을 바꾸면 모집 마감도 그에 맞춰 다시 잡는다 (그 뒤에 따로 바꿀 수 있다)
  const setFrom = (v: string) => (setFromRaw(v), v && setCloseDay(defaultClose(v)));
  const [perNight, setPerNight] = useState<number>(200_000);
  const [err, setErr] = useState<string | null>(null);
  const [posted, setPosted] = useState<Notice | null>(null);

  const filled = rows.filter((r) => r.addr.trim()).length;
  const maxSlots = Math.max(1, filled);
  const nights = TERMS[term].nights;
  // 모집 마감(그날 오후 6시)이 첫 밤 전날까지 올 수 있게 — 가장 이른 첫 밤
  const closeMin = earliestCloseDay();
  const earliest = addDays(closeMin, 1);
  const closeOk = from >= earliest && !closeDayError(closeDay, from);
  const set = (i: number, k: keyof Row, v: string) => setRows(rows.map((r, j) => (j === i ? { ...r, [k]: v } : r)));

  const submit = () => {
    setErr(null);
    if (!filled) return setErr("빈 점포 주소를 한 곳 이상 적어 주세요");
    if (!from || from < earliest) return setErr(`첫 밤은 ${md(earliest)}부터 고를 수 있어요 (모집 마감이 첫 밤 전날 오후 6시까지라서)`);
    const ce = closeDayError(closeDay, from);
    if (ce) {
      document.getElementById("post-close")?.focus();
      return setErr(ce);
    }
    try {
      setPosted(postTerm({ area, areaName, gu, spots: rows, brandSlots: Math.min(slots, maxSlots), term, from, perNight, closeDay }));
    } catch (e) {
      setErr((e as Error).message);
    }
  };

  if (posted)
    return (
      <div className="grid gap-4 p-4 md:p-5" role="status">
        <p className="flex items-start gap-2 wrap-text">
          <Check className="mt-0.5 size-5 shrink-0" aria-hidden />
          <span>
            <b className="font-semibold">{areaName}</b> 팝업 공고를 올렸어요. 빈 점포 {posted.spots.length}곳 중 기업 {posted.brandSlots}자리, {md(posted.from)}부터 {TERMS[term].label}({posted.nights}밤), 최소 입찰가 {wonText(posted.minBid)}, 모집 마감 {md(closeDay)} 오후 6시예요.
          </span>
        </p>
        <p className="wrap-text text-sm text-muted-foreground">기업은 기업 화면에서 이 공고를 보고 {md(closeDay)} 오후 6시까지 미리 신청해요. 공고는 이 기기에만 저장돼요.</p>
        <div className="flex flex-wrap gap-2">
          <Button asChild>
            <a href={href("/seoul", room, "popup", { notice: posted.id })}>공고 진행 보기</a>
          </Button>
          <Button asChild variant="outline">
            <a href={href("/seoul", room, "popup")}>팝업 공고 현황</a>
          </Button>
          <Button asChild variant="outline">
            <a href={href("/biz", room)}>기업 화면에서 보기</a>
          </Button>
          <Button asChild variant="outline">
            <a href={view}>3D로 보기</a>
          </Button>
        </div>
      </div>
    );

  return (
    <form
      className="grid grid-cols-[minmax(0,1fr)] gap-5 p-4 md:p-5"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <div>
        <h2 className="flex items-center gap-2 text-base font-semibold">
          <Megaphone className="size-4" aria-hidden /> {areaName} 팝업 공고 내기
        </h2>
        <p className="mt-1 wrap-text text-sm text-muted-foreground">자치구·상인회가 확인한 빈 점포를 적고 기간을 정하면, 기업이 기업 화면에서 보고 입찰해요. 빈 점포는 골목 가게 → 동네 마켓 셀러(추첨) → 기업 순으로 나누므로, 기업에 내줄 자리 수만 정해요.</p>
      </div>

      <Field label="빈 점포 (도로명 주소 · 층 · 넓이)">
        <ol className="grid grid-cols-[minmax(0,1fr)] gap-2">
          {rows.map((r, i) => (
            <li key={i} className="grid grid-cols-[minmax(0,1fr)] gap-2 rounded-xl border border-border p-2">
              <div className="flex gap-2">
                <input
                  value={r.addr}
                  onChange={(e) => set(i, "addr", e.target.value)}
                  placeholder="예: 삼청로 OO"
                  aria-label={`빈 점포 ${i + 1} 도로명 주소`}
                  maxLength={60}
                  className="min-h-11 min-w-0 flex-1 rounded-lg border border-border bg-background px-3 text-base"
                />
                <button
                  type="button"
                  onClick={() => setRows(rows.length > 1 ? rows.filter((_, j) => j !== i) : [blank()])}
                  aria-label={`빈 점포 ${i + 1} 빼기`}
                  className="grid size-11 shrink-0 place-items-center rounded-lg hover:bg-secondary"
                >
                  <X className="size-4" aria-hidden />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2 pr-[3.25rem]">
                <input value={r.floor} onChange={(e) => set(i, "floor", e.target.value)} placeholder="층" aria-label={`빈 점포 ${i + 1} 층`} maxLength={8} className="min-h-11 min-w-0 rounded-lg border border-border bg-background px-3 text-base" />
                <input value={r.size} onChange={(e) => set(i, "size", e.target.value)} placeholder="넓이 ㎡" aria-label={`빈 점포 ${i + 1} 넓이`} maxLength={10} className="min-h-11 min-w-0 rounded-lg border border-border bg-background px-3 text-base" />
              </div>
            </li>
          ))}
        </ol>
        {rows.length < MAX_SPOTS && (
          <button type="button" onClick={() => setRows([...rows, blank()])} className="inline-flex min-h-11 items-center gap-1.5 self-start rounded-lg px-2 text-sm font-semibold hover:bg-secondary">
            <Plus className="size-4" aria-hidden /> 빈 점포 더 적기
          </button>
        )}
      </Field>

      <Field label="기업에 내줄 자리">
        <Chips value={Math.min(slots, maxSlots)} options={Array.from({ length: maxSlots }, (_, i) => i + 1)} format={(v) => `${v}자리`} onChange={setSlots} label="기업 자리 수" />
      </Field>

      <Field label="기간">
        <Chips value={term} options={["week", "month"] as const} format={(v) => `${TERMS[v].label} (${TERMS[v].nights}밤)`} onChange={setTerm} label="공고 기간" />
        <label className="mt-1 flex flex-wrap items-center gap-2 text-sm">
          <span className="text-muted-foreground">첫 밤</span>
          <input type="date" value={from} min={earliest} onChange={(e) => setFrom(e.target.value)} className="min-h-11 rounded-lg border border-border bg-background px-3 text-base" />
          {from >= earliest && <span className="text-muted-foreground">~ {md(addDays(from, nights - 1))}</span>}
        </label>
      </Field>

      <Field label="모집 마감">
        <label className="flex flex-wrap items-center gap-2 text-sm">
          <input
            id="post-close"
            aria-label="모집 마감일"
            type="date"
            value={closeDay}
            min={closeMin}
            max={from >= earliest ? addDays(from, -1) : undefined}
            onChange={(e) => setCloseDay(e.target.value)}
            aria-describedby="post-close-hint"
            className="min-h-11 rounded-lg border border-border bg-background px-3 text-base"
          />
          <span className="text-muted-foreground">오후 6시까지</span>
        </label>
        <p id="post-close-hint" className="wrap-text text-sm text-muted-foreground">
          기업은 이날까지 미리 신청해요. 첫 밤 전날까지 고를 수 있고, 기본은 첫 밤 {CLOSE_DAYS_BEFORE}일 전이에요.
        </p>
      </Field>

      <Field label="한 자리 밤 기준가">
        <Chips value={perNight} options={PER_NIGHT} format={(v) => `${v / 10_000}만 원`} onChange={setPerNight} label="밤 기준가" />
        <p className="text-sm wrap-text">
          최소 입찰가 <b className="font-semibold tabular-nums">{wonText(perNight * nights)}</b>
          <span className="text-muted-foreground"> = 기준가 × {nights}밤{closeOk ? ` · 모집 마감 ${md(closeDay)} 오후 6시` : ""}</span>
        </p>
      </Field>

      {err && (
        <p className="wrap-text rounded-lg border border-destructive/40 p-3 text-sm" role="alert">
          {err}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="lg">
          <Megaphone className="size-4" aria-hidden /> 공고 올리기
        </Button>
        <Button asChild size="lg" variant="outline">
          <a href={view}>공고 없이 3D로 보기</a>
        </Button>
      </div>
    </form>
  );
}
