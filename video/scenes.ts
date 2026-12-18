// 데모 영상(Remotion) 장면 계획 — 7분. 순수 데이터다. 영상은 src/Demo.tsx가 이 파일을 읽어 만든다(2026-12-19, `npm run render` → out/gatchi-late-demo.mp4).
// 방식: 앱의 전체 화면 흐름(#/flows) 지도 위를 카메라 한 대가 흐름 순서대로 따라간다(2026-12-19 요청).
//   장면은 화면 번호(O3 · G5 …)만 가리키고, 카드 자리(src/layout.ts)와 카메라 자리(src/camera.ts)는 거기서 계산한다.
//   영상은 16:9라서 역할 틀 넷을 앱처럼 위아래가 아니라 왼쪽에서 오른쪽으로 나란히 놓는다. 그래서 역할을 건너가는 점선은 틀 위로 넘어가는 활 모양이다. 화면 목록 · 누르는 동작 · 주소는 `frontend/src/screens/flows/data.ts`가 원본이다.
// 순서는 대문의 흐름 그대로다: 사장님 → (서울시 승인으로 켜짐) → 일반 사용자 → 서울시 → 기업.
// 발표 슬라이드(#/about, 26장)의 내용을 장 순서대로 녹였다(2026-12-19 요청 "영상에 추가로 ppt 내용을 녹여줘"):
//   글과 숫자 장(1~14 · 16 · 21~26장)은 그 슬라이드를 그대로 띄우는 장면(`shot: "slide"`)이고,
//   화면 장(15 일반 사용자가 받는 정보 · 17 3D 관제 · 18 상권 분석 · 19 팝업 공고 · 20 기업 화면 흐름)은 슬라이드를 잠깐 보여 준 뒤 걷히면서 지도의 그 역할 틀로 들어가 카메라가 그 화면 카드로 당겨 들어간다(같은 캡처 파일이다).
//   서울시 화면은 한 장에 하나씩이라(17 · 18 · 19장) 슬라이드 → 그 카드(C1 · C2 · C4)를 세 번 되풀이한다.
//   슬라이드 장면의 자막은 발표 녹음 대본(`docs/presentation-script.md`)의 말을 따른다(2026-12-19 요청 "영상 시나리오 자막에도 참고해") — 장면 길이는 그대로 두고 그 길이에 맞게 줄였다. 카메라가 짚는 숫자 줄(62% · 9% · 721억 · 예산)은 남겼다.
// 자막: 장면마다 `sub`의 한글 자막을 한 줄씩 차례로 화면 아래에 띄운다. 이어 읽으면 그대로 발표자가 읽는 말이다(`docs/demo-script.md` §1).
// 숫자(62% · 9% · 153곳 · 1,975억 · 721억 · 49억 · 1,206명 · 5.1억 · 18.3억 · 11.9억 · 24%)는 2026-12-19 대문에 적힌 값이다.
//   영상을 만들 때는 `frontend/src/lib/model.ts`의 `economy`와 `lib/budget.ts`에서 읽어 화면과 어긋나지 않게 한다.
// 캡처(`frontend/public/shots/<img>.jpg`)는 2026-12-19 03시쯤 실서버를 다시 찍은 것이다(화면 문구 "이벤트").
// `camera`와 `point`는 사람이 읽는 설명이다 — 커서와 짚는 테두리는 아직 영상에 넣지 않았다(지금 보고 있는 카드의 흰 테두리만 있다).

export const FPS = 30;
export const WIDTH = 1920;
export const HEIGHT = 1080;
export const SITE = "https://gatchi-late.vercel.app/";

/** 자막 — 화면 아래 가운데, 한 번에 한 줄 */
export const SUBTITLE = {
  /** 글자 크기 (px) · Pretendard 600 */
  size: 44,
  /** 한 줄 최대 글자 수 (띄어쓰기 포함) */
  max: 34,
  /** 자막 뒤 어두운 띠 높이 (px) — 카메라는 카드를 이 띠 위에 맞춘다 */
  band: 132,
  /** 줄이 바뀔 때 겹쳐 사라지고 나타나는 시간 (초) */
  fade: 0.2,
};

export type ActKey = "open" | "map" | "owner" | "lit" | "guest" | "city" | "biz" | "money" | "outro";

export type Act = { key: ActKey; name: string; note: string };

export const ACTS: Act[] = [
  { key: "open", name: "여는 말", note: "슬라이드 1~13장 — 표지 · 마스코트 · 문제 · 경제 효과 · HOW? · 해결 · WHY? · 사장님이 확인하는 정보(네 장) · 흐름 · 팝업" },
  { key: "map", name: "지도 한눈에", note: "슬라이드 13장(팝업)이 걷히면 흐름도 전체 — 12장의 네 주체가 역할 틀 넷으로 바뀜" },
  { key: "owner", name: "가게 사장님", note: "(슬라이드 없이 지도에서 바로) 동 고르기 → 우리 동네 한 장 → 이벤트 대표 신청 → 가게 추가" },
  { key: "lit", name: "켜지는 순간", note: "굵은 점선을 타고 서울시 승인으로 → 삼청로가 켜짐 → 일반 사용자 화면으로" },
  { key: "guest", name: "일반 사용자", note: "슬라이드 14 · 15장 → 집 → 지역 → 추천 → 상권 지도 · 막차 (폰 화면)" },
  { key: "city", name: "서울시 공무원", note: "슬라이드 16장 → 17장 · 3D 관제 → 18장 · 상권 분석 → 19장 · 팝업 공고 → 공고 추가" },
  { key: "biz", name: "팝업을 여는 기업", note: "슬라이드 20장 → 점선을 타고 열린 공고로 → 미리 신청 → 내 입찰" },
  { key: "money", name: "사업성", note: "지도 전체로 물러난 뒤 슬라이드 21~25장 — 계획은? · 단계 · 예산 · 구성 · 골목에서 상권으로 · 출처" },
  { key: "outro", name: "맺는 말", note: "슬라이드 26장 — 이름 · 코드 저장소 QR" },
];

