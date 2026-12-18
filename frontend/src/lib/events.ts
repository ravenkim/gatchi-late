// 오늘 축제·문화행사 — /api/events 응답 형식과 날짜 도우미 (서버 server/events.ts와 클라이언트 useCity.ts가 같이 쓴다)
// 원천: 서울 열린데이터광장 「서울시 문화행사 정보」(OA-15486) culturalEventInfo

export type CityEvent = {
  /** culture.seoul.go.kr cultcode (없으면 시작일·제목에서 만든 값) */
  id: string;
  title: string;
  /** CODENAME — 예: "축제-문화/예술", "전시/미술", "클래식" */
  cat: string;
  /** 자치구 */
  gu: string;
  place: string;
  /** YYYY-MM-DD */
  start: string;
  /** YYYY-MM-DD */
  end: string;
  lat?: number;
  lon?: number;
  free: boolean;
  /** 이용 요금 문구 (USE_FEE) */
  fee?: string;
  /** 공연·운영 시간 문구 (PRO_TIME) */
  time?: string;
  /** 상세 페이지 (문화포털, 없으면 주최 측 링크) — http(s)만 */
  url?: string;
  /** 대표 이미지 — http(s)만 */
  img?: string;
  /** cat이 "축제"로 시작 */
  festival: boolean;
};

export type EventsResponse = {
  /** 조회한 날 YYYY-MM-DD (KST) */
  date: string;
  source: "live" | "snapshot";
  /** 받은 시각 "YYYY-MM-DD HH:mm" (KST) */
  at: string;
  /** 그날 진행 중인 행사 — 축제 먼저, 그다음 자치구 순. 최대 300 */
  events: CityEvent[];
  /** 앞으로 7일 안에 시작하는 행사(그날은 아직 안 함) — 시작일 순. 최대 100 */
  soon?: CityEvent[];
};

const KST = 9 * 3600000;
/** ms → KST "YYYY-MM-DD" */
export const kstDate = (ms: number) => new Date(ms + KST).toISOString().slice(0, 10);
/** ms → KST "YYYY-MM-DD HH:mm" */
export const kstTime = (ms: number) => new Date(ms + KST).toISOString().slice(0, 16).replace("T", " ");
/** "YYYY-MM-DD"가 실제 있는 날짜인지 */
export const isDate = (s: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const t = Date.parse(`${s}T00:00:00Z`);
  return Number.isFinite(t) && new Date(t).toISOString().slice(0, 10) === s;
};
/** 두 날짜 사이 일수 (b - a) */
export const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);
