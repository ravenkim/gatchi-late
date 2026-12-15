// 사장님 — "오늘 밤 한 시간 더 열면 남을까, 몇 곳이 같이 여나?"
import { useEffect, useState } from "react";
import { nightSummary, popRetAt } from "../lib/live";
import { groups, openAtLeast, resolve, waiting, withPledge, type Pledge } from "../lib/match";
import { conv, convAlone, extension, hourLabel, manwon, pct, total, type Model } from "../lib/model";
import { demo, shopById, type Shop } from "../store";
import { cancel, claim, href, pledge, useSync } from "../sync";
import { liveTime, useLive } from "../useLive";
import { AlleyMap } from "../ui/AlleyMap";
import { ProfitBars } from "../ui/ProfitBars";
import { useWidth } from "../ui/useWidth";

const CLOSE = 21; // 이 가게의 평소 마감 (데모)
const m = demo.model as Model;

export function Merchant() {
  const sync = useSync();
  // 방 모드: 들어오면 가게를 배정받는다 (이미 있으면 같은 가게)
  useEffect(() => {
    if (sync.room && sync.status === "ok" && !sync.you) void claim();
  }, [sync.room, sync.status, sync.you]);
  const me = sync.you ? shopById.get(sync.you) : undefined;
  if (!me) return <Waiting />;
  return <MerchantFor key={me.id} me={me} />;
}

function Waiting() {
  const sync = useSync();
  const msg =
    sync.status === "missing" ? "방이 없거나 만료됐어요. 발표 화면의 QR을 다시 찍어 주세요."
    : sync.status === "full" ? "가게가 다 찼어요. 손님 화면에서 골목이 켜지는 걸 구경해 주세요."
    : sync.status === "offline" || sync.status === "nostore" ? "공유 서버에 연결하지 못했어요. 잠시 뒤 다시 시도해요."
    : "삼청동 가게를 배정받는 중이에요…";
  return (
    <main className="page">
      <div className="card" style={{ maxWidth: 520 }}>
        <p>{sync.error && sync.status !== "loading" ? sync.error : msg}</p>
        {(sync.status === "full" || sync.status === "missing") && (
          <p style={{ marginTop: 12 }}>
            <a className="btn btn-ghost" href={href("/tonight", sync.status === "full" ? sync.room : null)}>손님 화면 보기</a>
          </p>
        )}
      </div>
    </main>
  );
}

