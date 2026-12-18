// 상권에 묶인 오늘 밤 이벤트 — 사장님이 신청한 묶음(대표 신청 테마)마다 하나 · 테마 없이 행사 지역에 동참한 가게.
// 켜진 가게(성립 + 서울시 승인, lib/lit.ts)만. 삼청동은 약속(방·로컬)에서, 내 상권(이 기기 사장님이 신청한 삼청동 밖 상권)은 이 기기 약속에서.
// 한 묶음 안에 식당·술집·팝업이 함께 있을 수 있다 — 가게마다 사장님이 가게 추가 때 고른 종류·파는 것·혜택·주소(lib/mates.ts)를 붙인다.
// 지어낸 예시 가게·팝업(예전 lib/tonightDemo.ts OPEN_TONIGHT)은 2026-12-18 밤에 뺐다 — 사장님이 신청한 것만 보인다.
// 대신 같은 밤에 성수·삼청동 예시 신청 묶음(lib/seongsuDemo.ts)을 신청 구조 그대로 다시 넣었다 — demo: true, 화면에 "예시". 삼청동은 실제 약속 뒤에 예시를 붙인다.
// 쓰는 곳: 일반 사용자 상권 지도 아래(screens/tonight/Flow.tsx SpotEvents) · 서울시 지역 3D 관제 패널(screens/TwinArea.tsx).
// 둘이 같은 함수를 써야 손님에게 보이는 가게가 관제에서도 보인다(2026-12-18 밤 요청 "사용자한텐 보이는데 관제에서는 안 떠").
import { useMemo } from "react";
import { shopById } from "../store";
import { useSync } from "../sync";
import { SAMCHEONG_CD } from "./area";
import { approvalKey, useApprovals } from "./approvals";
import { kstDate } from "./events";
import { decisionOf, litOf } from "./lit";
import { placeOf, useAddedShops } from "./addedShops";
import { resolve, type Pledge } from "./match";
import { typeLabel, useMateInfo, type ShopType } from "./mates";
import { regionMates, regionShopId, useOwner, useRegionPledges } from "./owner";
import { demoPledges, demoShopById, DEMO_CDS, SEAT_BADGE, SEAT_LABEL } from "./seongsuDemo";
import { groupOf, periodLabel, themeGroups } from "./theme";

/** what: 종류·파는 것 · perk: 그 가게 혜택 · addr: 네이버 검색용 주소 (사장님이 가게 추가 때 적은 것, 이 기기에만) */
export type EvShop = { id: string; name: string; type?: ShopType; what?: string; perk?: string; addr?: string; until: number; /** 팝업 딱지 — 기업 팝업 · 동네 마켓(예시). 없으면 "팝업" */ tag?: string; /** 3D 관제에서 '팝업' 옆에 붙는 둘째 딱지 — "기업" · "주민 마켓" (SEAT_BADGE) */ badge?: string; /** 좌표를 아는 가게만 (예시 가게) — 3D 구역·불빛 기둥 */ lat?: number; lon?: number };
/** lead: 대표 가게 이름 · demo: 지어낸 예시 신청(lib/seongsuDemo.ts) */
export type SpotEvent = { key: string; tag: string; title: string; until: number; perk?: string; period?: string; lead?: string; demo?: boolean; /** 성립했지만 서울시 승인 전 — 관제에만(회색 원), 손님 화면에는 넣지 않는다 */ pending?: boolean; shops: EvShop[] };
export type SpotEvents = { list: SpotEvent[] };
type ShopInfo = Omit<EvShop, "until">;

