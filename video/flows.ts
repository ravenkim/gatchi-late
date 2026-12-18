// 전체 화면 흐름 — 대문을 뺀 모든 화면을 역할마다 한 나무로 잇는다(2026-12-19 요청).
// 첫 자식이 오른쪽으로 이어지는 본 흐름이고, 그다음 자식들은 그 아래로 갈라지는 곁가지다.
// via는 앞 화면에서 이 화면으로 넘어오는 동작(누르는 것)이다. 탭 화면의 이름·설명은 앱의 nav.ts에서 읽는다(`tabs.ts`).
// 화면 문구·동작은 `frontend/src/screens/Flows.tsx`의 `FLOWS`와 같은 캡처를 기준으로 적었다. 그쪽을 고치면 여기도 고친다.
import { navTab } from "./tabs";

export type Screen = {
  id: string;
  /** 캡처 — `/shots/<img>.jpg` */
  img: string;
  title: string;
  note: string;
  via: string;
  route?: string;
  /** 기능 탭으로 여는 화면 · 탭 줄에 없는 숨은 탭 */
  tab?: "tab" | "hidden";
  next?: Screen[];
};

export type RoleFlow = { key: string; who: string; color: string; note: string; roots: Screen[] };

/** 탭 화면 — 이름·설명·주소는 nav.ts에서 */
function tab(id: string, role: string, tabId: string, img: string, via?: string, next?: Screen[]): Screen {
  const t = navTab(role, tabId);
  return { id, img, title: t.label, note: t.hint, via: via ?? `[${t.label}] 탭 누르기`, route: t.route, tab: t.hidden ? "hidden" : "tab", next };
}

