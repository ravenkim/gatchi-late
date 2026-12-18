// 데모 영상(Remotion) 장면 계획 — 7분. 순수 데이터다. 영상은 아직 만들지 않았다(2026-12-19 요청 "아직 영상 만들지는 마").
// 방식: 앱의 전체 화면 흐름(#/flows) 지도 위를 카메라 한 대가 흐름 순서대로 따라간다(2026-12-19 요청).
//   지도 = `frontend/src/screens/flows/graph.ts`의 `build()`가 주는 카드 자리(x · y · w · h). 장면은 화면 번호(O3 · G5 …)만 가리키고,
//   카메라 자리는 영상을 만들 때 그 카드 네모에서 계산한다. 화면 목록 · 누르는 동작 · 주소는 `frontend/src/screens/flows/data.ts`가 원본이다.
// 순서는 대문의 흐름 그대로다: 사장님 → (서울시 승인으로 켜짐) → 일반 사용자 → 서울시 → 기업.
// 자막: 장면마다 `sub`의 한글 자막을 한 줄씩 차례로 화면 아래에 띄운다. 이어 읽으면 그대로 발표자가 읽는 말이다(`docs/demo-script.md` §1).
// 숫자(62% · 9% · 153곳 · 1,975억 · 721억 · 49억 · 1,206명 · 5.1억 · 18.3억 · 11.9억 · 24%)는 2026-12-19 대문에 적힌 값이다.
//   영상을 만들 때는 `frontend/src/lib/model.ts`의 `economy`와 `lib/budget.ts`에서 읽어 화면과 어긋나지 않게 한다.
// 캡처(`frontend/public/shots/<img>.jpg`)는 화면 문구를 "테마" → "이벤트"로 바꾸기 전에 찍은 것이다. 영상을 만들기 전에 다시 찍는다.

export const FPS = 30;
export const WIDTH = 1920;
export const HEIGHT = 1080;
export const SITE = "https://gatchi-late.vercel.app/";

/** 자막 — 화면 아래 가운데, 한 번에 한 줄 */
export const SUBTITLE = {
  /** 화면 아래에서 자막 줄 가운데까지 (px) */
  bottom: 84,
  /** 글자 크기 (px) · Pretendard 600 */
  size: 44,
  /** 한 줄 최대 글자 수 (띄어쓰기 포함) */
  max: 34,
  /** 자막 뒤 어두운 띠 높이 (px) — 카메라는 카드를 이 띠 위에 맞춘다 */
  band: 168,
  /** 줄이 바뀔 때 겹쳐 사라지고 나타나는 시간 (초) */
  fade: 0.2,
};

export type ActKey = "intro" | "map" | "owner" | "lit" | "guest" | "city" | "biz" | "money" | "outro";

export type Act = { key: ActKey; name: string; note: string };

export const ACTS: Act[] = [
  { key: "intro", name: "여는 말", note: "지도 밖 글자 장면 — 이름 · 문제 · 해결" },
  { key: "map", name: "지도 한눈에", note: "흐름도 전체를 보여 주고 네 역할을 차례로 밝힘" },
  { key: "owner", name: "가게 사장님", note: "동 고르기 → 우리 동네 한 장 → 이벤트 대표 신청 → 가게 추가" },
  { key: "lit", name: "켜지는 순간", note: "굵은 점선을 타고 서울시 승인으로 → 삼청로가 켜짐 → 손님 화면으로" },
  { key: "guest", name: "일반 사용자", note: "집 → 지역 → 추천 → 상권 지도 · 막차 (폰 화면)" },
  { key: "city", name: "서울시 공무원", note: "3D 관제 → 상권 분석 → 팝업 공고 → 공고 추가" },
  { key: "biz", name: "팝업을 여는 기업", note: "점선을 타고 열린 공고로 → 미리 신청 → 내 입찰" },
  { key: "money", name: "사업성", note: "지도 전체로 물러난 뒤 글자 장면 — 경제 효과 · 돈과 단계 · 예산" },
  { key: "outro", name: "맺는 말", note: "이름 · 주소" },
];

