// 서울시·자치구 — "어느 골목이 사람은 남는데 가게가 닫히나?"
import { useMemo, useState } from "react";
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
    <main className="page">
      <div className="title-row">
        <div>
          <h1>닫히는 골목</h1>
          <p className="sub">
            저녁 외식 상권 {S.dinner}곳 중 <span className="lit num">{S.closed}곳</span>은 밤 9시 이후 사람은 남는데 외식 매출은 그 절반도 안 남아요.
          </p>
        </div>
        <button className="btn btn-primary" onClick={csv}>
          {S.closed}곳 CSV 받기
        </button>
      </div>

      <div className="strip" style={{ marginBottom: "var(--gap)" }}>
        <div>
          <p className="kpi-label">놓친 밤 외식 매출 (보수 추정)</p>
          <p className="lead num">
            연 {eok(S.missedYear)}<span className="unit">원</span>
          </p>
        </div>
        <div>
          <p className="kpi-label">닫히는 골목</p>
          <p className="kpi-value num">
            {S.closed}<span className="unit">곳 · 외식 점포 {S.closedStores.toLocaleString("ko-KR")}곳</span>
          </p>
        </div>
        <div>
          <p className="kpi-label">밤에 남는 사람 → 매출 (서울 상권 중앙값)</p>
          <p className="kpi-value num">
            {pct(S.popRetMedian)} → {pct(S.salesRetMedian)}
          </p>
        </div>
      </div>

      <div className="grid">
        <section className="card span-7" aria-labelledby="h-scatter">
          <div className="card-head">
            <h2 id="h-scatter">사람이 남은 만큼 매출도 남았나</h2>
            <div className="legend">
              <span><i style={{ background: "var(--accent)", borderRadius: "50%" }} />닫히는 골목 {S.closed}</span>
              <span><i style={{ background: "#5c5853", borderRadius: "50%" }} />그 밖의 저녁 외식 상권 {S.dinner - S.closed}</span>
            </div>
          </div>
          <div ref={plotRef}>
            <Scatter rows={S.rows} selected={selected} onSelect={setSelected} W={plotW} H={plotW < 500 ? Math.round(plotW * 0.85) : 380} />
          </div>
          <p className="small faint" style={{ marginTop: 6 }}>
            가로는 밤에 남는 사람, 세로는 밤에 남는 매출 — 저녁(17~21시) 대비 밤(21~24시) 시간당 값. 점선 아래는 매출이 사람의 절반도 안 남은 곳.
          </p>
          <div className="nested" style={{ marginTop: 14 }}>
            <p className="name" style={{ fontWeight: 600 }}>
              {sel.name} <span className="faint">· {sel.gu} {sel.dong} · {sel.type}</span>
            </p>
            <p className="muted" style={{ marginTop: 4 }}>
              밤에 사람은 저녁의 <span className="num">{pct(sel.popRet)}</span>가 남는데 외식 매출은 <span className="num">{pct(sel.salesRet)}</span>만 남아요. 외식 점포{" "}
              <span className="num">{sel.stores.toLocaleString("ko-KR")}</span>곳{sel.closed ? <>, 놓친 밤 매출 분기 <span className="num">{eok(sel.missedQ)}</span>원.</> : "."}
            </p>
            {sel.name === demo.alley.name && (
              <p style={{ marginTop: 10 }}>
                <a href="#/tonight" className="btn-text">삼청동 오늘 밤 공동 연장 보기</a>
              </p>
            )}
          </div>
        </section>

        <section className="card span-5" aria-labelledby="h-table">
          <div className="card-head">
            <h2 id="h-table">놓친 밤 매출 순</h2>
            <span className="meta num">{all ? `${closed.length}곳` : `상위 9곳 / ${closed.length}곳`}</span>
          </div>
          <table>
            <thead>
              <tr>
                <th>상권</th>
                <th className="num">사람</th>
                <th className="num">매출</th>
                <th className="num">분기</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => (
                <tr
                  key={r.cd}
                  aria-selected={r.cd === selected}
                  tabIndex={0}
                  onClick={() => setSelected(r.cd)}
                  onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), setSelected(r.cd))}
                >
                  <td>
                    <span className="cell-name">{short(r.name)}</span>
                    <span className="cell-sub">{r.gu}</span>
                  </td>
                  <td className="num muted">{pct(r.popRet)}</td>
                  <td className="num">{pct(r.salesRet)}</td>
                  <td className="num">{eok(r.missedQ)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <button className="btn btn-ghost" style={{ marginTop: 14, width: "100%" }} onClick={() => setAll(!all)}>
            {all ? "상위 9곳만 보기" : `${closed.length}곳 모두 보기`}
          </button>
        </section>
      </div>
    </main>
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
          <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke={t === 0 ? "#6b6762" : "#262421"} strokeWidth={t === 0 ? 1.5 : 1} />
          <text x={L - 8} y={y(t)} textAnchor="end" dominantBaseline="middle">{pct(t)}</text>
          <text x={x(t)} y={H - 10} textAnchor={t === 0 ? "start" : t === max ? "end" : "middle"}>{pct(t)}</text>
        </g>
      ))}
      <line x1={x(0)} y1={y(0)} x2={x(max)} y2={y(max / 2)} stroke="#8a857f" strokeDasharray="4 4" strokeWidth={1} />
      <text x={L + 8} y={T + 2} dominantBaseline="hanging" style={{ fill: "var(--muted)" }}>↑ 밤에 남는 매출</text>
      {W >= 500 && (
        <>
          <text x={x(max) - 4} y={y(max / 2) - 8} textAnchor="end">매출 = 사람의 절반</text>
          <text x={W - R} y={y(0) - 8} textAnchor="end" style={{ fill: "var(--muted)" }}>밤에 남는 사람 →</text>
        </>
      )}
      {order.map((r) => (
        <circle
          key={r.cd}
          cx={x(r.popRet)}
          cy={y(r.salesRet)}
          r={r.closed ? 4 : 3}
          fill={r.closed ? "var(--accent)" : "#5c5853"}
          onClick={() => onSelect(r.cd)}
          style={{ cursor: "pointer" }}
        >
          <title>{`${r.name} · 사람 ${pct(r.popRet)} · 매출 ${pct(r.salesRet)}`}</title>
        </circle>
      ))}
      {sel && (
        <g>
          <circle cx={x(sel.popRet)} cy={y(sel.salesRet)} r={9} fill="none" stroke="#ffffff" strokeWidth={1.5} />
          <text x={x(sel.popRet) + 14} y={y(sel.salesRet)} dominantBaseline="middle" style={{ fill: "#ffffff", fontWeight: 500 }}>
            {short(sel.name)}
          </text>
        </g>
      )}
    </svg>
  );
}
