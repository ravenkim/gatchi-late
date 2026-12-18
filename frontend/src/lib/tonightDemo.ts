// 성수역 근처 — 오늘 밤 열기로 한 가게와 팝업 (시연용 예시, 2026-12-18)
// 실제 가게·브랜드가 아니다. 이름도 지어낸 것이다. 화면에는 "예시"라고 밝힌다.
// 왜: 삼청동 말고도 '사장님들이 연 상권'이 추천 맨 위에 핫플로 뜨는 모습을 보여 주려고. 좌표는 성수카페거리 3D(핫플 POI068) 안에 둔다.
// 쓰는 곳: 일반 사용자 지역 추천(screens/tonight/Flow.tsx AreaRecs) · 지역 3D 표지판(twin/pois.ts) · 관제 닫히는 골목 그래프(screens/Seoul.tsx)
import { MIN_TEAMS } from "./match";
import { meters, type LatLon, type Near } from "./nearby";

export type OpenTonight = {
  id: string;
  kind: "shop" | "popup";
  name: string;
  /** 가게: 업종 / 팝업: 무엇을 하는지 */
  what: string;
  /** 오늘 몇 시까지 (25 = 새벽 1시) */
  until: number;
  /** 저녁 외식 상권 코드 (demo.seoul.rows) */
  cd: string;
  /** 팝업: 어디에 서는지 */
  host?: string;
  lat: number;
  lon: number;
};

/** 성수역 · 성수동카페거리 상권 코드 (상권분석서비스) */
const SEONGSU_ST = "3120052";
const SEONGSU_CAFE = "3110131";

export const OPEN_TONIGHT: OpenTonight[] = [
  // 성수역 상권 — 5곳이 24시까지 약속해 성립
  { id: "ss-1", kind: "shop", name: "성수 화덕집", what: "양식", until: 24, cd: SEONGSU_ST, lat: 37.54395, lon: 127.0561 },
  { id: "ss-2", kind: "shop", name: "이로 숯불닭구이", what: "한식", until: 25, cd: SEONGSU_ST, lat: 37.5444, lon: 127.0573 },
  { id: "ss-3", kind: "shop", name: "구두골목 호프", what: "호프·맥주", until: 24, cd: SEONGSU_ST, lat: 37.5449, lon: 127.0558 },
  { id: "ss-4", kind: "shop", name: "이층 와인상점", what: "주점", until: 25, cd: SEONGSU_ST, lat: 37.5435, lon: 127.0569 },
  { id: "ss-5", kind: "shop", name: "성수 밤우동", what: "일식", until: 24, cd: SEONGSU_ST, lat: 37.5452, lon: 127.0576 },
  // 성수동카페거리 상권 — 4곳이 23시까지 약속해 성립
  { id: "sc-1", kind: "shop", name: "연무장 국숫집", what: "한식", until: 23, cd: SEONGSU_CAFE, lat: 37.5431, lon: 127.0548 },
  { id: "sc-2", kind: "shop", name: "벽돌창고 커피", what: "카페", until: 23, cd: SEONGSU_CAFE, lat: 37.5423, lon: 127.0539 },
  { id: "sc-3", kind: "shop", name: "달밤 디저트", what: "제과·디저트", until: 23, cd: SEONGSU_CAFE, lat: 37.5427, lon: 127.0531 },
  { id: "sc-4", kind: "shop", name: "골목 타코", what: "양식", until: 24, cd: SEONGSU_CAFE, lat: 37.5419, lon: 127.0545 },
  // 오늘 밤 팝업 — 늦게 여는 가게 앞 자리 · 빈 점포
  { id: "sp-1", kind: "popup", name: "반딧불 조명 팝업", what: "무드등 만들기", until: 24, cd: SEONGSU_ST, host: "성수 화덕집 앞", lat: 37.54402, lon: 127.05622 },
  { id: "sp-2", kind: "popup", name: "늦밤 향 공방", what: "향수 시향·각인", until: 23, cd: SEONGSU_CAFE, host: "벽돌창고 커피 앞", lat: 37.54236, lon: 127.054 },
  { id: "sp-3", kind: "popup", name: "성수 밤장 플리마켓", what: "동네 셀러 12팀", until: 23, cd: SEONGSU_CAFE, host: "연무장길 빈 점포", lat: 37.5429, lon: 127.0556 },
  { id: "sp-4", kind: "popup", name: "심야 레코드 가판", what: "중고 LP·청음", until: 25, cd: SEONGSU_ST, host: "이층 와인상점 앞", lat: 37.54356, lon: 127.05702 },
];

/** 그 상권 대표 사장님이 신청 때 적은 테마·혜택 (예시, lib/theme.ts) */
export const DEMO_THEMES: ReadonlyMap<string, string> = new Map([
  [SEONGSU_ST, "하이볼 첫 잔 서비스"],
  [SEONGSU_CAFE, "밤 디저트 골목"],
]);
/** 예시 상권이 들어 있는 3D 관제 지역 (핫플 성수카페거리) */
export const DEMO_AREA = "POI068";
/** 그 상권 예시 가게들이 여는 가장 늦은 시각 */
export const demoUntil = (cd: string) => Math.max(0, ...OPEN_TONIGHT.filter((o) => o.kind === "shop" && o.cd === cd).map((o) => o.until));

/** 예시 가게가 성립 기준(나 포함 4곳) 넘게 모인 상권 — '오늘 사장님들이 연 곳' */
export const DEMO_LIT: ReadonlySet<string> = new Set(
  [...new Set(OPEN_TONIGHT.map((o) => o.cd))].filter((cd) => OPEN_TONIGHT.filter((o) => o.kind === "shop" && o.cd === cd).length >= MIN_TEAMS),
);

/** 그 상권에서 오늘 밤 같이 열기로 한 예시 가게 수 — 관제 '닫히는 골목' 그래프의 불빛 점(screens/Seoul.tsx) */
export const DEMO_LIT_SHOPS: ReadonlyMap<string, number> = new Map([...DEMO_LIT].map((cd) => [cd, OPEN_TONIGHT.filter((o) => o.kind === "shop" && o.cd === cd).length]));

/** 가까운 순 — 반경 안의 오늘 밤 여는 가게·팝업 */
export const openTonightNear = (center: LatLon, radius: number): Near<OpenTonight>[] =>
  OPEN_TONIGHT.map((o) => ({ item: o, m: meters(center, o) }))
    .filter((x) => x.m <= radius)
    .sort((a, b) => a.m - b.m);

/** 24 → "24시", 25 → "새벽 1시" */
export const untilLabel = (h: number) => (h > 24 ? `새벽 ${h - 24}시` : `${h}시`);