/**
 * 카메라가 보는 것
 * - text: 지도 밖 글자 장면 (큰 글씨 `big`)
 * - board: 지도 전체
 * - card: 화면 카드 한 장이 화면에 꽉 차게
 * - scroll: 긴 캡처를 가로에 맞춰 놓고 `scroll` 구간만큼 위에서 아래로 내림
 * - pan: 한 줄로 이어진 카드 여러 장을 `card`에서 `to`까지 일정한 속도로 지나감
 * - cross: 역할을 건너가는 굵은 점선을 `from`에서 `card`까지 따라감
 */
export type Shot = "text" | "board" | "card" | "scroll" | "pan" | "cross";

/**
 * 앞 장면에서 넘어오는 방식 — 지도 위에서는 끊지 않고 한 번의 카메라 움직임으로 잇는다
 * - fade: 0.5초 어두워졌다 밝아짐 (글자 장면과 지도 사이에서만)
 * - dive: 넓은 화면에서 한 카드로 당겨 들어감
 * - glide: 연결선을 따라 옆 카드로 미끄러짐
 * - ride: 조금 물러나 굵은 점선을 따라간 뒤 도착 카드로 당겨 들어감
 * - pull: 카드에서 넓은 화면으로 물러남
 * - stay: 같은 카드에 머문 채 이어감
 */
export type Cut = "fade" | "dive" | "glide" | "ride" | "pull" | "stay";

export type Scene = {
  id: string;
  act: ActKey;
  title: string;
  /** 장면 길이 (초) — 넘어오는 시간 `move`를 포함한다 */
  sec: number;
  shot: Shot;
  cut: Cut;
  /** 넘어오는 데 쓰는 시간 (초). 나머지는 머무는 시간 */
  move: number;
  /** 화면 번호 — data.ts의 id. cross는 도착 화면, pan은 출발 화면 */
  card?: string;
  /** cross의 출발 화면 */
  from?: string;
  /** pan의 마지막 화면 */
  to?: string;
  /** scroll 구간 — 캡처 높이의 어디에서 어디까지 (0 = 맨 위, 1 = 맨 아래). 캡처를 다시 찍으면 다시 맞춘다 */
  scroll?: [number, number];
  /** 카메라가 하는 일 */
  camera: string;
  /** 테두리나 커서로 짚는 곳 */
  point?: string;
  /** 한글 자막 — 한 줄씩 차례로. 이어 읽으면 발표자가 읽는 말 */
  sub: string[];
  /** 글자 장면의 큰 글씨 */
  big?: string;
  /** 글자 장면에 같이 띄울 반디 — `frontend/public/mascot/<mascot>.webp` */
  mascot?: string;
};

