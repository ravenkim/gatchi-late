// 서울시·자치구 — "어느 골목이 사람은 남는데 가게가 닫히나?"
import { ArrowRight, Download, Landmark } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dot, Page, PageHead, Panel } from "@/app/bits";
import { SAMCHEONG_CD } from "../lib/area";
import { fairSort } from "../lib/fair";
import { resolve } from "../lib/match";
import { pct } from "../lib/model";
import { demo } from "../store";
import { useWidth } from "../ui/useWidth";
import { useSync } from "../sync";

type Row = (typeof demo.seoul.rows)[number];
const S = demo.seoul;
const eok = (v: number) => `${Math.round(v / 1e8).toLocaleString("ko-KR")}억`;
/** 점수대 폭 — 90점대·80점대… 같은 점수대 안에서는 기기마다 순서가 다르다 (lib/fair.ts) */
const BAND = 10;
const SORTS = [
  { key: "score", label: "점수 순" },
  { key: "missed", label: "놓친 매출 순" },
] as const;

export function Seoul() {
  // 닫히는 골목 중 같이 늦게 열기로 한 곳(성립) — 지금은 삼청동 시범. 불빛 색 = 같이 늦게
  const sync = useSync();
  const litN = resolve(sync.pledges).size;
  const open = useMemo(() => new Map(litN > 0 && SAMCHEONG_CD ? [[SAMCHEONG_CD, litN]] : []), [litN]);
  const closed = useMemo(() => S.rows.filter((r) => r.closed).sort((a, b) => b.missedQ - a.missedQ), []);
  const byScore = useMemo(() => fairSort(S.rows, (r) => r.score, (r) => r.cd, BAND), []);
  const rank = useMemo(() => new Map([...S.rows].sort((a, b) => b.score - a.score).map((r, i) => [r.cd, i + 1])), []);
  const [sort, setSort] = useState<(typeof SORTS)[number]["key"]>("score");
  const list = sort === "score" ? byScore : closed;
  const [selected, setSelected] = useState<string>(S.rows.find((r) => r.name === demo.alley.name)?.cd ?? byScore[0].cd);
  const [all, setAll] = useState(false);
  const [plotRef, plotW] = useWidth<HTMLDivElement>(640);
  const sel = S.rows.find((r) => r.cd === selected)!;
  const shown = all ? list : list.slice(0, 9);

  const csv = () => {
    const head = "상권코드,상권,유형,자치구,행정동,외식점포,닫히는골목,점수,점수순위,밤수요_백분위,공급부족_백분위,소비격차_백분위,밤시간당유동인구,밤인구유지율,밤매출유지율,전환비율,놓친밤매출_분기_원";
    const q = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
    const body = [...S.rows]
      .sort((a, b) => b.score - a.score)
      .map((r) => [r.cd, q(r.name), r.type, r.gu, r.dong, r.stores, r.closed ? "Y" : "", r.score, rank.get(r.cd), r.parts.demand, r.parts.supply, r.parts.spend, r.nightPop, r.popRet, r.salesRet, r.conv, r.missedQ].join(","))
      .join("\n");
    const url = URL.createObjectURL(new Blob(["﻿" + head + "\n" + body], { type: "text/csv" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: `닫히는골목_${demo.meta.quarter.replace(/ /g, "")}.csv` });
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Page>
      <PageHead
        icon={<Landmark className="size-6 text-muted-foreground" aria-hidden />}
        title="닫히는 골목"
        sub={<>밤에 사람은 남는데 매출은 그만큼 남지 않는 곳 <span className="font-semibold text-foreground tabular-nums">{S.closed}곳</span></>}
        right={
          <div className="flex flex-wrap gap-2">
            <Button onClick={csv}>
              <Download className="size-4" aria-hidden /> CSV
            </Button>
          </div>
        }
      />

      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3 [&>:first-child]:col-span-2 sm:[&>:first-child]:col-span-1">
        <Kpi label="놓친 밤 외식 매출 · 연" value={<>{eok(S.missedYear)}<span className="ml-0.5 text-base font-medium text-muted-foreground">원</span></>} />
        <Kpi label="닫히는 골목" value={<>{S.closed}<span className="ml-0.5 text-base font-medium text-muted-foreground">곳 / {S.dinner}</span></>} />
        <Kpi label="밤에 남는 비율 · 사람 → 매출 (중앙값)" value={<>{pct(S.popRetMedian)} <ArrowRight className="inline size-5 text-muted-foreground" aria-label="에서" /> {pct(S.salesRetMedian)}</>} />
      </div>

      <div className="grid gap-4 lg:grid-cols-12 lg:items-start">
        <Panel
          className="lg:col-span-7"
          id="h-scatter"
          title="사람이 남은 만큼 매출도 남았나"
          meta={
            <span className="flex flex-wrap gap-x-3 gap-y-1">
              {open.size > 0 && <span className="flex items-center gap-1.5"><Dot className="bg-lit" />같이 늦게 여는 곳 {open.size}</span>}
              <span className="flex items-center gap-1.5"><Dot className="bg-negative" />닫히는 {S.closed}</span>
              <span className="flex items-center gap-1.5"><Dot className="bg-dot" />그 밖 {S.dinner - S.closed}</span>
            </span>
          }
        >
          <div ref={plotRef}>
            <Scatter rows={S.rows} open={open} selected={selected} onSelect={setSelected} W={plotW} H={plotW < 500 ? Math.round(plotW * 0.85) : 380} />
          </div>
          <p className="mt-2 text-xs text-muted-foreground">저녁(17~21시) 대비 밤(21~24시)에 남는 비율, 시간당 · 점선 아래 = 매출이 남는 비율이 사람이 남는 비율의 절반 이하</p>
          <div className="mt-4 rounded-2xl bg-secondary p-4" aria-live="polite">
            <p className="font-semibold">
              {sel.name} <span className="font-normal text-muted-foreground">· {sel.gu} {sel.dong}</span>
            </p>
            {open.has(sel.cd) && (
              <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold"><Dot className="bg-lit" /><span className="wrap-text">오늘 밤 가게 <span className="text-lit tabular-nums">{open.get(sel.cd)}곳</span>이 같이 늦게 열기로 했어요</span></p>
            )}
            <div className="mt-2 grid grid-cols-3 gap-2 text-center">
              <Mini k="밤에 남는 사람" v={pct(sel.popRet)} />
              <Mini k="밤에 남는 매출" v={pct(sel.salesRet)} />
              <Mini k={sel.closed ? "놓친 매출·분기" : "외식 점포"} v={sel.closed ? eok(sel.missedQ) : `${sel.stores}곳`} />
            </div>
            <ScoreParts r={sel} rank={rank.get(sel.cd)!} />
          </div>
        </Panel>

        <Panel
          className="lg:col-span-5"
          id="h-table"
          title={sort === "score" ? "사람은 있는데 일찍 닫는 골목" : "놓친 밤 매출 순"}
          meta={all ? `${list.length}곳` : `상위 9 / ${list.length}`}
        >
          <div className="mb-3 flex rounded-full border border-border p-0.5" role="group" aria-label="정렬">
            {SORTS.map((o) => (
              <button
                key={o.key}
                type="button"
                aria-pressed={sort === o.key}
                onClick={() => setSort(o.key)}
                className={`flex min-h-11 flex-1 items-center justify-center rounded-full px-3 text-sm font-semibold ${sort === o.key ? "bg-foreground text-background" : "text-muted-foreground"}`}
              >
                {o.label}
              </button>
            ))}
          </div>
          {sort === "score" && (
            <p className="mb-2 text-xs text-muted-foreground wrap-text">
              점수 = √(밤 수요 × (0.6 × 공급 부족 + 0.4 × 소비 격차)), 저녁 외식 상권 {S.dinner}곳 안 백분위. 같은 점수대({BAND}점 단위) 안에서는 기기마다 순서가 달라요 — 한 곳만 늘 위에 오지 않게.
            </p>
          )}
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>상권</TableHead>
                {sort === "score" ? (
                  <>
                    <TableHead className="text-right">점수</TableHead>
                    <TableHead className="text-right">전환</TableHead>
                  </>
                ) : (
                  <>
                    <TableHead className="text-right">사람</TableHead>
                    <TableHead className="text-right">매출</TableHead>
                  </>
                )}
                <TableHead className="text-right">분기</TableHead>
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
                      {sort === "score" && <Dot className={`mt-1.5 ${open.has(r.cd) ? "bg-lit" : r.closed ? "bg-negative" : "bg-dot"}`} />}
                      <span className="min-w-0">
                        <span className="block line-clamp-2 wrap-text font-medium">{short(r.name)}</span>
                        <span className="block text-xs text-muted-foreground">{r.gu}</span>
                      </span>
                    </span>
                  </TableCell>
                  {sort === "score" ? (
                    <>
                      <TableCell className="text-right font-semibold tabular-nums">{Math.round(r.score)}</TableCell>
                      <TableCell className="text-right text-muted-foreground tabular-nums">{r.conv.toFixed(2)}</TableCell>
                    </>
                  ) : (
                    <>
                      <TableCell className="text-right text-muted-foreground tabular-nums">{pct(r.popRet)}</TableCell>
                      <TableCell className="text-right tabular-nums">{pct(r.salesRet)}</TableCell>
                    </>
                  )}
                  <TableCell className="text-right tabular-nums">{r.missedQ ? eok(r.missedQ) : "—"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <Button variant="outline" className="mt-3 w-full" onClick={() => setAll(!all)}>
            {all ? "상위 9곳만" : `${list.length}곳 모두`}
          </Button>
        </Panel>
      </div>
    </Page>
  );
}

function Kpi({ label, value, lit = false }: { label: string; value: ReactNode; lit?: boolean }) {
  return (
    <div className="rounded-3xl border border-border bg-card p-4 sm:p-5">
      <p className="text-[13px] font-medium text-muted-foreground">{label}</p>
      <p className={`mt-1 wrap-text text-[24px] leading-9 font-bold tracking-tight tabular-nums sm:text-[32px] sm:leading-10 ${lit ? "text-lit" : ""}`}>{value}</p>
    </div>
  );
}

function Mini({ k, v }: { k: string; v: string }) {
  return (
    <div className="rounded-xl bg-card px-2 py-2">
      <p className="text-xs text-muted-foreground">{k}</p>
      <p className="font-semibold tabular-nums">{v}</p>
    </div>
  );
}

/** 고른 상권의 점수와 그 재료 세 가지 (저녁 외식 상권 안 백분위) */
function ScoreParts({ r, rank }: { r: Row; rank: number }) {
  const parts = [
    { k: "밤 수요", v: r.parts.demand, hint: `밤 시간당 ${Math.round(r.nightPop).toLocaleString("ko-KR")}명` },
    { k: "공급 부족", v: r.parts.supply, hint: `전환 ${r.conv.toFixed(2)}` },
    { k: "소비 격차", v: r.parts.spend, hint: r.missedQ ? `분기 ${eok(r.missedQ)}원` : "중앙값 이상" },
  ];
  return (
    <div className="mt-3 border-t border-border pt-3">
      <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
        <span className="font-semibold">점수 <span className="text-xl tabular-nums">{r.score.toFixed(1)}</span></span>
        <span className="text-muted-foreground tabular-nums">{S.dinner}곳 중 {rank}위</span>
      </p>
      <ul className="mt-2 grid gap-1.5">
        {parts.map((p) => (
          <li key={p.k} className="grid grid-cols-[4.5rem_minmax(0,1fr)_2.5rem] items-center gap-2 text-xs">
            <span className="text-muted-foreground">{p.k}</span>
            <span className="h-2 overflow-hidden rounded-full bg-card" role="img" aria-label={`${p.k} 백분위 ${Math.round(p.v * 100)}`}>
              <span className="block h-full rounded-full bg-foreground/70" style={{ width: `${Math.round(p.v * 100)}%` }} />
            </span>
            <span className="text-right tabular-nums">{Math.round(p.v * 100)}</span>
            <span className="col-span-3 -mt-1 pl-[5rem] text-muted-foreground wrap-text">{p.hint}</span>
          </li>
        ))}
      </ul>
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
  // 위에 그릴수록 뒤로: 그 밖 → 닫히는 → 같이 늦게 여는 곳
  const z = (r: Row) => (open.has(r.cd) ? 2 : r.closed ? 1 : 0);
  const order = [...rows].sort((a, b) => z(a) - z(b));
  const sel = rows.find((r) => r.cd === selected);
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="저녁 외식 상권별 밤 인구 유지율과 밤 매출 유지율">
      {ticks.map((t) => (
        <g key={t}>
          <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke={t === 0 ? "var(--axis)" : "var(--grid)"} strokeWidth={t === 0 ? 1.5 : 1} />
          <text x={L - 8} y={y(t)} textAnchor="end" dominantBaseline="middle">{pct(t)}</text>
          <text x={x(t)} y={H - 10} textAnchor={t === 0 ? "start" : t === max ? "end" : "middle"}>{pct(t)}</text>
        </g>
      ))}
      <line x1={x(0)} y1={y(0)} x2={x(max)} y2={y(max / 2)} stroke="var(--axis)" strokeDasharray="4 4" strokeWidth={1} />
      <text x={L + 8} y={T + 2} dominantBaseline="hanging" style={{ fill: "var(--muted-foreground)" }}>↑ 밤에 남는 매출</text>
      {W >= 500 && (
        <>
          <text x={x(max) - 4} y={y(max / 2) - 8} textAnchor="end">매출 비율 = 사람 비율의 ½</text>
          <text x={W - R} y={y(0) - 8} textAnchor="end" style={{ fill: "var(--muted-foreground)" }}>밤에 남는 사람 →</text>
        </>
      )}
      {order.map((r) => (
        <circle
          key={r.cd}
          cx={x(r.popRet)}
          cy={y(r.salesRet)}
          r={open.has(r.cd) ? 7 : r.closed ? 4 : 3}
          fill={open.has(r.cd) ? "var(--lit)" : r.closed ? "var(--negative)" : "var(--dot)"}
          stroke={open.has(r.cd) ? "var(--card)" : undefined}
          strokeWidth={open.has(r.cd) ? 2 : undefined}
          onClick={() => onSelect(r.cd)}
          style={{ cursor: "pointer" }}
        >
          <title>{`${r.name} · 사람 ${pct(r.popRet)} · 매출 ${pct(r.salesRet)}${open.has(r.cd) ? ` · 같이 늦게 ${open.get(r.cd)}곳` : ""}`}</title>
        </circle>
      ))}
      {order.filter((r) => open.has(r.cd) && r.cd !== selected).map((r) => (
        <text key={`o-${r.cd}`} x={x(r.popRet) + 11} y={y(r.salesRet)} dominantBaseline="middle" style={{ fill: "var(--lit)", fontWeight: 700, paintOrder: "stroke", stroke: "var(--card)", strokeWidth: 5, strokeLinejoin: "round" }}>
          {short(r.name)} · 같이 늦게
        </text>
      ))}
      {sel && (
        <g>
          <circle cx={x(sel.popRet)} cy={y(sel.salesRet)} r={9} fill="none" stroke="var(--foreground)" strokeWidth={1.5} />
          <text x={x(sel.popRet) + 14} y={y(sel.salesRet)} dominantBaseline="middle" style={{ fill: "var(--foreground)", fontWeight: 600, paintOrder: "stroke", stroke: "var(--card)", strokeWidth: 5, strokeLinejoin: "round" }}>
            {short(sel.name)}{open.has(sel.cd) ? " · 같이 늦게" : ""}
          </text>
        </g>
      )}
    </svg>
  );
}
