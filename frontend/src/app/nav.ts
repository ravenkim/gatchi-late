// 메뉴 지도 — 역할 3개 × 기능 탭. 위 메뉴·모바일 아래 탭·기능 탭 줄·대문 칩이 모두 여기서 나온다.
// 화면 정의: docs/screens.md §2
import { Calculator, Flame, Handshake, Landmark, Map as MapIcon, MapPin, MapPlus, MoonStar, PartyPopper, Radar, Sparkles, Store, TrainFront, TrendingDown, type LucideIcon } from "lucide-react";

export type NavTab = { id: string | null; label: string; icon: LucideIcon; path: string; hint: string };
export type NavRole = { key: string; label: string; icon: LucideIcon; path: string; line: string; tabs: NavTab[] };

export const ROLES: NavRole[] = [
  {
    key: "owner",
    label: "사장님",
    icon: Store,
    path: "/owner",
    line: "오늘 늦게 열면 얼마 남나 보고 약속·동참",
    tabs: [
      { id: null, label: "약속하기", icon: Handshake, path: "/owner", hint: "예상 순이익 보고 약속" },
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
    line: "오늘 밤 켜진 골목과 갈 곳",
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
    line: "3D로 관제하고 닫히는 골목 찾기",
    tabs: [
      { id: null, label: "3D 관제", icon: Radar, path: "/twin", hint: "디지털 트윈" },
      { id: null, label: "닫히는 골목", icon: TrendingDown, path: "/seoul", hint: "서울 480곳 분석" },
      { id: "popup", label: "팝업 자리", icon: Store, path: "/seoul", hint: "켜진 밤의 빈 점포" },
      { id: "add", label: "골목 추가", icon: MapPlus, path: "/twin", hint: "원하는 지역 3D 만들기" },
    ],
  },
];

/** 예전 탭 주소 → 지금 탭 (주소가 바뀐 탭만) */
const MOVED: Record<string, Record<string, string>> = { "/tonight": { late: "hot" } };

/** 이 화면의 유효한 기능 탭 id (기본 탭·모르는 값은 null) */
export function tabOf(path: string, tab: string | null): string | null {
  const t = (tab && MOVED[path]?.[tab]) || tab;
  return roleOf(path)?.tabs.some((x) => x.path === path && x.id === t) ? t : null;
}

export const roleOf = (path: string) => ROLES.find((r) => r.tabs.some((t) => t.path === path));
