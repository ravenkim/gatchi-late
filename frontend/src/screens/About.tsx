// 서비스 소개 — 발표용 16:9 슬라이드 15장. ← → · Space · 화면 탭으로 넘기고 F로 전체 화면.
// 2026-12-19에 처음부터 다시 짰다: 대문(screens/Gate.tsx)의 사업 설명 순서 그대로 7분 분량 —
//   표지 → 문제 → 경제 효과(답 먼저) → HOW → 다섯 단계 흐름 → 마스코트 반디 → 역할별 화면 넷(실서버 캡처 public/flow) → 돈·단계 → 골목에서 상권으로 → 구성·예산 → 출처 → 마무리
// 숫자·표는 대문과 같은 곳(demo.json · lib/model.ts · lib/budget.ts · Gate.tsx의 FLOW·STAGES·GROW·TIERS)에서 읽는다.
// 기획: docs/product-plan.md §5.7 · 화면: docs/design-system.md §8.8 · 대본: docs/demo-script.md
import { ArrowRight, ChevronLeft, ChevronRight, Expand, MoonStar, Stamp, Store, TrendingUp, X } from "lucide-react";
import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { renderSVG } from "uqr";
import { Button } from "@/components/ui/button";
import { Mascot, type Pose } from "@/app/Mascot";
import { ThemePicker } from "@/app/ThemePicker";
import { cn } from "@/lib/utils";
import { BUDGET, popupRevenue, sum, totalMM } from "@/lib/budget";
import { AGGLO, DISPLACEMENT, economy, netOf, pct } from "../lib/model";
import { MIN_TEAMS } from "../lib/match";
import placePhotos from "../data/place-photos.json";
import { demo } from "../store";
import { SAMCHEONG_PUBLIC_N, SEONGSU_PUBLIC_N } from "../lib/addedShops";
import { FLOW, GROW, GROW_DOTS, localPays, nAlley, nLocalWon, SAMPLE, SPLIT, STAGES, TIERS, wk } from "./Gate";

const W = 1920, H = 1080;
const eok = (v: number) => `${Math.round(v / 1e8).toLocaleString("ko-KR")}억`;
const eok1 = (v: number) => `${(v / 1e8).toLocaleString("ko-KR", { maximumFractionDigits: 1, minimumFractionDigits: 1 })}억`;

/** src: 그 장의 숫자·그림이 어디서 왔는지 — 장 맨 아래 한 줄로 늘 같은 자리에 */
type Slide = { title: string; body: ReactNode; src?: ReactNode };

/** 큰 제목은 발표자가 그대로 읽는 합니다체 한 문장. 장 이름 같은 작은 눈썹 글씨는 두지 않는다 */
const Title = ({ children }: { children: ReactNode }) => (
  <h2 className="min-w-0 wrap-text text-[68px] leading-[82px] font-bold tracking-[-0.03em]">{children}</h2>
);

const Big = ({ n, unit, label }: { n: ReactNode; unit: string; label: ReactNode }) => (
  <div>
    <p className="whitespace-nowrap text-[168px] leading-[1] font-extrabold tracking-[-0.04em] tabular-nums">
      {n}
      <span className="ml-2 text-[68px] tracking-normal">{unit}</span>
    </p>
    <p className="mt-5 text-[34px] leading-[44px] text-muted-foreground">{label}</p>
  </div>
);

const Note = ({ children }: { children: ReactNode }) => <p className="wrap-text text-[28px] leading-[40px] text-muted-foreground">{children}</p>;

/** 실서버 화면 캡처(public/flow/*.webp)의 한 부분 — 원본(iw×ih)에서 (x, y)부터 w×h를 잘라 가로 to px로 보여 준다 */
function Crop({ img, iw, ih, x = 0, y = 0, w, h, to, alt, phone }: { img: string; iw: number; ih: number; x?: number; y?: number; w: number; h: number; to: number; alt: string; phone?: boolean }) {
  const k = to / w;
  return (
    <div data-crop className={cn("relative shrink-0 overflow-hidden bg-card", phone ? "rounded-[36px] border-[5px] border-border" : "rounded-[24px] border-2 border-border")} style={{ width: to, height: Math.round(h * k), boxSizing: "content-box" }}>
      <img src={`/flow/${img}.webp`} alt={alt} width={iw} height={ih} decoding="sync" className="absolute max-w-none" style={{ width: iw * k, height: ih * k, left: -x * k, top: -y * k }} />
    </div>
  );
}

/** 캡처 아래 설명 — 굵은 한 줄 · 흐린 한 줄 */
const Cap = ({ t, children, small }: { t: ReactNode; children?: ReactNode; small?: boolean }) => (
  <figcaption className="mt-5 whitespace-nowrap">
    <b className={cn("block", small ? "text-[28px] leading-[38px]" : "text-[34px] leading-[44px]")}>{t}</b>
    {children && <span className={cn("block text-muted-foreground", small ? "text-[21px] leading-[30px]" : "text-[25px] leading-[36px]")}>{children}</span>}
  </figcaption>
);

// 기업 팝업은 빈 점포 기간 공고(1주·1달)뿐이다 — '가게 앞 그 밤' 공고는 2026-12-18 밤에 뺐다. 대문 FLOW·STAGES에 남은 옛 문구는 슬라이드에서 지금 화면대로 바꿔 읽는다
const NOW_COPY: Record<string, string> = {
  "빈 점포는 기간 단위, 가게 앞 자리는 그 밤 하루 · 시장가": "빈 점포 1주·1달 공고에 모집 마감 전 미리 신청 · 시장가",
  "빈 점포 · 가게 앞 팝업 자리 입찰": "켜진 상권의 빈 점포(1주·1달) 팝업 입찰",
};
const now = (t: string) => NOW_COPY[t] ?? t;

const Next = ({ className }: { className?: string }) => <ArrowRight className={cn("size-12 shrink-0 text-muted-foreground", className)} aria-hidden />;