function MerchantFor({ me }: { me: Shop }) {
  const sync = useSync();
  const live = useLive();
  const pledges = sync.pledges;
  const mine = pledges.find((p) => p.shop === me.id);
  const [until, setUntil] = useState(mine?.tiers[0].until ?? 24);
  const [k, setK] = useState(mine?.tiers[0].minShops ?? 5);
  // 추가 인력 기본값: 1명을 써도 함께 열면 남는 업종(양식)은 1명, 아니면 사장님 혼자(0명). 화면에서 바꿀 수 있다
  const [staff, setStaff] = useState(() => {
    const st = demo.alley.perStore[me.cat as keyof typeof demo.alley.perStore];
    return total(extension(m, st, CLOSE, 24, 5, 1)) > 0 ? 1 : 0;
  });
  const [chartRef, chartW] = useWidth<HTMLDivElement>(600);
  const [mapRef, mapW] = useWidth<HTMLDivElement>(414);

  const store = demo.alley.perStore[me.cat as keyof typeof demo.alley.perStore];
  const tonight = popRetAt(live, m.popRet); // 오늘 밤 인구 유지율 (실시간 도시데이터 예보, 없으면 분기 평균)
  const sum = nightSummary(live, m.popRet, CLOSE, until);
  const others = pledges.filter((p) => p.shop !== me.id);
  const now = resolve(pledges);
  const mineDraft: Pledge = { shop: me.id, tiers: [{ until, minShops: k }] };
  const ifPledged = withPledge(others, mineDraft);
  const holds = (ifPledged.get(me.id) ?? -1) >= until;
  const nIf = holds ? openAtLeast(ifPledged, until) : 0;
  const nTogether = Math.max(k, nIf);

  const alone = extension(m, store, CLOSE, until, 1, staff, tonight);
  const together = extension(m, store, CLOSE, until, nTogether, staff, tonight);
  const tAlone = total(alone), tTogether = total(together);

  const sameHour = others.filter((p) => p.tiers.some((t) => t.until === until));
  const openNow = openAtLeast(now, until);
  const pledgedSame = mine && mine.tiers[0].until === until && mine.tiers[0].minShops === k;
  const myState = mine ? now.get(me.id) : undefined;

  const missing = holds ? 0 : needMore(others, until, k);

  return (
    <main className="page">
      <div className="title-row">
        <div>
          <h1>오늘 밤 연장 약속</h1>
          <p className="sub">
            {me.addr} · {me.kind} · 평소 {hourLabel(CLOSE)} 마감. 혼자 {hourLabel(until)}까지 열면 <span className={tAlone < 0 ? "neg" : "pos"}>{manwon(tAlone)}</span>, {nTogether}곳이 함께 열면{" "}
            <span className={tTogether < 0 ? "neg" : "pos"}>{manwon(tTogether)}</span>이에요.
          </p>
        </div>
        <p className="stamp">{sync.room ? `방 ${sync.room} · ` : ""}약속 확정 오후 5시 · 데모</p>
      </div>

      <div className="grid">
        <section className="card span-7" aria-labelledby="h-profit">
          <div className="card-head">
            <h2 id="h-profit">{hourLabel(until)}까지 열면 남는 돈</h2>
            <div className="legend">
              <span><i style={{ background: "#6b6762" }} />혼자</span>
              <span><i style={{ background: "var(--accent)" }} />{nTogether}곳 함께</span>
            </div>
          </div>

          <div style={{ display: "flex", gap: 40, alignItems: "flex-end", marginBottom: 18, flexWrap: "wrap" }}>
            <div>
              <p className="kpi-label">{nTogether}곳 함께 열 때</p>
              <p className={`lead num ${tTogether < 0 ? "neg" : "pos"}`}>{manwon(tTogether)}</p>
            </div>
            <div>
              <p className="kpi-label">혼자 열 때</p>
              <p className={`kpi-value num ${tAlone < 0 ? "neg" : "pos"}`}>{manwon(tAlone)}</p>
            </div>
          </div>

          <div className="controls" style={{ marginBottom: 12 }}>
            <label className="field">
              <span>연장 마감</span>
              <Seg value={until} options={[22, 23, 24]} format={hourLabel} onChange={setUntil} label="연장 마감 시각" />
            </label>
            <label className="field">
              <span>추가 인력</span>
              <Seg value={staff} options={[0, 1, 2]} format={(v) => `${v}명`} onChange={setStaff} label="연장 시간 추가 인력" />
            </label>
          </div>

          <div ref={chartRef}>
            <ProfitBars alone={alone} together={together} width={chartW} height={chartW < 420 ? 200 : 220} />
          </div>

          <div className="nested" style={{ marginTop: 14 }}>
            <p className="small faint" style={{ marginBottom: 8 }}>
              계산 근거: 삼청동 상권 {me.kind} 점포 {store.stores || "전체"}곳 평균, 상권분석서비스 {demo.meta.quarter}. 함께 여는 가게가 8곳이 되면 서울 저녁 외식 상권 중앙값({m.convTogether.toFixed(2)})까지 오른다고 가정했어요.
              {live && sum.fromLive > 0 && <> 밤에 남는 사람은 오늘 {live.area.name} 인구 예보로 계산했어요 ({live.source === "live" ? "실시간 도시데이터" : "실시간 도시데이터 스냅샷"} {liveTime(live.at)} 기준{sum.fromLive < sum.hours ? `, 예보가 없는 ${sum.hours - sum.fromLive}시간은 평소 값` : ""}).</>}
            </p>
            <dl className="kv">
              <Kv k="저녁(17~21시) 점포당 시간당 매출" v={manwon(store.eveHour, false)} />
              {live && sum.fromLive > 0 ? (
                <Kv k={`밤에 남는 사람 / 저녁 · 오늘 예보 (평소 ${pct(m.popRet)})`} v={pct(sum.avg)} />
              ) : (
                <Kv k="밤(21~24시)에 남는 사람 / 저녁" v={pct(m.popRet)} />
              )}
              <Kv k="남은 사람이 쓰는 비율 · 지금 혼자 열 때" v={convAlone(m, store).toFixed(2)} />
              <Kv k={`남은 사람이 쓰는 비율 · ${nTogether}곳 함께 열 때 (가정)`} v={conv(m, nTogether, convAlone(m, store)).toFixed(2)} />
              <Kv k="식재료 원가율 · 전기·가스" v={`${pct(m.foodCostRate)} · ${m.utilityPerHour.toLocaleString("ko-KR")}원/시간`} />
              <Kv k="인건비 (2026 최저시급, 22시 이후 1.5배)" v={`${m.wage.toLocaleString("ko-KR")}원 × ${staff}명`} />
            </dl>
          </div>
        </section>

        <section className="card span-5 action-first" aria-labelledby="h-alley">
          <div className="card-head">
            <h2 id="h-alley">삼청로 {hourLabel(until)} 약속</h2>
            <span className="meta num">
              약속 {sameHour.length + (mine?.tiers[0].until === until ? 1 : 0)}곳 · 성립 {openNow}곳
            </span>
          </div>

          <div className="nested" style={{ marginBottom: 14 }}>
            {sync.locked ? (
              <p>
                <span className="pill pill-neutral" style={{ marginRight: 8 }}>확정</span>
                오후 5시에 확정됐어요. {myState !== undefined ? `${hourLabel(myState)}까지 ${openAtLeast(now, myState)}곳이 함께 열어요.` : mine ? "조건이 채워지지 않아 오늘은 평소대로 닫아요." : "오늘은 약속하지 않았어요."}
              </p>
            ) : mine && myState !== undefined ? (
              <p>
                <span className="pill pill-lit" style={{ marginRight: 8 }}>성립</span>
                {hourLabel(myState)}까지 {openAtLeast(now, myState)}곳이 함께 열어요.
              </p>
            ) : mine ? (
              <p>
                <span className="pill pill-neutral" style={{ marginRight: 8 }}>대기</span>
                {hourLabel(mine.tiers[0].until)} 약속, {mine.tiers[0].minShops}곳이 모이면 열어요.
              </p>
            ) : holds ? (
              <p>
                지금 약속하면 <span className="lit">{hourLabel(until)}까지 {nIf}곳</span>이 함께 열어요.
              </p>
            ) : (
              <p>
                약속해도 아직 <span className="num">{missing}</span>곳이 더 모여야 열려요. 안 모이면 평소처럼 {hourLabel(CLOSE)}에 닫으면 돼요.
              </p>
            )}
          </div>

          <div className="controls" style={{ alignItems: "flex-end", marginBottom: 16 }}>
            <label className="field">
              <span>이 조건이면 열게요</span>
              <Seg value={k} options={[3, 4, 5, 6]} format={(v) => `${v}곳 이상`} onChange={setK} label="함께 열 최소 가게 수" />
            </label>
            {pledgedSame ? (
              <button className="btn btn-ghost" disabled={sync.locked} onClick={() => void cancel()}>
                약속 취소
              </button>
            ) : (
              <button className="btn btn-primary" disabled={sync.locked} onClick={() => void pledge(mineDraft.tiers)}>
                {hourLabel(until)}까지 약속하기
              </button>
            )}
          </div>
          {sync.error && <p className="small neg" role="alert" style={{ marginTop: -6, marginBottom: 12 }}>{sync.error}</p>}

          <div className="rows" aria-label={`${hourLabel(until)} 약속한 가게`}>
            {[...sameHour, ...(mine && mine.tiers[0].until === until ? [mine] : [])].map((p) => {
              const s = shopById.get(p.shop)!;
              const on = (now.get(p.shop) ?? -1) >= until;
              return (
                <div className="row" key={p.shop}>
                  <div>
                    <p className="name">
                      {s.addr}
                      {p.shop === me.id && <span className="faint"> · 우리 가게</span>}
                    </p>
                    <p className="sub">
                      {s.kind} · {p.tiers[0].minShops}곳 이상이면
                    </p>
                  </div>
                  <span className={`pill ${on ? "pill-lit" : "pill-neutral"}`}>{on ? "성립" : "대기"}</span>
                </div>
              );
            })}
          </div>

          <div style={{ marginTop: 14 }} ref={mapRef}>
            <AlleyMap result={now} width={mapW} height={Math.round(mapW * 0.62)} focus={pledges.map((p) => p.shop).concat(me.id)} meId={me.id} label="삼청로 지도 — 흰 원이 우리 가게, 불빛 색은 오늘 밤 성립한 가게" />
          </div>
          <p className="small faint" style={{ marginTop: 8 }}>
            {groups(now).map((g) => `${hourLabel(g.until)}까지 ${openAtLeast(now, g.until)}곳`).join(" · ") || "아직 성립한 약속이 없어요"}
            {waiting(pledges, now, until).length > 0 && ` · ${hourLabel(until)} 대기 ${waiting(pledges, now, until).length}곳`}
          </p>
        </section>
      </div>
    </main>
  );
}

/** 내 약속이 성립하려면 같은 시각 이후까지 여는 가게가 몇 곳 더 필요한가 */
function needMore(others: Pledge[], until: number, k: number): number {
  for (let extra = 1; extra <= 20; extra++) {
    const ghosts: Pledge[] = Array.from({ length: extra }, (_, i) => ({ shop: `ghost-${i}`, tiers: [{ until, minShops: 1 }] }));
    const r = resolve([...others, ...ghosts, { shop: "me", tiers: [{ until, minShops: k }] }]);
    if ((r.get("me") ?? -1) >= until) return extra;
  }
  return 20;
}

function Seg<T extends number>({ value, options, format, onChange, label }: { value: T; options: T[]; format: (v: T) => string; onChange: (v: T) => void; label: string }) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o} type="button" aria-pressed={o === value} onClick={() => onChange(o)}>
          {format(o)}
        </button>
      ))}
    </div>
  );
}

function Kv({ k, v }: { k: string; v: string }) {
  return (
    <div className="kv-row">
      <dt>{k}</dt>
      <dd className="num">{v}</dd>
    </div>
  );
}