/**
 * 카메라가 보는 것
 * - slide: 발표 슬라이드 한 장을 화면 가득 (`slide` = `#/about?s=N`의 N)
 * - board: 지도 전체
 * - card: 화면 카드 한 장이 화면에 꽉 차게
 * - scroll: 긴 캡처를 가로에 맞춰 놓고 `scroll` 구간만큼 위에서 아래로 내림
 * - pan: 한 줄로 이어진 카드 여러 장을 `card`에서 `to`까지 일정한 속도로 지나감
 * - cross: 역할을 건너가는 굵은 점선을 `from`에서 `card`까지 따라감
 */
export type Shot = "slide" | "board" | "card" | "scroll" | "pan" | "cross";

/**
 * 앞 장면에서 넘어오는 방식 — 지도 위에서는 끊지 않고 한 번의 카메라 움직임으로 잇는다
 * - fade: 0.5초 어두워졌다 밝아짐 (슬라이드끼리, 지도에서 슬라이드로 갈 때)
 * - match: 슬라이드가 살짝 커지며 걷히고, 그 역할 틀을 넓게 본 데서 첫 카드로 당겨 들어감 (슬라이드에서 지도로 들어갈 때)
 * - dive: 넓은 화면에서 한 카드로 당겨 들어감
 * - glide: 연결선을 따라 옆 카드로 미끄러짐
 * - ride: 조금 물러나 굵은 점선을 따라간 뒤 도착 카드로 당겨 들어감
 * - pull: 카드에서 넓은 화면으로 물러남
 * - stay: 같은 카드에 머문 채 이어감
 */
export type Cut = "fade" | "match" | "dive" | "glide" | "ride" | "pull" | "stay";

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
  /** 발표 슬라이드 장 번호 — slide 장면은 그 장을 띄우고, 다른 장면은 그 장의 문장을 자막에 넣었다는 뜻 */
  slide?: number;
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
};