function SBar({ label, v, className }: { label: string; v: number; className: string }) {
  return (
    <div className="mb-6 grid grid-cols-[90px_1fr_150px] items-center gap-6">
      <span className="text-[34px] font-semibold">{label}</span>
      <span className="h-10 overflow-hidden rounded-full bg-secondary" role="img" aria-label={`${label} ${pct(v)} 남음`}>
        <span className={cn("block h-full rounded-full", className)} style={{ width: `${Math.max(3, Math.min(100, v * 100))}%` }} />
      </span>
      <span className="text-right text-[64px] leading-none font-extrabold tabular-nums">{pct(v)}</span>
    </div>
  );
}

// 반디 포즈 6종과 나오는 곳 — docs/design-system.md §2.2
const POSES: [Pose, string, string][] = [
  ["wave", "손 흔들기", "대문 · 반디의 첫 질문"],
  ["think", "동전 안고 고민", "내 위치 확인 · 빈 입찰 목록"],
  ["cheer", "두 팔 들고 환호", "신청·동참 완료 · 발표 화면"],
  ["map", "지도 펼쳐 보기", "어디로 갈까 · 결과 없음"],
  ["watch", "망원경으로 보기", "대문 — 운영 방식"],
  ["sleep", "불빛 안고 졸기", "일찍 닫는 밤 · 빈 화면"],
];

// 12장 칸 설명 — 대문 GROW의 설명을 슬라이드 한 줄로 줄인 것
const GROW_LINE = [`${MIN_TEAMS}곳이 테마로 신청하면 켜집니다`, "켜진 가게가 늘수록 손님이 더 씁니다", "상권 전체가 밤에도 여는 곳이 됩니다"];

// 출처 장 — docs/data-sources.md에 적은 것만. 새 데이터·그림을 넣으면 그 문서와 이 목록을 같이 고친다 (대문 맨 아래 REFS와 같은 내용을 짧게)
const SOURCES: { h: string; items: [string, string][] }[] = [
  {
    h: "서울 열린데이터광장",
    items: [
      ["상권분석서비스 추정매출·점포·길단위인구·영역", `${demo.meta.quarter} · 사장님 손익 · 유동인구 대비 매출 분석`],
      ["실시간 도시데이터 (121장소)", "오늘 밤 인구 예보 · 핫플 혼잡 — 5분마다"],
      ["문화행사 정보", "오늘 저녁 행사 · 사장님 행사 지역 동참 — 30분마다"],
      ["지하철 막차 · 역 위치 (2~9호선 355역)", "집 가는 막차 · 마지막 주문 시각"],
      ["버스 정류장별 승하차 · 정류소 위치", "막차를 놓쳤을 때 심야버스 14개 노선"],
      ["야경명소 정보 (51곳)", "야경 보기 좋은 곳"],
      ["일반·휴게음식점 인허가 (종로구·성동구)", `삼청동 ${SAMCHEONG_PUBLIC_N}곳 · 성수동 ${SEONGSU_PUBLIC_N.toLocaleString("ko-KR")}곳 가게 위치·업종`],
      ["생활인구 (250m)", "실증에서 켜진 밤과 아닌 밤 비교"],
    ],
  },
  {
    h: "계산에 쓴 논문 · 통계 · 지침",
    items: [
      ["Koster 외 (2019), Journal of Urban Economics 114", `같이 열면 오르는 비율 · 탄력성 ${AGGLO.range} 가운데 ${AGGLO.elasticity}`],
      ["Gonzalez-Navarro·이재철·이수진 워킹페이퍼", `옮겨 온 소비 ${(DISPLACEMENT.evidence * 100).toFixed(1)}% — 유사 업종 연구`],
      ["한국은행 2020년 기준년 산업연관표 · 고용표", "생산 · 부가가치 · 취업 유발계수"],
      ["부가가치세법 · 지방세법", "부가세율 · 의제매입세액 · 지방소비세"],
      ["영국 HCA Additionality Guide 4판 (2014)", `옮겨 온 소비 표준값 ${pct(DISPLACEMENT.standard)}와 비교`],
      ["2026년 최저임금 고시 (고용노동부)", "연장 영업 인건비"],
      ["KOSA 2026 SW기술자 평균임금 · SW사업 대가산정 가이드", "단계별 예산 — 투입공수 방식"],
      ["서울시 별밤서울 · 달빛야장 보도 · 솔라피 공개 요금", "예산 비교 · 알림 문자 단가"],
    ],
  },
  {
    h: "지도 · 3D · 사진 · 그림",
    items: [
      ["국토교통부 GIS건물통합정보 (브이월드)", "삼청동 3D 건물 1,180동 윤곽·높이"],
      ["© OpenStreetMap contributors (ODbL)", "도로 · 핫플 지역 건물 · 장소 이름"],
      ["AWS Terrain Tiles (SRTM 등) · Esri 지도 타일", "3D 지형 경사 · 공고 약도 바탕"],
      ["위키백과 · 위키미디어 공용", `핫플·야경명소 사진 ${Object.keys(placePhotos).length}곳 — 사진마다 작가 표기`],
      ["FLUX.1 schnell 생성 (Apache-2.0)", "마스코트 반디 · 장소 분류 그림 5장 — 실제 사진 아님"],
      ["화면 캡처 · 구성도", "팀이 실서버를 직접 찍고, 구성도는 코드로 그림"],
      ["Pretendard (SIL OFL)", "글꼴"],
    ],
  },
];