export const SCENES: Scene[] = [
  // ── 여는 말 · 40초 (0:00–0:40)
  {
    id: "T01", act: "intro", title: "이름", sec: 8, shot: "text", cut: "fade", move: 0.5,
    big: "같이 늦게", mascot: "bandi-wave",
    camera: "검은 화면에서 반디가 떠오르고 서비스 이름이 한 글자씩 나타남. 카메라는 움직이지 않음",
    sub: ["혼자 열면 손해지만,", "같이 열면 우리 골목이 켜집니다.", "같이 늦게입니다."],
  },
  {
    id: "T02", act: "intro", title: "문제", sec: 18, shot: "text", cut: "fade", move: 0.5,
    big: "사람 62% · 매출 9%",
    camera: "막대 둘이 나란히 자람. 62%에서 멈춘 뒤 9%가 뒤따라 멈춤 → 12초부터 '1,975억 원'으로 글자가 바뀜",
    sub: [
      "몇몇 지역은 밖에 사람들이 남아 있는데도,",
      "가게들이 일찍 문을 닫습니다.",
      "삼청동은 밤 9시가 지나도 사람은 62%가 남는데,",
      "매출은 9%만 남습니다.",
      "이렇게 닫히는 골목이 서울에 153곳,",
      "해마다 놓치는 밤 매출이 1,975억 원입니다.",
    ],
  },
  {
    id: "T03", act: "intro", title: "해결", sec: 14, shot: "text", cut: "fade", move: 0.5,
    big: "함께 신청 → 서울시 승인 → 골목이 켜짐",
    camera: "꺼진 점 넷이 차례로 모임 → 승인 도장 → 넷이 한꺼번에 켜짐. 켜지는 순간 화면이 살짝 밝아짐",
    sub: [
      "그래서 사장님 4곳 이상이",
      "이벤트와 혜택을 정해 함께 신청합니다.",
      "서울시 공무원이 승인하면,",
      "켜진 골목이 손님에게 공개됩니다.",
    ],
  },

  // ── 지도 한눈에 · 15초 (0:40–0:55)
  {
    id: "M01", act: "map", title: "흐름도 전체", sec: 15, shot: "board", cut: "fade", move: 0.5,
    camera: "지도 전체가 화면에 들어오게 맞춤. 역할 틀 넷을 위에서부터 2초씩 차례로 밝히고, 그동안 아주 천천히 당김 (3%)",
    point: "역할 틀 — 가게 사장님 → 일반 사용자 → 서울시 공무원 → 팝업을 여는 기업",
    sub: [
      "사장님들이 이벤트를 신청하고,",
      "일반 사용자가 모이면,",
      "서울시가 선정하여, 기업이 들어옵니다.",
      "이 순서대로 실제 화면을 따라가 보겠습니다.",
    ],
  },

  // ── 가게 사장님 · 80초 (0:55–2:15)
  {
    id: "O01", act: "owner", title: "가게가 있는 동 고르기", sec: 8, shot: "card", card: "O1", cut: "dive", move: 2.5,
    camera: "지도 전체에서 사장님 틀 왼쪽 위 O1으로 당겨 들어감. 도착하면 커서가 [삼청동]을 누름",
    point: "[삼청동]",
    sub: ["사장님은 가게가 있는 동만 고릅니다.", "상호도 주소도 묻지 않습니다."],
  },
  {
    id: "O02", act: "owner", title: "우리 동네 한 장 · 이벤트와 일정", sec: 10, shot: "scroll", card: "O2", scroll: [0, 0.36], cut: "glide", move: 1.5,
    camera: "연결선을 따라 오른쪽 O2로 미끄러지며 가로에 맞게 당김. 맨 위에서 1초 머문 뒤 천천히 내림",
    point: "[주변 사장님들과 신청하기] · 지금 열려 있는 동네 이벤트 · 이 지역 행사 일정",
    sub: ["동을 고르면 그 동네의 한 장이 열립니다.", "지금 열려 있는 이벤트와", "행사 일정이 먼저 보입니다."],
  },
  {
    id: "O03", act: "owner", title: "우리 동네 한 장 · 밤에 열 만한가", sec: 12, shot: "scroll", card: "O2", scroll: [0.36, 0.7], cut: "stay", move: 0,
    camera: "같은 카드에서 계속 내림. '삼청동은 야간 영업을 추천합니다'에서 1.5초 멈추고, '24시까지 여는 것을 추천합니다'에서 다시 1초 멈춤",
    point: "추천합니다 · 62% > 9% · 24시까지",
    sub: ["밤에 열 만한 동네인지부터 알려 줍니다.", "삼청동은 야간 영업을 추천합니다.", "24시까지 여는 것을 추천합니다."],
  },
  {
    id: "O04", act: "owner", title: "우리 동네 한 장 · 세금 혜택", sec: 7, shot: "scroll", card: "O2", scroll: [0.7, 1], cut: "stay", move: 0,
    camera: "맨 아래 세금 혜택 그림까지 내려가 멈춤",
    point: "연장영업한 날만큼, 세금 혜택",
    sub: ["연장 영업을 한 날만큼 세금 혜택이 쌓입니다.", "감면 폭은 실증 뒤에 정합니다."],
  },
  {
    id: "O05", act: "owner", title: "추천하지 않는 동", sec: 6, shot: "card", card: "O11", cut: "glide", move: 2,
    camera: "조금 물러나 O1에서 아래로 갈라진 가지를 따라 O11로 내려감. '추천하지 않습니다' 줄을 짚음",
    point: "성수2가1동은 야간 영업을 추천하지 않습니다",
    sub: ["성수2가1동은 추천하지 않는다고 나옵니다.", "기준을 낮추지 않았습니다."],
  },
  {
    id: "O06", act: "owner", title: "우리 동네 이벤트 참여하기", sec: 7, shot: "card", card: "O10", cut: "glide", move: 2,
    camera: "위로 돌아와 O2 아래 가지 O10으로 미끄러짐. 이벤트 줄의 [참여하기]를 짚음",
    point: "[참여하기]",
    sub: ["이미 열린 이벤트가 있으면,", "참여하기만 누르면 됩니다."],
  },
  {
    id: "O07", act: "owner", title: "이벤트 대표 신청", sec: 13, shot: "card", card: "O3", cut: "glide", move: 2,
    camera: "본 흐름으로 올라와 O3로. 오른쪽 위 큰 숫자 '평소 하루 매출보다 약 N% 더'로 2초 당겼다가 양식 전체로 물러남",
    point: "큰 숫자 → 이벤트 이름 → 신청 가게 리스트 → 기간 · 마감",
    sub: [
      "새로 열 때는 대표 사장님이 신청합니다.",
      "이벤트 이름, 함께할 가게, 기간과 마감을 적습니다.",
      "맨 위 숫자는 평소 하루 매출보다",
      "얼마나 더 파는지입니다.",
    ],
  },
  {
    id: "O08", act: "owner", title: "사장님 탭 네 개", sec: 8, shot: "pan", card: "O5", to: "O8", cut: "glide", move: 1.5,
    camera: "한 줄 아래 탭 화면 넷(근처 행사 → 우리 골목 → 계산 근거 → 내 가게)을 카드 두 장이 보이는 크기로 일정하게 지나감",
    point: "카드 머리의 '탭' 딱지",
    sub: ["근처 행사, 우리 골목, 계산 근거, 내 가게.", "판단에 필요한 자료는 탭에 모았습니다."],
  },
  {
    id: "O09", act: "owner", title: "가게 추가", sec: 9, shot: "card", card: "O4", cut: "glide", move: 2,
    camera: "위 줄 O4로 올라가 모달에 맞춤. 마지막 2초는 카드 아래 딱지 '대표 포함 4곳이 모이면 승인 대기로 올라감'이 보이게 살짝 내림",
    point: "☐ 대표 가게 · 주소 · 조리시간 · 혜택 → 카드 아래 딱지",
    sub: ["가게는 한 곳씩 추가합니다.", "대표 가게에서 걸어서 5분 안의", "가게만 묶을 수 있습니다."],
  },

  // ── 켜지는 순간 · 35초 (2:15–2:50)
  {
    id: "L01", act: "lit", title: "점선을 타고 서울시로", sec: 9, shot: "cross", from: "O4", card: "C3", cut: "ride", move: 6,
    camera: "카드 두세 장이 보이게 물러나, O4에서 내려가는 굵은 점선을 따라 일반 사용자 틀을 지나 서울시 틀의 C3까지 내려감. 점선의 흐르는 무늬가 카메라와 같은 방향",
    point: "굵은 점선 O4 → C3",
    sub: ["대표를 포함해 4곳이 모이면,", "신청이 서울시로 올라갑니다."],
  },
  {
    id: "L02", act: "lit", title: "신청 승인", sec: 9, shot: "card", card: "C3", cut: "dive", move: 1.5,
    camera: "C3에 맞춘 뒤 [승인] 버튼으로 천천히 당김. 7초에 커서가 누르고 화면이 0.3초 어두워짐",
    point: "탭의 빨간 동그라미(승인 대기 수) → [승인]",
    sub: ["서울시 공무원이 신청을 확인하고,", "승인을 누르면,"],
  },
  {
    id: "L03", act: "lit", title: "삼청로가 켜짐", sec: 11, shot: "cross", from: "C3", card: "C7", cut: "ride", move: 2.5,
    camera: "어두운 채로 점선을 타고 C7으로. 도착하면서 밝아지고 불빛이 번짐 → 남은 시간 내내 아주 천천히 당김 (8%). 영상에서 가장 힘을 주는 장면이라 자막은 짧게",
    point: "색 구역(켜진 묶음) · 회색 원(승인 대기)",
    sub: ["골목에 불이 켜집니다.", "켜진 묶음은 색 구역으로,", "승인 대기는 회색 원으로 보입니다."],
  },
  {
    id: "L04", act: "lit", title: "점선을 타고 손님 화면으로", sec: 6, shot: "cross", from: "C3", card: "G5", cut: "ride", move: 4.5,
    camera: "넓게 물러나 C3에서 위로 올라가는 점선을 따라 일반 사용자 틀로. G5에 잠깐 닿았다가 멈추지 않고 그 줄 왼쪽 끝으로 미끄러지기 시작",
    point: "굵은 점선 C3 → G5",
    sub: ["같은 순간, 손님 화면에도 켜집니다."],
  },

  // ── 일반 사용자 · 70초 (2:50–4:00) — 폰 카드는 세로로 길어서, 카드 높이를 화면에 맞추면 옆 카드가 같이 보인다
  {
    id: "G01", act: "guest", title: "집 묻기", sec: 6, shot: "card", card: "G1", cut: "glide", move: 2.5,
    camera: "일반 사용자 줄을 왼쪽 끝 G1까지 미끄러져 폰 카드 높이에 맞춤",
    point: "반디의 말풍선",
    sub: ["손님은 처음 한 번, 집만 알려 줍니다.", "막차를 집 방향으로 계산합니다."],
  },
  {
    id: "G02", act: "guest", title: "오늘 밤 어디로", sec: 5, shot: "card", card: "G2", cut: "glide", move: 1,
    camera: "옆 카드로 한 칸. 커서가 [핫플 둘러보기]를 누름",
    point: "[핫플 둘러보기]",
    sub: ["오늘 밤 어디로 갈지 고릅니다."],
  },
  {
    id: "G03", act: "guest", title: "여는 상권", sec: 7, shot: "card", card: "G3", cut: "glide", move: 1,
    camera: "옆 카드로 한 칸. 위 세 갈래(여는 상권 · 오늘 저녁 행사 · 야경 보기 좋은 곳)를 짚음",
    point: "여는 상권이 처음에 골라져 있음",
    sub: ["오늘 늦게까지 여는 상권이", "가장 먼저 보입니다."],
  },
  {
    id: "G04", act: "guest", title: "오늘 저녁 행사 → 행사장 지도", sec: 9, shot: "pan", card: "G7", to: "G8", cut: "glide", move: 2,
    camera: "아래 가지로 내려가 G7에서 G8까지 지나감. G8의 지도에서 1.5초 멈춤",
    point: "행사장과 근처 상권이 한 지도에",
    sub: ["오늘 저녁 행사에서 시작해도,", "행사장과 근처 여는 상권이", "한 지도에 나옵니다."],
  },
  {
    id: "G05", act: "guest", title: "야경 보기 좋은 곳", sec: 4, shot: "card", card: "G9", cut: "glide", move: 1.5,
    camera: "한 가지 더 아래 G9로. 멈추지 않고 스치듯 보여 줌",
    sub: ["야경에서 시작해도 같은 길입니다."],
  },
  {
    id: "G06", act: "guest", title: "지역 추천 · 성수", sec: 7, shot: "card", card: "G4", cut: "glide", move: 2,
    camera: "본 흐름으로 올라와 G4로. 커서가 상권 [성수역]을 누름",
    point: "상권 [성수역]",
    sub: ["성수카페거리를 고르면,", "근처에서 늦게 여는 상권을 추천합니다."],
  },
  {
    id: "G07", act: "guest", title: "상권 지도 · 막차", sec: 9, shot: "scroll", card: "G5", scroll: [0, 0.18], cut: "glide", move: 1.5,
    camera: "G5로 넘어가 폰 가로가 화면 높이의 반쯤 되게 크게 당김. 막차 카드의 세 시각을 카드 옆 빈 자리에 크게 뽑아 보임",
    point: "집 가는 막차 · 출발 권장 · 마지막 주문",
    sub: ["상권을 고르면 세 가지 시각이 나옵니다.", "집 가는 막차, 출발 권장, 마지막 주문."],
  },
  {
    id: "G08", act: "guest", title: "상권 지도 · 3D와 핫플 보기", sec: 11, shot: "scroll", card: "G5", scroll: [0.18, 0.76], cut: "stay", move: 0,
    camera: "같은 카드에서 계속 내림. 3D 지도에서 2초 멈추고(불빛 기둥), 핫플 보기 목록을 지나 근처 행사 · 근처 야경에서 멈춤",
    point: "불빛 기둥 → 핫플 보기 → 근처 행사 · 근처 야경",
    sub: ["3D 지도의 불빛 기둥이 오늘 여는 가게입니다.", "이벤트별 가게와 근처 행사, 야경까지", "한 화면에 있습니다."],
  },
  {
    id: "G09", act: "guest", title: "지역 추천 · 삼청동", sec: 6, shot: "scroll", card: "G6", scroll: [0, 0.3], cut: "glide", move: 2,
    camera: "아래 가지 G6로. 위쪽 3D 지도까지만 내림",
    point: "삼청동 오늘 늦게까지 여는 가게",
    sub: ["삼청동을 고르면,", "승인받아 켜진 가게들이 보입니다."],
  },
  {
    id: "G10", act: "guest", title: "모아 보는 화면 넷", sec: 6, shot: "pan", card: "G10", to: "G13", cut: "glide", move: 1.5,
    camera: "막차 → 핫플 → 축제 → 야경 탭 카드의 머리 쪽만 일정하게 지나감 (카드가 아주 길어 아래로는 내리지 않음)",
    point: "카드 머리의 '탭' 딱지",
    sub: ["막차, 핫플, 축제, 야경은", "따로 모아 볼 수도 있습니다."],
  },

  // ── 서울시 공무원 · 65초 (4:00–5:05)
  {
    id: "C01", act: "city", title: "3D 관제 · 성수카페거리", sec: 14, shot: "card", card: "C1", cut: "ride", move: 3,
    camera: "넓게 물러나 아래 서울시 틀 왼쪽 위 C1으로 내려앉음. 왼쪽 위 '지금 켜진 상권' 카드에서 오른쪽 신청 이벤트 패널로 천천히 훑음",
    point: "지금 켜진 상권 → 이벤트 묶음 구역 → 신청 이벤트 패널",
    sub: [
      "서울시는 오늘 밤을 3D 관제로 봅니다.",
      "실제 건물과 지형 위에,",
      "사장님들이 켠 상권이",
      "이벤트별 구역으로 보입니다.",
    ],
  },
  {
    id: "C02", act: "city", title: "상권 분석", sec: 12, shot: "card", card: "C2", cut: "glide", move: 1.5,
    camera: "옆 카드로. 맨 위 '지금 켜진 상권 기준 예상 성장'에서 2초 머문 뒤 아래 목록으로 조금 내림",
    point: "예상 성장 → 닫히는 골목 목록",
    sub: ["상권 분석에서는", "사람에 비해 밤 매출이 적은,", "닫히는 골목을 점수로 찾습니다."],
  },
  {
    id: "C03", act: "city", title: "신청 승인 (지나감)", sec: 5, shot: "card", card: "C3", cut: "glide", move: 1.5,
    camera: "멈추지 않고 C3를 지나감. 카드 두 장이 보이는 크기를 유지",
    sub: ["신청 승인은 조금 전에 본 화면입니다."],
  },
  {
    id: "C04", act: "city", title: "팝업 공고", sec: 9, shot: "card", card: "C4", cut: "glide", move: 1.5,
    camera: "C4에 맞춤. 공고 줄을 위에서 아래로 짚고, 마지막에 커서가 [공고 추가하기]를 누름",
    point: "공고 한 줄 = 공고 하나 → [공고 추가하기]",
    sub: ["팝업 공고에는 공고가 한 줄씩 쌓입니다.", "공고 추가하기를 누르면,"],
  },
  {
    id: "C05", act: "city", title: "공고 추가", sec: 18, shot: "scroll", card: "C5", scroll: [0, 1], cut: "glide", move: 1.5,
    camera: "C5로 넘어가 가로에 맞춤. ① 활성화된 상권 보기 → ② 골목 고르기 → ③ 빈 점포 기업 공모 칸을 한 칸씩 밝히며 내려가고, 아래 '자리 나누는 순서'에서 멈춤",
    point: "① → ② → ③ → 자리 나누는 순서",
    sub: [
      "사장님들이 켠 상권 가운데서 골라,",
      "빈 점포와 기간을 정해",
      "기업 공모를 냅니다.",
      "지원과 기업 자리는",
      "손님이 모인 것이 확인된 골목으로만 갑니다.",
    ],
  },
  {
    id: "C06", act: "city", title: "공고 진행 상세", sec: 7, shot: "scroll", card: "C6", scroll: [0, 0.5], cut: "glide", move: 2,
    camera: "C4 아래 가지 C6로. 진행 카드까지만 내림",
    point: "진행 카드 — 입찰 수 · 모집 마감",
    sub: ["공고마다 입찰과 진행 상황을", "한 화면에서 따라갑니다."],
  },

  // ── 팝업을 여는 기업 · 40초 (5:05–5:45)
  {
    id: "B01", act: "biz", title: "점선을 타고 기업으로", sec: 7, shot: "cross", from: "C5", card: "B1", cut: "ride", move: 5,
    camera: "C5 아래 딱지 '공고를 내면 기업의 열린 공고에 올라감'을 1초 보여 주고, 물러나 점선을 따라 맨 아래 기업 틀의 B1으로 내려감",
    point: "굵은 점선 C5 → B1",
    sub: ["공고를 내면,", "기업의 열린 공고에 올라갑니다."],
  },
  {
    id: "B02", act: "biz", title: "열린 공고", sec: 9, shot: "card", card: "B1", cut: "dive", move: 1.5,
    camera: "B1에 맞춤. 커서가 공고 한 줄을 누름",
    point: "켜진 상권의 빈 점포 기간 공고",
    sub: ["기업은 켜진 상권의", "빈 점포 공고를 봅니다."],
  },
  {
    id: "B03", act: "biz", title: "공고 상세 · 미리 신청", sec: 16, shot: "scroll", card: "B2", scroll: [0, 0.75], cut: "glide", move: 1.5,
    camera: "B2로 넘어가 위치 약도 → 부스 상세 정보로 내림. 오른쪽 입찰 카드의 [미리 신청하기]에서 멈춰 커서가 누름",
    point: "위치 약도 → 부스 상세 정보 → 입찰가 · [미리 신청하기]",
    sub: [
      "위치와 부스 정보를 보고,",
      "입찰가를 적어 미리 신청합니다.",
      "골목 가게가 무조건 먼저,",
      "동네 마켓 셀러는 추첨,",
      "기업은 남은 자리만 시장가입니다.",
    ],
  },
  {
    id: "B04", act: "biz", title: "내 입찰", sec: 8, shot: "cross", from: "B2", card: "B3", cut: "ride", move: 2,
    camera: "짧은 점선을 따라 B3로. 낙찰권 표시를 짚음",
    point: "내 입찰가 · 낙찰권 여부",
    sub: ["낙찰권인지는", "내 입찰에서 바로 확인합니다."],
  },

  // ── 사업성 · 60초 (5:45–6:45)
  {
    id: "P01", act: "money", title: "지도 전체로 물러남", sec: 12, shot: "board", cut: "pull", move: 4,
    camera: "B3에서 지도 전체로 4초에 걸쳐 물러남. 굵은 점선 다섯 개를 지나온 순서대로 한 번씩 밝힘 (O4→C3, C3→C7, C3→G5, C5→B1, B2→B3)",
    point: "역할을 건너가는 점선 다섯 개",
    sub: [
      "사장님의 신청이 승인으로,",
      "손님 화면으로, 공고와 입찰로 이어집니다.",
      "화면 서른다섯 개가 하나의 흐름입니다.",
    ],
  },
  {
    id: "P02", act: "money", title: "경제 효과", sec: 20, shot: "text", cut: "fade", move: 0.5,
    big: "새로 생기는 밤 매출 721억 원",
    camera: "지도가 어두워지며 뒤로 남고 그 위에 숫자 셋이 차례로 올라감 (721억 원 → 49억 원 → 1,206명)",
    sub: [
      "이 골목 가게들이 활성화되면,",
      "쓴 돈보다 세금과 일자리가 더 늘어납니다.",
      "옮겨 온 소비를 먼저 빼고도,",
      "새로 생기는 밤 매출이 해마다 721억 원,",
      "부가세 49억 원, 일자리 1,206명입니다.",
    ],
  },
  {
    id: "P03", act: "money", title: "돈 · 단계", sec: 16, shot: "text", cut: "stay", move: 0,
    big: "실증 → 확산 → 플랫폼",
    camera: "세 단계가 왼쪽에서 오른쪽으로 하나씩 나타나고, 단계마다 돈을 내는 곳이 아래에 붙음",
    sub: [
      "몇몇 골목에서 먼저 실증하고,",
      "단계별로 서울 전체로 넓혀 갑니다.",
      "첫 고객은 서울시와 자치구,",
      "그다음은 기업과 카드사, 지도와 결제 앱입니다.",
      "사장님은 끝까지 무료입니다.",
    ],
  },
  {
    id: "P04", act: "money", title: "예산", sec: 12, shot: "text", cut: "stay", move: 0,
    big: "운영비 11.9억 원 · 늘어나는 부가세 49억 원",
    camera: "막대 둘 — 운영비 11.9억이 부가세 49억 옆에서 약 4분의 1 높이로 멈춤",
    sub: [
      "실증 5.1억, 확산 18.3억,",
      "플랫폼은 해마다 11.9억 원입니다.",
      "운영비는 늘어나는 부가세의 약 24%입니다.",
    ],
  },

  // ── 맺는 말 · 15초 (6:45–7:00)
  {
    id: "Z01", act: "outro", title: "이름 · 주소", sec: 15, shot: "text", cut: "fade", move: 0.5,
    big: "오늘 밤, 같이 늦게.", mascot: "bandi-cheer",
    camera: "불빛 점들이 모여 이름이 됨. 9초부터 주소와 QR을 띄우고 끝까지 멈춰 둠",
    point: "gatchi-late.vercel.app · QR",
    sub: ["혼자 열면 손해지만,", "같이 열면 우리 골목이 켜집니다.", "같이 늦게였습니다."],
  },
];

