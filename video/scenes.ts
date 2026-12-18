// 데모 영상(Remotion) 장면 계획 — 장면 순서 · 초 · 자막 · 움직임을 적어 둔 순수 데이터다. 영상을 만들 때 Remotion 컴포지션이 읽는다.
// 순서는 발표·시연과 같다: 상인 → (서울시 승인으로 켜짐) → 시민 → 서울시 → 기업.
// 화면 캡처는 앱의 전체 화면 흐름(#/flows)과 같은 `frontend/public/shots/<img>.jpg`다(자르지 않은 전체 화면, 크기는 `frontend/src/screens/flows/shots.json`).
// 숫자(62% · 9% · 153곳 · 721억 · 49억 · 1,206명)는 대문의 문제·경제 효과와 같은 값이다(`docs/demo-script.md`).
//   영상을 만들 때는 `frontend/src/lib/model.ts`의 `economy`에서 읽어 화면과 어긋나지 않게 한다.
// 장면을 한눈에 보던 계획판(5180)은 2026-12-19에 뺐다 — 화면 흐름은 앱의 #/flows에서 본다.

export const FPS = 30;
export const WIDTH = 1920;
export const HEIGHT = 1080;
export const SITE = "https://gatchi-late.vercel.app/";

export type ActKey = "intro" | "owner" | "lit" | "guest" | "city" | "biz" | "outro";

export type Act = { key: ActKey; name: string; color: string; note: string };

export const ACTS: Act[] = [
  { key: "intro", name: "여는 말", color: "#9ca3af", note: "이름 · 문제 · 해결을 글자와 숫자로" },
  { key: "owner", name: "가게 사장님", color: "#fb7185", note: "동 고르기 → 우리 동네 한 장 → 이벤트 대표 신청" },
  { key: "lit", name: "켜지는 순간 · 서울시 승인", color: "#f2b33d", note: "4곳이 모이고 [승인]을 누르면 골목이 켜짐" },
  { key: "guest", name: "일반 사용자", color: "#38bdf8", note: "집 → 지역 → 추천 → 상권 지도 → 막차 (폰 화면)" },
  { key: "city", name: "서울시 공무원", color: "#34d399", note: "3D 관제 → 상권 분석 → 팝업 공고" },
  { key: "biz", name: "팝업을 여는 기업", color: "#a78bfa", note: "열린 공고 → 미리 신청 → 내 입찰" },
  { key: "outro", name: "맺는 말", color: "#9ca3af", note: "경제 효과 숫자 · 주소" },
];

export type Scene = {
  id: string;
  act: ActKey;
  title: string;
  /** 초 */
  sec: number;
  /** 화면 아래 자막 (내레이션 없이 자막만 쓴다) */
  caption: string;
  /** Remotion에서 줄 움직임 */
  motion: string;
  /** 화면 캡처 — `/shots/<img>.jpg` */
  img?: string;
  device?: "pc" | "phone";
  /** 캡처가 없는 글자 장면의 큰 글씨 */
  big?: string;
  /** 글자 장면에 같이 띄울 반디 — `/mascot/<mascot>.webp` */
  mascot?: string;
  /** 앞 장면에서 이 장면으로 넘어오는 동작 (화면에서 누르는 것) */
  via?: string;
  /** 실서버에서 이 화면의 주소 (해시) */
  route?: string;
};

