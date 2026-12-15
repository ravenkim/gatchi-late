// QR로 들어온 심사위원 — 가게 하나를 배정받고 사장님 화면으로. 설계: docs/design.md §6
import { useEffect } from "react";
import { resolve } from "../lib/match";
import { hourLabel } from "../lib/model";
import { shopById } from "../store";
import { claim, href, useSync } from "../sync";
import { AlleyMap } from "../ui/AlleyMap";
import { useWidth } from "../ui/useWidth";

export function Join() {
  const sync = useSync();
  const [mapRef, mapW] = useWidth<HTMLDivElement>(480);
  useEffect(() => {
    if (sync.room && sync.status === "ok" && !sync.you) void claim();
  }, [sync.room, sync.status, sync.you]);

  if (!sync.room) {
    return (
      <main className="page join">
        <div className="card">
          <h1>방 코드가 없어요</h1>
          <p className="muted" style={{ marginTop: 8 }}>발표 화면의 QR을 찍어 주세요.</p>
        </div>
      </main>
    );
  }
  const me = sync.you ? shopById.get(sync.you) : undefined;
  const now = resolve(sync.pledges);
  const seeded = sync.pledges.map((p) => p.shop);

  return (
    <main className="page join">
      <div className="card">
        {me ? (
          <>
            <p className="kpi-label">방 {sync.room} · 종로구 삼청동</p>
            <h1 className="join-title">오늘 밤, 이 가게 사장님이 되셨어요</h1>
            <p className="join-shop">
              {me.addr} <span className="muted">· {me.kind}</span>
            </p>
            <p className="muted" style={{ margin: "10px 0 16px" }}>
              평소 {hourLabel(21)}에 닫는 가게예요. 혼자 늦게 열면 손해일 수 있어요. 같은 골목 몇 곳이 함께 열면 어떨지 보고 약속해 보세요.
            </p>
            <div ref={mapRef} style={{ marginBottom: 16 }}>
              <AlleyMap result={now} width={mapW} height={Math.round(mapW * 0.6)} focus={[...seeded, me.id]} meId={me.id} label="삼청로 지도 — 흰 고리가 배정받은 가게" />
            </div>
            <a className="btn btn-primary join-go" href={href("/", sync.room)}>
              오늘 밤 약속하러 가기
            </a>
          </>
        ) : sync.status === "full" ? (
          <>
            <h1>가게가 다 찼어요</h1>
            <p className="muted" style={{ margin: "8px 0 16px" }}>손님 화면에서 골목에 불이 켜지는 걸 함께 봐 주세요.</p>
            <a className="btn btn-ghost" href={href("/tonight", sync.room)}>손님 화면 보기</a>
          </>
        ) : sync.status === "missing" ? (
          <>
            <h1>방이 없거나 만료됐어요</h1>
            <p className="muted" style={{ marginTop: 8 }}>발표 화면의 QR을 다시 찍어 주세요.</p>
          </>
        ) : sync.status === "offline" || sync.status === "nostore" ? (
          <>
            <h1>공유 서버에 연결하지 못했어요</h1>
            <p className="muted" style={{ marginTop: 8 }}>와이파이를 확인해 주세요. 연결되면 자동으로 이어져요.</p>
          </>
        ) : (
          <p className="muted">삼청동 가게를 배정받는 중이에요…</p>
        )}
      </div>
    </main>
  );
}
