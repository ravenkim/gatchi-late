// 서울시·자치구 — "어느 골목이 사람은 남는데 가게가 닫히나?"
import { ArrowRight, Download, Landmark, Radar } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dot, Page, PageHead, Panel } from "@/app/bits";
import { pct } from "../lib/model";
import { demo } from "../store";
import { useWidth } from "../ui/useWidth";

type Row = (typeof demo.seoul.rows)[number];
const S = demo.seoul;
const eok = (v: number) => `${Math.round(v / 1e8).toLocaleString("ko-KR")}억`;

export function Seoul() {
  const closed = useMemo(() => S.rows.filter((r) => r.closed).sort((a, b) => b.missedQ - a.missedQ), []);
  const [selected, setSelected] = useState<string>(closed.find((r) => r.name === demo.alley.name)?.cd ?? closed[0].cd);
  const [all, setAll] = useState(false);
  const [plotRef, plotW] = useWidth<HTMLDivElement>(640);
  const sel = S.rows.find((r) => r.cd === selected)!;
  const shown = all ? closed : closed.slice(0, 9);

  const csv = () => {
    const head = "상권코드,상권,유형,자치구,행정동,외식점포,밤인구유지율,밤매출유지율,전환비율,놓친밤매출_분기_원";
    const body = closed.map((r) => [r.cd, r.name, r.type, r.gu, r.dong, r.stores, r.popRet, r.salesRet, r.conv, r.missedQ].join(",")).join("\n");
    const url = URL.createObjectURL(new Blob(["﻿" + head + "\n" + body], { type: "text/csv" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: `닫히는골목_${demo.meta.quarter.replace(/ /g, "")}.csv` });
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Page>
      <PageHead
        icon={<Landmark className="size-6 text-lit" aria-hidden />}
        title="닫히는 골목"
        sub={<>사람은 남는데 매출은 절반도 안 남는 곳 <span className="font-semibold text-lit tabular-nums">{S.closed}곳</span></>}
        right={
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline">
              <a href="#/twin"><Radar className="size-4" aria-hidden /> 3D 관제</a>
            </Button>
            <Button onClick={csv}>
              <Download className="size-4" aria-hidden /> CSV
            </Button>
          </div>
        }
      />

      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3 [&>:first-child]:col-span-2 sm:[&>:first-child]:col-span-1">
        <Kpi label="놓친 밤 외식 매출 · 연" value={<>{eok(S.missedYear)}<span className="ml-0.5 text-base font-medium text-muted-foreground">원</span></>} lit />
        <Kpi label="닫히는 골목" value={<>{S.closed}<span className="ml-0.5 text-base font-medium text-muted-foreground">곳 / {S.dinner}</span></>} />
        <Kpi label="밤 사람 → 밤 매출 (중앙값)" value={<>{pct(S.popRetMedian)} <ArrowRight className="inline size-5 text-muted-foreground" aria-label="에서" /> {pct(S.salesRetMedian)}</>} />
      </div>

      <div className="grid gap-4 lg:grid-cols-12 lg:items-start">
        <Panel
          className="lg:col-span-7"
          id="h-scatter"
          title="사람이 남은 만큼 매출도 남았나"
          meta={
            <span className="flex gap-3">
              <span className="flex items-center gap-1.5"><Dot className="bg-lit" />닫히는 {S.closed}</span>
              <span className="flex items-center gap-1.5"><Dot className="bg-dot" />그 밖 {S.dinner - S.closed}</span>
            </span>
          }
        >
          <div ref={plotRef}>
            <Scatter rows={S.rows} selected={selected} onSelect={setSelected} W={plotW} H={plotW < 500 ? Math.round(plotW * 0.85) : 380} />
          </div>
          <p className="mt-2 text-xs text-muted-foreground">저녁(17~21시) 대비 밤(21~24시) 시간당 · 점선 아래 = 매출이 사람의 절반도 안 남음</p>
          <div className="mt-4 rounded-2xl bg-secondary p-4" aria-live="polite">
            <p className="font-semibold">
              {sel.name} <span className="font-normal text-muted-foreground">· {sel.gu} {sel.dong}</span>
            </p>
            <div className="mt-2 grid grid-cols-3 gap-2 text-center">
              <Mini k="밤 사람" v={pct(sel.popRet)} />
              <Mini k="밤 매출" v={pct(sel.salesRet)} />
              <Mini k={sel.closed ? "놓친 매출·분기" : "외식 점포"} v={sel.closed ? eok(sel.missedQ) : `${sel.stores}곳`} />
            </div>
            {sel.name === demo.alley.name && (
              <div className="mt-3 flex flex-wrap gap-2">
                <Button asChild variant="outline"><a href="#/tonight">오늘 밤 삼청동</a></Button>
                <Button asChild variant="outline"><a href="#/twin">3D 관제</a></Button>
              </div>
            )}
          </div>
        </Panel>

        <Panel className="lg:col-span-5" id="h-table" title="놓친 밤 매출 순" meta={all ? `${closed.length}곳` : `상위 9 / ${closed.length}`}>
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>상권</TableHead>
                <TableHead className="text-right">사람</TableHead>
                <TableHead className="text-right">매출</TableHead>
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
                    <span className="block truncate font-medium">{short(r.name)}</span>
                    <span className="block text-xs text-muted-foreground">{r.gu}</span>
                  </TableCell>
                  <TableCell className="text-right text-muted-foreground tabular-nums">{pct(r.popRet)}</TableCell>
                  <TableCell className="text-right tabular-nums">{pct(r.salesRet)}</TableCell>
                  <TableCell className="text-right tabular-nums">{eok(r.missedQ)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <Button variant="outline" className="mt-3 w-full" onClick={() => setAll(!all)}>
            {all ? "상위 9곳만" : `${closed.length}곳 모두`}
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
      <p className={`mt-1 whitespace-nowrap text-[24px] leading-9 font-bold tracking-tight tabular-nums sm:text-[32px] sm:leading-10 ${lit ? "text-lit" : ""}`}>{value}</p>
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

const short = (n: string) => n.replace(/\(.*\)$/, "").trim();

function Scatter({ rows, selected, onSelect, W, H }: { rows: Row[]; selected: string; onSelect: (cd: string) => void; W: number; H: number }) {
  const L = 44, R = 12, T = 10, B = 34;
  const max = 1.5;
  const x = (v: number) => L + (Math.min(v, max) / max) * (W - L - R);
  const y = (v: number) => T + (1 - Math.min(v, max) / max) * (H - T - B);
  const ticks = [0, 0.5, 1, 1.5];
  const order = [...rows].sort((a, b) => Number(a.closed) - Number(b.closed));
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
          <text x={x(max) - 4} y={y(max / 2) - 8} textAnchor="end">매출 = 사람의 절반</text>
          <text x={W - R} y={y(0) - 8} textAnchor="end" style={{ fill: "var(--muted-foreground)" }}>밤에 남는 사람 →</text>
        </>
      )}
      {order.map((r) => (
        <circle
          key={r.cd}
          cx={x(r.popRet)}
          cy={y(r.salesRet)}
          r={r.closed ? 4 : 3}
          fill={r.closed ? "var(--lit)" : "var(--dot)"}
          onClick={() => onSelect(r.cd)}
          style={{ cursor: "pointer" }}
        >
          <title>{`${r.name} · 사람 ${pct(r.popRet)} · 매출 ${pct(r.salesRet)}`}</title>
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
