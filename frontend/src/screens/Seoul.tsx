// 서울시·자치구 — 유동인구 대비 매출이 적은 상권 한눈에 보기
// 정의는 data/scripts/analyze.py 머리말. 이 화면은 행정에서 바로 쓰는 값(상권 수·점포 수·자치구별·매출 여지·CSV)만 둔다.
// 맨 위에는 지금 켜진 상권 기준 예상 성장(lib/growth.ts, 2026-12-19) — 켜진 동마다 한 줄씩 쌓은 목록(표) + 합계.
import { Download, Landmark, TrendingUp, X } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dot, Page, PageHead, Panel } from "@/app/bits";
import { SAMCHEONG_CD } from "../lib/area";
import { pct } from "../lib/model";
import { demo } from "../store";
import { useWidth } from "../ui/useWidth";
import { useSync } from "../sync";
import { useApprovals } from "../lib/approvals";
import { demoLitOf, litOf } from "../lib/lit";
import { useLitGrowth, type Growth, type GrowthNums } from "../lib/growth";
import { untilLabel } from "../lib/tonightDemo";

type Row = (typeof demo.seoul.rows)[number];
const S = demo.seoul;
const Q = demo.meta.quarter;
/** 억 원 — 10억 밑은 소수 한 자리 */
const eok = (v: number) => {
  const e = v / 1e8;
  return `${e < 10 ? (Math.round(e * 10) / 10).toLocaleString("ko-KR") : Math.round(e).toLocaleString("ko-KR")}억`;
};
/** 연 매출 여지 = 분기 값 × 4 */
const yearOf = (r: Row) => r.missedQ * 4;
const VIEWS = [
  { key: "area", label: "상권별" },
  { key: "gu", label: "자치구별" },
] as const;

