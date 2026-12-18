// 메뉴 지도 — 역할 4개 × 기능 탭. 기능 탭 줄이 여기서 나온다.
// 대문 역할 카드도 넷이다(가게 사장님·일반 사용자·서울시 공무원·팝업을 여는 기업) — 주체 이름(door)과 작은 바로가기 문구(go)만 보여 준다.
// 화면 정의: docs/screens.md §2
import { Building2, Calculator, Flame, Gavel, Handshake, Landmark, Map as MapIcon, MapPin, MapPlus, Megaphone, MoonStar, PartyPopper, Radar, Sparkles, Stamp, Store, TrainFront, TrendingDown, type LucideIcon } from "lucide-react";

/** hidden: 탭 줄에는 없지만 주소로 여는 화면 (예: 골목 추가는 팝업 공고·3D 관제 [＋]에서 들어간다) · under: 그 화면에 있을 때 밑줄을 그을 탭 id */
export type NavTab = { id: string | null; label: string; icon: LucideIcon; path: string; hint: string; hidden?: true; under?: string };
/** door: 대문 카드 제목(주체) · go: 그 아래 작은 글씨 */
export type NavRole = { key: string; label: string; icon: LucideIcon; path: string; door: string; go: string; tabs: NavTab[] };

export const ROLES: NavRole[] = [
  {
    key: "owner",
    label: "사장님",
    icon: Store,
    path: "/owner",
    door: "가게 사장님",
    go: "사장님이 보는 사이트 바로가기",
    tabs: [
      { id: null, label: "약속하기", icon: Handshake, path: "/owner", hint: "이벤트·혜택 적어 대표 신청" },
      { id: "near", label: "근처 행사", icon: PartyPopper, path: "/owner", hint: "늦게 열 이유" },
      { id: "alley", label: "우리 골목", icon: MapIcon, path: "/owner", hint: "누가 약속·동참했나" },
      { id: "why", label: "계산 근거", icon: Calculator, path: "/owner", hint: "시간대별 손익" },
      { id: "shop", label: "내 가게", icon: MapPin, path: "/owner", hint: "가게 위치 정하기" },
    ],
  },
  {
    key: "guest",
    label: "일반 사용자",
    icon: MoonStar,
    path: "/tonight",
    door: "일반 사용자",
    go: "일반 사용자가 보는 사이트 바로가기",
    tabs: [
      { id: null, label: "오늘 밤", icon: MoonStar, path: "/tonight", hint: "켜진 골목 3D" },
      { id: "train", label: "막차", icon: TrainFront, path: "/tonight", hint: "목적지까지" },
      { id: "hot", label: "핫플", icon: Flame, path: "/tonight", hint: "지금 붐비는 곳" },
      { id: "fest", label: "축제", icon: PartyPopper, path: "/tonight", hint: "오늘 행사" },
      { id: "night", label: "야경", icon: Sparkles, path: "/tonight", hint: "밤에 갈 곳" },
    ],
  },
  {
    key: "city",
    label: "서울시",
    icon: Landmark,
    path: "/twin",
    door: "서울시 공무원",
    go: "공무원이 보는 사이트 바로가기",
    tabs: [
      { id: null, label: "3D 관제", icon: Radar, path: "/twin", hint: "디지털 트윈" },
      { id: null, label: "상권 분석", icon: TrendingDown, path: "/seoul", hint: "유동인구 대비 매출이 적은 상권" },
      { id: "approve", label: "신청 승인", icon: Stamp, path: "/seoul", hint: "사장님 연장영업 신청 승인" },
      { id: "popup", label: "팝업 공고", icon: Megaphone, path: "/seoul", hint: "공고 현황 · 진행 상세" },
      // 팝업 공고 현황의 [공고 추가하기]로 여는 페이지 (2026-12-19)
      { id: "post", label: "공고 추가", icon: MapPlus, path: "/seoul", hint: "켜진 상권 고르기 · 빈 점포 · 기간", hidden: true, under: "popup" },
      { id: "add", label: "골목 추가", icon: MapIcon, path: "/twin", hint: "원하는 지역 3D 만들기 · 팝업 공고 내기", hidden: true },
    ],
  },
  {
    key: "biz",
    label: "기업",
    icon: Building2,
    path: "/biz",
    door: "팝업을 여는 기업",
    go: "기업이 보는 사이트 바로가기",
    tabs: [
      { id: null, label: "열린 공고", icon: Megaphone, path: "/biz", hint: "빈 점포 기간 공고 · 미리 신청" },
      { id: "mine", label: "내 입찰", icon: Gavel, path: "/biz", hint: "낙찰권인지 보기" },
    ],
  },
];

/** 탭 줄에 보이는 탭 */
export const shown = (r: NavRole) => r.tabs.filter((t) => !t.hidden);

/** 예전 탭 주소 → 지금 탭 (주소가 바뀐 탭만) */
const MOVED: Record<string, Record<string, string>> = { "/tonight": { late: "hot" } };

/** 이 화면의 유효한 기능 탭 id (기본 탭·모르는 값은 null) */
export function tabOf(path: string, tab: string | null): string | null {
  const t = (tab && MOVED[path]?.[tab]) || tab;
  return roleOf(path)?.tabs.some((x) => x.path === path && x.id === t) ? t : null;
}

/** 탭 줄에서 밑줄을 그을 탭 id — 숨은 탭은 under가 가리키는 탭 */
export const underOf = (path: string, cur: string | null) => roleOf(path)?.tabs.find((t) => t.path === path && t.id === cur)?.under ?? cur;

export const roleOf = (path: string) => ROLES.find((r) => r.tabs.some((t) => t.path === path));
