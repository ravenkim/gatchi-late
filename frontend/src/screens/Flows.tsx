// 전체 화면 흐름 지도 — 대문의 [전체 화면 흐름 보러가기]로 여는 심사용 페이지 (#/flows, 2026-12-19)
// 네 흐름(사장님 → 일반 사용자 → 서울시 공무원 → 기업)을 처음부터 끝까지 실제 화면 캡처로 잇고, 화면 사이 화살표에 '무엇을 누르면' 넘어가는지 적는다.
// 캡처: 실서버를 일반 사용자는 폰(390×844), 나머지는 PC(1440×900)로 찍어 public/flow/에 줄여 넣었다(긴 화면은 아래를 자름).
// 폰에서는 화면이 위에서 아래로, 768px부터는 왼쪽에서 오른쪽으로 이어진다(가로로 밀어 보기).
import { ArrowDown, ArrowLeft, ArrowRight, Building2, CornerDownRight, ExternalLink, Landmark, Monitor, MoonStar, Smartphone, Store, type LucideIcon } from "lucide-react";
import { Fragment } from "react";
import { cn } from "@/lib/utils";

type Screen = { img: string; w: number; h: number; title: string; note: string };
/** via: 앞 화면에서 이 화면으로 넘어가는 동작 */
type Step = Screen & { via?: string };
type Branch = { from: number; via: string; screen: Screen };
type Flow = { key: string; who: string; icon: LucideIcon; phone: boolean; start: string; startVia: string; steps: Step[]; branches: Branch[]; next?: { label: string; to: string } };

const FLOWS: Flow[] = [
  {
    key: "owner",
    who: "가게 사장님",
    icon: Store,
    phone: false,
    start: "#/owner",
    startVia: "대문에서 [가게 사장님] 누르기",
    steps: [
      { img: "o-1-area", w: 1200, h: 750, title: "가게가 있는 동 고르기", note: "반디가 동만 물어요. 상호·주소는 묻지 않아요" },
      { img: "o-2-hub", w: 1200, h: 2000, via: "[삼청동] 누르기", title: "우리 동네 한 장", note: "열린 동네 이벤트 · 행사 일정 · 야간 영업 추천 · 세금 혜택" },
      { img: "o-3-apply", w: 1200, h: 818, via: "[주변 사장님들과 신청하기] 누르기", title: "이벤트 대표 신청", note: "이벤트 이름 → 신청 가게 리스트 → 기간·마감. 맨 위에 평소 하루 매출보다 몇 % 더" },
      { img: "o-4-addshop", w: 1200, h: 750, via: "[가게 추가] 누르기", title: "가게 추가", note: "종류 · 대표 가게 · 가게명 · 주소 · 조리시간 · 혜택. 대표에서 걸어서 5분 안" },
    ],
    branches: [
      { from: 0, via: "[성수2가1동] 누르기", screen: { img: "o-2b-hub-no", w: 1200, h: 2000, title: "추천하지 않는 동", note: "사람에 비해 밤 매출이 적지 않으면 '추천하지 않습니다'" } },
      { from: 1, via: "이벤트 줄의 [참여하기] 누르기", screen: { img: "o-3b-join", w: 1200, h: 895, title: "우리 동네 이벤트 참여하기", note: "서울시 행사 지역 동참은 바로 켜지고, 사장님들이 연 이벤트는 대표가 정한 기간대로" } },
    ],
    next: { label: "대표 포함 4곳이 모이면 서울시 '신청 승인'으로 올라가요", to: "city" },
  },
  {
    key: "guest",
    who: "일반 사용자",
    icon: MoonStar,
    phone: true,
    start: "#/tonight",
    startVia: "대문에서 [일반 사용자] 누르기",
    steps: [
      { img: "g-1-home", w: 480, h: 1039, title: "집 묻기", note: "처음 한 번만. 막차를 집 방향으로 계산해요" },
      { img: "g-2-where", w: 480, h: 1039, via: "[홍대입구] 고르기", title: "오늘 밤 어디로", note: "내 위치로 · 핫플 둘러보기" },
      { img: "g-3-browse", w: 480, h: 1209, via: "[핫플 둘러보기] 누르기", title: "여는 상권", note: "오늘 늦게까지 여는 상권이 처음에 골라져 있어요" },
      { img: "g-4-recs", w: 480, h: 1572, via: "[성수카페거리] 누르기", title: "지역 추천", note: "그 근처에서 오늘 밤 늦게 여는 상권" },
      { img: "g-5-spot", w: 480, h: 2400, via: "상권 [성수역] 누르기", title: "상권 지도 · 막차", note: "집 가는 막차 · 출발 권장 · 마지막 주문, 3D 지도, 핫플 보기" },
    ],
    branches: [
      { from: 2, via: "[오늘 저녁 행사] 누르기", screen: { img: "g-3b-events", w: 480, h: 2395, title: "오늘 저녁 행사", note: "누르면 자세히 — 근처 늦게 여는 상권으로" } },
      { from: 2, via: "행사 펼쳐 [지도에서 행사장 보기]", screen: { img: "g-4b-venue", w: 480, h: 1910, title: "행사장 지도", note: "행사장을 크게, 근처 상권과 한 화면에" } },
      { from: 2, via: "[야경 보기 좋은 곳] 누르기", screen: { img: "g-3c-night", w: 480, h: 1474, title: "야경 보기 좋은 곳", note: "근처 늦게 여는 상권으로 이어져요" } },
    ],
  },
  {
    key: "city",
    who: "서울시 공무원",
    icon: Landmark,
    phone: false,
    start: "#/twin",
    startVia: "대문에서 [서울시 공무원] 누르기",
    steps: [
      { img: "c-1-twin", w: 1200, h: 750, title: "3D 관제 · 성수카페거리", note: "사장님 신청 가게 · 이벤트 묶음 구역 · 지금 켜진 상권" },
      { img: "c-2-approve", w: 1200, h: 1378, via: "[신청 승인] 탭 누르기", title: "신청 승인", note: "4곳이 모인 신청을 [승인]하면 손님 화면에 켜져요" },
      { img: "c-3-twin-lit", w: 1200, h: 750, via: "[승인] 뒤 3D 관제 '지금 켜진 상권'에서 [삼청동]", title: "3D 관제 · 삼청로", note: "켜진 묶음은 색 구역, 승인 대기는 회색 원" },
      { img: "c-4-popup", w: 1200, h: 750, via: "[팝업 공고] 탭 누르기", title: "팝업 공고 현황", note: "공고 하나가 한 줄" },
      { img: "c-5-post", w: 1200, h: 1516, via: "[공고 추가하기] 누르기", title: "공고 추가", note: "① 활성화된 상권 보기 → ② 고르기 → ③ 빈 점포에 기업 공모" },
      { img: "c-6-detail", w: 1200, h: 1768, via: "공고를 낸 뒤 현황에서 그 줄 누르기", title: "공고 진행 상세", note: "기업이 보는 공고 + 진행 카드" },
    ],
    branches: [{ from: 0, via: "[상권 분석] 탭 누르기", screen: { img: "c-1b-analysis", w: 1200, h: 1415, title: "상권 분석", note: "유동인구 대비 매출이 적은 상권 · 지금 켜진 상권 기준 예상 성장" } }],
    next: { label: "공고가 열리면 기업의 '열린 공고'에 올라가요", to: "biz" },
  },
  {
    key: "biz",
    who: "팝업을 여는 기업",
    icon: Building2,
    phone: false,
    start: "#/biz",
    startVia: "대문에서 [팝업을 여는 기업] 누르기",
    steps: [
      { img: "b-1-notices", w: 1200, h: 812, title: "열린 공고", note: "켜진 상권의 빈 점포 기간 공고" },
      { img: "b-2-detail", w: 1200, h: 1768, via: "공고 누르기", title: "공고 상세 · 미리 신청", note: "위치 약도 · 부스 정보 · 입찰가 적고 [미리 신청하기]" },
      { img: "b-3-mine", w: 1200, h: 750, via: "[미리 신청하기] 뒤 [내 입찰] 탭", title: "내 입찰", note: "낙찰권인지 보기" },
    ],
    branches: [],
  },
];