export function Seoul() {
  // 활성화된 상권(전 "같이 늦게 여는 상권", 2026-12-19) — 삼청동 시범(실제 약속, 켜짐 = 성립 + 서울시 승인 lib/lit.ts) + 성수·삼청동 예시(lib/seongsuDemo.ts — 화면에 "(예시)"는 달지 않음, 2026-12-19) · 그래프·범례 색은 초록(positive, 2026-12-19 요청 "노랑을 초록으로")
  const sync = useSync();
  const approvals = useApprovals();
  const litN = litOf(sync.pledges, approvals).size;
  const demoLit = useMemo(() => demoLitOf(approvals), [approvals]);
  const growth = useLitGrowth();
  const open = useMemo(
    () => {
      // 삼청동은 실제 약속 + 예시 묶음을 더한다
      const m = new Map<string, number>([...demoLit].map(([cd, r]) => [cd, r.size] as [string, number]));
      if (litN > 0 && SAMCHEONG_CD) m.set(SAMCHEONG_CD, litN + (m.get(SAMCHEONG_CD) ?? 0));
      return m;
    },
    [litN, demoLit],
  );
  const hit = useMemo(() => S.rows.filter((r) => r.closed).sort((a, b) => b.missedQ - a.missedQ), []);
  const byGu = useMemo(() => {
    const m = new Map<string, { gu: string; n: number; stores: number; year: number }>();
    for (const r of hit) {
      const g = m.get(r.gu) ?? { gu: r.gu, n: 0, stores: 0, year: 0 };
      g.n += 1;
      g.stores += r.stores;
      g.year += yearOf(r);
      m.set(r.gu, g);
    }
    return [...m.values()].sort((a, b) => b.year - a.year);
  }, [hit]);
  const [view, setView] = useState<(typeof VIEWS)[number]["key"]>("area");
  const [gu, setGu] = useState<string | null>(null);
  const list = gu ? hit.filter((r) => r.gu === gu) : hit;
  const [selected, setSelected] = useState<string>(S.rows.find((r) => r.name === demo.alley.name)?.cd ?? hit[0].cd);
  const [all, setAll] = useState(false);
  const [plotRef, plotW] = useWidth<HTMLDivElement>(640);
  const sel = S.rows.find((r) => r.cd === selected)!;
  const shown = all || gu ? list : list.slice(0, 10);
  const guMax = byGu[0]?.year ?? 1;

  const csv = () => {
    const head = "상권코드,상권명,상권유형,자치구,행정동,외식점포수,유동인구대비매출적은상권,밤시간당유동인구_명,밤유동인구유지율,밤외식매출유지율,밤외식매출여지_연_원_추정";
    const q = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
    const body = [...S.rows]
      .sort((a, b) => Number(b.closed) - Number(a.closed) || b.missedQ - a.missedQ)
      .map((r) => [r.cd, q(r.name), r.type, r.gu, r.dong, r.stores, r.closed ? "Y" : "", Math.round(r.nightPop), r.popRet, r.salesRet, r.closed ? Math.round(yearOf(r)) : ""].join(","))
      .join("\n");
    const url = URL.createObjectURL(new Blob(["﻿" + head + "\n" + body], { type: "text/csv" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: `유동인구대비매출적은상권_${Q.replace(/ /g, "")}.csv` });
    a.click();
    URL.revokeObjectURL(url);
  };

  const pickGu = (g: string) => {
    setGu(g);
    setView("area");
    const top = hit.find((r) => r.gu === g);
    if (top) setSelected(top.cd);
  };

  return (
    <Page>
      <PageHead
        icon={<Landmark className="size-6 text-muted-foreground" aria-hidden />}
        title="유동인구 대비 매출이 적은 상권"
        sub={<span className="wrap-text">밤 9시 이후 유동인구는 남는데 외식 매출은 그 절반도 남지 않는 상권 · 서울시 상권분석서비스 {Q}</span>}
        right={
          <Button onClick={csv}>
            <Download className="size-4" aria-hidden /> CSV
          </Button>
        }
      />

      <GrowthCard g={growth} />

      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3 [&>:first-child]:col-span-2 sm:[&>:first-child]:col-span-1">
        <Kpi label="밤 외식 매출 여지 · 연 (추정)" value={<>{eok(S.missedYear)}<Unit>원</Unit></>} />
        <Kpi label="해당 상권" value={<>{S.closed}<Unit>곳 / {S.dinner}</Unit></>} />
        <Kpi label="해당 상권 외식 점포" value={<>{S.closedStores.toLocaleString("ko-KR")}<Unit>곳</Unit></>} />
      </div>

      <div className="grid gap-4 lg:grid-cols-12 lg:items-start">
        <Panel
          className="lg:col-span-7"
          id="h-scatter"
          title="밤에 남는 유동인구와 매출"
          meta={
            <span className="flex flex-wrap gap-x-3 gap-y-1">
              {open.size > 0 && <span className="flex items-center gap-1.5"><Dot className="bg-positive" />활성화된 상권 {open.size}</span>}
              <span className="flex items-center gap-1.5"><Dot className="bg-negative" />해당 {S.closed}</span>
              <span className="flex items-center gap-1.5"><Dot className="bg-dot" />그 밖 {S.dinner - S.closed}</span>
            </span>
          }
        >
          <div ref={plotRef}>
            <Scatter rows={S.rows} open={open} selected={selected} onSelect={setSelected} W={plotW} H={plotW < 500 ? Math.round(plotW * 0.85) : 380} />
          </div>
          <p className="mt-2 text-xs text-muted-foreground wrap-text">점 하나가 상권 하나. 저녁(17~21시) 대비 밤(21~24시)에 남는 비율, 시간당. 점선 아래는 매출이 남는 비율이 유동인구가 남는 비율의 절반 이하인 상권.</p>
          <div className="mt-4 rounded-2xl bg-secondary p-4" aria-live="polite">
            <p className="font-semibold wrap-text">
              {sel.name} <span className="font-normal text-muted-foreground">· {sel.gu} {sel.dong} · {sel.type}</span>
            </p>
            {open.has(sel.cd) && (
              <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold"><Dot className="bg-positive" /><span className="wrap-text">오늘 밤 가게 <span className="text-positive tabular-nums">{open.get(sel.cd)}곳</span>이 같이 늦게 열기로 했어요</span></p>
            )}
            <div className="mt-2 grid grid-cols-2 gap-2 text-center sm:grid-cols-4">
              <Mini k="밤 유동인구 유지율" v={pct(sel.popRet)} />
              <Mini k="밤 외식 매출 유지율" v={pct(sel.salesRet)} />
              <Mini k="외식 점포" v={`${sel.stores}곳`} />
              <Mini k="매출 여지 · 연" v={sel.closed ? `${eok(yearOf(sel))}원` : "해당 없음"} />
            </div>
          </div>
        </Panel>

        <Panel
          className="lg:col-span-5"
          id="h-table"
          title={view === "gu" ? "자치구별" : gu ? `${gu} 해당 상권` : "매출 여지가 큰 상권"}
          meta={view === "gu" ? `${byGu.length}개 구` : gu || all ? `${list.length}곳` : `상위 10 / ${list.length}`}
        >
          <div className="mb-3 flex rounded-full border border-border p-0.5" role="group" aria-label="보기">
            {VIEWS.map((o) => (
              <button
                key={o.key}
                type="button"
                aria-pressed={view === o.key}
                onClick={() => setView(o.key)}
                className={`flex min-h-11 flex-1 items-center justify-center rounded-full px-3 text-sm font-semibold ${view === o.key ? "bg-foreground text-background" : "text-muted-foreground"}`}
              >
                {o.label}
              </button>
            ))}
          </div>

          {view === "area" ? (
            <>
              {gu && (
                <Button variant="outline" className="mb-2 w-full" onClick={() => setGu(null)}>
                  <X className="size-4" aria-hidden /> {gu}만 보는 중 · 서울 전체 보기
                </Button>
              )}
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead>상권</TableHead>
                    <TableHead className="text-right">유동인구</TableHead>
                    <TableHead className="text-right">매출</TableHead>
                    <TableHead className="text-right">여지·연</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {shown.map((r) => (
                    <TableRow
                      key={r.cd}
                      aria-selected={r.cd === selected}
                      tabIndex={0}
                      onClick={() => setSelected(r.cd)}
                      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), setSelected(r.cd))}
                      className="h-12 cursor-pointer aria-selected:bg-secondary"
                    >
                      <TableCell className="max-w-[180px]">
                        <span className="flex items-start gap-1.5">
                          <Dot className={`mt-1.5 ${open.has(r.cd) ? "bg-positive" : "bg-negative"}`} />
                          <span className="min-w-0">
                            <span className="block line-clamp-2 wrap-text font-medium">{short(r.name)}</span>
                            <span className="block text-xs text-muted-foreground wrap-text">{r.gu} {r.dong}</span>
                          </span>
                        </span>
                      </TableCell>
                      <TableCell className="text-right text-muted-foreground tabular-nums">{pct(r.popRet)}</TableCell>
                      <TableCell className="text-right tabular-nums">{pct(r.salesRet)}</TableCell>
                      <TableCell className="text-right font-semibold tabular-nums">{eok(yearOf(r))}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              {!gu && (
                <Button variant="outline" className="mt-3 w-full" onClick={() => setAll(!all)}>
                  {all ? "상위 10곳만" : `${list.length}곳 모두`}
                </Button>
              )}
            </>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>자치구</TableHead>
                  <TableHead className="text-right">상권</TableHead>
                  <TableHead className="text-right">점포</TableHead>
                  <TableHead className="text-right">여지·연</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {byGu.map((g) => (
                  <TableRow
                    key={g.gu}
                    tabIndex={0}
                    onClick={() => pickGu(g.gu)}
                    onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), pickGu(g.gu))}
                    className="h-12 cursor-pointer"
                  >
                    <TableCell>
                      <span className="block font-medium">{g.gu}</span>
                      <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-secondary" aria-hidden>
                        <span className="block h-full rounded-full bg-negative" style={{ width: `${Math.round((g.year / guMax) * 100)}%` }} />
                      </span>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{g.n}곳</TableCell>
                    <TableCell className="text-right text-muted-foreground tabular-nums">{g.stores.toLocaleString("ko-KR")}</TableCell>
                    <TableCell className="text-right font-semibold tabular-nums">{eok(g.year)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Panel>
      </div>

    </Page>
  );
}

/**
 * 기준 — 자료 · 비교 대상 · 유지율 · 매출 여지. 본문 맨 아래 칸에 있다가 푸터로 내렸다(2026-12-19 요청 "footer 쪽으로 내려도").
 * Shell 푸터가 상권 분석(#/seoul 첫 탭)일 때만 데이터 출처 위에 그린다
 */
export function SeoulBasis() {
  return (
    <section aria-labelledby="h-basis" className="mb-4 border-b border-border pb-4">
      <h2 id="h-basis" className="mb-1.5 text-xs font-semibold text-foreground/80">상권 분석 기준</h2>
      <ul className="grid list-disc gap-1 pl-4 wrap-text">
        <li>자료: 서울시 상권분석서비스 추정매출 · 점포 · 길단위인구 {Q} (서울 열린데이터광장). 외식 = 한식·중식·일식·양식·제과·패스트푸드·치킨·분식·호프·커피 10업종.</li>
        <li>비교 대상: 외식 점포 30곳 이상이고 저녁(17~21시) 외식 매출이 중앙값 이상인 상권 {S.dinner}곳.</li>
        <li>유지율: 저녁 대비 밤(21~24시)의 시간당 유동인구 · 외식 매출. 해당 상권은 매출 유지율이 유동인구 유지율의 절반 이하인 곳({S.closed}곳, 골목상권 {S.closedAlley}곳 포함).</li>
        <li>매출 여지(추정): 해당 상권의 밤 매출 유지율을 비교 대상 중앙값({pct(S.salesRetDinnerMedian)})까지 올렸을 때 늘어나는 21~24시 외식 매출. 연 = {Q} 값 × 4.</li>
      </ul>
    </section>
  );
}

function Unit({ children }: { children: ReactNode }) {
  return <span className="ml-0.5 text-base font-medium text-muted-foreground">{children}</span>;
}

/** 만 원(1억 밑) · 억 원 */
const money = (v: number) => (v >= 1e8 ? `${(Math.round(v / 1e7) / 10).toLocaleString("ko-KR")}억` : `${Math.round(v / 1e4).toLocaleString("ko-KR")}만`);

/**
 * 맨 위 — 지금 켜진 상권 기준 예상 성장 (2026-12-19 요청 "지금 활성화된 곳 기준으로 계산해서 가장 위에 얼마나 예상되는지 성장").
 * 켜진 동(성수동 · 삼청동)마다 한 줄씩 쌓은 목록(표)이다 — 누르면 아래 숫자가 바뀌는 탭이었는데, 동이 늘면 보기 힘들어 줄 목록으로 바꿨다(2026-12-19 요청 "탭이 아니라 리스트").
 * 줄마다 하루 매출 +% · 오늘 밤 더 생기는 매출 · 1년 순증 · 부가세 · 일자리, 맨 아래 합계. 표 아래 계산 설명 문단은 뺐다(2026-12-19 요청 "이거 없애"). 계산은 lib/growth.ts — 사장님 손익과 같은 식. 켜진 곳이 없으면 그리지 않는다
 */
const GROWTH_COLS = "md:grid-cols-[minmax(0,1.6fr)_repeat(5,minmax(0,1fr))] md:items-center md:gap-4";
// 분모는 그 동 상권 전체(모든 음식점)의 평소 하루 매출 — 켜진 가게만 나누면 가게 수와 상관없이 커 보였다(2026-12-19 요청). 작아서 소수 한 자리
const upOf = (d: GrowthNums) => (d.areaUsual > 0 ? ((d.night / d.areaUsual) * 100).toLocaleString("ko-KR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : "0");
const jobsOf = (d: GrowthNums) => `${Math.max(1, Math.round(d.eco.jobs)).toLocaleString("ko-KR")}명`;

function GrowthCard({ g }: { g: Growth }) {
  if (g.shops === 0) return null;
  const many = g.byDong.length > 1;
  return (
    <section aria-labelledby="h-growth" className="mb-4 rounded-3xl border border-border bg-card p-5 md:p-6">
      <h2 id="h-growth" className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[15px] font-semibold">
        <TrendingUp className="size-5 shrink-0 text-positive" aria-hidden />
        지금 켜진 상권 기준 예상 성장
        <span className="text-sm font-normal text-muted-foreground tabular-nums">켜진 동 {g.byDong.length}곳</span>
      </h2>
      {/* 표 머리 — 넓은 화면에서만. 좁은 화면은 한 줄 안에서 위아래로 쌓인다 */}
      <div aria-hidden className={`mt-3 hidden border-b border-border px-1 pb-2 text-xs font-semibold text-muted-foreground md:grid ${GROWTH_COLS}`}>
        <span>동</span>
        <span className="text-right">상권 하루 매출</span>
        <span className="text-right">오늘 밤 더</span>
        <span className="text-right">1년 순증</span>
        <span className="text-right">부가세 (한 해)</span>
        <span className="text-right">일자리 (한 해)</span>
      </div>
      <ul className="mt-2 divide-y divide-border md:mt-0" aria-label="지금 켜진 상권">
        {g.byDong.map((d) => (
          <GrowthRow key={d.dong} name={d.dong} sub={`음식점 ${d.areaStores.toLocaleString("ko-KR")}곳 중 ${d.shops}곳 · ${untilLabel(d.until)}까지${d.demo ? " · 예시 포함" : ""}`} d={d} />
        ))}
        {many && <GrowthRow name="합계" sub={`켜진 가게 ${g.shops}곳`} d={g} total />}
      </ul>
    </section>
  );
}

/** 예상 성장 한 줄 — 동 하나(또는 합계) */
function GrowthRow({ name, sub, d, total }: { name: string; sub: string; d: GrowthNums; total?: boolean }) {
  const cells: [string, string][] = [
    ["오늘 밤 더", `${money(d.night)} 원`],
    ["1년 순증", `${money(d.net)} 원`],
    ["부가세 (한 해)", `${money(d.eco.vat)} 원`],
    ["일자리 (한 해)", jobsOf(d)],
  ];
  return (
    <li className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 px-1 py-3 ${GROWTH_COLS} ${total ? "border-t-2 border-border" : ""}`}>
      <span className="min-w-0">
        <span className={`block wrap-text text-base ${total ? "font-bold" : "font-semibold"}`}>{name}</span>
        <span className="block wrap-text text-xs text-muted-foreground tabular-nums">{sub}</span>
      </span>
      <span className="text-right text-lg font-bold text-positive tabular-nums">+{upOf(d)}%</span>
      <dl className="col-span-2 grid grid-cols-2 gap-x-4 gap-y-1 text-sm md:contents">
        {cells.map(([k, v]) => (
          <div key={k} className="flex items-baseline justify-between gap-2 md:block md:text-right">
            <dt className="wrap-text text-xs text-muted-foreground md:sr-only">{k}</dt>
            <dd className="font-semibold tabular-nums">{v}</dd>
          </div>
        ))}
      </dl>
    </li>
  );
}

function Kpi({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="rounded-3xl border border-border bg-card p-4 sm:p-5">
      <p className="wrap-text text-[13px] font-medium text-muted-foreground">{label}</p>
      <p className="mt-1 wrap-text text-[24px] leading-9 font-bold tracking-tight tabular-nums sm:text-[32px] sm:leading-10">{value}</p>
    </div>
  );
}

function Mini({ k, v }: { k: string; v: string }) {
  return (
    <div className="rounded-xl bg-card px-2 py-2">
      <p className="wrap-text text-xs text-muted-foreground">{k}</p>
      <p className="font-semibold tabular-nums">{v}</p>
    </div>
  );
}

const short = (n: string) => n.replace(/\(.*\)$/, "").trim();

function Scatter({ rows, open, selected, onSelect, W, H }: { rows: Row[]; open: Map<string, number>; selected: string; onSelect: (cd: string) => void; W: number; H: number }) {
  const L = 44, R = 12, T = 10, B = 34;
  const max = 1.5;
  const x = (v: number) => L + (Math.min(v, max) / max) * (W - L - R);
  const y = (v: number) => T + (1 - Math.min(v, max) / max) * (H - T - B);
  const ticks = [0, 0.5, 1, 1.5];
  // 위에 그릴수록 뒤로: 그 밖 → 해당 → 활성화된 상권
  const z = (r: Row) => (open.has(r.cd) ? 2 : r.closed ? 1 : 0);
  const order = [...rows].sort((a, b) => z(a) - z(b));
  const sel = rows.find((r) => r.cd === selected);
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="저녁 외식 상권별 밤 유동인구 유지율과 밤 외식 매출 유지율">
      {ticks.map((t) => (
        <g key={t}>
          <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke={t === 0 ? "var(--axis)" : "var(--grid)"} strokeWidth={t === 0 ? 1.5 : 1} />
          <text x={L - 8} y={y(t)} textAnchor="end" dominantBaseline="middle">{pct(t)}</text>
          <text x={x(t)} y={H - 10} textAnchor={t === 0 ? "start" : t === max ? "end" : "middle"}>{pct(t)}</text>
        </g>
      ))}
      <line x1={x(0)} y1={y(0)} x2={x(max)} y2={y(max / 2)} stroke="var(--axis)" strokeDasharray="4 4" strokeWidth={1} />
      <text x={L + 8} y={T + 2} dominantBaseline="hanging" style={{ fill: "var(--muted-foreground)" }}>↑ 밤 외식 매출 유지율</text>
      {W >= 500 && (
        <>
          <text x={x(max) - 4} y={y(max / 2) - 8} textAnchor="end">매출 유지율 = 유동인구 유지율의 ½</text>
          <text x={W - R} y={y(0) - 8} textAnchor="end" style={{ fill: "var(--muted-foreground)" }}>밤 유동인구 유지율 →</text>
        </>
      )}
      {order.map((r) => (
        <circle
          key={r.cd}
          cx={x(r.popRet)}
          cy={y(r.salesRet)}
          r={open.has(r.cd) ? 7 : r.closed ? 4 : 3}
          fill={open.has(r.cd) ? "var(--positive)" : r.closed ? "var(--negative)" : "var(--dot)"}
          stroke={open.has(r.cd) ? "var(--card)" : undefined}
          strokeWidth={open.has(r.cd) ? 2 : undefined}
          onClick={() => onSelect(r.cd)}
          style={{ cursor: "pointer" }}
        >
          <title>{`${r.name} · 유동인구 ${pct(r.popRet)} · 매출 ${pct(r.salesRet)}${open.has(r.cd) ? ` · 같이 늦게 ${open.get(r.cd)}곳` : ""}`}</title>
        </circle>
      ))}
      {sel && (
        <g>
          <circle cx={x(sel.popRet)} cy={y(sel.salesRet)} r={9} fill="none" stroke="var(--foreground)" strokeWidth={1.5} />
          <text x={x(sel.popRet) + 14} y={y(sel.salesRet)} dominantBaseline="middle" style={{ fill: "var(--foreground)", fontWeight: 600, paintOrder: "stroke", stroke: "var(--card)", strokeWidth: 5, strokeLinejoin: "round" }}>
            {short(sel.name)}
          </text>
        </g>
      )}
    </svg>
  );
}
