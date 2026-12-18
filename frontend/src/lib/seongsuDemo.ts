// 예시 신청 — 대표 사장님들이 테마로 근처 가게를 묶어 신청했고, 서울시가 승인해 오늘 밤 켜진 상태 (시연용 예시, 2026-12-18 밤)
// 성수 3묶음(경수초등학교 상권 묶음은 2026-12-18 밤 요청 "경수 초등학교 이벤트는 지워줘"로 뺐고, 2026-12-19 연무장길 수제맥주 골목을 더함) · 삼청동 1묶음(요청 "삼청동에도 더미데이터 나오게, 관제에서 동일하게 사용자랑" · "성수 3묶음 삼청동 1묶음").
// 요청: "성수 지역 더미데이터 만들어줘 그럼 신청하기 구조에 맞게" · "사장님 3팀이 신청한 데이터 · 활성화된 3팀 · 12 가게"
//       · 하이볼 골목에만 기업 팝업 2 · 동네 마켓 1을 더해 7곳(2026-12-19) — 성수 15곳
//       · "같은 이벤트 구역끼리 묶어서 시각화"
// 신청 구조 그대로다: 묶음마다 대표 포함 4곳(MIN_TEAMS) · 대표 가게에서 260m(MATE_RADIUS_M) 안 · 테마(필수) · 가게마다 종류·파는 것·혜택(선택).
// 약속(Pledge)도 사장님 신청 화면이 만드는 꼴과 같다 — 가게마다 { shop, tiers: [{ until, minShops: 4 }], group: { lead, theme } }.
// 실제 가게·브랜드가 아니다. 이름은 지어냈고, 좌표는 성수카페거리 3D(핫플 POI068) · 삼청로 3D 안 골목에 둔 예시다. 화면에는 "예시"로 밝힌다.
// 주소는 적지 않는다 — 지어낸 가게라 네이버 지도 검색 버튼이 실제 다른 가게로 데려가면 안 된다.
// 쓰는 곳: lib/lit.ts(처음부터 승인된 예시) · lib/spotEvents.ts(손님 핫플 보기 · 관제 오늘 밤 여는 가게) · twin/pois.ts(3D 구역·불빛 기둥)
//         · screens/SeoulApprove.tsx(신청 승인) · screens/SeoulPopup.tsx(활성화된 상권) · screens/Seoul.tsx(산점도 불빛 점) · screens/tonight/Flow.tsx(핫플 라벨)
import { kstDate } from "./events";
import { MIN_TEAMS, type Group, type Pledge } from "./match";
import type { ShopType } from "./mates";
import { meters } from "./nearby";
import { MATE_RADIUS_M } from "./theme";

/** 팝업 자리를 받은 쪽 — 기업(시장가 입찰) · 동네 마켓(가게 없이 판매대를 여는 주민, 추첨). lib/popup.ts 배정 순서의 ②·③ */
export type Seat = "brand" | "local";
export const SEAT_LABEL: Record<Seat, string> = { brand: "기업 팝업", local: "동네 마켓" };
/** 3D 관제에서 '팝업' 딱지 옆에 하나 더 붙이는 딱지 (2026-12-19 요청 "기업은 기업이라고 라벨 하나 더 · 소상공인 마켓도 별도 (주민 마켓) 라벨") */
export const SEAT_BADGE: Record<Seat, string> = { brand: "기업", local: "주민 마켓" };
export type DemoShop = { id: string; name: string; type: ShopType; kind: string; perk?: string; lat: number; lon: number; /** 팝업이 기업·동네 마켓 자리일 때 — 화면 딱지가 '팝업' 대신 이 이름 */ seat?: Seat };
/** 신청 한 묶음 — shops[0]이 대표 가게 · area: 이 묶음이 보이는 관제 3D(성수카페거리 POI068 · 삼청로 "samcheong") */
export type DemoGroup = { cd: string; area: string; group: Group; until: number; shops: DemoShop[]; /** 신청만 된 묶음 — 성립했지만 서울시 승인 전이라 켜지지 않는다(관제에 회색 원, 손님 화면에는 안 보임) */ pending?: true };

/** 예시 묶음이 모두 들어 있는 3D 지역 (핫플 성수카페거리) */
export const DEMO_AREA = "POI068";

const day = (n: number) => kstDate(Date.now() + n * 86_400_000);

