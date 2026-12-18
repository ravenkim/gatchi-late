// 대문 맨 위 — 살아 있는 3D 관제 한 칸 (2026-12-19 요청 "대문에 3D 관제 지도 넣어 줘, 들어오자마자 호기심 끌 수 있게").
// 관제 첫 화면과 같은 성수카페거리 3D에, 손님 화면과 같은 '오늘 밤 켜진 이벤트'(lib/spotEvents.ts)를 불빛 기둥·구역으로 올린다.
// 사용자가 직접 움직여 본다(같은 날 요청 "관제 열기 배너 빼고, 사용자가 움직여 볼 수 있게끔" · "자동 회전은 넣는데 속도를 좀 늦춰") — 카드·링크 없음.
// 천천히 돌다가(4분에 한 바퀴, 관제의 절반 속도) 잡으면 멈추고, 마우스가 지도를 떠나면 다시 돈다.
// PC는 바로 드래그(왼쪽 = 이동, 오른쪽 = 돌리기), 휠 확대는 지도를 한 번 누른 뒤에만(Alley3D inPage — 지나가던 페이지 스크롤이 걸리지 않게).
// 지도 오른쪽 아래 출처 줄은 숨긴다(같은 날 요청 — 출처는 대문 맨 아래 '데이터 출처' 장에 있다). 폰은 [눌러서 돌려 보기]를 누른 뒤에 조작된다. 화면 밖이면 그리기를 쉰다. three는 Alley3D가 동적 import로 받아 대문 첫 그림을 막지 않는다.
import { useMemo } from "react";
import { spots } from "@/lib/area";
import { meters, type LatLon } from "@/lib/nearby";
import { DEMO_AREA } from "@/lib/seongsuDemo";
import { useSpotEvents } from "@/lib/spotEvents";
import { areas3d } from "@/twin/areas";
import { eventLayer } from "@/twin/pois";
import type { Layers, POI, ShopView } from "@/twin/scene";
import { Alley3D } from "@/ui/Alley3D";

const AREA = areas3d.find((a) => a.code === DEMO_AREA);
const CENTER: LatLon | null = AREA ? { lat: (AREA.bbox.south + AREA.bbox.north) / 2, lon: (AREA.bbox.west + AREA.bbox.east) / 2 } : null;
/** 관제 지역 3D(TwinArea)와 같은 둘레 — 지역 가운데에서 800m 안 상권 */
const CDS = CENTER ? spots.filter((s) => meters(s, CENTER) <= 800).map((s) => s.cd) : [];
// 반딧불은 대문에서만 켠다(2026-12-19 요청 "대문엔 반딧불이 효과도 넣어 줘") — 관제 지역 3D는 꺼 둔 그대로
const LAYERS: Layers = { buildings: true, shops: true, pillars: false, streets: true, fireflies: true, public: false };
const NO_VIEWS = new Map<string, ShopView>();
const noop = () => {};
/** 해커톤 본선 행사장 — KT&G 상상플래닛(성수, 성동구 뚝섬로13길 38). 대문 지도에 늘 파란 표시로 둔다 — 위치(GPS)를 묻지 않는 고정 자리
 *  (2026-12-19 요청 "파란색으로 행사장 장소 표시해 줘, 고정으로, GPS 없어도"). 좌표는 공공 데이터 가게(성동구 음식점 인허가)의 같은 주소 자리.
 *  '내 위치'와 같은 파란 점·파란 이름표(kind "me")로 그린다 */
const VENUE: POI = { id: "venue", kind: "me", lat: 37.54142, lon: 127.058195, title: "해커톤 행사장", lines: ["KT&G 상상플래닛"] };

export function GateTwin({ className }: { className?: string }) {
  // 손님 화면과 같게 켜진 것만(승인 대기 묶음은 관제에만 보인다)
  const tonight = useSpotEvents(CDS);
  const layer = useMemo(() => eventLayer(tonight), [tonight]);
  // 켜진 가게들의 가운데를 바라본다 — 없으면 지역 가운데
  const focus = useMemo(() => {
    const pts = layer.pois;
    return pts.length ? { lat: pts.reduce((n, p) => n + p.lat, 0) / pts.length, lon: pts.reduce((n, p) => n + p.lon, 0) / pts.length } : (CENTER ?? undefined);
  }, [layer]);
  const pois = useMemo(() => [...layer.pois, VENUE], [layer]);
  if (!AREA) return null;

  return (
    <div className={className}>
      <div className="relative h-[300px] overflow-hidden rounded-3xl border border-border bg-card sm:h-[360px] lg:h-[440px]">
        <Alley3D
          area={AREA.key}
          areaName={AREA.name}
          focus={focus}
          views={NO_VIEWS}
          pois={pois}
          zones={layer.zones}
          layers={LAYERS}
          shops={false}
          selected={null}
          onPick={noop}
          inPage
          className="absolute inset-0 rounded-none border-0"
          fallback={<img src="/screens/twin.webp" alt="3D 관제 화면" className="size-full object-cover" />}
        />
      </div>
    </div>
  );
}