export const ROLE_FLOWS: RoleFlow[] = [
  {
    key: "owner", who: "가게 사장님", color: "#fb7185", note: "동 고르기 → 우리 동네 한 장 → 이벤트 대표 신청. 신청 화면에는 탭 줄이 없고, 다른 탭은 주소로 열면 탭 줄이 보임",
    roots: [{
      id: "O1", img: "o-1-area", title: "가게가 있는 동 고르기", note: "반디가 동만 물어요. 상호·주소는 묻지 않아요", via: "사장님 사이트 첫 화면", route: "#/owner",
      next: [
        {
          id: "O2", img: "o-2-hub", title: "우리 동네 한 장", note: "열린 동네 이벤트 · 행사 일정 · 야간 영업 추천 · 세금 혜택", via: "[삼청동] 누르기", route: "#/owner",
          next: [
            {
              id: "O3", img: "o-3-apply", title: "이벤트 대표 신청", note: "이벤트 이름 → 신청 가게 리스트 → 기간·마감. 맨 위에 평소 하루 매출보다 몇 % 더", via: "[주변 사장님들과 신청하기] 누르기", route: "#/owner",
              next: [
                { id: "O4", img: "o-4-addshop", title: "가게 추가", note: "종류 · 대표 가게 · 가게명 · 주소 · 조리시간 · 혜택. 대표에서 걸어서 5분 안", via: "[가게 추가] 누르기", route: "#/owner" },
                tab("O5", "owner", "near", "o-t-near", "주소 ?tab=near 로 열기 (여기부터 탭 줄이 보임)", [
                  tab("O6", "owner", "alley", "o-t-alley", undefined, [
                    tab("O7", "owner", "why", "o-t-why", undefined, [tab("O8", "owner", "shop", "o-t-shop")]),
                  ]),
                ]),
                { id: "O9", img: "o-3m-apply-phone", title: "신청 화면 · 폰", note: "같은 양식이 폰에서는 한 줄로", via: "폰에서 같은 화면 열기", route: "#/owner" },
              ],
            },
            { id: "O10", img: "o-3b-join", title: "우리 동네 이벤트 참여하기", note: "서울시 행사 지역 동참은 바로 켜지고, 사장님들이 연 이벤트는 대표가 정한 기간대로", via: "이벤트 줄의 [참여하기] 누르기", route: "#/owner" },
          ],
        },
        { id: "O11", img: "o-2b-hub-no", title: "추천하지 않는 동", note: "사람에 비해 밤 매출이 적지 않으면 '추천하지 않습니다'", via: "[성수2가1동] 누르기", route: "#/owner" },
      ],
    }],
  },
  {
    key: "guest", who: "일반 사용자", color: "#38bdf8", note: "집 → 지역 → 추천 → 상권 지도 → 막차 (폰). 탭 줄 없이 한 단계 뒤로만 두고, 막차·핫플·축제·야경은 본문 링크나 주소로 열림",
    roots: [{
      id: "G1", img: "g-1-home", title: "집 묻기", note: "처음 한 번만. 막차를 집 방향으로 계산해요", via: "일반 사용자 사이트 첫 화면", route: "#/tonight",
      next: [{
        id: "G2", img: "g-2-where", title: "오늘 밤 어디로", note: "내 위치로 · 핫플 둘러보기", via: "[홍대입구] 고르기", route: "#/tonight",
        next: [
          {
            id: "G3", img: "g-3-browse", title: "여는 상권", note: "오늘 늦게까지 여는 상권이 처음에 골라져 있어요", via: "[핫플 둘러보기] 누르기", route: "#/tonight",
            next: [
              {
                id: "G4", img: "g-4-recs", title: "지역 추천 · 성수", note: "그 근처에서 오늘 밤 늦게 여는 상권", via: "[성수카페거리] 누르기", route: "#/tonight?area=POI068",
                next: [{ id: "G5", img: "g-5-spot", title: "상권 지도 · 막차", note: "집 가는 막차 · 출발 권장 · 마지막 주문, 3D 지도, 핫플 보기", via: "상권 [성수역] 누르기", route: "#/tonight?area=POI068" }],
              },
              { id: "G6", img: "g-4a-recs-samcheong", title: "지역 추천 · 삼청동", note: "삼청동 오늘 늦게까지 여는 가게 · 3D 지도 · 막차", via: "삼청동 고르기 (주소 ?area=samcheong)", route: "#/tonight?area=samcheong" },
              {
                id: "G7", img: "g-3b-events", title: "오늘 저녁 행사", note: "누르면 자세히 — 근처 늦게 여는 상권으로", via: "[오늘 저녁 행사] 누르기", route: "#/tonight",
                next: [{ id: "G8", img: "g-4b-venue", title: "행사장 지도", note: "행사장을 크게, 근처 상권과 한 화면에", via: "행사 펼쳐 [지도에서 행사장 보기]", route: "#/tonight" }],
              },
              { id: "G9", img: "g-3c-night", title: "야경 보기 좋은 곳", note: "근처 늦게 여는 상권으로 이어져요", via: "[야경 보기 좋은 곳] 누르기", route: "#/tonight" },
            ],
          },
          tab("G10", "guest", "train", "g-t-train", "본문 링크 · 주소 ?tab=train", [
            tab("G11", "guest", "hot", "g-t-hot", "[← 오늘 밤]으로 돌아가 · 주소 ?tab=hot", [
              tab("G12", "guest", "fest", "g-t-fest", "[← 오늘 밤]으로 돌아가 · 주소 ?tab=fest", [tab("G13", "guest", "night", "g-t-night", "[← 오늘 밤]으로 돌아가 · 주소 ?tab=night")]),
            ]),
          ]),
        ],
      }],
    }],
  },
  {
    key: "city", who: "서울시 공무원", color: "#34d399", note: "3D 관제 → 상권 분석 → 신청 승인 → 팝업 공고. 탭 줄이 늘 위에 있음",
    roots: [{
      ...tab("C1", "city", "/twin", "c-1-twin", "서울시 사이트 첫 화면"), title: "3D 관제 · 성수카페거리", note: "사장님 신청 가게 · 이벤트 묶음 구역 · 지금 켜진 상권",
      next: [
        tab("C2", "city", "/seoul", "c-1b-analysis", undefined, [
          tab("C3", "city", "approve", "c-2-approve", undefined, [
            tab("C4", "city", "popup", "c-4-popup", undefined, [
              tab("C5", "city", "post", "c-5-post", "[공고 추가하기] 누르기"),
              { id: "C6", img: "c-6-detail", title: "공고 진행 상세", note: "기업이 보는 공고 + 진행 카드", via: "현황에서 공고 줄 누르기", route: "#/seoul?tab=popup&notice=…" },
            ]),
          ]),
        ]),
        { id: "C7", img: "c-3-twin-lit", title: "3D 관제 · 삼청로", note: "켜진 묶음은 색 구역, 승인 대기는 회색 원", via: "'지금 켜진 상권'에서 [삼청동] 누르기", route: "#/twin?area=samcheong" },
        tab("C8", "city", "add", "c-t-add", "탭 줄에 없음 · 주소 #/twin?tab=add"),
      ],
    }],
  },
  {
    key: "biz", who: "팝업을 여는 기업", color: "#a78bfa", note: "열린 공고 → 미리 신청 → 내 입찰",
    roots: [{
      ...tab("B1", "biz", "/biz", "b-1-notices", "기업 사이트 첫 화면"), note: "켜진 상권의 빈 점포 기간 공고",
      next: [
        { id: "B2", img: "b-2-detail", title: "공고 상세 · 미리 신청", note: "위치 약도 · 부스 정보 · 입찰가 적고 [미리 신청하기]", via: "공고 누르기", route: "#/biz?notice=…" },
        tab("B3", "biz", "mine", "b-3-mine"),
      ],
    }],
  },
  {
    key: "etc", who: "발표용 화면", color: "#9ca3af", note: "역할 사이트 밖에서 주소로 여는 화면",
    roots: [
      {
        id: "E1", img: "stage", title: "발표 무대", note: "QR · 방 코드 · 참여 수 · 켜진 가게 수. 심사위원 약속이 지도에 올라와요", via: "주소 #/stage", route: "#/stage",
        next: [{ id: "E2", img: "join", title: "함께하기", note: "QR을 찍으면 방에 들어가고, 방 코드가 없으면 코드를 적거나 방 없이 체험", via: "QR 찍기 · 주소 #/join", route: "#/join" }],
      },
    ],
  },
];

/** 역할을 건너가는 흐름 — 누르는 동작이 아니라 한쪽에서 한 일이 다른 쪽 화면에 나타나는 것 */
export type Cross = { from: string; to: string; via: string };

export const CROSS: Cross[] = [
  { from: "O4", to: "C3", via: "대표 포함 4곳이 모이면 승인 대기로 올라감" },
  { from: "C3", to: "G5", via: "[승인]하면 손님 화면에 켜짐" },
  { from: "C3", to: "C7", via: "[승인]하면 3D 관제에 켜짐" },
  { from: "C5", to: "B1", via: "공고를 내면 기업의 열린 공고에 올라감" },
  { from: "B2", to: "B3", via: "[미리 신청하기] 뒤 내 입찰에 보임" },
  { from: "E2", to: "O3", via: "[방 없이 사장님 체험하기] · 방에 들어가면 신청 화면" },
];