const jump = (key: string) => document.getElementById(`flow-${key}`)?.scrollIntoView({ behavior: "smooth", block: "start" });

/** 화면 캡처 한 장 — 누르면 원본 크기 그림이 새 탭에서 열린다 */
function Shot({ s, n, phone, small = false }: { s: Screen; n?: string; phone: boolean; small?: boolean }) {
  return (
    <figure className={cn("shrink-0", phone ? (small ? "w-[180px]" : "w-[220px]") : small ? "w-[300px]" : "w-[340px] lg:w-[380px]", "max-md:w-full max-md:max-w-[380px]")}>
      <a
        href={`/flow/${s.img}.webp`}
        target="_blank"
        rel="noreferrer"
        aria-label={`${s.title} 화면 크게 보기 (새 탭)`}
        className={cn("press block overflow-hidden rounded-2xl border border-border bg-card", phone ? "aspect-[390/700]" : "aspect-[16/10]")}
      >
        <img src={`/flow/${s.img}.webp`} width={s.w} height={s.h} loading="lazy" alt={`${s.title} 화면 캡처`} className="h-auto w-full" />
      </a>
      <figcaption className="mt-3">
        <p className="wrap-text text-[15px] font-semibold">
          {n && <span className="mr-1.5 inline-flex size-6 items-center justify-center rounded-full bg-secondary text-xs tabular-nums">{n}</span>}
          {s.title}
        </p>
        <p className="mt-1 wrap-text text-sm leading-relaxed text-muted-foreground">{s.note}</p>
      </figcaption>
    </figure>
  );
}

