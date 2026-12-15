// 손님 — "지금 삼청동 어디가 아직 열려 있나?"
import { useState } from "react";
import { groups, openAtLeast, resolve, waiting } from "../lib/match";
import { hourLabel, pct } from "../lib/model";
import { demo, shopById } from "../store";
import { useSync } from "../sync";
import { liveTime, useLive } from "../useLive";
import { AlleyMap } from "../ui/AlleyMap";
import { useWidth } from "../ui/useWidth";

export function Tonight() {
  const sync = useSync();
  const live = useLive();
  const pledges = sync.pledges;
  const now = resolve(pledges);
  const gs = groups(now);
  const [selected, setSelected] = useState<string | null>(null);
  const [mapRef, mapW] = useWidth<HTMLDivElement>(698);
  const pendingHours = [...new Set(pledges.flatMap((p) => p.tiers.map((t) => t.until)))].filter((h) => waiting(pledges, now, h).length > 0);

  const summary = gs.length
    ? gs.map((g) => `${hourLabel(g.until)}까지 ${openAtLeast(now, g.until)}곳`).join(", ")
    : "아직 함께 늦게 여는 골목이 없어요";

  return (
    <main className="page">
      <div className="title-row">
        <div>
          <h1>삼청동 오늘 밤</h1>
          <p className="sub">
            {gs.length ? <><span className="lit">{summary}</span>이 함께 열기로 약속했어요.</> : summary}{" "}
            {sync.room && !sync.locked ? "지금까지의 약속 기준이고, 오후 5시에 확정돼요." : "약속은 오후 5시에 확정됐어요."}
          </p>
        </div>
        <p className="stamp">{sync.room ? `방 ${sync.room} · ` : ""}금요일 · 데모</p>
      </div>

      <div className="grid">
        <section className="card span-8" aria-labelledby="h-map">
          <div className="card-head">
            <h2 id="h-map">불 켜진 가게</h2>
            <div className="legend">
              <span><i style={{ background: "var(--accent)", borderRadius: "50%" }} />함께 늦게 여는 가게</span>
              <span><i style={{ background: "var(--dot)", borderRadius: "50%" }} />그 밖의 음식점 {demo.alley.shops.length - now.size}곳</span>
            </div>
          </div>
          <div ref={mapRef}>
            <AlleyMap result={now} width={mapW} height={mapW < 500 ? Math.round(mapW * 1.1) : 430} focus={pledges.map((p) => p.shop)} selected={selected} />
          </div>
        </section>

        <section className="card span-4" aria-labelledby="h-list">
          <div className="card-head">
            <h2 id="h-list">마감 시각별</h2>
            <span className="meta num">{now.size}곳</span>
          </div>
          {gs.map((g) => (
            <div key={g.until} style={{ marginBottom: 18 }}>
              <p className="kpi-label" style={{ marginBottom: 4 }}>
                <span className="lit num">{hourLabel(g.until)}</span>까지 · {g.shops.length}곳
              </p>
              <div className="rows">
                {g.shops.map((id) => {
                  const s = shopById.get(id)!;
                  return (
                    <button
                      type="button"
                      className="row row-btn"
                      key={id}
                      aria-pressed={selected === id}
                      onClick={() => setSelected(selected === id ? null : id)}
                    >
                      <span>
                        <span className="name">{s.addr}</span>
                        <span className="sub" style={{ display: "block" }}>{s.kind}</span>
                      </span>
                      <span className="pill pill-lit num">{hourLabel(g.until)}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
          {live && (
            <div className="nested" style={{ marginBottom: 12 }}>
              <p className="small faint" style={{ marginBottom: 6 }}>
                지금 {live.area.name} ({live.source === "live" ? "실시간 도시데이터" : "스냅샷"} {liveTime(live.at)})
              </p>
              <dl className="kv">
                <div className="kv-row"><dt>붐비는 정도</dt><dd>{live.congest || "—"}</dd></div>
                {live.cmrcl && <div className="kv-row"><dt>상권 결제</dt><dd>{live.cmrcl.level}</dd></div>}
                {live.weather && <div className="kv-row"><dt>기온</dt><dd className="num">{live.weather.temp.toFixed(1)}°C</dd></div>}
              </dl>
              {live.events.length > 0 && (
                <>
                  <p className="small faint" style={{ margin: "10px 0 4px" }}>근처에서 오늘 하는 행사</p>
                  {live.events.slice(0, 3).map((e) => (
                    <p key={e.name} className="small" style={{ marginBottom: 4 }}>
                      {e.url ? <a href={e.url} target="_blank" rel="noreferrer">{e.name}</a> : e.name}
                      <span className="faint"> · {e.place}</span>
                    </p>
                  ))}
                </>
              )}
            </div>
          )}
          <div className="nested" style={{ marginBottom: 12 }}>
            <p className="small faint" style={{ marginBottom: 6 }}>삼청동의 평소 밤 (상권분석서비스 {demo.meta.quarter})</p>
            <dl className="kv">
              <div className="kv-row"><dt>밤 9시 이후 거리에 남는 사람</dt><dd className="num">저녁의 {pct(demo.alley.popRet)}</dd></div>
              <div className="kv-row"><dt>같은 시간 외식 매출</dt><dd className="num">저녁의 {pct(demo.alley.salesRet)}</dd></div>
            </dl>
          </div>
          {pendingHours.map((h) => (
            <p key={h} className="nested small muted">
              {hourLabel(h)} 약속 {waiting(pledges, now, h).length}곳은 조건이 채워지지 않아 오늘은 평소대로 닫아요.
            </p>
          ))}
        </section>
      </div>
    </main>
  );
}
