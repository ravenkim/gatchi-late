// 서비스 소개 — 발표 슬라이드 (#/about?s=N). 2026-12-19 새벽에 고친 대문(Gate.tsx)만 기준으로 새로 짰다(옛 슬라이드는 참고하지 않음).
// 26장 · 7분: 표지 → 마스코트 → 문제 → 경제 효과 → HOW?(혼자 한 장) → 해결 → WHY?(혼자 한 장) → 사장님이 확인하는 정보(8~11장, 사진 하나씩) → 흐름 → 팝업 → "그럼 사용자는 어떻게 찾아오게 될까요?"(혼자 한 장) → 일반 사용자가 받는 정보(제목 없이 네 칸) → "WHERE?"(혼자 한 장) → 서울시 화면을 한 장에 하나씩(3D 관제 → 상권 분석 → 팝업 공고) → 화면 흐름(기업. 사장님 화면 장은 8~11장이 있어서 뺐다)
//   → 단계 → 구성 → 골목에서 상권으로 → 출처 → 마무리(코드 저장소 QR)
// 무대는 1920×1080 고정이고 창 크기에 맞춰 통째로 줄인다. 글자는 한 줄씩(제목만 <br />), 상자·번호 동그라미·작은 머리말 없이 여백과 가는 줄로 나눈다.
// 대문과 같은 표·숫자는 Gate.tsx가 내보내는 것을 그대로 읽고, 화면 흐름은 flows/data.ts(화면 목록)에서 읽는다.
// 장 아래 왼쪽의 출처 줄·안내 줄은 두지 않는다(2026-12-19 요청 "하단 좌측 아래 한 줄 없어도 될 것 같아") — 출처는 25장에 모으고, 쪽 번호만 오른쪽 아래에 둔다.
// 등장 효과: 장이 켜지면(`deck-on`) 제목 → 본문 순서로 한 번 살짝 올라온다. 과하지 않게(2026-12-19 요청) — 한 장에 1초 안, 튀거나 계속 도는 움직임은 없다. 눌러서 하나씩 나오는 것은 없다(→ 한 번 = 한 장 그대로, 7분 발표).
//   `data-in`(up · fade · grow · dot) = 그 요소 하나, `data-stagger` = 자식들이 차례로. 시작 시각은 `at(ms, 간격)`. CSS는 index.css 맨 아래 — 움직임 줄이기 설정이면 걸지 않는다(PDF·영상 캡처는 그 설정으로 찍는다).
// PDF는 scripts/export-deck.mjs가 `section[aria-roledescription=슬라이드]`를 → 키로 넘기며 찍는다(아래 막대 64px + 무대 1080px = 창 1144px).
import { ArrowRight, ChevronLeft, ChevronRight, Home, Maximize, MoonStar, Stamp, Store, TrendingUp } from "lucide-react";
import { Fragment, useCallback, useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { renderSVG } from "uqr";
import { Mascot } from "@/app/Mascot";
import { ROLES } from "@/app/nav";
import { BUDGET, sum } from "@/lib/budget";
import { MIN_TEAMS } from "@/lib/match";
import { pct } from "@/lib/model";
import { cn } from "@/lib/utils";
import { ROLE_FLOWS, type Screen } from "./flows/data";
import { ARCH_IMG, eco, eok, eok1, FLOW, GROW, GROW_DOTS, net, S, SC, STAGES, TIERS } from "./Gate";

const W = 1920;
const H = 1080;
/** 아래 막대 높이 — export-deck.mjs의 창 높이(1144)와 맞물린다 */
const BAR = 64;
/** 마지막 장 QR — 코드 저장소 */
const REPO = "https://github.com/ravenkim/gatchi-late";
const SITE = "https://gatchi-late.vercel.app";

// 화면 흐름 — flows/data.ts의 나무에서 화면을 id로 찾는다
const SCREENS = new Map<string, Screen>();
const walk = (s: Screen) => {
  SCREENS.set(s.id, s);
  s.next?.forEach(walk);
};
ROLE_FLOWS.forEach((r) => r.roots.forEach(walk));

/** 출처 장 — 대문 맨 아래 '데이터 출처 · 참고 논문'(Gate.tsx REFS)과 docs/data-sources.md를 이름만 줄여 옮긴 것. 새 데이터를 넣으면 셋을 같이 고친다 */
const SOURCES: { h: string; items: string[] }[] = [
  {
    h: "서울 열린데이터광장",
    items: ["상권분석서비스 — 매출 · 점포 · 인구", "실시간 도시데이터", "문화행사 정보", "지하철 막차 · 역 위치", "버스 승하차 · 정류소 위치", "야경명소 정보", "음식점 인허가 — 종로구 · 성동구"],
  },
  {
    h: "논문 · 보고서",
    items: ["Koster 외 (2019) · 계산에 씀", "Gonzalez-Navarro · Lee · Lee · 계산에 씀", "Wolinsky (1983)", "신지민 외 (2025)", "양준석 · 김수동 (2019)", "김현아 외 (2022)", "신현재 (2021) · Kim · Kim (2022)", "Rhee (2024) · Rizzica 외 (2020)", "서울연구원 「쿨한 야간관광도시 서울」"],
  },
  {
    h: "통계 · 법령 · 지침",
    items: ["한국은행 2020년 산업연관표 · 고용표", "부가가치세법 · 지방세법", "영국 HCA Additionality Guide (2014)", "KOSA 2026 SW기술자 평균임금", "SW사업 대가산정 가이드 2025", "서울시 「별밤서울」 달빛야장", "솔라피 공개 요금"],
  },
  {
    h: "지도 · 3D · 그림",
    items: ["국토교통부 GIS건물통합정보", "© OpenStreetMap contributors", "AWS Open Data Terrain Tiles", "위키백과 · 위키미디어 공용 사진", "반디 · 장소 그림 — FLUX.1 schnell", "화면 캡처 — 팀이 실서버를 찍음", "글꼴 Pretendard (SIL OFL)"],
  },
];

/**
 * 8~11장 — 사장님이 '우리 동네 한 장'(O2, `public/shots/o-2-hub.jpg`)에서 확인하는 정보 넷. 한 장에 사진 하나씩 크게 보인다
 * (처음에는 한 장에 네 칸이었는데 작아서 안 보인다는 요청으로 나눴다).
 * `title`은 그 장의 큰 제목, x·y·w·h는 그 캡처 원본(가로 1600px)에서 잘라 보일 자리다.
 * 캡처를 다시 찍어 화면 길이가 바뀌면 이 자리도 다시 맞춘다.
 */
const SHOT_W = 1600;
/** 사진이 들어갈 수 있는 높이(무대 px) — 제목 아래부터 쪽 번호 위까지 */
const INFO_H = 770;
const OWNER_INFO: { name: string; title: string; x: number; y: number; w: number; h: number }[] = [
  { name: "야간 영업 추천", title: "사장님은 우리 동네의 밤을 데이터로 먼저 확인합니다", x: 160, y: 1520, w: 1280, h: 690 },
  { name: "몇 시까지", title: "몇 시까지 열면 좋은지 확인합니다", x: 160, y: 2290, w: 1280, h: 600 },
  { name: "요일 · 연령", title: "어느 요일에, 어느 손님이 많은지 확인합니다", x: 160, y: 2900, w: 1280, h: 490 },
  { name: "세금 혜택", title: "세금 혜택이 얼마나 쌓이는지 확인합니다", x: 160, y: 3530, w: 1280, h: 370 },
];

/**
 * 15장 — 일반 사용자가 받는 정보. 제목 없이 칸마다 이름표 + 화면 캡처에서 자른 사진을 둔다. 폰 캡처(가로 780px)를 폰 화면과 같은 크기(1:1)로 네 칸.
 * x·y·w·h는 그 캡처 원본에서 잘라 보일 자리다(x·w를 안 적으면 폰 캡처 전체 가로). 캡처를 다시 찍으면 이 자리도 다시 맞춘다.
 */
const PHONE_W = 780;
type InfoCol = { t: string; crops: { id: string; y: number; h: number; x?: number; w?: number }[] }[];
const GUEST_INFO: InfoCol[] = [
  [{ t: "한눈에 보이는 지도와 막차 정보", crops: [{ id: "G5", y: 592, h: 404 }, { id: "G5", y: 1480, h: 750 }] }],
  [{ t: "늦게까지 하는 상권과 받는 서비스", crops: [{ id: "G5", y: 2390, h: 982 }] }],
  [
    { t: "근처 야경이 좋은 곳", crops: [{ id: "G9", y: 1122, h: 452 }] },
    { t: "근처에서 진행하는 행사", crops: [{ id: "G5", y: 4017, h: 466 }] },
  ],
  [{ t: "내 위치 기반 추천", crops: [{ id: "G2", y: 440, h: 175 }, { id: "G4", y: 262, h: 785 }] }],
];

/** 등장 시작 시각(ms)과, `data-stagger` 자식 사이 간격(ms) */
const at = (ms: number, gap?: number) => ({ "--at": ms, ...(gap ? { "--gap": `${gap}ms` } : null) }) as CSSProperties;

type Deck = { name: string; body: ReactNode; plain?: true };

const DECK: Deck[] = [
  {
    name: "표지",
    plain: true,
    body: (
      // 읽는 사람용 발표자료 PDF의 표지(scripts/export-book.mjs `.cover`)와 같은 그림 — 3D 관제 화면(public/screens/twin.webp)의 지도 부분 위에
      // 서비스 이름 · 한 줄 가치 제안 · 반디(2026-12-19 요청 "pdf 표지를 ppt에도"). 자리·크기는 그 표지와 같은 px이고, 한쪽을 고치면 다른 쪽도 고친다.
      // 왼쪽은 바탕색으로 덮어 글자가 읽히게 하고(제출 썸네일), 반디 뒤는 어둡게 깔아 지도에 묻히지 않게 한다.
      <div className="absolute inset-0">
        <div data-in="fade" className="absolute inset-0" aria-hidden>
          <div className="absolute inset-0 bg-[url(/screens/twin.webp)] bg-[length:3162px_auto] bg-[position:-270px_-190px] bg-no-repeat brightness-[1.55] saturate-[1.25]" />
          <div
            className="absolute inset-0"
            style={{
              background: [
                "linear-gradient(90deg, var(--background) 0%, var(--background) 30%, color-mix(in srgb, var(--background) 95%, transparent) 42%, color-mix(in srgb, var(--background) 62%, transparent) 52%, color-mix(in srgb, var(--background) 12%, transparent) 66%, color-mix(in srgb, var(--background) 12%, transparent) 100%)",
                "linear-gradient(180deg, color-mix(in srgb, var(--background) 50%, transparent) 0%, transparent 18%, transparent 80%, color-mix(in srgb, var(--background) 70%, transparent) 100%)",
              ].join(", "),
            }}
          />
          <div
            className="absolute top-[440px] left-[1270px] size-[660px]"
            style={{ background: "radial-gradient(color-mix(in srgb, var(--lit-soft) 90%, transparent) 0%, color-mix(in srgb, var(--background) 50%, transparent) 46%, transparent 70%)" }}
          />
        </div>
        <h1 data-in="up" className="absolute top-[292px] left-[140px] text-[232px] leading-none font-extrabold tracking-[-11px]">같이 늦게</h1>
        <p data-in="up" style={at(100)} className="absolute top-[600px] left-[144px] text-[70px] leading-[1.32] font-semibold tracking-[-2px] text-muted-foreground">
          혼자 열면 손해지만,
          <br />
          <span className="text-lit">같이 열면</span> <span className="text-foreground">우리 골목이 켜져요.</span>
        </p>
        <div className="deck-bandi absolute top-[540px] left-[1370px] size-[460px]" style={{ filter: "drop-shadow(0 0 22px color-mix(in srgb, var(--lit) 50%, transparent))" }}>
          <Mascot pose="wave" eager className="size-full" />
        </div>
      </div>
    ),
  },
  {
    name: "마스코트",
    body: (
      <Body>
        <div className="absolute top-1/2 right-[-60px] size-[1000px] -translate-y-1/2 rounded-full bg-[radial-gradient(closest-side,var(--lit-soft),transparent)] opacity-70" data-in="fade" aria-hidden />
        <div className="relative flex flex-1 flex-col">
          <T>마스코트 반디!</T>
          <p data-in="up" style={at(100)} className="mt-[40px] text-[44px] leading-[1.45] font-semibold tracking-[-0.02em] text-muted-foreground">
            다같이 불을 키면 아름다워지는 상권
            <br />
            <span className="text-foreground">그래서 반딧불이입니다</span>
          </p>
          <div data-stagger style={at(200, 60)} className="mt-auto flex gap-[28px]">
            {(["wave", "think", "map", "watch", "sleep"] as const).map((p) => (
              <Mascot key={p} pose={p} eager className="w-[156px]" />
            ))}
          </div>
        </div>
        <Mascot pose="cheer" eager className="deck-bandi absolute top-[260px] right-[150px] w-[580px]" />
      </Body>
    ),
  },
  {
    name: "문제",
    body: (
      <Body>
        <T>
          몇몇 지역은 밖에 사람들이 남아 있는데도,
          <br />
          가게들이 일찍 문을 닫습니다
        </T>
        <div className="my-auto flex items-end justify-between">
          <div data-in="up" style={at(150)}>
            <p className="text-[248px] leading-[0.86] font-extrabold tracking-[-0.05em] tabular-nums">
              {eok(S.missedYear)}
              <span className="ml-[14px] text-[92px] tracking-normal">원</span>
            </p>
            <p className="mt-[52px] text-[36px] text-muted-foreground">닫히는 골목 {S.closed}곳이 해마다 놓치는 밤 매출</p>
          </div>
          {SC && (
            <figure data-in="up" style={at(260)} className="w-[600px]">
              <figcaption className="mb-[34px] text-[30px] font-semibold text-muted-foreground">삼청동 · 밤 9시 이후, 저녁 대비</figcaption>
              <Meter label="사람" v={SC.popRet} className="bg-foreground" at={340} />
              <Meter label="매출" v={SC.salesRet} className="bg-negative" at={420} />
            </figure>
          )}
        </div>
      </Body>
    ),
  },
  {
    name: "경제 효과",
    body: (
      <Body>
        <T>
          이 골목 가게들이 활성화되면,
          <br />
          활성화하는 데 사용한 돈보다 세금과 일자리가 더 늘어납니다
        </T>
        <div data-stagger style={at(180, 100)} className="my-auto grid grid-cols-3 gap-x-[72px]">
          <Big v={Math.round(net / 1e8).toLocaleString("ko-KR")} u="억 원" k="새로 생기는 밤 매출 · 해마다" />
          <Big v={Math.round(eco.vat / 1e8).toLocaleString("ko-KR")} u="억 원" k="부가세 · 해마다" />
          <Big v={Math.round(eco.jobs).toLocaleString("ko-KR")} u="명" k="일자리" />
        </div>
      </Body>
    ),
  },
  {
    name: "HOW?",
    plain: true,
    body: (
      <div className="absolute inset-0 flex items-center justify-center">
        <p data-in="fade" className="text-[440px] leading-none font-extrabold tracking-[-0.05em]">HOW?</p>
      </div>
    ),
  },
  {
    name: "해결",
    body: (
      <Body>
        <T>
          한 골목의 사장님들끼리 팀을 이루어서
          <br />
          하나의 테마를 가지고 연장 영업을 신청하면
          <br />
          공무원 승인한 연장 영업 하는 골목이
          <br />
          사용자에게 노출이 되는 구조입니다.
        </T>
        <div className="my-auto">
        <ol data-stagger style={at(180, 70)} className="grid grid-cols-[1fr_auto_1fr_auto_1fr] items-start">
          <Step icon={Store} t="사장님들끼리 연장 영업을 신청!" d={`${MIN_TEAMS}곳 이상이 이벤트와 혜택을 정해 한 번에`} />
          <Arrow />
          <Step icon={Stamp} t="서울시 공무원 승인" d="담당 공무원이 신청을 확인해요" />
          <Arrow />
          <Step icon={MoonStar} t="켜진 골목 공개" d="손님은 오늘의 이벤트를 보고 찾아와요" lit />
        </ol>
        </div>
      </Body>
    ),
  },
  {
    name: "WHY?",
    plain: true,
    body: (
      <div className="absolute inset-0 flex items-center justify-center">
        <p data-in="fade" className="text-[440px] leading-none font-extrabold tracking-[-0.05em]">WHY?</p>
      </div>
    ),
  },
  ...OWNER_INFO.map(
    (c): Deck => ({
      name: `사장님이 확인하는 정보 · ${c.name}`,
      body: (
        <Body>
          <T className="text-[56px] leading-[1.24]">{c.title}</T>
          <div className="my-auto pt-[24px]">
            <div data-in="up" className="mx-auto" style={{ ...at(150), width: `min(100%, ${Math.round((INFO_H * c.w) / c.h)}px)` }}>
              <Crop id="O2" alt={`우리 동네 한 장 — ${c.name}`} x={c.x} y={c.y} w={c.w} h={c.h} />
            </div>
          </div>
        </Body>
      ),
    }),
  ),
  {
    name: "흐름",
    body: (
      <Body>
        <T>
          사장님들이 자발적으로 이벤트를 열어 사용자가 모이면,
          <br />
          서울시가 그 골목의 성장 가능성을 판단하고,
          <br />
          골목의 빈 점포에 기업들의 팝업을 초대합니다
        </T>
        <ol data-stagger style={at(180, 70)} className="my-auto grid grid-cols-[repeat(4,1fr)_1.25fr]">
          {FLOW.map((f) => (
            <li key={f.who} className="border-l border-border pr-[20px] pl-[32px]">
              <f.icon className={cn("size-[60px]", f.lit && "text-lit")} strokeWidth={1.5} aria-hidden />
              <p className="mt-[52px] text-[28px] font-semibold text-muted-foreground">{f.who}</p>
              <p className="mt-[12px] text-[38px] leading-[1.3] font-bold tracking-[-0.02em]">
                <Lines t={f.what} />
              </p>
            </li>
          ))}
          <li className="border-l border-foreground pl-[32px]">
            <TrendingUp className="size-[60px]" strokeWidth={1.5} aria-hidden />
            <p className="mt-[52px] text-[28px] font-semibold text-muted-foreground">그러면</p>
            <p className="mt-[12px] text-[54px] leading-[1.22] font-extrabold tracking-[-0.03em]">
              완전 핫플
              <br />
              <ArrowRight className="mr-[10px] inline size-[44px] align-[-4px] text-muted-foreground" aria-hidden />
              경제 활성화
            </p>
          </li>
        </ol>
      </Body>
    ),
  },
  {
    name: "팝업",
    body: (
      <Body>
        <T>
          기존 골목 가게수의 비율에 맞춘 기업 팝업을 통해
          <br />
          자본과, 사람을 골목으로 끌어당기고,
          <br />
          해당 자본으로 동네 주민의 플리마켓과 골목 가게들을 지원합니다.
        </T>
        <div className="my-auto">
        <ul data-stagger style={at(180, 45)} className="grid grid-cols-6 gap-[24px]" aria-label="자리 6개 — 골목 가게 3, 동네 마켓 셀러 1, 기업 2">
          {(["alley", "alley", "alley", "local", "brand", "brand"] as const).map((t, i) => {
            const X = TIERS[t];
            return (
              <li key={i} className={cn("flex h-[220px] items-center justify-center rounded-[28px]", X.cell)}>
                <X.icon className="size-[72px]" strokeWidth={1.5} aria-hidden />
              </li>
            );
          })}
        </ul>
        <ul data-stagger style={at(320, 60)} className="mt-[48px] grid grid-cols-6 gap-[24px]">
          {(["alley", "local", "brand"] as const).map((t) => (
            <li key={t} className={{ alley: "col-span-3", local: "col-span-1", brand: "col-span-2" }[t]}>
              <p className="text-[38px] font-bold tracking-[-0.02em]">{TIERS[t].label}</p>
              <p className="mt-[10px] text-[28px] leading-[1.5] text-muted-foreground">
                <Lines t={TIERS[t].rule} />
              </p>
            </li>
          ))}
        </ul>
        </div>
      </Body>
    ),
  },
  {
    name: "사용자는 어떻게 찾아올까",
    plain: true,
    body: (
      <div className="absolute inset-0 flex items-center justify-center">
        <p data-in="fade" className="text-center text-[140px] leading-[1.22] font-extrabold tracking-[-0.04em] whitespace-nowrap">
          그럼 사용자는
          <br />
          어떻게 찾아오게 될까요?
        </p>
      </div>
    ),
  },
  { name: "일반 사용자가 받는 정보", body: <InfoCols cols={GUEST_INFO} who="일반 사용자" /> },
  {
    // 말로는 "그럼 이런 사용자의 정보는 어디로 갈까요?" — 화면에는 이 한마디만 둔다
    name: "WHERE?",
    plain: true,
    body: (
      <div className="absolute inset-0 flex items-center justify-center">
        <p data-in="fade" className="text-[400px] leading-none font-extrabold tracking-[-0.05em] whitespace-nowrap">WHERE?</p>
      </div>
    ),
  },
  {
    // 관제에 쓰는 성수카페거리 3D 화면을 통째로 (public/screens/twin.webp, 팀이 직접 찍음 — docs/data-sources.md)
    name: "3D 지도",
    plain: true,
    body: (
      <>
        <T className="absolute top-[32px] left-[120px]">지도는 3D로 보기 편하게!</T>
        <p data-in="fade" style={at(100)} className="absolute top-[50px] right-[120px] text-[38px] font-semibold tracking-[-0.02em] text-muted-foreground">다양한 테마를 지원</p>
        <img
          data-in="fade"
          style={at(150)}
          src="/screens/twin.webp"
          width={1917}
          height={941}
          alt="성수카페거리 3D 관제 화면 — 같은 이벤트 가게가 묶음마다 색 구역으로 묶이고, 늦게 여는 가게마다 불빛 기둥과 이름표가 서 있다"
          className="absolute bottom-0 left-0 block h-[942px] w-[1920px] object-cover"
        />
      </>
    ),
  },
  // 18 · 19장 — 서울시 화면을 한 장에 하나씩(17장 3D 관제에 이어). 캡처 원본(가로 1600px)에서 본문 가로 1280px만 자른다.
  // 상권 분석은 화면이 길어 위(예상 성장 표 · 큰 숫자 셋)와 아래(산점도 · 매출 여지가 큰 상권)를 두 칸에 나란히 둔다(아래쪽이 잘려 안 보인다는 요청)
  { name: "상권 분석", plain: true, body: <ShotPage title="서울시는 상권을 데이터로 판단합니다" note="상권 분석" id="C2" parts={[{ y: 100, h: 612 }, { y: 712, h: 885 }]} /> },
  { name: "팝업 공고", plain: true, body: <ShotPage title="확장하고자 하는 지역에 기업을 대상으로 공고를 냅니다" note="팝업 공고" id="C4" parts={[{ y: 95, h: 600 }]} /> },
  {
    name: "화면 흐름 · 기업",
    body: (
      <ScreenFlow
        role="biz"
        title={
          <>
            기업은 공고를 보고,
            <br />
            빈 점포에
            <br />
            입찰합니다
          </>
        }
        picks={[{ id: "C5", t: "서울시가 공고 추가" }, { id: "B1" }, { id: "B2" }, { id: "B3" }]}
      />
    ),
  },
  {
    // 사업 단계·예산으로 넘어가는 다리 — 화면에는 이 한마디만 둔다(HOW? · WHY? · WHERE?과 같은 꼴)
    name: "계획은?",
    plain: true,
    body: (
      <div className="absolute inset-0 flex items-center justify-center">
        <p data-in="fade" className="text-[400px] leading-none font-extrabold tracking-[-0.05em] whitespace-nowrap">계획은?</p>
      </div>
    ),
  },
  {
    name: "단계",
    body: (
      <Body>
        <T>
          몇몇 골목에서 먼저 실증하고,
          <br />
          단계별로 서울 전체로 넓혀 갑니다
        </T>
        <ol data-stagger style={at(180, 110)} className="my-auto grid grid-cols-3">
          {STAGES.map((s, i) => (
            <li key={s.step} className="border-l border-border pr-[36px] pl-[36px]">
              <p className="flex items-baseline gap-[20px]">
                {/* 단계 이름은 대문 `STAGES` 그대로 읽고, 슬라이드에서만 "사업"을 붙인다(2026-12-19 요청) */}
                <span className="text-[72px] leading-none font-extrabold tracking-[-0.04em] whitespace-nowrap">{s.step} 사업</span>
                <span className="text-[30px] font-semibold whitespace-nowrap text-muted-foreground">{s.when}</span>
              </p>
              <p className="mt-[20px] text-[28px] text-muted-foreground">{s.where}</p>
              <p className="mt-[36px] flex items-baseline justify-between gap-[16px]">
                <span className="text-[28px] font-semibold text-muted-foreground">예산{i === 2 && " · 해마다"}</span>
                <span className="text-[60px] leading-none font-extrabold tracking-[-0.03em] tabular-nums">
                  {eok1(sum(BUDGET[i]))}
                  <span className="ml-[6px] text-[30px] tracking-normal">원</span>
                </span>
              </p>
              <ul className="mt-[32px] border-t border-border">
                {s.pay.map((p) => (
                  <li key={p.who} className="flex items-baseline justify-between gap-[16px] border-b border-border py-[22px]">
                    <span className="text-[32px] font-bold tracking-[-0.02em]">
                      {p.who}
                      {p.first && <span className="ml-[14px] text-[24px] font-semibold text-muted-foreground">첫 고객</span>}
                    </span>
                    <span className="text-[25px] text-muted-foreground">{p.how}</span>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      </Body>
    ),
  },
  {
    name: "구성",
    body: (
      <Body>
        <T>지금은 해커톤용으로, 실증부터는 공공 서비스로 운영합니다</T>
        <div className="my-auto">
        <div data-stagger style={at(180, 110)} className="grid grid-cols-[1fr_auto_1fr] items-center gap-x-[36px]">
          {(["now", "next"] as const).map((k, i) => (
            <Fragment key={k}>
              {i > 0 && <ArrowRight className="size-[44px] text-muted-foreground" aria-hidden />}
              <figure>
                <figcaption className="mb-[16px] text-[28px] font-semibold text-muted-foreground">{ARCH_IMG[k].label}</figcaption>
                <img src={`/arch/${k}.png`} width={1920} height={1080} alt={ARCH_IMG[k].alt} className="block h-auto w-full rounded-[14px] border border-border" />
              </figure>
            </Fragment>
          ))}
        </div>
        </div>
      </Body>
    ),
  },
  {
    name: "골목에서 상권으로",
    body: (
      <Body>
        {/* 제목 문장이 우리의 모토다 — 그 위에 모토를 다시 떠올리게 하는 한 줄(2026-12-19 요청, 이 장만 제목 위에 작은 줄을 둔다) */}
        <p data-in="up" className="mb-[14px] text-[34px] font-semibold tracking-[-0.02em] whitespace-nowrap text-muted-foreground">다시 한번, 우리의 모토</p>
        <T style={at(80)}>하나의 골목에서 하나의 상권으로 넓혀 갑니다</T>
        <ol data-stagger style={at(200, 70)} className="my-auto grid grid-cols-[1fr_auto_1fr_auto_1fr] items-start gap-x-[44px]">
          {GROW.map((g, i) => (
            <Fragment key={g.step}>
              {i > 0 && (
                <li className="pt-[48px]" aria-hidden>
                  <ArrowRight className="size-[52px] text-muted-foreground" />
                </li>
              )}
              <li>
                <span className="grid grid-cols-8 gap-[12px]" aria-hidden>
                  {/* 켜진 점은 차례로 켜진다 — 골목 하나 → 옆 골목 → 상권 전체 (칸 차례는 data-stagger가 더한다) */}
                  {Array.from({ length: GROW_DOTS }, (_, d) => {
                    const rank = g.on.indexOf(d);
                    return <span key={d} data-in={rank < 0 ? undefined : "dot"} style={rank < 0 ? undefined : at(300 + rank * 6)} className={cn("aspect-square rounded-full", rank < 0 ? "bg-foreground/12" : "bg-foreground")} />;
                  })}
                </span>
                <p className="mt-[52px] text-[28px] font-semibold text-muted-foreground">{g.n}</p>
                <p className="mt-[6px] text-[52px] font-bold tracking-[-0.03em]">{g.step}</p>
              </li>
            </Fragment>
          ))}
        </ol>
      </Body>
    ),
  },
  {
    name: "출처",
    body: (
      <Body>
        <T>쓴 데이터와 참고한 논문을 모두 밝힙니다</T>
        <div data-stagger style={at(180, 80)} className="my-auto grid grid-cols-4 gap-x-[56px]">
          {SOURCES.map((g) => (
            <section key={g.h} className="border-t border-border pt-[26px]">
              <h3 className="text-[32px] font-bold tracking-[-0.02em]">{g.h}</h3>
              <ul className="mt-[26px] grid gap-[15px] text-[23px] tracking-[-0.01em] text-muted-foreground">
                {g.items.map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </Body>
    ),
  },
  {
    name: "마무리",
    plain: true,
    body: (
      <div className="absolute inset-0 flex items-center justify-between px-[140px]">
        <div data-in="up">
          <h2 className="text-[168px] leading-none font-extrabold tracking-[-0.05em]">같이 늦게</h2>
          <p className="mt-[48px] text-[52px] leading-[1.35] font-semibold tracking-[-0.03em] text-muted-foreground">
            혼자 열면 손해지만,
            <br />
            <span className="text-lit">같이 열면</span> <span className="text-foreground">우리 골목이 켜져요.</span>
          </p>
          <dl className="mt-[84px] grid grid-cols-[auto_1fr] gap-x-[36px] gap-y-[18px] border-t border-border pt-[36px] text-[34px]">
            <dt className="text-muted-foreground">시연</dt>
            <dd className="font-semibold">{SITE.replace("https://", "")}</dd>
            <dt className="text-muted-foreground">코드</dt>
            <dd className="font-semibold">{REPO.replace("https://", "")}</dd>
          </dl>
        </div>
        <figure data-in="fade" style={at(200)} className="flex flex-col items-center">
          <Qr url={REPO} />
          <figcaption className="mt-[30px] text-[34px] font-semibold">코드 저장소</figcaption>
        </figure>
      </div>
    ),
  },
];

function Body({ children }: { children: ReactNode }) {
  return <div className="absolute inset-0 flex flex-col px-[120px] pt-[100px] pb-[120px]">{children}</div>;
}

/** 큰 제목 — 발표자가 그대로 읽는 한 문장 */
function T({ children, className, style }: { children: ReactNode; className?: string; style?: CSSProperties }) {
  return <h2 data-in="up" style={style} className={cn("text-[62px] leading-[1.24] font-bold tracking-[-0.03em] whitespace-nowrap", className)}>{children}</h2>;
}

/** " · "로 이은 글을 구절마다 한 줄씩 */
function Lines({ t }: { t: string }) {
  const parts = t.split(" · ");
  return (
    <>
      {parts.map((x, i) => (
        <Fragment key={i}>
          {i > 0 && <br />}
          {x}
        </Fragment>
      ))}
    </>
  );
}

function Meter({ label, v, className, at: t }: { label: string; v: number; className: string; at: number }) {
  return (
    <div className="mb-[22px] grid grid-cols-[84px_1fr_150px] items-center gap-[20px]">
      <span className="text-[34px] font-semibold">{label}</span>
      <span className="h-[28px] overflow-hidden rounded-full bg-secondary" role="img" aria-label={`${label} ${pct(v)} 남음`}>
        <span data-in="grow" className={cn("block h-full rounded-full", className)} style={{ ...at(t), width: `${Math.max(3, Math.min(100, v * 100))}%` }} />
      </span>
      <span className="text-right text-[60px] leading-none font-extrabold tracking-[-0.03em] tabular-nums">{pct(v)}</span>
    </div>
  );
}

function Big({ v, u, k }: { v: string; u: string; k: string }) {
  return (
    <div className="border-t border-foreground/30 pt-[40px]">
      <p className="text-[150px] leading-none font-extrabold tracking-[-0.05em] tabular-nums">
        {v}
        <span className="ml-[10px] text-[56px] tracking-[-0.02em]">{u}</span>
      </p>
      <p className="mt-[30px] text-[32px] text-muted-foreground">{k}</p>
    </div>
  );
}

function Step({ icon: Icon, t, d, lit = false }: { icon: typeof Store; t: string; d: string; lit?: boolean }) {
  return (
    <li>
      <span className={cn("flex size-[124px] items-center justify-center rounded-full", lit ? "bg-lit text-lit-foreground shadow-[0_0_70px_var(--lit-soft)]" : "bg-secondary")}>
        <Icon className="size-[56px]" strokeWidth={1.6} aria-hidden />
      </span>
      <p className="mt-[34px] text-[34px] font-bold tracking-[-0.02em]">{t}</p>
      <p className="mt-[10px] text-[26px] text-muted-foreground">{d}</p>
    </li>
  );
}

function Arrow() {
  return (
    <li className="px-[26px] pt-[40px]" aria-hidden>
      <ArrowRight className="size-[44px] text-muted-foreground" />
    </li>
  );
}

/** 화면 흐름 한 장 — 왼쪽에 제목(sub: 그 아래 작은 두 줄, small: 긴 제목용 작은 글자), 오른쪽에 실서버 화면 넷(PC는 2×2, 폰은 한 줄). 긴 화면은 위쪽만 보인다 */
function ScreenFlow({ role, title, picks, phone = false, small = false, sub }: { role: string; title: ReactNode; picks: { id: string; t?: string }[]; phone?: boolean; small?: boolean; sub?: ReactNode }) {
  const R = ROLES.find((r) => r.key === role);
  return (
    <>
      <div className="absolute top-[110px] left-[120px] w-[520px]">
        {R && <R.icon data-in="up" className="size-[64px]" strokeWidth={1.5} aria-hidden />}
        <T className={cn("mt-[44px]", small ? "text-[46px]" : "text-[54px]")} style={at(80)}>{title}</T>
        {sub && <p data-in="up" style={at(160)} className="mt-[36px] text-[28px] leading-[1.5] text-muted-foreground">{sub}</p>}
      </div>
      <ol data-stagger style={at(180, 80)} className={cn("absolute right-[120px] left-[700px] grid", phone ? "top-[190px] grid-cols-4 gap-x-[36px]" : "top-[124px] grid-cols-2 gap-x-[44px] gap-y-[40px]")}>
        {picks.map((p, i) => {
          const s = SCREENS.get(p.id);
          if (!s) return null;
          return (
            <li key={p.id}>
              <span className="block overflow-hidden rounded-[14px] border border-border bg-black" style={{ aspectRatio: phone ? "780 / 1688" : "16 / 10" }}>
                <img src={`/shots/${s.img}.jpg`} alt={`${p.t ?? s.title} 화면`} draggable={false} className="block h-auto w-full" />
              </span>
              <p className={cn("mt-[16px] flex font-bold tracking-[-0.02em]", phone ? "flex-col gap-[2px] text-[25px]" : "items-baseline gap-[14px] text-[28px]")}>
                <span className="text-[21px] font-semibold text-muted-foreground tabular-nums">{String(i + 1).padStart(2, "0")}</span>
                {p.t ?? s.title}
              </p>
            </li>
          );
        })}
      </ol>
    </>
  );
}

/** 긴 화면 캡처에서 한 구역만 보이게 자른다 — x·y·w·h는 캡처 원본 px, row는 칸 높이(원본 px, h보다 크면 아래를 바탕색으로 비움) */
/** 정보 칸 — 제목 없이 칸마다 이름표 + 화면에서 자른 사진 */
function InfoCols({ cols, who }: { cols: InfoCol[]; who: string }) {
  return (
    <Body>
      <ul data-stagger className="my-auto grid items-start gap-x-[40px]" style={{ ...at(0, 90), gridTemplateColumns: `repeat(${cols.length}, minmax(0, 1fr))` }}>
        {cols.map((col, i) => (
          <li key={i} className="flex flex-col gap-[30px]">
            {col.map((g) => (
              <div key={g.t}>
                <p className="text-[27px] font-bold tracking-[-0.03em] whitespace-nowrap">{g.t}</p>
                <div className="mt-[18px] flex flex-col gap-[14px]">
                  {g.crops.map((c) => (
                    <Crop key={`${c.id}-${c.y}`} id={c.id} alt={`${who} 화면 — ${g.t}`} x={c.x ?? 0} y={c.y} w={c.w ?? PHONE_W} h={c.h} sw={c.w ? SHOT_W : PHONE_W} />
                  ))}
                </div>
              </div>
            ))}
          </li>
        ))}
      </ul>
    </Body>
  );
}

/** 화면 한 장을 크게 — 3D 지도 장과 같은 꼴(왼쪽 위 제목 + 오른쪽 위 화면 이름 + 아래 화면) */
function ShotPage({ title, note, id, parts }: { title: string; note: string; id: string; parts: { y: number; h: number }[] }) {
  return (
    <>
      <T className="absolute top-[32px] left-[120px]">{title}</T>
      <p data-in="fade" style={at(100)} className="absolute top-[50px] right-[120px] text-[38px] font-semibold tracking-[-0.02em] text-muted-foreground">{note}</p>
      <div data-stagger style={at(160, 120)} className="absolute top-[146px] right-[120px] bottom-[40px] left-[120px] flex items-center gap-[40px]">
        {parts.map((c) => (
          <div key={c.y} className="min-w-0 flex-1">
            <Crop id={id} alt={`서울시 ${note} 화면`} x={160} y={c.y} w={1280} h={c.h} />
          </div>
        ))}
      </div>
    </>
  );
}

function Crop({ id, alt, x, y, w, h, row = h, sw = SHOT_W }: { id: string; alt: string; x: number; y: number; w: number; h: number; row?: number; sw?: number }) {
  const s = SCREENS.get(id);
  if (!s) return null;
  return (
    <span className="block overflow-hidden rounded-[14px] border border-border bg-background" style={{ aspectRatio: `${w} / ${row}` }}>
      <span className="relative block overflow-hidden" style={{ aspectRatio: `${w} / ${h}` }}>
        <img src={`/shots/${s.img}.jpg`} alt={alt} draggable={false} className="absolute block h-auto max-w-none" style={{ width: `${(sw / w) * 100}%`, left: `${(-x / w) * 100}%`, top: `${(-y / h) * 100}%` }} />
      </span>
    </span>
  );
}

function Qr({ url }: { url: string }) {
  const svg = useMemo(() => renderSVG(url, { border: 2, whiteColor: "#ffffff", blackColor: "#000000" }), [url]);
  return <div role="img" aria-label={`QR 코드 — ${url}`} className="size-[440px] overflow-hidden rounded-[28px] [&>svg]:size-full" dangerouslySetInnerHTML={{ __html: svg }} />;
}

const clamp = (n: number) => Math.max(0, Math.min(DECK.length - 1, n));
const fromHash = () => {
  const s = Number(new URLSearchParams(location.hash.split("?")[1] ?? "").get("s"));
  return Number.isInteger(s) ? clamp(s - 1) : 0;
};
/** 무대를 창에 맞춘다 — 전체 화면에서는 아래 막대를 숨기고 높이를 다 쓴다 */
function fit() {
  const full = !!document.fullscreenElement;
  const h = innerHeight - (full ? 0 : BAR);
  const scale = Math.min(innerWidth / W, h / H);
  return { full, scale, x: (innerWidth - W * scale) / 2, y: (h - H * scale) / 2 };
}

export function About() {
  const [k, setK] = useState(fromHash);
  const [box, setBox] = useState(fit);
  const go = useCallback((d: number) => setK((v) => clamp(v + d)), []);

  useEffect(() => {
    history.replaceState(null, "", `#/about?s=${k + 1}`);
  }, [k]);

  useEffect(() => {
    const onSize = () => setBox(fit());
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (["ArrowRight", "ArrowDown", "PageDown", " ", "Enter"].includes(e.key)) go(1);
      else if (["ArrowLeft", "ArrowUp", "PageUp", "Backspace"].includes(e.key)) go(-1);
      else if (e.key === "Home") setK(0);
      else if (e.key === "End") setK(DECK.length - 1);
      else if (e.key === "f" || e.key === "F") toggleFull();
      else return;
      e.preventDefault();
    };
    addEventListener("resize", onSize);
    document.addEventListener("fullscreenchange", onSize);
    addEventListener("keydown", onKey);
    return () => {
      removeEventListener("resize", onSize);
      document.removeEventListener("fullscreenchange", onSize);
      removeEventListener("keydown", onKey);
    };
  }, [go]);

  return (
    <main className="fixed inset-0 flex flex-col bg-black">
      <h1 className="sr-only">같이 늦게 — 서비스 소개 슬라이드</h1>
      {/* 무대 — 오른쪽 절반을 누르면 다음, 왼쪽 절반은 이전 (키보드는 ← →) */}
      <div className="relative flex-1 overflow-hidden" onClick={(e) => go(e.clientX > innerWidth / 2 ? 1 : -1)}>
        <div className="absolute top-0 left-0 origin-top-left whitespace-nowrap" style={{ width: W, height: H, transform: `translate(${box.x}px, ${box.y}px) scale(${box.scale})` }}>
          {DECK.map((d, i) => (
            <section
              key={d.name}
              aria-roledescription="슬라이드"
              aria-label={`${i + 1}장 ${d.name}`}
              aria-hidden={i !== k}
              inert={i !== k}
              className={cn("absolute inset-0 overflow-hidden bg-background transition-opacity duration-500 motion-reduce:transition-none", i === k ? "deck-on opacity-100" : "pointer-events-none opacity-0")}
            >
              {d.body}
              {!d.plain && (
                <p className="absolute right-[120px] bottom-[50px] text-[22px] text-muted-foreground tabular-nums" aria-hidden>
                  {i + 1}
                </p>
              )}
            </section>
          ))}
        </div>
      </div>
      {!box.full && (
        <nav aria-label="슬라이드 넘기기" className="flex shrink-0 items-center gap-1 border-t border-border bg-background px-2 md:px-3" style={{ height: BAR }}>
          <a href="#/" className="press inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold hover:bg-accent">
            <Home className="size-4" aria-hidden /> 대문
          </a>
          <p className="line-clamp-2 min-w-0 flex-1 text-center wrap-text text-sm text-muted-foreground tabular-nums" aria-live="polite">
            {k + 1} / {DECK.length} · {DECK[k].name}
          </p>
          <Btn label="이전 장" onClick={() => go(-1)} disabled={k === 0}>
            <ChevronLeft className="size-5" aria-hidden />
          </Btn>
          <Btn label="다음 장" onClick={() => go(1)} disabled={k === DECK.length - 1}>
            <ChevronRight className="size-5" aria-hidden />
          </Btn>
          <Btn label="전체 화면 (F)" onClick={toggleFull}>
            <Maximize className="size-5" aria-hidden />
          </Btn>
        </nav>
      )}
    </main>
  );
}

function toggleFull() {
  if (document.fullscreenElement) void document.exitFullscreen();
  else void document.documentElement.requestFullscreen?.();
}

function Btn({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: ReactNode }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} disabled={disabled} className="press flex size-11 shrink-0 items-center justify-center rounded-lg hover:bg-accent disabled:opacity-35">
      {children}
    </button>
  );
}