export const SCENES: Scene[] = [
  // 여는 말 — 15초
  {
    id: "S01", act: "intro", title: "이름", sec: 4, big: "같이 늦게", mascot: "bandi-wave",
    caption: "혼자 열면 손해, 같이 열면 골목이 켜집니다",
    motion: "검은 화면에서 반디가 떠오르고 서비스 이름이 한 글자씩 나타남 (spring)",
  },
  {
    id: "S02", act: "intro", title: "문제", sec: 6, big: "사람 62% · 매출 9%",
    caption: "삼청동은 밤 9시가 지나도 사람은 62%가 남는데, 매출은 9%만 남습니다",
    motion: "막대 둘이 나란히 자라며 숫자가 올라감 (interpolate). 62%에서 멈춘 뒤 9%가 뒤따라 멈춤",
  },
  {
    id: "S03", act: "intro", title: "해결", sec: 5, big: "4곳이 모이면, 골목이 켜집니다",
    caption: "상인이 켜고 → 시민이 모이고 → 서울시가 고르고 → 기업이 들어옵니다",
    motion: "꺼진 점 넷이 차례로 켜지고, 네 주체 이름이 화살표로 이어짐",
  },

  // 가게 사장님 — 21초
  {
    id: "S04", act: "owner", title: "가게가 있는 동 고르기", sec: 4, img: "o-1-area", device: "pc",
    via: "대문에서 [가게 사장님] 누르기", route: "#/owner",
    caption: "사장님은 가게가 있는 동만 고릅니다",
    motion: "브라우저 틀이 아래에서 올라옴 → 커서가 [삼청동]으로 가서 누름",
  },
  {
    id: "S05", act: "owner", title: "우리 동네 한 장", sec: 7, img: "o-2-hub", device: "pc",
    via: "[삼청동] 누르기", route: "#/owner",
    caption: "삼청동은 야간 영업을 추천합니다 · 24시까지",
    motion: "긴 화면을 위에서 아래로 천천히 내림. '추천합니다' 줄에서 1초 멈춤",
  },
  {
    id: "S06", act: "owner", title: "이벤트 대표 신청", sec: 6, img: "o-3-apply", device: "pc",
    via: "[주변 사장님들과 신청하기] 누르기", route: "#/owner",
    caption: "이벤트 이름 · 가게 · 기간을 적어 주변 사장님들과 함께 신청합니다",
    motion: "맨 위 '평소 하루 매출보다 약 N% 더'로 당겨 보였다가 양식 전체로 물러남",
  },
  {
    id: "S07", act: "owner", title: "가게 추가", sec: 4, img: "o-4-addshop", device: "pc",
    via: "[가게 추가] 누르기", route: "#/owner",
    caption: "대표 포함 4곳이 모이면 서울시로 올라갑니다",
    motion: "모달이 떠오름. 화면 옆에 1/4 → 4/4 세는 숫자를 겹쳐 보임",
  },

  // 켜지는 순간 — 10초
  {
    id: "S08", act: "lit", title: "신청 승인", sec: 5, img: "c-2-approve", device: "pc",
    via: "4곳이 모여 승인 대기로 올라옴", route: "#/seoul?tab=approve",
    caption: "서울시가 [승인]을 누르면",
    motion: "[승인] 버튼으로 당겨 보임 → 눌림 → 화면이 어두워짐",
  },
  {
    id: "S09", act: "lit", title: "3D 관제 · 삼청로가 켜짐", sec: 5, img: "c-3-twin-lit", device: "pc",
    via: "[승인] 누르기", route: "#/twin?area=samcheong",
    caption: "골목에 불이 켜집니다",
    motion: "어둠에서 3D 화면이 밝아지고 불빛이 번짐. 천천히 당겨 보임 — 영상에서 가장 힘을 주는 장면",
  },

  // 일반 사용자 — 21초 (폰)
  {
    id: "S10", act: "guest", title: "집 묻기", sec: 3, img: "g-1-home", device: "phone",
    via: "대문에서 [일반 사용자] 누르기", route: "#/tonight",
    caption: "손님은 집을 한 번만 알려 줍니다",
    motion: "폰 틀이 오른쪽에서 들어옴. 왼쪽 절반에는 자막을 크게",
  },
  {
    id: "S11", act: "guest", title: "오늘 밤 어디로", sec: 3, img: "g-2-where", device: "phone",
    via: "[홍대입구] 고르기", route: "#/tonight",
    caption: "오늘 밤 어디로 갈지 고릅니다",
    motion: "폰 안 화면만 옆으로 밀려 바뀜",
  },
  {
    id: "S12", act: "guest", title: "여는 상권", sec: 4, img: "g-3-browse", device: "phone",
    via: "[핫플 둘러보기] 누르기", route: "#/tonight",
    caption: "오늘 늦게까지 여는 상권이 먼저 보입니다",
    motion: "폰 안에서 조금 내림. [성수카페거리] 줄이 눌림",
  },
  {
    id: "S13", act: "guest", title: "지역 추천", sec: 4, img: "g-4-recs", device: "phone",
    via: "[성수카페거리] 누르기", route: "#/tonight?area=POI068",
    caption: "근처에서 늦게 여는 상권을 추천받습니다",
    motion: "폰 안에서 내림. 상권 [성수역]이 눌림",
  },
  {
    id: "S14", act: "guest", title: "상권 지도 · 막차", sec: 7, img: "g-5-spot", device: "phone",
    via: "상권 [성수역] 누르기", route: "#/tonight",
    caption: "집 가는 막차 · 출발 권장 · 마지막 주문까지 알려 줍니다",
    motion: "폰 안에서 긴 화면을 내림. 막차 카드의 세 시각을 폰 옆에 크게 뽑아 보임",
  },

  // 서울시 공무원 — 17초
  {
    id: "S15", act: "city", title: "3D 관제 · 성수카페거리", sec: 5, img: "c-1-twin", device: "pc",
    via: "대문에서 [서울시 공무원] 누르기", route: "#/twin",
    caption: "서울시는 켜진 상권을 3D 관제로 봅니다",
    motion: "왼쪽에서 오른쪽으로 천천히 훑음. '지금 켜진 상권' 카드에 테두리 강조",
  },
  {
    id: "S16", act: "city", title: "상권 분석", sec: 4, img: "c-1b-analysis", device: "pc",
    via: "[상권 분석] 탭 누르기", route: "#/seoul",
    caption: "사람에 비해 밤 매출이 적은 상권을 찾습니다",
    motion: "위에서 아래로 내림",
  },
  {
    id: "S17", act: "city", title: "팝업 공고 현황", sec: 3, img: "c-4-popup", device: "pc",
    via: "[팝업 공고] 탭 누르기", route: "#/seoul?tab=popup",
    caption: "켜진 상권의 빈 점포를 공고로 관리합니다",
    motion: "가만히 보여 주다 [공고 추가하기]가 눌림",
  },
  {
    id: "S18", act: "city", title: "공고 추가", sec: 5, img: "c-5-post", device: "pc",
    via: "[공고 추가하기] 누르기", route: "#/seoul?tab=post",
    caption: "켜진 상권을 골라 빈 점포에 기업 공모를 냅니다",
    motion: "① 활성화된 상권 보기 → ② 고르기 → ③ 공모 순서로 내려가며 한 칸씩 밝힘",
  },

  // 기업 — 11초
  {
    id: "S19", act: "biz", title: "열린 공고", sec: 3, img: "b-1-notices", device: "pc",
    via: "대문에서 [팝업을 여는 기업] 누르기", route: "#/biz",
    caption: "기업은 열린 공고를 봅니다",
    motion: "가만히 보여 주다 공고 한 줄이 눌림",
  },
  {
    id: "S20", act: "biz", title: "공고 상세 · 미리 신청", sec: 5, img: "b-2-detail", device: "pc",
    via: "공고 누르기", route: "#/biz",
    caption: "위치와 부스 정보를 보고, 입찰가를 적어 미리 신청합니다",
    motion: "위에서 아래로 내림 → [미리 신청하기]에서 멈춰 눌림",
  },
  {
    id: "S21", act: "biz", title: "내 입찰", sec: 3, img: "b-3-mine", device: "pc",
    via: "[미리 신청하기] 뒤 [내 입찰] 탭", route: "#/biz?tab=mine",
    caption: "낙찰권인지 바로 확인합니다",
    motion: "가만히 보여 줌",
  },

  // 맺는 말 — 10초
  {
    id: "S22", act: "outro", title: "경제 효과", sec: 5, big: "새 밤 매출 721억 원",
    caption: "서울 153곳 상권 · 부가세 49억 원 · 일자리 1,206명 (옮겨 온 소비를 뺀 값)",
    motion: "숫자 셋이 차례로 올라감",
  },
  {
    id: "S23", act: "outro", title: "주소", sec: 5, big: "오늘 밤, 같이 늦게.", mascot: "bandi-cheer",
    caption: "gatchi-late.vercel.app",
    motion: "불빛 점들이 모여 이름이 됨. 주소와 QR을 2초 멈춰 보임",
  },
];