function slides(origin: string): Slide[] {
  const S = demo.seoul;
  const SC = S.rows.find((r) => r.cd === demo.alley.cd) ?? demo.alley;
  const disp = DISPLACEMENT.evidence;
  const net = netOf(S.missedYear, disp);
  const eco = economy(net, demo.model.foodCostRate);
  const ecoStd = economy(netOf(S.missedYear, DISPLACEMENT.standard), demo.model.foodCostRate);
  const run = sum(BUDGET[2]);
  const qr = renderSVG(origin, { border: 1, whiteColor: "#ffffff", blackColor: "#000000" });
  const srcBase = <>서울시 상권분석서비스 추정매출·점포·길단위인구 {demo.meta.quarter} (서울 열린데이터광장)</>;
  const shot = <>화면은 실서버를 직접 찍은 캡처 · 가게·신청은 예시</>;

  return [
    {
      // 첫 장은 제출 페이지 썸네일 — 가로 300px로 줄여도 이름과 한 줄이 읽히게, 작은 글씨는 두지 않는다
      title: "같이 늦게",
      body: (
        <div className="flex h-full items-center justify-between gap-10">
          <div>
            <h1 className="text-[236px] leading-[1] font-extrabold tracking-[-0.05em]">같이 늦게</h1>
            <p className="mt-14 text-[58px] leading-[82px] font-semibold text-muted-foreground">
              혼자 문을 열어 봤자 의미 없는 가게,
              <br />
              <span className="font-bold text-lit">다 같이 열면</span> <b className="text-foreground">상권</b>이 되고, <b className="text-foreground">핫플</b>이 됩니다!
            </p>
          </div>
          <Mascot pose="wave" eager className="w-[470px] shrink-0" />
        </div>
      ),
    },
    {
      title: "문제",
      src: <>{srcBase} · 서울 저녁 외식 상권 {S.dinner}곳 팀 분석</>,
      body: (
        <div className="flex h-full flex-col justify-between">
          <div className="flex items-start justify-between gap-10">
            <Title>
              몇몇 지역은 밖에 사람들이 남아 있는데도,
              <br />
              가게들이 일찍 문을 닫습니다
            </Title>
            <Mascot pose="sleep" eager className="w-[190px] shrink-0" />
          </div>
          <div className="grid grid-cols-[1.1fr_1fr] items-end gap-24">
            <div>
              <p className="whitespace-nowrap text-[210px] leading-[1] font-extrabold tracking-[-0.04em] tabular-nums">
                {eok(S.missedYear)}
                <span className="ml-2 text-[80px] tracking-normal">원</span>
              </p>
              <p className="mt-7 text-[34px] leading-[48px] text-muted-foreground">
                유동인구 대비 매출이 적은 상권 {S.closed}곳에서
                <br />
                해마다 더 생길 수 있는 밤 매출
              </p>
            </div>
            <figure>
              <figcaption className="mb-8 text-[32px] font-semibold text-muted-foreground">삼청동 · 밤 9시 이후, 저녁 대비</figcaption>
              <SBar label="사람" v={SC.popRet} className="bg-foreground" />
              <SBar label="매출" v={SC.salesRet} className="bg-negative" />
              <p className="mt-8 text-[34px] leading-[46px] font-semibold">사람은 남는데, 문 연 가게가 모자랍니다</p>
            </figure>
          </div>
          <Note>저녁 17~21시 대비 밤 21~24시, 시간당 기준 · 서울 저녁 외식 상권 {S.dinner}곳 가운데 {S.closed}곳</Note>
        </div>
      ),
    },
    {
      // 두괄식 — 문제 바로 다음에 답(경제 효과)을 먼저 (대문과 같은 순서)
      title: "경제 효과",
      src: <>서울시 상권분석서비스 추정매출 {demo.meta.quarter} · 한국은행 2020년 기준년 산업연관표·고용표 · 부가가치세법·지방세법 · Gonzalez-Navarro·이재철·이수진 워킹페이퍼(유사 업종 연구) · 계산식 lib/model.ts</>,
      body: (
        <div className="flex h-full flex-col justify-between">
          <Title>
            이 골목 가게들이 활성화되면,
            <br />
            활성화하는 데 사용한 돈보다 세금과 일자리가 더 늘어납니다
          </Title>
          <div className="grid grid-cols-3 gap-14">
            <Big n={eok(net)} unit="원" label="새로 생기는 밤 매출 · 해마다" />
            <Big n={eok(eco.vat)} unit="원" label="부가세 · 해마다" />
            <Big n={Math.round(eco.jobs).toLocaleString("ko-KR")} unit="명" label="일자리" />
          </div>
          <div className="flex items-center gap-9 whitespace-nowrap text-[32px] leading-[42px]">
            {[
              ["밤 매출 여지", `연 ${eok(S.missedYear)}원`],
              ["옮겨 온 소비를 먼저 뺌", `− ${(disp * 100).toFixed(1)}%`],
              ["순증", `${eok(net)}원`],
              ["산업연관표 · 세법으로", `부가세 ${eok(eco.vat)}원 · 일자리 ${Math.round(eco.jobs).toLocaleString("ko-KR")}명`],
            ].map(([k, v], i) => (
              <Fragment key={k}>
                {i > 0 && <ArrowRight className="size-9 shrink-0 text-muted-foreground" aria-hidden />}
                <p>
                  <span className="block text-[24px] leading-[34px] text-muted-foreground">{k}</span>
                  <b className="tabular-nums">{v}</b>
                </p>
              </Fragment>
            ))}
          </div>
          <Note>
            옮겨 온 소비를 영국 정부 표준 {pct(DISPLACEMENT.standard)}로 잡아도 부가세 {eok(ecoStd.vat)}원 · 일자리 {Math.round(ecoStd.jobs).toLocaleString("ko-KR")}명 · 153곳 플랫폼 운영비는 해마다 {eok1(run)}원
          </Note>
        </div>
      ),
    },
    {
      title: "해결",
      body: (
        <div className="flex h-full flex-col justify-between">
          <div className="flex items-end justify-between gap-10">
            <Title>{MIN_TEAMS}곳이 모이면, 골목이 켜집니다</Title>
            <p className="text-[190px] leading-[0.85] font-extrabold tracking-[-0.04em]" aria-hidden>HOW?</p>
          </div>
          <ol className="flex items-start gap-6">
            {([
              [Store, "사장님들끼리 연장 영업을 신청!", `${MIN_TEAMS}곳 이상이 테마·혜택 한 줄로 묶어 한 번에`, false],
              [Stamp, "서울시 공무원 승인", "담당 공무원이 신청을 확인합니다", false],
              [MoonStar, "켜진 골목 공개", "손님은 오늘의 테마를 보고 찾아옵니다", true],
            ] as const).map(([Icon, t, d, lit], i) => (
              <Fragment key={t}>
                {i > 0 && <li className="flex h-40 items-center" aria-hidden><Next /></li>}
                <li className="flex flex-1 flex-col items-center text-center whitespace-nowrap">
                  <span className={cn("flex size-40 items-center justify-center rounded-full", lit ? "bg-lit text-lit-foreground shadow-[0_0_72px_var(--lit-soft)]" : "bg-secondary")}>
                    <Icon className="size-[72px]" aria-hidden />
                  </span>
                  <b className="mt-8 block text-[40px] leading-[50px]">{t}</b>
                  <span className="mt-2 block text-[28px] leading-[40px] text-muted-foreground">{d}</span>
                </li>
              </Fragment>
            ))}
          </ol>
          <ul className="grid">
            {[
              ["사장님끼리, 테마로", `근처 사장님들과 테마·혜택을 정해, ${MIN_TEAMS}곳 이상이서 대표가 한 번에 신청합니다`],
              ["너도 나도 동참", "주변에 열린 이벤트에 내 가게도 참여할 수 있고, 서울시 행사 근처는 바로 켜집니다"],
              ["WHY? 세금 혜택", "한 해에 일정 횟수 이상 연장 영업을 신청하면 세금 혜택을 주자고 제안합니다"],
            ].map(([k, v]) => (
              <li key={k} className="flex items-baseline gap-8 border-t border-border py-4 whitespace-nowrap">
                <b className="w-[310px] shrink-0 text-[32px] leading-[44px]">{k}</b>
                <span className="text-[28px] leading-[40px] text-muted-foreground">{v}</span>
              </li>
            ))}
          </ul>
        </div>
      ),
    },
    {
      // 발표 순서 그대로 — 상인 → 시민 → 서울시 → 기업 → 그러면 (대문 다섯 단계와 같은 FLOW)
      title: "흐름",
      body: (
        <div className="flex h-full flex-col justify-between">
          <Title>
            상인이 테마로 켜고, 시민이 모이면,
            <br />
            서울시가 고르고, 기업이 들어옵니다
          </Title>
          <ol aria-label="골목이 켜지는 다섯 단계">
            {FLOW.map((f) => (
              <li key={f.who} className="grid grid-cols-[80px_280px_1fr] items-center gap-x-9 border-t border-border px-8 py-[18px] whitespace-nowrap">
                <span className={cn("flex size-20 items-center justify-center rounded-full", f.lit ? "bg-lit text-lit-foreground" : "bg-secondary")}>
                  <f.icon className="size-10" aria-hidden />
                </span>
                <b className="text-[40px] leading-[50px]">{f.who}</b>
                <span>
                  <b className="block text-[36px] leading-[46px]">{f.what}</b>
                  <span className="block text-[25px] leading-[36px] text-muted-foreground">{now(f.how)}</span>
                </span>
              </li>
            ))}
            {/* 다섯째 — 네 주체가 움직인 끝. 색을 뒤집어 도착점으로 (불빛 색은 쓰지 않는다) */}
            <li className="mt-3 grid grid-cols-[80px_280px_1fr] items-center gap-x-9 rounded-[32px] bg-foreground px-8 py-6 text-background whitespace-nowrap">
              <span className="flex size-20 items-center justify-center rounded-full bg-background/15">
                <TrendingUp className="size-10" aria-hidden />
              </span>
              <b className="text-[40px] leading-[50px]">그러면</b>
              <span>
                <b className="flex items-center gap-4 text-[48px] leading-[58px] font-extrabold tracking-[-0.03em]">
                  완전 핫플
                  <ArrowRight className="size-10 text-background/60" aria-hidden />
                  경제 활성화
                </b>
                <span className="block text-[25px] leading-[36px] text-background/75">밤에도 붐비는 골목이 되고, 매출과 세금 · 일자리가 늘어납니다</span>
              </span>
            </li>
          </ol>
        </div>
      ),
    },
    {
      title: "마스코트",
      src: <>FLUX.1 schnell (Apache-2.0)로 팀이 생성 — 실제 인물·사진 아님</>,
      body: (
        <div className="grid h-full grid-cols-[1fr_1.3fr] items-center gap-16">
          <div className="flex h-full flex-col justify-between">
            <Title>
              모이면 환해지는 불빛,
              <br />
              반딧불이 반디입니다
            </Title>
            <p className="text-[44px] leading-[60px] font-semibold">
              한 마리 불빛은 작지만
              <br />
              여럿이 모이면 밤이 환해져요.
            </p>
            <ul className="grid gap-6 text-[28px] leading-[38px] text-muted-foreground">
              {[
                ["‘같이 늦게’의 뜻 그대로", "가게 하나하나가 반딧불, 모이면 골목이 켜집니다"],
                ["화면에서 묻는 것은 반디가", "사장님에게는 동을, 손님에게는 집을 묻습니다"],
                ["상황마다 다른 몸짓", "한 화면에 하나만, 정보는 가리지 않게"],
              ].map(([k, v]) => (
                <li key={k}><b className="block text-[32px] leading-[42px] text-foreground">{k}</b>{v}</li>
              ))}
            </ul>
            <p className="text-[24px] text-muted-foreground">오리지널 캐릭터 · 같은 프롬프트·시드에 포즈만 바꿔 6장</p>
          </div>
          <ul className="grid grid-cols-3 gap-x-6 gap-y-12">
            {POSES.map(([pose, what, where]) => (
              <li key={pose} className="flex flex-col items-center whitespace-nowrap text-center">
                <Mascot pose={pose} eager className="size-[250px]" />
                <p className="mt-2 text-[28px] leading-[36px] font-bold">{what}</p>
                <p className="mt-1 text-[22px] leading-[30px] text-muted-foreground">{where}</p>
              </li>
            ))}
          </ul>
        </div>
      ),
    },
    {
      title: "사장님 화면",
      src: <>{shot} · 서울시 상권분석서비스 {demo.meta.quarter} · 서울시 실시간 도시데이터 · 지하철 막차 시간표 (서울 열린데이터광장)</>,
      body: (
        <div className="flex h-full flex-col justify-between">
          <Title>사장님은 동만 고르면, 밤에 열 만한지부터 봅니다</Title>
          <div className="flex items-start justify-between">
            <figure style={{ width: 834 }}>
              <Crop img="o-2-hub" iw={1200} ih={2000} x={130} y={1125} w={940} h={580} to={830} alt="사장님 화면: 삼청동은 야간 영업을 추천합니다. 밤에 남는 사람 62%, 밤에 남는 매출 9%, 서울 저녁 외식 상권 480곳 산점도에서 삼청동만 밝게" />
              <Cap t="우리 동네 한 장 — “삼청동은 야간 영업을 추천합니다”">밤에 남는 사람 {pct(SC.popRet)} &gt; 매출 {pct(SC.salesRet)} · 몇 시까지 열지는 막차 시각으로</Cap>
            </figure>
            <figure style={{ width: 834 }}>
              <Crop img="o-3-apply" iw={1200} ih={818} x={130} y={90} w={940} h={580} to={830} alt="사장님 화면: 주변 사장님들과 신청하기. 테마, 신청 가게 리스트, 기간과 마감을 차례로 적고, 오른쪽에 가게당 평소 하루 매출보다 약 4.2% 더" />
              <Cap t="주변 사장님들과 신청하기 — 테마 → 가게 → 기간">맨 위 큰 숫자가 ‘가게당 평소 하루 매출보다 약 N% 더’</Cap>
            </figure>
          </div>
          <Note>대표 포함 {MIN_TEAMS}곳이 모이면 서울시 ‘신청 승인’으로 올라갑니다 · 열린 이벤트에는 [참여하기] 한 번으로</Note>
        </div>
      ),
    },
    {
      title: "일반 사용자 화면",
      src: <>{shot} · 서울시 실시간 도시데이터 · 문화행사 · 지하철 막차 시간표 (서울 열린데이터광장) · 지도 © OpenStreetMap contributors · AWS Terrain Tiles</>,
      body: (
        <div className="flex h-full flex-col justify-between">
          <Title>손님은 오늘 켜진 골목을 찾고, 막차 전 마지막 주문까지 봅니다</Title>
          <ol className="flex items-start justify-between">
            {([
              ["g-1-home", 1039, 0, "집", "처음 한 번, 반디가 묻습니다"],
              ["g-3-browse", 1209, 0, "지역", "오늘 여는 상권이 먼저"],
              ["g-4-recs", 1572, 0, "추천", "그 근처 늦게까지 하는 상권"],
              ["g-5-spot", 2400, 705, "상권 지도", "3D 불빛 기둥 · 핫플 보기"],
              ["g-5-spot", 2400, 0, "막차", "막차 · 출발 권장 · 마지막 주문"],
            ] as const).map(([img, ih, y, t, d], i) => (
              <Fragment key={t}>
                {i > 0 && <li className="flex h-[540px] items-center" aria-hidden><ChevronRight className="size-11 text-muted-foreground" /></li>}
                <li>
                  <figure style={{ width: 300 }}>
                    <Crop phone img={img} iw={480} ih={ih} y={y} w={480} h={891} to={290} alt={`일반 사용자 화면 ${i + 1}단계 ${t}: ${d}`} />
                    <Cap small t={t}>{d}</Cap>
                  </figure>
                </li>
              </Fragment>
            ))}
          </ol>
        </div>
      ),
    },
    {
      title: "서울시 화면",
      src: <>{shot} · 건물·도로 © OpenStreetMap contributors (ODbL) · 지형 AWS Terrain Tiles · 가게 성동구·종로구 음식점 인허가 · 서울시 상권분석서비스</>,
      body: (
        <div className="flex h-full flex-col justify-between">
          <Title>서울시는 신청을 승인하고, 켜진 상권의 빈 점포를 공모합니다</Title>
          <div className="flex items-start justify-between">
            <figure style={{ width: 944 }}>
              <Crop img="c-1-twin" iw={1200} ih={750} w={1200} h={750} to={940} alt="서울시 화면: 성수카페거리 3D 관제. 사장님들이 신청한 이벤트 묶음이 색 구역으로 묶여 있고 불빛 기둥이 서 있다. 왼쪽 위 카드에 지금 켜진 상권, 오른쪽 패널에 이벤트 목록" />
              <Cap t="3D 관제 — 켜진 상권의 오늘 밤">실제 건물·지형 위에 이벤트 묶음마다 색 구역 · 21시~새벽 2시 시각 막대</Cap>
            </figure>
            <div className="grid gap-7" style={{ width: 734 }}>
              <figure>
                <Crop img="c-2-approve" iw={1200} ih={1378} x={130} y={150} w={940} h={268} to={730} alt="서울시 화면: 신청 승인. 달빛 찻집 골목 4곳 신청이 승인 대기로 올라와 있고 승인·반려 버튼이 있다" />
                <Cap small t="신청 승인 — 승인해야 켜집니다">{MIN_TEAMS}곳이 모인 신청을 확인하고 [승인]하면 손님 화면에 켜집니다</Cap>
              </figure>
              <figure>
                <Crop img="c-5-post" iw={1200} ih={1516} x={130} y={200} w={940} h={245} to={730} alt="서울시 화면: 팝업 공고 추가. 사장님들이 켠 상권 삼청동, 성수역, 성수동카페거리 가운데서 고른다" />
                <Cap small t="팝업 공고 — 사장님들이 켠 상권에서 고르기">활성화된 상권 보기 → 골목 고르기 → 빈 점포에 기업 공모</Cap>
              </figure>
            </div>
          </div>
        </div>
      ),
    },
    {
      // 대문 '빈 점포는 동네 주민과 기업들의 팝업으로' + 기업 화면
      title: "기업 화면",
      src: <>{shot} · 신청자·입찰가는 예시, 나누는 비율은 팀이 잡은 값 · 약도 Esri · © OpenStreetMap contributors</>,
      body: (
        <div className="flex h-full flex-col justify-between">
          <Title>빈 점포는 동네 주민과 기업들의 팝업으로 채웁니다</Title>
          <div className="flex items-start justify-between">
            <div style={{ width: 540 }}>
              <p className="mb-4 text-[26px] font-semibold text-muted-foreground">한 골목의 팝업 6자리 (예시)</p>
              <ul className="grid grid-cols-6 gap-3" aria-label="자리 6개 — 골목 가게 3, 동네 마켓 셀러 1, 기업 2">
                {(["alley", "alley", "alley", "local", "brand", "brand"] as const).map((t, i) => {
                  const T = TIERS[t];
                  return (
                    <li key={i} className={cn("flex aspect-square items-center justify-center rounded-2xl", T.cell)}>
                      <T.icon className="size-9" aria-hidden />
                    </li>
                  );
                })}
              </ul>
              <ul className="mt-6 grid gap-3">
                {(["alley", "local", "brand"] as const).map((t) => {
                  const T = TIERS[t];
                  return (
                    <li key={t} className="flex items-start gap-4">
                      <span className={cn("mt-1 flex size-10 shrink-0 items-center justify-center rounded-xl", T.cell)}>
                        <T.icon className="size-6" aria-hidden />
                      </span>
                      <span className="min-w-0">
                        <b className="block text-[30px] leading-[40px]">{T.label}</b>
                        <span className="block wrap-text text-[23px] leading-[32px] text-muted-foreground">{T.rule}</span>
                      </span>
                    </li>
                  );
                })}
              </ul>
              <p className="mt-6 mb-3 text-[26px] font-semibold">기업 낙찰금 {wk(SAMPLE.brandTotal)}원이 가는 곳 <span className="font-normal text-muted-foreground">· 1주</span></p>
              <span className="flex h-6 overflow-hidden rounded-full bg-secondary" role="img" aria-label={SPLIT.map((x) => `${x.k} ${wk(x.v)}원`).join(", ")}>
                {SPLIT.map((x) => (
                  <span key={x.k} className={x.cls} style={{ width: `${(x.v / SAMPLE.brandTotal) * 100}%` }} />
                ))}
              </span>
              <ul className="mt-3 grid text-[22px] leading-[32px]">
                {SPLIT.map((x) => (
                  <li key={x.k} className="flex items-center gap-3">
                    <span className={cn("size-3.5 shrink-0 rounded-full", x.cls)} aria-hidden />
                    <span className="min-w-0 flex-1 wrap-text text-muted-foreground">{x.k}</span>
                    <b className="tabular-nums">{wk(x.v)}</b>
                  </li>
                ))}
              </ul>
            </div>
            <figure style={{ width: 518 }}>
              <Crop img="b-1-notices" iw={1200} ih={812} x={140} y={322} w={456} h={390} to={514} alt="기업 화면: 열린 공고. 삼청동 빈 점포 두 곳의 30밤 기간 공고에 입찰가를 적고 미리 신청하기를 누른다" />
              <Cap small t="열린 공고 — 미리 신청">켜진 상권의 빈 점포 1주·1달 공고에 입찰가를 적습니다</Cap>
            </figure>
            <figure style={{ width: 604 }}>
              <Crop img="b-2-detail" iw={1200} ih={1768} x={140} y={272} w={532} h={390} to={600} alt="기업 화면: 삼청동 팝업 공고 상세의 위치 약도. 빈 점포 두 곳과 안국역 방향이 표시되어 있다" />
              <Cap small t="공고 상세 — 약도 · 부스 정보">가장 가까운 역, 면적·전기·운영 시간까지 보고 정합니다</Cap>
            </figure>
          </div>
          <Note>골목 가게 {nAlley}곳이 먼저(무료), 동네 마켓 셀러는 추첨 {nLocalWon}팀 · 자리료 중 {wk(localPays)}원만, 기업은 남은 자리만 시장가로 받습니다</Note>
        </div>
      ),
    },
    {
      title: "돈 · 단계",
      src: <>서울시 상권분석서비스 {demo.meta.quarter} (서울 열린데이터광장) — 대상 상권 수는 상권별 밤 인구·매출 유지율 팀 분석</>,
      body: (
        <div className="flex h-full flex-col justify-between">
          <div className="flex items-start justify-between gap-10">
            <Title>8곳에서 확인하고, 20곳을 거쳐 서울 전체로 넓힙니다</Title>
            <Mascot pose="think" eager className="w-[150px] shrink-0" />
          </div>
          <ol className="grid grid-cols-3 gap-16" aria-label="단계별로 돈을 내는 곳">
            {STAGES.map((s) => (
              <li key={s.step} className="whitespace-nowrap">
                <p className="flex items-baseline gap-4">
                  <b className="text-[56px] leading-[64px] tracking-[-0.03em]">{s.step}</b>
                  <span className="text-[28px] font-semibold text-muted-foreground">{s.when}</span>
                </p>
                <p className="mt-2 text-[22px] leading-[32px] text-muted-foreground">{s.where}</p>
                <ul className="mt-6">
                  {s.pay.map((p) => (
                    <li key={p.who} className="flex items-start gap-5 border-t border-border py-5">
                      <p.icon className="mt-1.5 size-9 shrink-0 text-muted-foreground" aria-hidden />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-baseline gap-x-3 text-[32px] leading-[42px] font-bold">
                          {p.who}
                          {p.first && <span className="text-[22px] font-semibold text-muted-foreground">첫 고객</span>}
                        </span>
                        <span className="block text-[22px] leading-[32px] text-muted-foreground">{now(p.what)}</span>
                        <span className="block text-[26px] leading-[36px] font-semibold">{p.how}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
          <Note>사장님은 신청·동참이 끝까지 무료입니다 · 리포트 구독은 원하는 가게만 받는 부가 수익입니다</Note>
        </div>
      ),
    },
    {
      title: "골목에서 상권으로",
      src: <>{AGGLO.source} — 근처 가게 수에 대한 수입 탄력성 {AGGLO.range} · 점 그림은 예시</>,
      body: (
        <div className="flex h-full flex-col justify-between">
          <Title>하나의 골목에서 하나의 상권으로 넓혀 갑니다</Title>
          <ol className="flex items-start gap-10">
            {GROW.map((g, i) => (
              <Fragment key={g.step}>
                {i > 0 && <li className="flex h-[170px] items-center" aria-hidden><Next /></li>}
                <li className="flex-1">
                  <span className="grid grid-cols-8 gap-4" aria-hidden>
                    {Array.from({ length: GROW_DOTS }, (_, d) => (
                      <span key={d} className={cn("aspect-square rounded-full", g.on.includes(d) ? "bg-lit shadow-[0_0_18px_var(--lit)]" : "bg-foreground/12")} />
                    ))}
                  </span>
                  <b className="mt-10 block text-[56px] leading-[66px] tracking-[-0.03em]">{g.step}</b>
                  <span className="block text-[28px] leading-[40px] font-semibold text-muted-foreground">{g.n}</span>
                  <span className="mt-4 block whitespace-nowrap text-[28px] leading-[40px] text-muted-foreground">{GROW_LINE[i]}</span>
                </li>
              </Fragment>
            ))}
          </ol>
          <Note>밝은 점이 오늘 늦게까지 여는 가게입니다 · {MIN_TEAMS}곳이 함께 열면 혼자일 때의 2배 — 쇼핑거리 연구의 탄력성 {AGGLO.elasticity}, 실증에서 가장 먼저 확인합니다</Note>
        </div>
      ),
    },
    {
      title: "구성 · 예산",
      src: <>KOSA 2026 SW기술자 평균임금 · SW사업 대가산정 가이드(제경비·기술료 상한) · 한국은행 2020년 기준년 산업연관표 · 부가가치세법 — 인원·개월·클라우드 요금은 팀 추정 · 구성도는 팀이 코드로 그림</>,
      body: (
        <div className="flex h-full flex-col justify-between">
          <div className="flex items-start justify-between gap-10">
            <Title>지금은 해커톤용으로, 실증부터는 공공 서비스로 운영합니다</Title>
            <Mascot pose="watch" eager className="w-[130px] shrink-0" />
          </div>
          <div className="flex items-start justify-between">
            {([
              ["now", "지금 · 해커톤", "Vercel 함수 셋 · Upstash Redis · 기기 저장"],
              ["next", "실증부터 · 공공 서비스", "공공 클라우드(CSAP) · PostgreSQL · 문자 인증"],
            ] as const).map(([k, label, d], i) => (
              <Fragment key={k}>
                {i > 0 && <Next className="mt-[200px]" />}
                <figure style={{ width: 800 }}>
                  <img src={`/arch/${k}.png`} width={1920} height={1080} alt={`${label} 구성도: ${d}`} decoding="sync" className="h-auto w-full rounded-[24px] border-2 border-border" />
                  <figcaption className="mt-3 wrap-text text-[24px] leading-[34px] text-muted-foreground">
                    <b className="text-[28px] text-foreground">{label}</b> · {d}
                  </figcaption>
                </figure>
              </Fragment>
            ))}
          </div>
          <div className="grid grid-cols-[repeat(3,minmax(0,1fr))_minmax(0,2.4fr)] items-end gap-10">
            {BUDGET.map((b) => (
              <div key={b.step} className="whitespace-nowrap">
                <p className="text-[24px] leading-[34px] text-muted-foreground">{b.step} · {totalMM(b)} M/M</p>
                <p className="text-[72px] leading-[80px] font-extrabold tracking-[-0.03em] tabular-nums">
                  {eok1(sum(b))}
                  <span className="ml-1 text-[32px] tracking-normal">원</span>
                </p>
              </div>
            ))}
            <div className="grid content-center gap-2 whitespace-nowrap">
              {[
                { k: "플랫폼 운영비 · 해마다", v: run, cls: "bg-foreground", t: eok1(run) },
                { k: "기업 팝업 수수료", v: popupRevenue(), cls: "bg-foreground/50", t: eok1(popupRevenue()) },
                { k: "늘어나는 부가세 (목표)", v: eco.vat, cls: "bg-positive", t: eok(eco.vat) },
              ].map((r) => (
                <div key={r.k} className="grid grid-cols-[270px_1fr_90px] items-center gap-4">
                  <span className="text-[24px] leading-[32px] font-semibold">{r.k}</span>
                  <span className="h-4 overflow-hidden rounded-full bg-secondary" role="img" aria-label={`${r.k} ${r.t}원`}>
                    <span className={cn("block h-full rounded-full", r.cls)} style={{ width: `${(r.v / Math.max(eco.vat, run)) * 100}%` }} />
                  </span>
                  <b className="text-right text-[24px] tabular-nums">{r.t}</b>
                </div>
              ))}
            </div>
          </div>
        </div>
      ),
    },
    {
      title: "출처",
      body: (
        <div className="flex h-full flex-col justify-between">
          <Title>쓴 데이터와 참고한 논문을 모두 밝힙니다</Title>
          <div className="grid grid-cols-3 gap-12">
            {SOURCES.map((g) => (
              <section key={g.h} aria-label={g.h}>
                <h3 className="text-[30px] leading-[40px] font-bold">{g.h}</h3>
                <ul className="mt-3">
                  {g.items.map(([t, d]) => (
                    <li key={t} className="border-t border-border py-[10px] whitespace-nowrap">
                      <b className="block text-[22px] leading-[30px]">{t}</b>
                      <span className="block text-[20px] leading-[28px] text-muted-foreground">{d}</span>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
          <p className="wrap-text text-[24px] leading-[34px] text-muted-foreground">공공누리 출처 표시 · 원문에서 확인한 숫자만 계산에 씁니다 · 함께 읽은 논문·보고서 9건과 링크는 대문 맨 아래, 전체 기록은 docs/data-sources.md</p>
        </div>
      ),
    },
    {
      title: "마무리",
      body: (
        <div className="flex h-full items-center justify-between gap-16">
          <div>
            <h2 className="text-[120px] leading-[1.05] font-extrabold tracking-[-0.04em]">오늘 밤,<br /><span className="text-lit">같이 늦게.</span></h2>
            <p className="mt-10 text-[40px] leading-[54px] font-semibold text-muted-foreground">혼자 열면 손해지만,<br />같이 열면 우리 골목이 켜집니다.</p>
            <p className="mt-8 font-mono text-[40px] text-muted-foreground">{origin.replace(/^https?:\/\//, "")}</p>
          </div>
          <div className="flex items-end gap-6">
            <Mascot pose="cheer" eager className="w-48" />
            <div className="size-[400px] rounded-[32px] bg-white p-5" role="img" aria-label={`데모 주소 ${origin}`} dangerouslySetInnerHTML={{ __html: qr }} />
          </div>
        </div>
      ),
    },
  ];
}

function readSlide(n: number): number {
  const s = Number(new URLSearchParams(location.hash.split("?")[1] ?? "").get("s"));
  return Number.isInteger(s) && s >= 1 && s <= n ? s - 1 : 0;
}

export function About() {
  const origin = location.origin;
  const deck = slides(origin);
  const [i, setI] = useState(() => readSlide(deck.length));
  const stage = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.5);

  const go = useCallback(
    (n: number) => {
      const k = Math.max(0, Math.min(deck.length - 1, n));
      setI(k);
      history.replaceState(null, "", `#/about${k ? `?s=${k + 1}` : ""}`);
    },
    [deck.length],
  );

  useLayoutEffect(() => {
    const fit = () => setScale(Math.min(innerWidth / W, (innerHeight - 64) / H));
    fit();
    addEventListener("resize", fit);
    return () => removeEventListener("resize", fit);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.metaKey || e.ctrlKey || e.altKey) return;
      if (["ArrowRight", "PageDown", " "].includes(e.key)) (e.preventDefault(), go(i + 1));
      else if (["ArrowLeft", "PageUp"].includes(e.key)) (e.preventDefault(), go(i - 1));
      else if (e.key === "Home") go(0);
      else if (e.key === "End") go(deck.length - 1);
      else if (e.key === "f" || e.key === "F") void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.());
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [i, go, deck.length]);

  // 화면 아무 데나 누르면 — 오른쪽 2/3은 다음, 왼쪽 1/3은 이전 (링크·버튼은 제외)
  const onTap = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest("a,button")) return;
    const r = stage.current!.getBoundingClientRect();
    go(e.clientX - r.left < r.width / 3 ? i - 1 : i + 1);
  };

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-background">
      <main ref={stage} className="relative flex flex-1 cursor-pointer items-center justify-center overflow-hidden" onClick={onTap} aria-roledescription="슬라이드 모음" aria-label="같이 늦게 서비스 소개">
        <div style={{ width: W, height: H, transform: `scale(${scale})`, flex: "none" }} className="relative">
          {deck.map((s, k) => (
            <section
              key={s.title}
              aria-roledescription="슬라이드"
              aria-label={`${k + 1} / ${deck.length} — ${s.title}`}
              aria-hidden={k !== i}
              inert={k !== i}
              className={cn("absolute inset-0 px-[96px] py-[88px] transition-[opacity,transform] duration-500 ease-[var(--ease-enter)]", k === i ? "opacity-100" : "pointer-events-none translate-x-6 opacity-0", k < i && "-translate-x-6")}
            >
              {s.body}
              {s.src && <p className="absolute right-[96px] bottom-[30px] left-[96px] truncate text-[20px] text-muted-foreground/80">출처 · {s.src}</p>}
            </section>
          ))}
        </div>
        <p className="sr-only" aria-live="polite">{`${i + 1} / ${deck.length} — ${deck[i].title}`}</p>
      </main>

      <nav aria-label="슬라이드 이동" className="flex h-16 shrink-0 items-center gap-2 border-t border-border/60 px-3 md:px-5">
        <Button asChild variant="ghost" size="icon" aria-label="서비스 소개 닫기">
          <a href="#/"><X className="size-5" aria-hidden /></a>
        </Button>
        <Button variant="ghost" size="icon" onClick={() => go(i - 1)} disabled={i === 0} aria-label="이전 슬라이드"><ChevronLeft className="size-5" aria-hidden /></Button>
        <ol className="mx-auto hidden items-center gap-0.5 md:flex">
          {deck.map((s, k) => (
            <li key={s.title}>
              <button type="button" onClick={() => go(k)} aria-label={`${k + 1}. ${s.title}`} aria-current={k === i ? "step" : undefined} className="flex size-11 items-center justify-center rounded-full">
                <span className={cn("block h-2 rounded-full transition-all", k === i ? "w-6 bg-lit" : "w-2 bg-muted-foreground/40")} />
              </button>
            </li>
          ))}
        </ol>
        <span className="mx-auto text-sm text-muted-foreground tabular-nums md:mx-0">{i + 1} / {deck.length}</span>
        <Button variant="ghost" size="icon" onClick={() => go(i + 1)} disabled={i === deck.length - 1} aria-label="다음 슬라이드"><ChevronRight className="size-5" aria-hidden /></Button>
        <Button variant="ghost" size="icon" className="hidden sm:inline-flex" onClick={() => void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.())} aria-label="전체 화면 (F)"><Expand className="size-5" aria-hidden /></Button>
        <ThemePicker />
      </nav>
    </div>
  );
}