const FULL: Scene[] = [
  // ── 여는 말 · 113초 (0:00–1:53) — 슬라이드 1~13장
  {
    id: "S01", act: "open", title: "표지", sec: 7, shot: "slide", slide: 1, cut: "fade", move: 0.5,
    camera: "검은 화면에서 표지가 밝아짐. 서비스 이름 쪽으로 아주 천천히 당김 (3%)",
    sub: ["같이 늦게 서비스를 발표할 김해준입니다.", "혼자 열면 손해지만,", "같이 열면 우리 골목이 켜져요."],
  },
  {
    id: "S02", act: "open", title: "마스코트", sec: 8, shot: "slide", slide: 2, cut: "fade", move: 0.5,
    camera: "반디 포즈 여섯을 왼쪽에서 오른쪽으로 훑고, 문장 쪽에서 멈춤",
    point: "반디 포즈 6종",
    sub: ["먼저 마스코트 반디를 소개하겠습니다.", "다 같이 불을 켜면 아름다워지는 상권,", "그래서 반딧불이입니다."],
  },
  {
    id: "S03", act: "open", title: "문제", sec: 18, shot: "slide", slide: 3, cut: "fade", move: 0.5,
    camera: "제목 → 12초에 큰 숫자(해마다 놓치는 밤 매출)로 당김. 그 전까지는 사람 · 매출 막대 둘이 자라는 쪽을 봄",
    point: "사람 62% · 매출 9% 막대 → 1,975억 원",
    sub: [
      "저는 저녁마다 사람은 많은데,",
      "가게들이 일찍 문을 닫는 골목에 주목했습니다.",
      "삼청동은 밤 9시가 지나도 사람은 62%가 남는데,",
      "매출은 9%만 남습니다.",
      "이런 골목들은 해마다 약 1,975억 원의",
      "밤 매출을 놓치고 있습니다.",
    ],
  },
  {
    id: "S04", act: "open", title: "경제 효과", sec: 17, shot: "slide", slide: 4, cut: "fade", move: 0.5,
    camera: "숫자 셋을 왼쪽에서 오른쪽으로 하나씩 짚으며 천천히 흐름 (721억 원 → 49억 원 → 1,206명)",
    point: "새로 생기는 밤 매출 · 부가세 · 일자리",
    sub: [
      "이 골목 가게들이 활성화되면,",
      "활성화하는 데 사용한 돈보다",
      "세금과 일자리가 훨씬 더 늘어납니다.",
      "새로 생기는 밤 매출이 해마다 721억 원,",
      "부가세만 약 49억 원,",
      "일자리는 1,200개 넘게 늘어날 것으로 예상합니다.",
    ],
  },
  {
    id: "S05", act: "open", title: "HOW?", sec: 3, shot: "slide", slide: 5, cut: "fade", move: 0.3,
    camera: "큰 글자 'HOW?'가 화면 가득 — 빠르게 당겨 글자 속으로 들어가며 다음 장으로",
    sub: ["야간 경제를 어떻게 활성화할까요?"],
  },
  {
    id: "S06", act: "open", title: "해결", sec: 13, shot: "slide", slide: 6, cut: "dive", move: 0.5,
    camera: "'HOW?' 글자를 뚫고 나오면 해결 장. 신청 → 승인 → 공개 세 걸음을 왼쪽에서 오른쪽으로 따라감",
    point: "신청 → 서울시 공무원 승인 → 켜진 골목 공개",
    sub: [
      "한 골목의 사장님들이 팀을 이루어",
      "하나의 테마로 연장 영업을 신청하고,",
      "공무원이 승인하면 그 골목이 사용자에게 노출되는",
      "구조가 저의 메인 아이디어입니다.",
    ],
  },
  {
    id: "S07", act: "open", title: "WHY?", sec: 7, shot: "slide", slide: 7, cut: "fade", move: 0.5,
    camera: "큰 글자 'WHY?'가 화면 가득 — 아주 천천히 당김. 답(판단에 필요한 데이터를 드린다)은 자막으로만 말함",
    sub: ["사장님들은 왜 연장 영업을 하려고 할까요?", "판단에 필요한 데이터를 드리기 때문입니다."],
  },
  {
    id: "S08", act: "open", title: "사장님이 확인하는 정보 · 야간 영업 추천", sec: 5, shot: "slide", slide: 8, cut: "fade", move: 0.5,
    camera: "캡처 한 장을 크게 — '삼청동은 야간 영업을 추천합니다'에서 62% > 9%로 천천히 당김",
    point: "추천합니다 · 62% > 9%",
    sub: ["우리 동네가 밤에 열기 좋은 곳인지부터,"],
  },
  {
    id: "S09", act: "open", title: "사장님이 확인하는 정보 · 몇 시까지", sec: 3, shot: "slide", slide: 9, cut: "fade", move: 0.5,
    camera: "'24시까지 여는 것을 추천합니다' — 막차 00:52에서 시간대 그림으로",
    point: "24시까지 · 막차 00:52",
    sub: ["몇 시까지 여는 것이 좋은지,"],
  },
  {
    id: "S10", act: "open", title: "사장님이 확인하는 정보 · 요일 · 연령", sec: 4, shot: "slide", slide: 10, cut: "fade", move: 0.5,
    camera: "요일 그림에서 연령 그림으로 옮겨 감",
    point: "토요일 · 50대",
    sub: ["어느 요일에 어떤 손님이 많은지까지 추천합니다."],
  },
  {
    id: "S11", act: "open", title: "사장님이 확인하는 정보 · 세금 혜택", sec: 4, shot: "slide", slide: 11, cut: "fade", move: 0.5,
    camera: "큰 숫자 6.7%에서 날 수 막대로",
    point: "최대 6.7%",
    sub: ["연장 영업을 하면 받는 세금 혜택도 알려 드립니다."],
  },
  {
    id: "S12", act: "open", title: "흐름", sec: 12, shot: "slide", slide: 12, cut: "fade", move: 0.5,
    camera: "네 주체 칸을 자막에 맞춰 하나씩 밝힘 (골목 상인 → 시민 → 서울시·자치구 → 기업 → 그러면)",
    point: "네 주체 + 그러면: 완전 핫플에서 경제 활성화",
    sub: ["이렇게 사장님들이 자발적으로 이벤트를 열어 사용자가 모이면,", "서울시가 그 골목의 성장 가능성을 판단하고,", "골목의 빈 점포에 기업들의 팝업을 초대합니다."],
  },
  {
    id: "S13", act: "open", title: "팝업", sec: 12, shot: "slide", slide: 13, cut: "fade", move: 0.5,
    camera: "슬라이드 13장 — 한 골목의 팝업 6자리. 자리 칸을 왼쪽부터 골목 가게 3 → 동네 마켓 셀러 1 → 기업 2 순서로 밝힘",
    point: "골목 가게 3 · 동네 마켓 셀러 1 · 기업 2",
    sub: [
      "기업이 골목을 해치지 않게,",
      "기업 팝업은 골목 가게 수에 맞춰 받습니다.",
      "기업이 자본과 사람을 끌어당기고,",
      "그 자본으로 플리마켓과 골목 가게를 지원합니다.",
    ],
  },

  // ── 지도 한눈에 · 7초 (1:53–2:00)
  {
    id: "M01", act: "map", title: "흐름도 전체", sec: 7, shot: "board", cut: "match", move: 2,
    camera: "슬라이드 13장이 걷히면 흐름도 전체 — 역할 틀 넷이 왼쪽에서 오른쪽으로 나란히. 틀을 1.5초씩 차례로 밝히며 아주 천천히 당김 (3%)",
    point: "역할 틀 — 가게 사장님 → 일반 사용자 → 서울시 공무원 → 팝업을 여는 기업",
    sub: ["이 순서대로,", "실제 화면을 따라가 보겠습니다."],
  },

  // ── 가게 사장님 · 61초 (2:00–3:01)
  {
    id: "O01", act: "owner", title: "가게가 있는 동 고르기", sec: 6, shot: "card", card: "O1", cut: "dive", move: 2,
    camera: "흐름도 전체에서 사장님 틀의 첫 카드 O1으로 당겨 들어감. 커서가 [삼청동]을 누름",
    point: "[삼청동]",
    sub: ["가게가 있는 동만 고릅니다.", "상호도 주소도 묻지 않습니다."],
  },
  {
    id: "O02", act: "owner", title: "우리 동네 한 장 · 이벤트와 일정", sec: 7, shot: "scroll", card: "O2", scroll: [0, 0.36], cut: "glide", move: 1.5,
    camera: "연결선을 따라 오른쪽 O2로 미끄러지며 가로에 맞게 당김. 맨 위에서 잠깐 머문 뒤 천천히 내림",
    point: "[주변 사장님들과 신청하기] · 지금 열려 있는 동네 이벤트 · 이 지역 행사 일정",
    sub: ["그 동네의 한 장이 열립니다.", "열려 있는 이벤트와 행사 일정이 먼저 보입니다."],
  },
  {
    id: "O03", act: "owner", title: "우리 동네 한 장 · 밤에 열 만한가", sec: 8, shot: "scroll", card: "O2", scroll: [0.36, 0.7], cut: "stay", move: 0,
    camera: "같은 카드에서 계속 내림. '삼청동은 야간 영업을 추천합니다'과 '24시까지 여는 것을 추천합니다'를 멈추지 않고 지나감 (8 · 9장에서 크게 본 그 화면)",
    point: "추천합니다 · 62% > 9% · 24시까지",
    sub: ["삼청동은 야간 영업을 추천합니다.", "24시까지 여는 것을 추천합니다."],
  },
  {
    id: "O04", act: "owner", title: "우리 동네 한 장 · 세금 혜택", sec: 7, shot: "scroll", card: "O2", scroll: [0.7, 1], cut: "stay", move: 0,
    camera: "맨 아래 세금 혜택 그림까지 내려가 멈춤",
    point: "연장영업한 날만큼, 세금 혜택",
    sub: ["연장 영업을 한 날만큼 세금 혜택이 쌓입니다.", "감면 폭은 실증 뒤에 정합니다."],
  },
  {
    id: "O05", act: "owner", title: "추천하지 않는 동", sec: 5, shot: "card", card: "O11", cut: "glide", move: 2,
    camera: "조금 물러나 O1에서 아래로 갈라진 가지를 따라 O11로 내려감. '추천하지 않습니다' 줄을 짚음",
    point: "성수2가1동은 야간 영업을 추천하지 않습니다",
    sub: ["성수2가1동은 추천하지 않는다고 나옵니다."],
  },
  {
    id: "O06", act: "owner", title: "우리 동네 이벤트 참여하기", sec: 5, shot: "card", card: "O10", cut: "glide", move: 2,
    camera: "위로 돌아와 O2 아래 가지 O10으로 미끄러짐. 이벤트 줄의 [참여하기]를 짚음",
    point: "[참여하기]",
    sub: ["이미 열린 이벤트에는 참여하기만 누릅니다."],
  },
  {
    id: "O07", act: "owner", title: "이벤트 대표 신청", sec: 11, shot: "card", card: "O3", cut: "glide", move: 2,
    camera: "본 흐름으로 올라와 O3로. 오른쪽 위 큰 숫자 '평소 하루 매출보다 약 N% 더'로 2초 당겼다가 양식 전체로 물러남",
    point: "큰 숫자 → 이벤트 이름 → 신청 가게 리스트 → 기간 · 마감",
    sub: ["새로 열 때는 대표 사장님이 신청합니다.", "이벤트 이름, 함께할 가게, 기간을 적습니다.", "맨 위 숫자는 평소보다 얼마나 더 파는지입니다."],
  },
  {
    id: "O08", act: "owner", title: "사장님 탭 네 개", sec: 5, shot: "pan", card: "O5", to: "O8", cut: "glide", move: 1.5,
    camera: "한 줄 아래 탭 화면 넷(근처 행사 → 우리 골목 → 계산 근거 → 내 가게)을 카드 두 장이 보이는 크기로 일정하게 지나감",
    point: "카드 머리의 '탭' 딱지",
    sub: ["판단에 필요한 자료는 탭에 모았습니다."],
  },
  {
    id: "O09", act: "owner", title: "가게 추가", sec: 7, shot: "card", card: "O4", cut: "glide", move: 2,
    camera: "위 줄 O4로 올라가 모달에 맞춤. 마지막 2초는 카드 아래 딱지 '대표 포함 4곳이 모이면 승인 대기로 올라감'이 보이게 살짝 내림",
    point: "☐ 대표 가게 · 주소 · 조리시간 · 혜택 → 카드 아래 딱지",
    sub: ["대표 가게에서 걸어서 5분 안의", "가게만 묶을 수 있습니다."],
  },

  // ── 켜지는 순간 · 30초 (3:01–3:31)
  {
    id: "L01", act: "lit", title: "점선을 타고 서울시로", sec: 8, shot: "cross", from: "O4", card: "C3", cut: "ride", move: 5.5,
    camera: "넓게 물러나, O4 위로 솟는 굵은 점선을 따라 일반 사용자 틀 위를 넘어 서울시 틀의 C3로 내려앉음. 점선의 흐르는 무늬가 카메라와 같은 방향",
    point: "굵은 점선 O4 → C3",
    sub: ["대표를 포함해 4곳이 모이면,", "신청이 서울시로 올라갑니다."],
  },
  {
    id: "L02", act: "lit", title: "신청 승인", sec: 8, shot: "card", card: "C3", cut: "dive", move: 1.5,
    camera: "C3에 맞춘 뒤 [승인] 버튼으로 천천히 당김. 6.5초에 커서가 누르고 화면이 0.3초 어두워짐",
    point: "탭의 빨간 동그라미(승인 대기 수) → [승인]",
    sub: ["서울시 공무원이 신청을 확인하고,", "승인을 누르면,"],
  },
  {
    id: "L03", act: "lit", title: "삼청로가 켜짐", sec: 9, shot: "cross", from: "C3", card: "C7", cut: "ride", move: 2.5,
    camera: "어두운 채로 아래로 내려가는 점선을 타고 C7으로. 도착하면서 밝아지고 불빛이 번짐 → 남은 시간 내내 아주 천천히 당김 (8%). 영상에서 가장 힘을 주는 장면이라 자막은 짧게",
    point: "색 구역(켜진 묶음) · 회색 원(승인 대기)",
    sub: ["골목에 불이 켜집니다.", "켜진 묶음은 색 구역, 승인 대기는 회색 원입니다."],
  },
  {
    id: "L04", act: "lit", title: "점선을 타고 일반 사용자 화면으로", sec: 5, shot: "cross", from: "C3", card: "G5", cut: "ride", move: 4,
    camera: "넓게 물러나 C3 위로 솟는 점선을 따라 왼쪽 일반 사용자 틀의 G5까지 되돌아감. 닿으면서 화면이 슬라이드로 넘어감",
    point: "굵은 점선 C3 → G5",
    sub: ["같은 순간, 일반 사용자 화면에도 켜집니다."],
  },

  // ── 일반 사용자 · 63초 (3:31–4:34) — 폰 카드는 세로로 길어서, 카드 높이를 화면에 맞추면 옆 카드가 같이 보인다
  {
    id: "S14", act: "guest", title: "사용자는 어떻게 찾아올까", sec: 4, shot: "slide", slide: 14, cut: "fade", move: 0.5,
    camera: "큰 글자 질문 한 장 — 아주 천천히 당김",
    sub: ["그럼 사용자는 어떻게 찾아오게 될까요?"],
  },
  {
    id: "S15", act: "guest", title: "일반 사용자가 받는 정보", sec: 10, shot: "slide", slide: 15, cut: "fade", move: 0.5,
    camera: "슬라이드 15장 — 제목 없이 네 칸. 이름표를 왼쪽부터 짚음: 지도와 막차 → 상권과 서비스 → 야경 · 행사 → 내 위치 기반 추천",
    point: "지도와 막차 · 늦게까지 하는 상권과 서비스 · 야경 · 행사 · 내 위치 기반 추천",
    sub: [
      "지도와 막차를 한눈에 보고,",
      "늦게까지 여는 상권과 서비스,",
      "근처 행사와 야경도 내 위치로 추천받아,",
      "늦은 시간에도 쉽게 찾습니다.",
    ],
  },
  {
    id: "G01", act: "guest", title: "집 묻기", sec: 5, shot: "card", card: "G1", cut: "match", move: 2,
    camera: "슬라이드가 살짝 커지며 걷히고, 일반 사용자 틀을 넓게 본 데서 왼쪽 끝 G1으로 당겨 들어가 폰 카드 높이에 맞춤",
    point: "반디의 말풍선",
    sub: ["처음 한 번, 집만 알려 줍니다.", "막차를 집 방향으로 계산합니다."],
  },
  {
    id: "G02", act: "guest", title: "오늘 밤 어디로", sec: 3, shot: "card", card: "G2", cut: "glide", move: 1,
    camera: "옆 카드로 한 칸. 커서가 [핫플 둘러보기]를 누름",
    point: "[핫플 둘러보기]",
    sub: ["오늘 밤 어디로 갈지 고릅니다."],
  },
  {
    id: "G03", act: "guest", title: "여는 상권", sec: 4, shot: "card", card: "G3", cut: "glide", move: 1,
    camera: "옆 카드로 한 칸. 위 세 갈래(여는 상권 · 오늘 저녁 행사 · 야경 보기 좋은 곳)를 짚음",
    point: "여는 상권이 처음에 골라져 있음",
    sub: ["오늘 늦게까지 여는 상권이 먼저 보입니다."],
  },
  {
    id: "G04", act: "guest", title: "오늘 저녁 행사 → 행사장 지도", sec: 6, shot: "pan", card: "G7", to: "G8", cut: "glide", move: 2,
    camera: "아래 가지로 내려가 G7에서 G8까지 지나감. G8의 지도에서 1초 멈춤",
    point: "행사장과 근처 상권이 한 지도에",
    sub: ["오늘 저녁 행사에서 시작해도,", "행사장과 근처 상권이 한 지도에 나옵니다."],
  },
  {
    id: "G05", act: "guest", title: "야경 보기 좋은 곳", sec: 3, shot: "card", card: "G9", cut: "glide", move: 1.5,
    camera: "한 가지 더 아래 G9로. 멈추지 않고 스치듯 보여 줌",
    sub: ["야경에서 시작해도 같습니다."],
  },
  {
    id: "G06", act: "guest", title: "지역 추천 · 성수", sec: 5, shot: "card", card: "G4", cut: "glide", move: 2,
    camera: "본 흐름으로 올라와 G4로. 커서가 상권 [성수역]을 누름",
    point: "상권 [성수역]",
    sub: ["성수카페거리를 고르면,", "근처의 여는 상권을 추천합니다."],
  },
  {
    id: "G07", act: "guest", title: "상권 지도 · 막차", sec: 7, shot: "scroll", card: "G5", scroll: [0, 0.18], cut: "glide", move: 1.5,
    camera: "G5로 넘어가 폰 가로가 화면 높이의 반쯤 되게 크게 당김. 막차 카드의 세 시각을 카드 옆 빈 자리에 크게 뽑아 보임",
    point: "집 가는 막차 · 출발 권장 · 마지막 주문",
    sub: ["상권을 고르면 세 가지 시각이 나옵니다.", "집 가는 막차, 출발 권장, 마지막 주문."],
  },
  {
    id: "G08", act: "guest", title: "상권 지도 · 3D와 핫플 보기", sec: 8, shot: "scroll", card: "G5", scroll: [0.18, 0.76], cut: "stay", move: 0,
    camera: "같은 카드에서 계속 내림. 3D 지도에서 2초 멈추고(불빛 기둥), 핫플 보기 목록을 지나 근처 행사 · 근처 야경에서 멈춤",
    point: "불빛 기둥 → 핫플 보기 → 근처 행사 · 근처 야경",
    sub: ["3D 지도의 불빛 기둥이 오늘 여는 가게입니다.", "이벤트별 가게와 근처 행사, 야경까지 한 화면입니다."],
  },
  {
    id: "G09", act: "guest", title: "지역 추천 · 삼청동", sec: 4, shot: "scroll", card: "G6", scroll: [0, 0.3], cut: "glide", move: 2,
    camera: "아래 가지 G6로. 위쪽 3D 지도까지만 내림",
    point: "삼청동 오늘 늦게까지 여는 가게",
    sub: ["삼청동에는 승인받아 켜진 가게들이 보입니다."],
  },
  {
    id: "G10", act: "guest", title: "모아 보는 화면 넷", sec: 4, shot: "pan", card: "G10", to: "G13", cut: "glide", move: 1.5,
    camera: "막차 → 핫플 → 축제 → 야경 탭 카드의 머리 쪽만 일정하게 지나감 (카드가 아주 길어 아래로는 내리지 않음)",
    point: "카드 머리의 '탭' 딱지",
    sub: ["막차, 핫플, 축제, 야경은 따로 모아 봅니다."],
  },

  // ── 서울시 공무원 · 54초 (4:34–5:28)
  {
    id: "S16", act: "city", title: "WHERE?", sec: 4, shot: "slide", slide: 16, cut: "fade", move: 0.5,
    camera: "큰 글자 'WHERE?' 한 장 — 아주 천천히 당김",
    sub: ["그럼 이런 사용자의 정보는 어디로 갈까요?"],
  },
  {
    id: "S17", act: "city", title: "3D 관제", sec: 6, shot: "slide", slide: 17, cut: "fade", move: 0.5,
    camera: "슬라이드 17장 — 성수카페거리 3D 관제 화면을 통째로. 아주 천천히 당김",
    sub: ["이 정보는 서울시 공무원이 보기 편하게", "3D 지도에 모입니다."],
  },
  {
    id: "C01", act: "city", title: "3D 관제 · 성수카페거리", sec: 6, shot: "card", card: "C1", cut: "match", move: 2,
    camera: "슬라이드가 살짝 커지며 걷히고, 서울시 틀을 넓게 본 데서 C1으로 당겨 들어감. 왼쪽 위 '지금 켜진 상권' 카드에서 오른쪽 신청 이벤트 패널로 천천히 훑음",
    point: "지금 켜진 상권 → 이벤트 묶음 구역 → 신청 이벤트 패널",
    sub: ["실제 건물과 지형 위에,", "사장님들이 켠 상권이 구역으로 보입니다."],
  },
  {
    id: "S18", act: "city", title: "상권 분석", sec: 4, shot: "slide", slide: 18, cut: "fade", move: 0.5,
    camera: "슬라이드 18장 — 상권 분석 화면의 위(예상 성장 · 큰 숫자 셋)와 아래(산점도 · 순위) 두 칸. 왼쪽에서 오른쪽으로 짚음",
    point: "예상 성장 · 1,975억 · 153곳 → 산점도 · 매출 여지가 큰 상권",
    sub: ["상권 분석에서 매출이 얼마나 늘어날지 확인합니다."],
  },
  {
    id: "C02", act: "city", title: "상권 분석", sec: 6, shot: "card", card: "C2", cut: "match", move: 2,
    camera: "슬라이드가 살짝 커지며 걷히고 C2로 당겨 들어감. 맨 위 '지금 켜진 상권 기준 예상 성장'에서 2초 머문 뒤 아래 목록으로 조금 내림",
    point: "예상 성장 → 닫히는 골목 목록",
    sub: ["상권 분석에서는 사람에 비해 매출이 적은,", "닫히는 골목을 점수로 찾습니다."],
  },
  {
    id: "C03", act: "city", title: "신청 승인 (지나감)", sec: 3, shot: "card", card: "C3", cut: "glide", move: 1.5,
    camera: "멈추지 않고 C3를 지나감. 카드 두 장이 보이는 크기를 유지",
    sub: ["신청 승인은 방금 본 화면입니다."],
  },
  {
    id: "S19", act: "city", title: "팝업 공고", sec: 5, shot: "slide", slide: 19, cut: "fade", move: 0.5,
    camera: "슬라이드 19장 — 팝업 공고 현황 화면 하나. 공고 줄을 위에서 아래로 짚음",
    point: "공고 4건",
    sub: ["서울시는 더 키우고 싶은 골목에", "공고를 내서 기업을 초대합니다."],
  },
  {
    id: "C04", act: "city", title: "팝업 공고", sec: 4, shot: "card", card: "C4", cut: "match", move: 2,
    camera: "슬라이드가 살짝 커지며 걷히고 C4로 당겨 들어감. 공고 줄을 위에서 아래로 짚고, 마지막에 커서가 [공고 추가하기]를 누름",
    point: "공고 한 줄 = 공고 하나 → [공고 추가하기]",
    sub: ["팝업 공고에는 공고가 한 줄씩 쌓입니다."],
  },
  {
    id: "C05", act: "city", title: "공고 추가", sec: 12, shot: "scroll", card: "C5", scroll: [0, 1], cut: "glide", move: 1.5,
    camera: "C5로 넘어가 가로에 맞춤. ① 활성화된 상권 보기 → ② 골목 고르기 → ③ 빈 점포 기업 공모 칸을 한 칸씩 밝히며 내려가고, 아래 '자리 나누는 순서'에서 멈춤",
    point: "① → ② → ③ → 자리 나누는 순서",
    sub: [
      "사장님들이 켠 상권 가운데서 골라,",
      "빈 점포와 기간을 정해 기업 공모를 냅니다.",
      "지원과 기업 자리는",
      "손님이 모인 것이 확인된 골목으로만 갑니다.",
    ],
  },
  {
    id: "C06", act: "city", title: "공고 진행 상세", sec: 4, shot: "scroll", card: "C6", scroll: [0, 0.5], cut: "glide", move: 2,
    camera: "C4 아래 가지 C6로. 진행 카드까지만 내림",
    point: "진행 카드 — 입찰 수 · 모집 마감",
    sub: ["공고마다 입찰과 진행 상황을 따라갑니다."],
  },

  // ── 팝업을 여는 기업 · 31초 (5:28–5:59)
  {
    id: "S20", act: "biz", title: "화면 흐름 · 기업", sec: 4, shot: "slide", slide: 20, cut: "fade", move: 0.5,
    camera: "슬라이드 20장 — 제목과 캡처 넷(C5 서울시가 공고 추가 · B1 · B2 · B3)",
    sub: ["기업은 공고를 보고, 빈 점포에 입찰해 들어옵니다."],
  },
  {
    id: "B01", act: "biz", title: "점선을 타고 기업으로", sec: 6, shot: "cross", from: "C5", card: "B1", cut: "match", move: 4.5,
    camera: "서울시 틀을 넓게 본 데서 시작해, C5 위로 솟는 굵은 점선을 따라 오른쪽 끝 기업 틀의 B1으로 넘어감",
    point: "굵은 점선 C5 → B1",
    sub: ["공고를 내면, 기업의 열린 공고에 올라갑니다."],
  },
  {
    id: "B02", act: "biz", title: "열린 공고", sec: 5, shot: "card", card: "B1", cut: "dive", move: 1.5,
    camera: "B1에 맞춤. 커서가 공고 한 줄을 누름",
    point: "켜진 상권의 빈 점포 기간 공고",
    sub: ["기업은 켜진 상권의 빈 점포 공고를 봅니다."],
  },
  {
    id: "B03", act: "biz", title: "공고 상세 · 미리 신청", sec: 10, shot: "scroll", card: "B2", scroll: [0, 0.75], cut: "glide", move: 1.5,
    camera: "B2로 넘어가 위치 약도 → 부스 상세 정보로 내림. 오른쪽 입찰 카드의 [미리 신청하기]에서 멈춰 커서가 누름",
    point: "위치 약도 → 부스 상세 정보 → 입찰가 · [미리 신청하기]",
    sub: ["위치와 부스 정보를 보고,", "입찰가를 적어 미리 신청합니다."],
  },
  {
    id: "B04", act: "biz", title: "내 입찰", sec: 6, shot: "cross", from: "B2", card: "B3", cut: "ride", move: 2,
    camera: "짧은 점선을 따라 B3로. 낙찰권 표시를 짚음",
    point: "내 입찰가 · 낙찰권 여부",
    sub: ["낙찰권인지는 내 입찰에서 바로 확인합니다."],
  },

  // ── 사업성 · 53초 (5:59–6:52) — 슬라이드 21~25장
  {
    id: "P01", act: "money", title: "지도 전체로 물러남", sec: 7, shot: "board", cut: "pull", move: 2.5,
    camera: "B3에서 지도 전체로 물러남. 굵은 점선 다섯 개를 지나온 순서대로 한 번씩 밝힘 (O4→C3, C3→C7, C3→G5, C5→B1, B2→B3)",
    point: "역할을 건너가는 점선 다섯 개",
    sub: ["신청이 승인으로, 공고와 입찰로 이어집니다.", "화면 서른다섯 개가 하나의 흐름입니다."],
  },
  {
    id: "S21", act: "money", title: "계획은?", sec: 3, shot: "slide", slide: 21, cut: "fade", move: 0.5,
    camera: "큰 글자 '계획은?' 한 장 — 아주 천천히 당김",
    sub: ["내년에 시작한다면 계획은 어떨까요?"],
  },
  {
    id: "S22", act: "money", title: "단계 · 예산", sec: 19, shot: "slide", slide: 22, cut: "fade", move: 0.5,
    camera: "실증 사업 → 확산 사업 → 플랫폼 사업 세 단을 왼쪽에서 오른쪽으로 하나씩. 단마다 예산 숫자에서 1초 머물고 돈을 내는 곳으로 내려감",
    point: "5.1억 · 18.3억 · 해마다 11.9억 원 → 단계마다 돈을 내는 곳",
    sub: [
      "실증 사업, 확산 사업, 플랫폼 사업 순서로",
      "단계별로 진행할 계획입니다.",
      "예산은 실증 5.1억, 확산 18.3억,",
      "플랫폼은 해마다 11.9억 원으로 편성했습니다.",
      "편성 근거는 홈페이지에",
      "더 자세히 적어 두었습니다.",
      "사장님은 끝까지 무료입니다.",
    ],
  },
  {
    id: "S23", act: "money", title: "구성", sec: 7, shot: "slide", slide: 23, cut: "fade", move: 0.5,
    camera: "구성도 두 장 — 왼쪽 '지금 · 해커톤'에서 오른쪽 '실증부터 · 공공 서비스'로 옮겨 감",
    point: "지금 · 해커톤 → 실증부터 · 공공 서비스",
    sub: ["지금은 해커톤용으로 단순하게,", "실증부터는 DB와 서버를 갖춰 공공 서비스로 운영합니다."],
  },
  {
    id: "S24", act: "money", title: "골목에서 상권으로", sec: 12, shot: "slide", slide: 24, cut: "fade", move: 0.5,
    camera: "점 그림 셋(골목 하나 → 옆 골목까지 → 상권 하나)을 차례로 밝히며 오른쪽으로 흐름. 점이 켜지는 순서가 자막과 맞음",
    point: "골목 하나 → 옆 골목까지 → 상권 하나",
    sub: [
      "마지막으로, 저희의 모토입니다.",
      "골목 하나에서 시작해 옆 골목으로 퍼지고,",
      "하나의 상권으로 넓어져",
      "서울의 야간 경제를 활성화하는 것이 목표입니다.",
    ],
  },
  {
    id: "S25", act: "money", title: "출처", sec: 5, shot: "slide", slide: 25, cut: "fade", move: 0.5,
    camera: "네 묶음을 위에서 아래로 천천히 훑음",
    point: "서울 열린데이터광장 · 논문 · 통계와 법령 · 지도와 그림",
    sub: ["사용한 데이터와 참고한 논문은 다음과 같습니다."],
  },

  // ── 맺는 말 · 8초 (6:52–7:00) — 슬라이드 26장
  {
    id: "S26", act: "outro", title: "마무리", sec: 8, shot: "slide", slide: 26, cut: "fade", move: 0.5,
    camera: "서비스 이름에서 코드 저장소 QR로 천천히 옮겨 가고, 4초부터 끝까지 멈춰 둠",
    point: "코드 저장소 QR · 시연 주소",
    sub: ["혼자 열면 손해지만,", "같이 열면 우리 골목이 켜져요.", "이상으로 발표를 마치겠습니다."],
  },
];