/** 상권 코드마다 오늘 밤 이벤트 — 없는 상권은 넣지 않는다 */
/** pending: 승인 대기 묶음도 넣는다 — 관제만 (2026-12-19). 손님 화면은 켜진 것만 */
export function useSpotEvents(cds: readonly string[], { pending = false }: { pending?: boolean } = {}): ReadonlyMap<string, SpotEvents> {
  const owner = useOwner();
  const myRegion = owner?.region?.cd ?? "";
  const regionPledges = useRegionPledges(myRegion);
  const { pledges: samPledges } = useSync();
  const approvals = useApprovals();
  const info = useMateInfo();
  // 사장님이 적은 주소의 자리(공공 데이터에서 찾았거나 지도에 새로 더한 것) — 내 상권 가게를 3D 기둥·구역으로 보인다
  const placed = useAddedShops();
  const today = kstDate(Date.now());
  const key = cds.join(",");
  return useMemo(() => {
    const out = new Map<string, SpotEvents>();
    for (const cd of key ? key.split(",") : []) {
      const list =
        cd === SAMCHEONG_CD ? [...of(samPledges, undefined, samShop), ...(DEMO_CDS.has(cd) ? of(demoPledges(cd), cd, demoShop).map((e) => ({ ...e, key: `demo-${e.key}`, demo: true })) : [])]
        : myRegion && cd === myRegion ? of(regionPledges, myRegion, regionShop)
        : DEMO_CDS.has(cd) ? of(demoPledges(cd), cd, demoShop).map((e) => ({ ...e, demo: true }))
        : [];
      if (list.length) out.set(cd, { list });
    }
    return out;

    /** 삼청동 가게 — 사장님이 적은 것이 먼저, 없으면 상권 가게 정보 */
    function samShop(id: string): ShopInfo {
      const s = shopById.get(id), m = info[id];
      const addr = [m?.addr || s?.addr, m?.detail].filter(Boolean).join(" ");
      return shopOf(id, m?.name || s?.addr || "같이 늦게 여는 가게", m?.kind || s?.kind || "", addr ? `삼청동 ${addr}` : "");
    }
    /** 내 상권 가게 — 대표 가게는 사장님이 적은 상호, 함께하는 가게는 대표가 적은 상호 */
    function regionShop(id: string): ShopInfo {
      const m = info[id];
      const me = id === regionShopId(myRegion);
      const name = m?.name || (me ? owner?.name : regionMates(myRegion)[Number(id.split("-m").pop())]) || "같이 늦게 여는 가게";
      const addr = [m?.addr || (me ? owner?.addr : ""), m?.detail || (me ? owner?.detail : "")].filter(Boolean).join(" ");
      const at = placeOf(m?.addr || (me ? owner?.addr : ""));
      return { ...shopOf(id, name, m?.kind ?? "", addr), ...(at ? { lat: at.lat, lon: at.lon } : {}) };
    }
    /** 예시 가게(성수·삼청동) — 주소는 없다(지어낸 가게라 검색 버튼을 달지 않는다) */
    function demoShop(id: string): ShopInfo {
      const d = demoShopById.get(id)!;
      const tag = d.seat ? SEAT_LABEL[d.seat] : undefined;
      const what = [tag ?? typeLabel(d.type), d.kind].filter(Boolean).join(" · ");
      return { id, name: d.name, type: d.type, what, ...(tag ? { tag } : {}), ...(d.seat ? { badge: SEAT_BADGE[d.seat] } : {}), ...(d.perk ? { perk: d.perk } : {}), lat: d.lat, lon: d.lon };
    }
    function shopOf(id: string, name: string, kind: string, addr: string): ShopInfo {
      const m = info[id];
      const what = [typeLabel(m?.type), kind].filter(Boolean).join(" · ");
      return { id, name, ...(m?.type ? { type: m.type } : {}), ...(what ? { what } : {}), ...(m?.perk ? { perk: m.perk } : {}), ...(addr ? { addr } : {}) };
    }
    /** 신청 묶음(테마)마다 하나, 테마 없는 가게는 '행사 지역 동참' 하나 */
    function of(pledges: readonly Pledge[], cd: string | undefined, shop: (id: string) => ShopInfo): SpotEvent[] {
      const list: SpotEvent[] = [];
      const lit = litOf(pledges, approvals, cd);
      for (const g of themeGroups(pledges, lit)) {
        const shops = g.shops.filter((x) => lit.has(x)).map((x) => ({ ...shop(x), until: lit.get(x)! }));
        // 대표 가게를 맨 앞에
        shops.sort((a, b) => Number(b.id === g.lead) - Number(a.id === g.lead));
        const lead = shops.find((x) => x.id === g.lead)?.name;
        if (shops.length) list.push({ key: g.key, tag: "이벤트", title: g.theme, until: g.until, ...(g.perk ? { perk: g.perk } : {}), period: periodLabel(g.to, today, g.from), ...(lead ? { lead } : {}), shops });
      }
      // 승인 대기 — 대표 포함 4곳이 모여 성립했지만 서울시가 아직 승인하지 않은 묶음 (관제만)
      if (pending) {
        const formed = resolve([...pledges]);
        for (const g of themeGroups(pledges, lit)) {
          if (g.lit > 0 || !g.shops.every((x) => formed.has(x))) continue;
          if (decisionOf(approvalKey(cd ?? SAMCHEONG_CD ?? "", g), approvals) === "no") continue;
          const shops = g.shops.map((x) => ({ ...shop(x), until: g.until }));
          shops.sort((a, b) => Number(b.id === g.lead) - Number(a.id === g.lead));
          const lead = shops.find((x) => x.id === g.lead)?.name;
          list.push({ key: g.key, tag: "승인 대기", title: g.theme, until: g.until, ...(g.perk ? { perk: g.perk } : {}), period: periodLabel(g.to, today, g.from), ...(lead ? { lead } : {}), pending: true, shops });
        }
      }
      const loose = pledges.filter((p) => lit.has(p.shop) && !groupOf(p)).map((p) => ({ ...shop(p.shop), until: lit.get(p.shop)! }));
      if (loose.length) list.push({ key: "join", tag: "행사 동참", title: "서울시 행사 지역에 함께 늦게 열어요", until: Math.max(...loose.map((x) => x.until)), shops: loose });
      return list;
    }
  }, [key, myRegion, regionPledges, samPledges, approvals, today, info, owner, pending, placed]);
}