/** 흐름도에는 있지만 영상에서는 지나가지 않는 화면 */
export const SKIPPED = ["O9", "C8"];

export type Timed = Scene & { index: number; from0: number; frames: number; start: number; end: number };

/** 장면마다 시작 프레임과 길이를 붙인다 — Remotion `<Series.Sequence durationInFrames>`에 그대로 쓴다 */
export function timeline(scenes: Scene[] = SCENES): Timed[] {
  let at = 0;
  return scenes.map((s, index) => {
    const start = at;
    at += s.sec;
    return { ...s, index, start, end: at, from0: start * FPS, frames: s.sec * FPS };
  });
}

/** 한 장면 안에서 자막 줄마다 보이는 시간(초) — 글자 수에 비례해 나눈다 */
export function subtitles(s: Scene): { text: string; start: number; end: number }[] {
  const len = s.sub.map((t) => t.replace(/\s/g, "").length);
  const all = len.reduce((a, b) => a + b, 0);
  let at = 0;
  return s.sub.map((text, i) => {
    const start = at;
    at += (s.sec * len[i]) / all;
    return { text, start, end: at };
  });
}

export const TOTAL_SEC = SCENES.reduce((a, s) => a + s.sec, 0);
export const TOTAL_FRAMES = TOTAL_SEC * FPS;

/** 0:07 꼴 */
export const clock = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;