export const SEONGSU_GROUPS: DemoGroup[] = [
  {
    // 성수역 상권 — 새벽 1시까지, 일주일
    cd: "3120052",
    area: DEMO_AREA,
    group: { lead: "ss1-1", theme: "하이볼 골목", perk: "하이볼 첫 잔 서비스", to: day(6) },
    until: 25,
    shops: [
      { id: "ss1-1", name: "성수 화덕집", type: "food", kind: "양식", perk: "피자 한 판에 하이볼 한 잔", lat: 37.54395, lon: 127.0561 },
      { id: "ss1-2", name: "이로 숯불닭구이", type: "food", kind: "한식", perk: "사이드 안주 서비스", lat: 37.5444, lon: 127.0573 },
      { id: "ss1-3", name: "구두골목 호프", type: "bar", kind: "호프·맥주", lat: 37.5449, lon: 127.0558 },
      { id: "ss1-4", name: "심야 레코드 가판", type: "popup", kind: "중고 LP·청음", perk: "청음 10분 무료", lat: 37.54356, lon: 127.05702 },
      // 2026-12-19 요청 "성수 지역 중 데이터 하나만 기업 2개랑 지역 마켓 하나 추가" — 이 묶음에만. 지어낸 브랜드·셀러다
      { id: "ss1-5", name: "별무리 탄산수 시음관", type: "popup", seat: "brand", kind: "음료 시음·체험", perk: "시음 한 잔 무료", lat: 37.5435, lon: 127.0552 },
      { id: "ss1-6", name: "나이트런 러닝화 팝업", type: "popup", seat: "brand", kind: "러닝화 체험·야간 러닝 모임", lat: 37.544, lon: 127.0582 },
      { id: "ss1-7", name: "성동 주민 밤마켓", type: "popup", seat: "local", kind: "수공예·빈티지 판매대", lat: 37.5447, lon: 127.0566 },
    ],
  },
  {
    // 성수동카페거리 상권 — 23시까지, 오늘 하루
    cd: "3110131",
    area: DEMO_AREA,
    group: { lead: "ss2-1", theme: "밤 디저트 골목" },
    until: 23,
    shops: [
      { id: "ss2-1", name: "벽돌창고 커피", type: "food", kind: "카페", perk: "디저트와 함께면 커피 반값", lat: 37.5423, lon: 127.0539 },
      { id: "ss2-2", name: "달밤 디저트", type: "food", kind: "제과·디저트", lat: 37.5427, lon: 127.0531 },
      { id: "ss2-3", name: "연무장 국숫집", type: "food", kind: "한식", perk: "곱빼기 무료", lat: 37.5431, lon: 127.0548 },
      { id: "ss2-4", name: "늦밤 향 공방", type: "popup", kind: "향수 시향·각인", lat: 37.54236, lon: 127.054 },
    ],
  },
  {
    // 성수역 상권 북쪽 연무장길 — 24시까지, 나흘 (2026-12-19 요청 "성수 3묶음 삼청동 1묶음")
    cd: "3120052",
    area: DEMO_AREA,
    group: { lead: "ss3-1", theme: "수제맥주 골목", perk: "두 번째 잔 반값", to: day(3) },
    until: 24,
    shops: [
      { id: "ss3-1", name: "연무장 브루어리", type: "bar", kind: "수제맥주", perk: "샘플러 한 잔 무료", lat: 37.5457, lon: 127.0586 },
      { id: "ss3-2", name: "철길 라멘", type: "food", kind: "일식", perk: "면 추가 무료", lat: 37.5461, lon: 127.0592 },
      { id: "ss3-3", name: "창고 꼬치집", type: "bar", kind: "꼬치·이자카야", lat: 37.5453, lon: 127.0595 },
      { id: "ss3-4", name: "밤 스니커즈 전시", type: "popup", kind: "한정판 전시·판매", lat: 37.5459, lon: 127.0601 },
    ],
  },
];

/** 삼청동 예시 2묶음(켜진 1 · 승인 대기 1) — 상권 코드는 삼청동(SAMCHEONG_CD, 3120005). 실제 약속(방·로컬)과 따로 두고 화면에서 "예시"로 붙인다.
 *  좌표는 삼청로 3D 안 골목(삼청로 127 둘레)이다. 같은 상권의 실제 신청과 겹치지 않게 가게 id는 sc… */
