// 밤에 남는 사람 × 밤에 남는 매출 — 서울 저녁 외식 상권을 흐리게 깔고, 고른 동의 상권만 밝힌다.
// 사장님 첫 페이지의 "우리 동네는 사람에 비해 얼마나 덜 파나" 그림 (서울시 화면의 산점도와 같은 축 · 같은 자료, 누를 수는 없다)
import { pct } from "../lib/model";

export type RetRow = { cd: string; name: string; popRet: number; salesRet: number };

const short = (n: string) => n.replace(/\(.*\)$/, "").trim();

export function RetScatter({ rows, on, main, W, H, label }: { rows: readonly RetRow[]; /** 밝힐 상권 */ on: readonly string[]; /** 이름표를 붙일 상권 */ main: string; W: number; H: number; label: string }) {
  const L = 44, R = 12, T = 10, B = 34;
  const max = 1.5;
  const x = (v: number) => L + (Math.min(v, max) / max) * (W - L - R);
  const y = (v: number) => T + (1 - Math.min(v, max) / max) * (H - T - B);
  const ticks = [0, 0.5, 1, 1.5];
  const lit = new Set(on);
  const sel = rows.find((r) => r.cd === main);
  // 이름표는 점 오른쪽에, 자리가 모자라면 왼쪽에
  const left = sel ? x(sel.popRet) > W - 150 : false;
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={label}>
      {ticks.map((t) => (
        <g key={t}>
          <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke={t === 0 ? "var(--axis)" : "var(--grid)"} strokeWidth={t === 0 ? 1.5 : 1} />
          <text x={L - 8} y={y(t)} textAnchor="end" dominantBaseline="middle">{pct(t)}</text>
          <text x={x(t)} y={H - 10} textAnchor={t === 0 ? "start" : t === max ? "end" : "middle"}>{pct(t)}</text>
        </g>
      ))}
      <line x1={x(0)} y1={y(0)} x2={x(max)} y2={y(max / 2)} stroke="var(--axis)" strokeDasharray="4 4" strokeWidth={1} />
      <text x={L + 8} y={T + 2} dominantBaseline="hanging">↑ 밤에 남는 매출</text>
      <text x={W - R} y={y(0) - 8} textAnchor="end">밤에 남는 사람 →</text>
      {W >= 500 && <text x={x(max) - 4} y={y(max / 2) - 8} textAnchor="end">매출 비율 = 사람 비율의 ½</text>}
      {rows.filter((r) => !lit.has(r.cd)).map((r) => (
        <circle key={r.cd} cx={x(r.popRet)} cy={y(r.salesRet)} r={3} fill="var(--dot)" opacity={0.55} />
      ))}
      {rows.filter((r) => lit.has(r.cd) && r.cd !== main).map((r) => (
        <circle key={r.cd} cx={x(r.popRet)} cy={y(r.salesRet)} r={5} fill="var(--foreground)" stroke="var(--card)" strokeWidth={1.5} />
      ))}
      {sel && (
        <g>
          <circle cx={x(sel.popRet)} cy={y(sel.salesRet)} r={13} fill="none" stroke="var(--foreground)" strokeWidth={1.5} opacity={0.5} />
          <circle cx={x(sel.popRet)} cy={y(sel.salesRet)} r={7} fill="var(--foreground)" stroke="var(--card)" strokeWidth={2} />
          <text
            x={x(sel.popRet) + (left ? -20 : 20)}
            y={y(sel.salesRet)}
            textAnchor={left ? "end" : "start"}
            dominantBaseline="middle"
            style={{ fill: "var(--foreground)", fontWeight: 700, fontSize: 14, paintOrder: "stroke", stroke: "var(--background)", strokeWidth: 5, strokeLinejoin: "round" }}
          >
            {short(sel.name)}
          </text>
        </g>
      )}
    </svg>
  );
}