/** 흐름도에는 있지만 영상에서는 지나가지 않는 화면 */
/**
 * 제출용 짧은 판 — 1분 58초 (2026-12-19, 제출 안내가 데모 영상 1~2분을 권장해서).
 * 7분 판에서 장면 20개를 골라 길이와 자막만 줄였다. 순서는 같다: 문제 → 해결 → 사장님 → 서울시 승인으로 켜짐 → 일반 사용자 → 서울시 → 기업 → 예산 → 모토.
 * `REMOTION_SHORT=1`로 뽑는다(`npm run render:short` → out/gatchi-late-demo-short.mp4). 음악은 `npm run music:short`.
 * 7분 판의 장면 문장을 고치면 여기 자막도 같이 본다.
 */
const SHORT_CUT: { id: string; sec: number; move?: number; sub: string[] }[] = [
  { id: "S01", sec: 4, sub: ["같이 늦게 서비스를 소개합니다."] },
  { id: "S03", sec: 9, sub: ["삼청동은 밤 9시가 지나도 사람은 62%가 남는데,", "매출은 9%만 남습니다.", "이런 골목들은 해마다 약 1,975억 원의", "밤 매출을 놓치고 있습니다."] },
  { id: "S06", sec: 7, sub: ["한 골목의 사장님들이 팀을 이루어", "하나의 테마로 연장 영업을 신청하고,", "공무원이 승인하면 그 골목이 사용자에게 노출됩니다."] },
  { id: "M01", sec: 5, sub: ["이 순서대로, 실제 화면을 따라가 보겠습니다."] },
  { id: "O03", sec: 6, move: 1.5, sub: ["삼청동은 야간 영업을 추천합니다.", "24시까지 여는 것을 추천합니다."] },
  { id: "O07", sec: 7, sub: ["대표 사장님이 이벤트 이름과 함께할 가게,", "기간을 적어 신청합니다."] },
  { id: "L01", sec: 6, move: 4.5, sub: ["대표를 포함해 4곳이 모이면,", "신청이 서울시로 올라갑니다."] },
  { id: "L02", sec: 7, sub: ["서울시 공무원이 신청을 확인하고,", "승인을 누르면,"] },
  { id: "L03", sec: 6, sub: ["골목에 불이 켜집니다.", "켜진 묶음은 색 구역, 승인 대기는 회색 원입니다."] },
  { id: "L04", sec: 4, move: 3.2, sub: ["같은 순간, 일반 사용자 화면에도 켜집니다."] },
  { id: "G07", sec: 6, move: 1, sub: ["상권을 고르면 세 가지 시각이 나옵니다.", "집 가는 막차, 출발 권장, 마지막 주문."] },
  { id: "G08", sec: 5, sub: ["3D 지도의 불빛 기둥이 오늘 여는 가게입니다.", "근처 행사와 야경까지 한 화면입니다."] },
  { id: "C01", sec: 5, sub: ["서울시는 3D 관제에서 실제 건물과 지형 위에,", "사장님들이 켠 상권을 구역으로 봅니다."] },
  { id: "C02", sec: 5, move: 1.5, sub: ["상권 분석에서는 사람에 비해 매출이 적은,", "닫히는 골목을 점수로 찾습니다."] },
  { id: "C05", sec: 7, sub: ["사장님들이 켠 상권 가운데서 골라,", "빈 점포와 기간을 정해 기업 공모를 냅니다."] },
  { id: "B01", sec: 5, move: 4, sub: ["공고를 내면, 기업의 열린 공고에 올라갑니다."] },
  { id: "B03", sec: 6, sub: ["기업은 위치와 부스 정보를 보고,", "입찰가를 적어 미리 신청합니다."] },
  { id: "S22", sec: 8, sub: ["실증, 확산, 플랫폼 사업 순서로 진행합니다.", "예산은 실증 5.1억, 확산 18.3억,", "플랫폼은 해마다 11.9억 원입니다.", "사장님은 끝까지 무료입니다."] },
  { id: "S24", sec: 6, sub: ["골목 하나에서 시작해 옆 골목으로 퍼지고,", "하나의 상권으로 넓어지는 것이 목표입니다."] },
  { id: "S26", sec: 4, sub: ["혼자 열면 손해지만,", "같이 열면 우리 골목이 켜져요."] },
];

/** 짧은 판으로 뽑는 중인가 — Remotion은 `REMOTION_`으로 시작하는 환경변수만 영상 코드에 넘긴다 */
export const SHORT = (() => {
  try {
    return process.env.REMOTION_SHORT === "1";
  } catch {
    return false;
  }
})();

export const SCENES: Scene[] = SHORT
  ? SHORT_CUT.map((c) => {
      const s = FULL.find((x) => x.id === c.id);
      if (!s) throw new Error(`장면이 없다: ${c.id}`);
      return { ...s, sec: c.sec, move: c.move ?? s.move, sub: c.sub };
    })
  : FULL;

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