export const SAMCHEONG_DEMO_CD = "3120005";
export const SAMCHEONG_GROUPS: DemoGroup[] = [
  {
    // 삼청로 127 둘레 — 자정까지, 일주일
    cd: SAMCHEONG_DEMO_CD,
    area: "samcheong",
    group: { lead: "sc1-1", theme: "한옥 와인 골목", perk: "글라스 와인 한 잔 서비스", to: day(6) },
    until: 24,
    shops: [
      { id: "sc1-1", name: "삼청 와인 사랑방", type: "bar", kind: "와인바", perk: "치즈 플레이트 반값", lat: 37.58662, lon: 126.98166 },
      { id: "sc1-2", name: "기와 화덕피자", type: "food", kind: "양식", lat: 37.5864, lon: 126.98128 },
      { id: "sc1-3", name: "돌담 하이볼바", type: "bar", kind: "칵테일·하이볼", perk: "두 번째 잔 반값", lat: 37.587, lon: 126.9812 },
      { id: "sc1-4", name: "한지 조명 공방", type: "popup", kind: "한지 조명 만들기", lat: 37.5869, lon: 126.9821 },
    ],
  },
  {
    // 삼청로 100 둘레 — 신청만 된 묶음(승인 대기). 23시까지, 오늘 하루 (2026-12-19 요청 "삼청동에는 신청된 데이터 묶음 하나 추가해서 2묶음, 해당 묶음은 회색으로 원")
    cd: SAMCHEONG_DEMO_CD,
    area: "samcheong",
    group: { lead: "sc2-1", theme: "달빛 찻집 골목" },
    until: 23,
    pending: true,
    shops: [
      { id: "sc2-1", name: "삼청 달빛 다방", type: "food", kind: "찻집", perk: "약과 하나 서비스", lat: 37.58425, lon: 126.98205 },
      { id: "sc2-2", name: "북촌 떡 공방", type: "food", kind: "제과·디저트", lat: 37.5845, lon: 126.9825 },
      { id: "sc2-3", name: "골목 칼국수", type: "food", kind: "한식", perk: "공깃밥 무료", lat: 37.58395, lon: 126.9819 },
      { id: "sc2-4", name: "밤 서화 가판", type: "popup", kind: "부채 그림·캘리그래피", lat: 37.5847, lon: 126.982 },
    ],
  },
];

/** 예시 묶음 전부 — 성수 + 삼청동 */
export const DEMO_GROUPS: DemoGroup[] = [...SEONGSU_GROUPS, ...SAMCHEONG_GROUPS];

// 신청 조건을 어기는 예시가 들어가지 않게 — 묶음마다 4곳 이상, 대표에서 260m 안. 개발 중에만 알린다
if (import.meta.env?.DEV)
  for (const g of DEMO_GROUPS) {
    if (g.shops.length < MIN_TEAMS) console.error(`예시 ${g.group.theme}: ${MIN_TEAMS}곳보다 적음`);
    const lead = g.shops[0];
    for (const s of g.shops) if (meters(lead, s) > MATE_RADIUS_M) console.error(`예시 ${s.name}: 대표 가게에서 ${MATE_RADIUS_M}m 밖`);
  }

/** 예시 묶음이 있는 상권 코드 */
export const DEMO_CDS: ReadonlySet<string> = new Set(DEMO_GROUPS.map((g) => g.cd));
export const demoShopById: ReadonlyMap<string, DemoShop> = new Map(DEMO_GROUPS.flatMap((g) => g.shops.map((s) => [s.id, s] as const)));
/** 가게 → 그 가게가 속한 묶음 */
export const demoGroupOf: ReadonlyMap<string, DemoGroup> = new Map(DEMO_GROUPS.flatMap((g) => g.shops.map((s) => [s.id, g] as const)));

const PLEDGES = new Map<string, Pledge[]>();
for (const g of DEMO_GROUPS) {
  const list = PLEDGES.get(g.cd) ?? [];
  list.push(...g.shops.map((s) => ({ shop: s.id, tiers: [{ until: g.until, minShops: MIN_TEAMS }], group: g.group })));
  PLEDGES.set(g.cd, list);
}
/** 그 상권의 예시 약속 — 사장님 신청 화면이 만드는 꼴 그대로. 없으면 빈 배열 */
export const demoPledges = (cd: string): Pledge[] => PLEDGES.get(cd) ?? [];