/** 화면 사이 화살표 — 폰에서는 아래로, 넓은 화면에서는 오른쪽으로 */
function Arrow({ via, phone }: { via: string; phone: boolean }) {
  return (
    <div className={cn("flex shrink-0 items-center gap-2 py-3 max-md:pl-6 md:w-44 md:flex-col md:px-2 md:justify-center md:gap-1.5 md:py-0 md:text-center", phone ? "md:h-[393px]" : "md:h-[213px] lg:h-[238px]")}>
      <ArrowDown className="size-5 shrink-0 text-primary md:hidden" aria-hidden />
      <ArrowRight className="hidden size-6 shrink-0 text-primary md:block" aria-hidden />
      <p className="wrap-text text-[13px] leading-snug font-semibold">{via}</p>
    </div>
  );
}

export function Flows() {
  return (
    <main className="mx-auto w-full max-w-[1600px] px-4 pt-6 pb-16 md:px-8 md:pt-10">
      <a href="#/" className="press inline-flex min-h-11 items-center gap-1.5 rounded-full text-sm font-semibold text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> 대문으로
      </a>
      <h1 className="mt-4 wrap-text text-3xl font-extrabold tracking-tight md:text-5xl">전체 화면 흐름</h1>
      <p className="mt-3 max-w-3xl wrap-text leading-relaxed text-muted-foreground">
        네 주체가 실제로 거치는 화면을 처음부터 끝까지 이었어요. 화살표 위 글씨가 다음 화면으로 넘어가는 동작이고, 화면을 누르면 크게 볼 수 있어요. 순서는 상인 → 시민 → 서울시 → 기업이에요.
      </p>
      <nav aria-label="흐름 바로가기" className="mt-6 flex flex-wrap gap-2">
        {FLOWS.map((f) => (
          <button key={f.key} type="button" onClick={() => jump(f.key)} className="press inline-flex min-h-11 items-center gap-2 rounded-full border border-border bg-card px-4 text-sm font-semibold hover:bg-accent">
            <f.icon className="size-4 shrink-0" aria-hidden /> {f.who}
          </button>
        ))}
      </nav>

      {FLOWS.map((f, i) => (
        <section key={f.key} id={`flow-${f.key}`} aria-labelledby={`h-flow-${f.key}`} className="mt-14 scroll-mt-6 border-t border-border pt-10 md:mt-16">
          <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
            <div className="min-w-0">
              <h2 id={`h-flow-${f.key}`} className="flex items-center gap-3 text-2xl font-bold tracking-tight md:text-3xl">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-secondary">
                  <f.icon className="size-6" aria-hidden />
                </span>
                <span className="wrap-text">
                  {i + 1}. {f.who}
                </span>
              </h2>
              <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
                <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-2 py-0.5 font-semibold text-foreground">
                  {f.phone ? <Smartphone className="size-3.5" aria-hidden /> : <Monitor className="size-3.5" aria-hidden />} {f.phone ? "모바일 화면" : "PC 화면"}
                </span>
                <span className="wrap-text">시작 · {f.startVia}</span>
              </p>
            </div>
            <a href={f.start} className="press inline-flex min-h-11 items-center gap-1.5 rounded-full border border-border px-4 text-sm font-semibold hover:bg-accent">
              직접 해 보기 <ExternalLink className="size-4" aria-hidden />
            </a>
          </div>

          {/* 큰 흐름 — 한 줄 */}
          <div className="-mx-4 mt-8 overflow-x-auto px-4 pb-4 md:-mx-8 md:px-8">
            <ol className="flex flex-col md:w-max md:flex-row md:items-start">
              {f.steps.map((s, k) => (
                <Fragment key={s.img}>
                  {s.via && <Arrow via={s.via} phone={f.phone} />}
                  <li className="list-none">
                    <Shot s={s} n={String(k + 1)} phone={f.phone} />
                  </li>
                </Fragment>
              ))}
            </ol>
          </div>

          {/* 갈래 — 큰 흐름의 몇 번 화면에서 다른 것을 누르면 */}
          {f.branches.length > 0 && (
            <div className="mt-6">
              <h3 className="text-base font-semibold">다른 갈래</h3>
              <ul className="mt-4 grid gap-8 sm:grid-cols-2 xl:grid-cols-3">
                {f.branches.map((b) => (
                  <li key={b.screen.img} className="list-none">
                    <p className="mb-3 flex items-start gap-1.5 wrap-text text-[13px] leading-snug font-semibold">
                      <CornerDownRight className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
                      <span>
                        {b.from + 1}번 화면에서 {b.via}
                      </span>
                    </p>
                    <Shot s={b.screen} phone={f.phone} small />
                  </li>
                ))}
              </ul>
            </div>
          )}

          {f.next && (
            <button type="button" onClick={() => jump(f.next!.to)} className="press mt-8 inline-flex min-h-11 items-center gap-2 rounded-full bg-secondary px-4 text-left text-sm font-semibold hover:bg-accent">
              <span className="wrap-text">{f.next.label}</span> <ArrowDown className="size-4 shrink-0" aria-hidden />
            </button>
          )}
        </section>
      ))}
    </main>
  );
}