/** 영상에는 넣지 않고 찍어만 둔 화면 — 길이가 남으면 `after` 장면 뒤에 끼운다 */
export type Spare = { id: string; after: string; title: string; img: string; device: "pc" | "phone"; via: string; note: string };

export const SPARES: Spare[] = [
  { id: "X1", after: "S04", title: "추천하지 않는 동", img: "o-2b-hub-no", device: "pc", via: "[성수2가1동] 누르기", note: "기준을 낮추지 않았다는 것을 보여 줄 때" },
  { id: "X2", after: "S05", title: "우리 동네 이벤트 참여하기", img: "o-3b-join", device: "pc", via: "이벤트 줄의 [참여하기] 누르기", note: "대표가 아닌 사장님의 길" },
  { id: "X3", after: "S12", title: "오늘 저녁 행사", img: "g-3b-events", device: "phone", via: "[오늘 저녁 행사] 누르기", note: "행사에서 근처 상권으로 이어지는 길" },
  { id: "X4", after: "S12", title: "야경 보기 좋은 곳", img: "g-3c-night", device: "phone", via: "[야경 보기 좋은 곳] 누르기", note: "야경에서 근처 상권으로 이어지는 길" },
  { id: "X5", after: "S12", title: "행사장 지도", img: "g-4b-venue", device: "phone", via: "행사 펼쳐 [지도에서 행사장 보기]", note: "행사장과 근처 상권을 한 화면에" },
  { id: "X6", after: "S18", title: "공고 진행 상세", img: "c-6-detail", device: "pc", via: "공고를 낸 뒤 현황에서 그 줄 누르기", note: "기업이 보는 공고 + 진행 카드" },
];

export type Timed = Scene & { index: number; from: number; frames: number; start: number; end: number };

/** 장면마다 시작 프레임과 길이를 붙인다 — Remotion `<Series.Sequence durationInFrames>`에 그대로 쓴다 */
export function timeline(scenes: Scene[] = SCENES): Timed[] {
  let at = 0;
  return scenes.map((s, index) => {
    const start = at;
    at += s.sec;
    return { ...s, index, start, end: at, from: start * FPS, frames: s.sec * FPS };
  });
}

export const TOTAL_SEC = SCENES.reduce((a, s) => a + s.sec, 0);
export const TOTAL_FRAMES = TOTAL_SEC * FPS;

/** 0:07 꼴 */
export const clock = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;
