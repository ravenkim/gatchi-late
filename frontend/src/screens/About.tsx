// 서비스 소개 — 발표용 16:9 슬라이드. ← → · Space · 화면 탭으로 넘기고 F로 전체 화면.
// 기획: docs/product-plan.md §5.7 · 화면: docs/design-system.md §8.8
import { ArrowLeft, ArrowRight, Box, Building2, ChevronLeft, ChevronRight, Cloud, Database, Expand, Flame, Landmark, MoonStar, Radar, Server, Smartphone, Store, X } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { renderSVG } from "uqr";
import { Button } from "@/components/ui/button";
import { Mark } from "@/app/Shell";
import { Mascot, type Pose } from "@/app/Mascot";
import { ThemePicker } from "@/app/ThemePicker";
import { cn } from "@/lib/utils";
import { AGGLO, convAlone, conv, DISPLACEMENT, economy, extension, IO, netOf, pct, TAX } from "../lib/model";
import { MIN_TEAMS } from "../lib/match";
import placePhotos from "../data/place-photos.json";
import { demo } from "../store";
import { SAMCHEONG_PUBLIC_N, SEONGSU_PUBLIC_N } from "../lib/addedShops";

const W = 1920, H = 1080;
const eok = (v: number) => `${Math.round(v / 1e8).toLocaleString("ko-KR")}억`;

/** src: 그 장의 숫자·그림이 어디서 왔는지 — 장 맨 아래 한 줄로 늘 같은 자리에 */
type Slide = { title: string; body: ReactNode; src?: ReactNode };

const Title = ({ kicker, children }: { kicker: string; children: ReactNode }) => (
  <header>
    <p className="text-[28px] font-semibold text-lit">{kicker}</p>
    <h2 className="mt-3 text-[64px] leading-[76px] font-bold tracking-[-0.03em]">{children}</h2>
  </header>
);

const Box2 = ({ icon, title, children, className }: { icon?: ReactNode; title: ReactNode; children?: ReactNode; className?: string }) => (
  <div className={cn("rounded-[32px] border-2 border-border bg-card p-9", className)}>
    {icon && <div className="mb-6 flex size-20 items-center justify-center rounded-3xl bg-secondary text-lit [&_svg]:size-10">{icon}</div>}
    <p className="text-[36px] leading-[44px] font-bold">{title}</p>
    {children && <div className="mt-3 text-[28px] leading-[40px] text-muted-foreground">{children}</div>}
  </div>
);

const Big = ({ n, label, lit }: { n: ReactNode; label: ReactNode; lit?: boolean }) => (
  <div>
    <p className={cn("text-[140px] leading-[1] font-extrabold tracking-[-0.04em] tabular-nums", lit && "text-lit")}>{n}</p>
    <p className="mt-4 text-[32px] text-muted-foreground">{label}</p>
  </div>
);

// 반디 포즈 6종과 나오는 곳 — docs/design-system.md §2.2
const POSES: [Pose, string, string][] = [
  ["wave", "손 흔들기", "대문 · 반디의 첫 질문"],
  ["think", "동전 안고 고민", "내 위치 확인 · 빈 입찰 목록"],
  ["cheer", "두 팔 들고 환호", "신청·동참 완료 · 발표 화면"],
  ["map", "지도 펼쳐 보기", "어디로 갈까 · 결과 없음"],
  ["watch", "망원경으로 보기", "대문 — 운영 방식"],
  ["sleep", "불빛 안고 졸기", "일찍 닫는 밤 · 빈 화면"],
];

const Arrow = () => <ArrowRight className="size-14 shrink-0 text-muted-foreground" aria-hidden />;

/** 운영 계획 — 실증 → 확산 → 플랫폼. 대상 상권 숫자는 demo.seoul.rows(상권분석서비스 분석)에서 */
function Plan() {
  const S = demo.seoul;
  const row = (cd: string) => S.rows.find((r) => r.cd === cd)!;
  const ret = (cd: string) => { const r = row(cd); return `사람 ${pct(r.popRet)} · 매출 ${pct(r.salesRet)}`; };
  const stages: { step: string; when: string; where: ReactNode; how: ReactNode; money: ReactNode; lit?: boolean }[] = [
    {
      step: "1. 실증", when: "2027 봄 · 2주",
      where: <>우수 후보 골목 8곳<br />삼청동 <span className="text-muted-foreground">({ret("3120005")})</span> 포함<br />비교군 을지로3가 <span className="text-muted-foreground">(매출 {pct(row("3120031").salesRet)})</span></>,
      how: <>상인회가 골목마다 가게 모집 · 골목 입구 QR · 약속은 문자 링크로</>,
      money: <>사장님 무료 · 서울시·자치구 실증 사업</>,
    },
    {
      step: "2. 확산", when: "2027 하반기",
      where: <>유동인구 대비 매출이 적은 상권 20곳<br /><span className="text-muted-foreground">서울시 화면의 표가 곧 대상 목록</span></>,
      how: <>자치구가 <b className="text-lit">켜진 가게에만</b>(서울시가 승인한 테마 묶음·행사 지역 동참) 야간 지원금 · 빈 점포는 1주·1달 팝업 공고로</>,
      money: <>자치구 용역 · 기업 팝업 공고 · 카드사 제휴</>,
    },
    {
      step: "3. 플랫폼", when: "2028~",
      where: <>유동인구 대비 매출이 적은 상권 {S.closed}곳 전체<br /><span className="text-muted-foreground">점포 {S.closedStores.toLocaleString("ko-KR")}곳</span></>,
      how: <>POS·결제 앱 안 &lsquo;같이 연장&rsquo; 버튼 — 새 앱 설치 없이</>,
      money: <>POS 라이선스 · 지도 앱 영업 정보 API · 사장님 리포트 구독</>,
    },
  ];
  return (
    <div className="flex h-full flex-col justify-between">
      <Title kicker="운영 계획">우수 후보 8곳에서 시작해 유동인구 대비 매출이 적은 상권 {S.closed}곳 전체로 넓힙니다</Title>
      <div className="flex items-stretch gap-6">
        {stages.map((s, k) => (
          <div key={s.step} className="contents">
            {k > 0 && <ArrowRight className="size-12 shrink-0 self-center text-muted-foreground" aria-hidden />}
            <div className="flex-1 rounded-[32px] border-2 border-border bg-card p-8">
              <p className="text-[36px] leading-[44px] font-bold">{s.step} <span className="text-[26px] font-semibold text-muted-foreground">{s.when}</span></p>
              <dl className="mt-5 grid gap-4 text-[26px] leading-[36px]">
                {([["대상 상권", s.where], ["운영", s.how], ["돈", s.money]] as const).map(([k2, v]) => (
                  <div key={k2} className="border-t border-border pt-3">
                    <dt className="text-[22px] leading-[30px] text-muted-foreground">{k2}</dt>
                    <dd className="mt-1 font-semibold">{v}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        ))}
      </div>
      <div className="grid gap-1 text-[26px] leading-[36px] text-muted-foreground">
        <p>팝업 공고는 서울시가 켜진 상권의 빈 점포를 1주·1달로 — <b className="text-foreground">골목 가게 먼저 → 동네 마켓 셀러 추첨 → 기업 시장가</b></p>
        <p>우리가 맡는 일: 동네별 야간 영업 추천·매출 예측 · 테마 신청 매칭·동참 · 켜진 가게 공개 — 상인회는 모집, 서울시·자치구는 신청 승인·행사·지원</p>
      </div>
    </div>
  );
}

function slides(origin: string): Slide[] {
  const A = demo.alley, S = demo.seoul;
  const qr = renderSVG(origin, { border: 1, whiteColor: "#ffffff", blackColor: "#000000" });
  return [
    {
      title: "같이 늦게",
      body: (
        <div className="flex h-full items-center justify-between">
          <div>
            <p className="flex items-center gap-4 text-[32px] font-semibold text-muted-foreground"><Mark className="size-14" />2026 서울 야간경제 해커톤 · 01 골목 연결</p>
            <h1 className="mt-10 text-[200px] leading-[1] font-extrabold tracking-[-0.05em]">같이 늦게</h1>
            <p className="mt-10 text-[48px] leading-[64px] text-muted-foreground">
              혼자 문을 열어 봤자 의미 없는 가게,<br />
              <span className="font-bold text-lit">다 같이 열면</span> <b className="text-foreground">상권</b>이 되고, <b className="text-foreground">핫플</b>이 됩니다!
            </p>
          </div>
          <Mascot pose="wave" eager className="w-[520px]" />
        </div>
      ),
    },
    {
      title: "문제",
      src: <>서울시 상권분석서비스 추정매출·점포·길단위인구 {demo.meta.quarter} (서울 열린데이터광장) · 서울 저녁 외식 상권 {S.dinner}곳 팀 분석</>,
      body: (
        <div className="flex h-full flex-col justify-between">
          <Title kicker="문제">혼자 늦게 열면 손해라, 골목 가게들이 일찍 문을 닫습니다</Title>
          <div className="grid grid-cols-3 items-start gap-16">
            <Big n={pct(A.popRet)} label="밤 9시 이후 삼청동에 남는 사람 (저녁 대비)" />
            <Big n={pct(A.salesRet)} label="같은 시간 남는 외식 매출" lit />
            <Big n={`${S.closed}곳`} label={`서울 저녁 외식 상권 ${S.dinner}곳 중 '유동인구 대비 매출이 적은 상권'`} />
          </div>
          <p className="text-[28px] text-muted-foreground">저녁 17~21시 대비 밤 21~24시, 시간당 기준</p>
        </div>
      ),
    },
    {
      title: "해결",
      body: (
        <div className="flex h-full flex-col justify-between">
          <Title kicker="해결">오늘 열면 얼마 더 파는지 보여 주고, 함께 여는 길을 두 가지로 엽니다</Title>
          <div className="flex items-center gap-8">
            <Box2 className="flex-1" icon={<Store />} title="오늘 열면 얼마 더">우리 동네 야간 영업 추천과 &lsquo;평소 하루 매출보다 몇 % 더&rsquo;를 보고 결정</Box2>
            <Arrow />
            <Box2 className="flex-[1.3]" icon={<Radar />} title="두 가지로 함께 열기">
              <b className="text-foreground">테마로 대표 신청</b> 대표가 합의한 {MIN_TEAMS}곳을 테마로 묶어 신청, 서울시가 승인하면 켜짐<br />
              <b className="text-foreground">행사 지역</b> 서울시 행사 근처는 &lsquo;동참하기&rsquo; — 승인 없이 바로 켜짐
            </Box2>
            <Arrow />
            <Box2 className="flex-1 border-lit glow-lit" icon={<MoonStar />} title="오늘 늦게까지 여는 가게">일반 사용자는 한눈에 확인 — 오늘 밤 갈 곳이 생긴다</Box2>
          </div>
          <p className="text-[32px] text-muted-foreground">상인끼리 모으고 서울시가 승인해 켠다. 서울시가 행사를 열면 그 근처는 더 쉽게 켜진다.</p>
        </div>
      ),
    },
    {
      // 발표 순서 그대로 — 사장님 → 일반 사용자 → 핫플이 되면 → 서울시 → 기업 (2026-12-18 저녁 요청)
      title: "흐름",
      body: (
        <div className="flex h-full flex-col justify-between">
          <Title kicker="흐름">사장님이 켜면 시민이 찾아오고,<br />핫플이 되면 서울시와 기업이 이어받습니다</Title>
          <ol className="grid">
            {([
              [<Store />, "사장님", "근처 사장님들과 테마로 묶어 대표 신청", `대표 포함 ${MIN_TEAMS}곳이 모이면 서울시 승인 뒤 켜짐 · 다른 가게는 ‘우리 동네 이벤트 참여하기’`],
              [<MoonStar />, "일반 사용자", "오늘 밤 켜진 골목과 테마를 보고 찾아감", "집 → 지역 → 추천 → 상권 지도 → 막차"],
              [<Flame />, "핫플이 되면", "켜진 밤이 쌓여 사람이 모이는 상권", "서울시 화면에 ‘지금 켜진 상권’ · ‘활성화된 상권’으로 올라옴"],
              [<Landmark />, "서울시", "신청을 승인하고, 켜진 상권을 골라 빈 점포에 기업 공모", "3D 관제 · 상권 분석 · 신청 승인 · 팝업 공고"],
              [<Building2 />, "기업", "켜진 상권의 빈 점포 공고를 보고 입찰", "빈 점포 1주·1달 · 모집 마감 전에 미리 신청"],
            ] as const).map(([icon, who, what, how]) => (
              <li key={who} className="grid grid-cols-[72px_300px_1fr] items-center gap-x-8 border-t-2 border-border py-[22px]">
                <span className="flex size-[72px] items-center justify-center rounded-3xl bg-secondary text-muted-foreground [&_svg]:size-9" aria-hidden>{icon}</span>
                <b className="text-[40px] leading-[48px]">{who}</b>
                <span>
                  <b className="block text-[34px] leading-[44px]">{what}</b>
                  <span className="block text-[26px] leading-[36px] text-muted-foreground">{how}</span>
                </span>
              </li>
            ))}
          </ol>
          <p className="text-[26px] text-muted-foreground">역할마다 화면이 따로 있습니다 · 모바일·폴드폰·PC 모두 · 색상 셋 6개 · 키보드·스크린리더</p>
        </div>
      ),
    },
    {
      title: "마스코트",
      src: <>FLUX.1 schnell (Apache-2.0)로 팀이 생성 — 실제 인물·사진 아님</>,
      body: (
        <div className="grid h-full grid-cols-[1fr_1.3fr] items-center gap-16">
          <div className="flex h-full flex-col justify-between">
            <Title kicker="마스코트">모이면 환해지는 불빛, 반딧불이 반디입니다</Title>
            <p className="text-[44px] leading-[60px] font-semibold">
              한 마리 불빛은 작지만<br />
              <span className="text-lit">여럿이 모이면 밤이 환해져요.</span>
            </p>
            <ul className="grid gap-6 text-[28px] leading-[38px] text-muted-foreground">
              {[
                ["‘같이 늦게’의 뜻 그대로", "가게 하나하나가 반딧불, 모이면 골목이 켜진다"],
                ["늘 등불을 든 아이", "앰버색 종이 등불 · 한복풍 저고리 · 빛나는 더듬이"],
                ["상황마다 다른 몸짓", "한 화면에 하나만, 정보는 가리지 않게"],
              ].map(([k, v]) => (
                <li key={k}><b className="block text-[32px] leading-[42px] text-foreground">{k}</b>{v}</li>
              ))}
            </ul>
            <p className="text-[24px] text-muted-foreground">오리지널 캐릭터 · 같은 프롬프트·시드에 포즈만 바꿔 6장</p>
          </div>
          <ul className="grid grid-cols-3 gap-6">
            {POSES.map(([pose, what, where]) => (
              <li key={pose} className="flex flex-col items-center rounded-[32px] border-2 border-border bg-card px-4 pt-4 pb-6 text-center">
                <Mascot pose={pose} eager className="size-[230px]" />
                <p className="mt-2 text-[28px] leading-[36px] font-bold">{what}</p>
                <p className="mt-1 text-[22px] leading-[30px] text-muted-foreground">{where}</p>
              </li>
            ))}
          </ul>
        </div>
      ),
    },
    {
      title: "데이터",
      src: <>서울 열린데이터광장 · 공공누리 출처 표시 · 지도 © OpenStreetMap contributors · Esri — 데이터마다 이름은 표에</>,
      body: (
        <div className="flex h-full flex-col gap-10">
          <Title kicker="데이터">서울 열린데이터 7종으로 오늘 밤을 계산합니다</Title>
          <table className="w-full text-[28px] leading-[40px]">
            <thead className="text-left text-[24px] text-muted-foreground">
              <tr><th className="pb-4 font-medium">데이터</th><th className="pb-4 font-medium">어디에</th><th className="pb-4 font-medium">주기</th></tr>
            </thead>
            <tbody className="[&_td]:border-t [&_td]:border-border [&_td]:py-4">
              <tr><td className="font-semibold">상권분석서비스 추정매출·점포·인구·영역</td><td>손익 기준값 · 유동인구 대비 매출 분석 · 지역 추천 상권</td><td className="text-muted-foreground">분기</td></tr>
              <tr><td className="font-semibold">일반·휴게음식점 인허가 (종로구·성동구)</td><td>삼청동 {SAMCHEONG_PUBLIC_N}곳 · 성수동 {SEONGSU_PUBLIC_N.toLocaleString()}곳 가게 위치·업종</td><td className="text-muted-foreground">빌드</td></tr>
              <tr><td className="font-semibold text-lit">실시간 도시데이터 (121장소)</td><td>오늘 밤 인구 예보 → 손익 · 핫플 혼잡·결제·기온</td><td className="text-muted-foreground">5분</td></tr>
              <tr><td className="font-semibold text-lit">문화행사 정보</td><td>오늘 축제 · 사장님 &lsquo;근처 행사라 늦게 열 이유&rsquo;</td><td className="text-muted-foreground">30분</td></tr>
              <tr><td className="font-semibold">야경명소 정보 (51곳)</td><td>일반 사용자 야경 탭 · 야경→행사→골목 코스</td><td className="text-muted-foreground">빌드</td></tr>
              <tr><td className="font-semibold">지하철 막차(2~9호선 355역) · 역 정보 · 심야버스 정류장</td><td>집 방향 막차·나설 시각 · 놓치면 근처 심야버스</td><td className="text-muted-foreground">빌드</td></tr>
              <tr><td className="font-semibold">생활인구 (250m)</td><td>실증 KPI — 켜진 밤 vs 아닌 밤</td><td className="text-muted-foreground">실증</td></tr>
              <tr><td className="font-semibold">+ 3D·사진 데이터 4종</td><td>건물·지형·도로·장소 사진 — 다음 장</td><td className="text-muted-foreground">빌드</td></tr>
            </tbody>
          </table>
        </div>
      ),
    },
    {
      title: "출처",
      body: (
        <div className="flex h-full flex-col gap-6">
          <Title kicker="출처">3D·사진·그림, 모두 출처를 밝히고 씁니다</Title>
          <table className="w-full text-[26px] leading-[38px]">
            <thead className="text-left text-[22px] text-muted-foreground">
              <tr><th className="pb-4 font-medium">출처</th><th className="pb-4 font-medium">무엇에</th><th className="pb-4 font-medium">라이선스·표기</th></tr>
            </thead>
            <tbody className="[&_td]:border-t [&_td]:border-border [&_td]:py-3 [&_td]:pr-6">
              <tr><td className="font-semibold">국토교통부 GIS건물통합정보<br /><span className="text-[22px] font-normal text-muted-foreground">브이월드 데이터 API</span></td><td>3D 건물 1,180동 실제 윤곽·높이 · 목구조 400동은 한옥 기와지붕</td><td className="text-muted-foreground">브이월드 이용약관 · 화면 표기</td></tr>
              <tr><td className="font-semibold">AWS Terrain Tiles<br /><span className="text-[22px] font-normal text-muted-foreground">원자료 SRTM 등</span></td><td>3D 받침대 지형 경사 (삼청동 해발 43~131m · 핫플 8곳 · 관제 추가 지역, 10m 격자)</td><td className="text-muted-foreground">공개 데이터 · 출처 표기</td></tr>
              <tr><td className="font-semibold">OpenStreetMap</td><td>2D 골목 지도 · 2D 지도 바탕 · 공고 약도(Esri 타일) · 3D 도로·길 이름 · 랜드마크 · 핫플 8곳 3D 건물 11,707동(높이 일부 추정) · 관제 추가 지역 3D</td><td className="text-muted-foreground">ODbL · © OpenStreetMap contributors · Esri</td></tr>
              <tr><td className="font-semibold">위키백과 · 위키미디어 공용</td><td>핫플·야경명소 사진 {Object.keys(placePhotos).length}곳 (나머지는 분류 그림)</td><td className="text-muted-foreground">CC BY·BY-SA·CC0·PD·공공누리 — 사진마다 작가 표기</td></tr>
              <tr><td className="font-semibold">한국은행 산업연관표·고용표 (2020) · 대체 효과·집적 효과 연구</td><td>같이 열면 오르는 비율(Koster 외 2019, 탄력성 0.5) · 경제 효과 유발계수 · 옮겨 온 소비 비율</td><td className="text-muted-foreground">공표 통계·논문 · 출처 표기</td></tr>
              <tr><td className="font-semibold">KOSA SW기술자 평균임금 공표 · SW사업 대가산정 가이드</td><td>대문 서비스 구성·예산 — 직무별 M/M 인건비(제경비·기술료), 서울시 달빛야장 비교</td><td className="text-muted-foreground">공표 통계·지침 원문 · 출처 표기</td></tr>
              <tr><td className="font-semibold">FLUX.1 schnell 생성</td><td>마스코트 반디 · 핫플 분류 그림 5장</td><td className="text-muted-foreground">Apache-2.0 · "실제 사진 아님" 표기</td></tr>
            </tbody>
          </table>
          <p className="mt-auto text-[24px] text-muted-foreground">빌드 때 받아 저장 — 3D는 시연 중 외부 요청 없음(관제에서 추가하는 지역만 그때 받음) · 전체 기록 docs/data-sources.md</p>
        </div>
      ),
    },
    {
      title: "계산",
      src: <>서울시 상권분석서비스 {demo.meta.quarter} · 서울시 실시간 도시데이터 (서울 열린데이터광장) · 2026년 최저임금 고시 (고용노동부) · {AGGLO.source}</>,
      body: (
        <div className="flex h-full flex-col justify-between">
          <Title kicker="계산">한 시간 더 열면 얼마 남는지 보여 드립니다</Title>
          <div className="rounded-[32px] border-2 border-border bg-card p-12 text-[44px] leading-[72px] font-semibold">
            <p>저녁 점포당 시간당 매출</p>
            <p>× <span className="text-lit">오늘 밤 남는 사람</span> <span className="text-[30px] font-normal text-muted-foreground">실시간 인구 예보</span></p>
            <p>× 쓰는 비율 <span className="text-[30px] font-normal text-muted-foreground">혼자 × 함께 여는 가게 수<sup>{AGGLO.elasticity}</sup> — 4곳이면 2배</span></p>
            <p className="text-muted-foreground">− 원가 {pct(demo.model.foodCostRate)} − 전기·가스 − 인건비(최저시급)</p>
          </div>
          <div className="grid gap-2 text-[28px] leading-[40px] text-muted-foreground">
            <p>같이 여는 가게가 많을수록 남은 사람이 쓰는 비율이 오른다 — 탄력성 {AGGLO.elasticity}는 쇼핑거리 연구(Koster 외 2019, {AGGLO.range})의 위쪽 값, 실증에서 확인</p>
            <p>사장님 신청 화면에는 더 파는 매출을 <b className="text-foreground">&lsquo;가게당 평소 하루 매출보다 약 N% 더&rsquo;</b> 한 숫자로 보여 줍니다</p>
          </div>
        </div>
      ),
    },
    {
      title: "계산 근거",
      src: <>서울시 상권분석서비스 {demo.meta.quarter} · 서울시 실시간 도시데이터 · 2026년 최저임금 고시 · Koster 외 (2019) JUE 114 · 계산식 frontend/src/lib/model.ts</>,
      body: <Worked />,
    },
    {
      title: "구성",
      body: (
        <div className="flex h-full flex-col justify-between">
          <Title kicker="구성">화면 하나, 함수 셋, 저장소 하나로 돌아갑니다</Title>
          <div className="flex items-center gap-6">
            <Box2 className="flex-1" icon={<Smartphone />} title="웹 앱">사장님 · 일반 사용자 · 서울시 · 관제 · 발표</Box2>
            <Arrow />
            <Box2 className="flex-[1.3]" icon={<Server />} title="Vercel 함수 (서울)">
              <span className="font-mono text-[26px]">/api/room</span> 약속 방<br />
              <span className="font-mono text-[26px]">/api/live</span> 실시간 도시데이터<br />
              <span className="font-mono text-[26px]">/api/events</span> 문화행사
            </Box2>
            <Arrow />
            <div className="grid flex-1 gap-6">
              <Box2 icon={<Database />} title="Upstash Redis">방·약속 72시간</Box2>
              <Box2 icon={<Cloud />} title="서울 열린데이터 API">5분·30분 캐시</Box2>
            </div>
          </div>
          <p className="text-[28px] text-muted-foreground">기기마다 1.5초 폴링 · 약속은 먼저 화면에 반영 · 인터넷 없으면 노트북 핫스팟으로 같은 시연</p>
        </div>
      ),
    },
    {
      title: "기술",
      body: (
        <div className="flex h-full flex-col justify-between">
          <Title kicker="기술">직접 만들고, 실제 기기에서 검증했습니다</Title>
          <div className="grid grid-cols-2 gap-x-16 gap-y-10 text-[36px]">
            {[
              ["화면", "React 19 · TypeScript · Vite"],
              ["디자인 시스템", "Tailwind CSS 4 · shadcn/ui · 색상 셋 6개"],
              ["움직임", "React Bits (Aurora · BlurText · SpotlightCard · CountUp)"],
              ["3D 디지털 트윈", "three.js 디오라마 · 브이월드 건물 · 지형 경사 · 빛기둥"],
              ["서버", "Vercel Functions (서울 icn1)"],
              ["저장소", "Upstash Redis (무료 등급)"],
              ["마스코트", "FLUX.1 schnell (사내 ComfyUI) → 배경 제거"],
              ["검증", "Vitest 142개 · 기기 20대 동시 · 실제 GPU로 3D 확인"],
            ].map(([k, v]) => (
              <div key={k} className="border-t-2 border-border pt-5">
                <p className="text-[26px] text-muted-foreground">{k}</p>
                <p className="mt-1 font-semibold">{v}</p>
              </div>
            ))}
          </div>
        </div>
      ),
    },
    {
      title: "3D 관제",
      src: <>건물 국토교통부 GIS건물통합정보 (브이월드) · 지형 AWS Terrain Tiles (SRTM 등) · 도로 © OpenStreetMap contributors (ODbL) · 가게 종로구·성동구 음식점 인허가</>,
      body: (
        <div className="flex h-full items-center gap-16">
          <div className="flex-1">
            <Title kicker="서울시 관제">켜진 상권의 오늘 밤을 3D로 한눈에 봅니다</Title>
            <ul className="mt-10 grid gap-5 text-[34px] leading-[46px]">
              <li className="flex items-start gap-5"><Box className="mt-1 size-10 shrink-0 text-lit" aria-hidden /><span><b>실제 건물·지형</b><span className="block text-[26px] leading-[36px] text-muted-foreground">삼청로 1,180동은 국토교통부 윤곽·높이 그대로 · 지형 경사 10m 격자</span></span></li>
              <li className="flex items-start gap-5"><Store className="mt-1 size-10 shrink-0 text-lit" aria-hidden /><span><b>가게 데이터 두 층</b><span className="block text-[26px] leading-[36px] text-muted-foreground">사장님 신청 가게 · 공공 데이터 가게 (삼청동 {SAMCHEONG_PUBLIC_N}곳 · 성수동 {SEONGSU_PUBLIC_N.toLocaleString("ko-KR")}곳)</span></span></li>
              <li className="flex items-start gap-5"><Radar className="mt-1 size-10 shrink-0 text-lit" aria-hidden /><span><b>이벤트 묶음마다 색 구역</b><span className="block text-[26px] leading-[36px] text-muted-foreground">사장님들이 신청한 이벤트별로 · 승인 대기는 회색 원</span></span></li>
              <li className="flex items-start gap-5"><MoonStar className="mt-1 size-10 shrink-0 text-lit" aria-hidden /><span><b>21시~새벽 2시 시각 막대</b><span className="block text-[26px] leading-[36px] text-muted-foreground">지하철 막차 · 오늘 행사는 버튼 하나로 켜고 끔</span></span></li>
            </ul>
          </div>
          <div className="flex w-[1000px] shrink-0 flex-col items-center gap-6">
            <a href="#/twin" className="press block overflow-hidden rounded-[28px] border-2 border-border" onClick={(e) => e.stopPropagation()}>
              <img src="/screens/twin.webp" width={1917} height={941} alt="성수카페거리 3D 관제 화면: 사장님들이 신청한 이벤트 묶음이 색 구역으로 묶여 있고, 오른쪽 패널에 혼잡도·밤 매출·이벤트 목록이 보인다" className="h-auto w-full" />
            </a>
            <a href="#/twin" className="press inline-flex h-20 items-center gap-3 rounded-full bg-primary px-10 text-[32px] font-semibold text-primary-foreground" onClick={(e) => e.stopPropagation()}>3D 관제 열기 <ArrowRight className="size-8" aria-hidden /></a>
          </div>
        </div>
      ),
    },
    {
      title: "접근성",
      body: (
        <div className="flex h-full flex-col justify-between">
          <Title kicker="접근성">누구나, 어떤 기기로든 쓸 수 있습니다</Title>
          <div className="grid grid-cols-3 gap-8">
            <Box2 title="색상 셋 6개">앰버 밤 · 네온 · 벚꽃 · 숲 · 낮 · <b className="text-foreground">고대비</b> — 모두 대비 4.5:1 이상</Box2>
            <Box2 title="키보드·스크린리더">건너뛰기 링크 · 초점 링 · 지도·차트 대체 텍스트 · 바뀌는 숫자 읽어 주기</Box2>
            <Box2 title="손과 눈">터치 44px · 색만으로 말하지 않기(▲▼) · 움직임 줄이기 존중</Box2>
          </div>
          <p className="text-[28px] text-muted-foreground">WCAG 2.2 AA 기준</p>
        </div>
      ),
    },
    {
      title: "사업성",
      src: <>서울시 상권분석서비스 {demo.meta.quarter} (서울 열린데이터광장) — 저녁 외식 상권 {S.dinner}곳의 밤 매출 유지율을 중앙값까지 올릴 때의 팀 추정</>,
      body: (
        <div className="flex h-full flex-col justify-between">
          <Title kicker="사업성">골목의 &lsquo;오늘 밤 실제 영업&rsquo; 데이터를 처음 모읍니다</Title>
          <div className="grid grid-cols-[1fr_1.35fr] gap-12">
            <div className="grid content-start gap-8">
              <Big n={`${S.closed}곳`} label={`유동인구 대비 매출이 적은 상권 · 점포 ${S.closedStores.toLocaleString("ko-KR")}곳`} />
              <Big n={`${eok(S.missedYear)}원`} label="그 상권들에서 해마다 더 생길 수 있는 밤 매출" lit />
            </div>
            <table className="w-full self-start text-[28px] leading-[38px]">
              <thead className="text-left text-[22px] text-muted-foreground">
                <tr><th className="pb-3 font-medium">누가 내나</th><th className="pb-3 font-medium">무엇을</th></tr>
              </thead>
              <tbody className="[&_td]:border-t [&_td]:border-border [&_td]:py-3">
                <tr><td className="font-semibold">기업 브랜드</td><td>켜진 상권 빈 점포(1주·1달) 팝업 공고 — 시장가 입찰 · 효과 리포트</td></tr>
                <tr><td className="font-semibold text-lit">POS·결제·배달 플랫폼</td><td>사장님 앱 속 &lsquo;같이 연장&rsquo; 모듈 — 라이선스·연동 수수료</td></tr>
                <tr><td className="font-semibold text-lit">지도·포털 앱</td><td>오늘 밤 실제 영업 데이터 API — 영업시간 오류 해결</td></tr>
                <tr><td className="font-semibold">서울시·자치구</td><td>유동인구 대비 매출 분석 · 야간 지원금 성과 관리 — 데이터 플랫폼</td></tr>
                <tr><td className="font-semibold">카드사</td><td>켜진 골목 야간 캐시백 · 매출 변화 공동 분석 — 제휴</td></tr>
                <tr><td className="font-semibold">사장님</td><td>기본 무료 · 주간 예측 리포트·골목 공동 홍보 — 월 구독</td></tr>
              </tbody>
            </table>
          </div>
          <p className="text-[28px] text-muted-foreground">PoC: 결제·POS사 한 상권 실험(예측 vs 실제 매출) · 지도 앱 영업 정보 API · 서울시 상인회 실증 — 제도 제안: <b className="text-foreground">서울시가 승인해 켜진 가게에만</b> 심야 전기료·인건비 지원 · 연장영업한 날만큼 세금 혜택</p>
        </div>
      ),
    },
    {
      title: "운영 계획",
      src: <>서울시 상권분석서비스 {demo.meta.quarter} (서울 열린데이터광장) — 상권별 밤 인구·매출 유지율(저녁 대비, 시간당) 팀 분석</>,
      body: <Plan />,
    },
    {
      title: "경제 효과",
      src: <>한국은행 2020년 기준년 산업연관표·고용표 · 부가가치세법·지방세법 (국가법령정보센터) · Gonzalez-Navarro·이재철·이수진 워킹페이퍼 · 영국 HCA Additionality Guide(2014) · 서울시 상권분석서비스 {demo.meta.quarter} · 계산식 frontend/src/lib/model.ts</>,
      body: <Economy />,
    },
    {
      title: "실증",
      src: <>서울시 상권분석서비스 {demo.meta.quarter} · 서울시 생활인구 (서울 열린데이터광장)</>,
      body: (
        <div className="flex h-full flex-col justify-between">
          <Title kicker="실증 계획">가게가 켜진 밤에 골목이 정말 붐비는지 확인하겠습니다</Title>
          <div className="flex items-center gap-8">
            <Box2 className="flex-1" title="1. 삼청동 상인 모집">테마 신청·동참 버튼만 — 가입 없이 문자 링크</Box2>
            <Arrow />
            <Box2 className="flex-1" title="2. 켜진 밤 / 아닌 밤">생활인구(250m) 21~24시 비교</Box2>
            <Arrow />
            <Box2 className="flex-1" title="3. 다른 골목으로">유동인구 대비 매출이 적은 상권 {S.closed}곳 · 밤 매출 여지 연 {eok(S.missedYear)}원</Box2>
          </div>
          <p className="text-[28px] text-muted-foreground">서울시 '상권 분석' 표가 곧 다음 대상 목록</p>
        </div>
      ),
    },
    {
      title: "차별점",
      src: <>서울시 상권분석서비스 {demo.meta.quarter} · 서울시 실시간 도시데이터 · 지하철 막차 시간표 (서울 열린데이터광장) — 유동인구 대비 매출 분석은 팀 분석</>,
      body: (
        <div className="flex h-full flex-col justify-between">
          <Title kicker="차별점">가게 하나가 아니라, 골목을 데이터로 함께 켭니다</Title>
          <table className="w-full text-[30px] leading-[42px]">
            <thead className="text-left text-[24px] text-muted-foreground">
              <tr><th className="w-[220px] pb-4 font-medium">무엇이</th><th className="w-[420px] pb-4 font-medium">보통은</th><th className="pb-4 font-medium">같이 늦게는</th></tr>
            </thead>
            <tbody className="[&_td]:border-t [&_td]:border-border [&_td]:py-5 [&_td]:pr-8 [&_td]:align-top">
              <tr>
                <td className="font-semibold">누가 여나</td>
                <td className="text-muted-foreground">가게 한 곳이 혼자 판단</td>
                <td>대표 사장님이 합의한 {MIN_TEAMS}곳 이상을 테마로 묶어 신청 — <b className="text-lit">모이고 서울시가 승인할 때만 켜짐</b>, 안 모이면 평소대로라 손해 없음 · 서울시 행사 근처는 승인 없이 &lsquo;동참하기&rsquo;</td>
              </tr>
              <tr>
                <td className="font-semibold">왜 열어도 되나</td>
                <td className="text-muted-foreground">평균값·감으로 한 번</td>
                <td>동네마다 야간 영업 추천과 몇 시까지 — 사람 대비 매출 · 막차 시각, 가게마다 &lsquo;평소 하루 매출보다 몇 % 더&rsquo; — 상권분석 심야 매출 × 실시간 인구 예보<span className="block text-[24px] leading-[34px] text-muted-foreground">원가율·쓰는 비율은 실증에서 확인</span></td>
              </tr>
              <tr>
                <td className="font-semibold">손님은</td>
                <td className="text-muted-foreground">가게 위치까지만 안내</td>
                <td>집 → 지역 → 추천 → 상권 지도 → 막차, 집 막차에서 거꾸로 센 <b>마지막 주문 시각</b>까지</td>
              </tr>
              <tr>
                <td className="font-semibold">어디까지</td>
                <td className="text-muted-foreground">시범 골목 한 곳</td>
                <td>서울에서 유동인구 대비 매출이 적은 상권 {S.closed}곳을 찾고, 실시간 121장소 · 핫플 8곳을 3D로</td>
              </tr>
            </tbody>
          </table>
          <p className="text-[28px] text-muted-foreground">손님에게는 오늘 늦게까지 여는 가게만 보이니, 가 보니 닫혀 있는 헛걸음이 줄어듭니다.</p>
        </div>
      ),
    },
    {
      title: "마무리",
      body: (
        <div className="flex h-full items-center justify-between gap-16">
          <div>
            <h2 className="text-[120px] leading-[1.05] font-extrabold tracking-[-0.04em]">오늘 밤,<br /><span className="text-lit">같이 늦게.</span></h2>
            <p className="mt-10 font-mono text-[40px] text-muted-foreground">{origin.replace(/^https?:\/\//, "")}</p>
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
      <span className="sr-only"><ArrowLeft /> <ArrowRight /></span>
    </div>
  );
}

/** 계산 근거 — 데모 가게(삼청로 141 · 양식)가 23→24시 한 시간 더 열 때 사장님 시급(알바 없이), 같이(4곳) vs 혼자, 최저시급과 비교. 숫자는 손익 모델(lib/model.ts)이 그대로 낸다 */
function Worked() {
  const m = demo.model;
  const me = demo.alley.shops.find((x) => x.id === demo.me) ?? demo.alley.shops[0];
  const st = demo.alley.perStore[me.cat as keyof typeof demo.alley.perStore];
  const H0 = 23, STAFF = 0;
  const [t] = extension(m, st, H0, H0 + 1, MIN_TEAMS, STAFF);
  const [a] = extension(m, st, H0, H0 + 1, 1, STAFF);
  const n = (v: number) => Math.abs(v).toLocaleString("ko-KR");
  const labor = Math.round(STAFF * m.wage);
  const food = (r: typeof t) => r.sales - Math.round(r.sales * (1 - m.foodCostRate));
  const rows: [ReactNode, string, string, ReactNode, boolean?][] = [
    ["저녁 점포당 시간당 매출", `${n(st.eveHour)}원`, `${n(st.eveHour)}원`, <>상권분석서비스 추정매출 ÷ 점포 수 · 삼청동 {me.kind} {st.stores}곳 · {demo.meta.quarter}</>],
    ["× 밤에 남는 사람", pct(m.popRet), pct(m.popRet), <>길단위인구 21~24시 ÷ 17~21시 · 시연 날은 <b className="text-foreground">실시간 인구 예보</b>로 바꿈</>],
    ["× 남은 사람이 쓰는 비율", conv(m, MIN_TEAMS, convAlone(m, st)).toFixed(2), convAlone(m, st).toFixed(2), <>혼자 = 삼청동 {me.kind}의 실제 밤 매출에서 역산 · 같이 = 혼자 × {MIN_TEAMS}<sup>{AGGLO.elasticity}</sup>, 집적 탄력성 Koster 외 2019</>],
    ["= 매출", `${n(t.sales)}원`, `${n(a.sales)}원`, ""],
    [`− 재료비 ${pct(m.foodCostRate)}`, `−${n(food(t))}`, `−${n(food(a))}`, <>외식업 식재료 원가율로 잡은 값</>],
    [`− 추가 인력 ${STAFF}명`, labor ? `−${n(labor)}` : "0", labor ? `−${n(labor)}` : "0", <>사장님 혼자 지킴 · 알바를 쓰면 1명당 2026 최저시급 {n(m.wage)}원(5인 미만이라 야간 가산 없음)</>],
    ["− 전기·가스", `−${n(m.utilityPerHour)}`, `−${n(m.utilityPerHour)}`, <>연장 1시간 어림값</>],
    ["= 사장님 시급", `${t.profit >= 0 ? "+" : "−"}${n(t.profit)}원`, `${a.profit >= 0 ? "+" : "−"}${n(a.profit)}원`, "", true],
  ];
  return (
    <div className="flex h-full flex-col justify-between gap-8">
      <Title kicker="계산 근거">{me.addr} {me.kind}, {H0}시→{H0 + 1}시 사장님 시급을 직접 계산합니다</Title>
      <table className="w-full text-[28px] leading-[38px] tabular-nums">
        <thead className="text-left text-[22px] text-muted-foreground">
          <tr>
            <th className="pb-3 font-medium">항목</th>
            <th className="pb-3 text-right font-medium text-lit">{MIN_TEAMS}곳 같이</th>
            <th className="pb-3 text-right font-medium">혼자</th>
            <th className="pb-3 pl-12 font-medium">근거</th>
          </tr>
        </thead>
        <tbody className="[&_td]:border-t [&_td]:border-border [&_td]:py-3">
          {rows.map(([k, tv, av, why, last], i) => (
            <tr key={i} className={cn(last && "text-[40px] leading-[52px] font-extrabold", (i === 3 || last) && "[&_td]:border-t-2 [&_td]:border-foreground/40")}>
              <td className={cn("font-semibold", !last && i !== 3 && "text-muted-foreground")}>{k}</td>
              <td className={cn("text-right font-semibold", last && "text-lit")}>{tv}</td>
              <td className={cn("text-right", last ? "text-foreground" : "text-muted-foreground")}>{av}</td>
              <td className="pl-12 text-[22px] leading-[30px] font-normal text-muted-foreground">{why}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-[24px] leading-[34px] text-muted-foreground">
        <b className="text-foreground">최저시급 {n(m.wage)}원과 비교하면 4곳 같이 <span className="text-lit">{t.profit - m.wage >= 0 ? "+" : "−"}{n(t.profit - m.wage)}원</span>, 혼자 <span className="text-negative">{a.profit - m.wage >= 0 ? "+" : "−"}{n(a.profit - m.wage)}원</span></b> — 혼자면 알바보다 못 벌고, 같이 열면 그보다 남습니다. 혼자 값은 삼청동 {me.kind}의 실제 밤 매출(밤에 닫는 가게까지 넣은 평균)에 맞췄고, &lsquo;같이 열면 오른다&rsquo;는 가정은 실증에서 확인합니다.
      </p>
    </div>
  );
}

/** 경제 효과 — 유동인구 대비 매출이 적은 상권이 놓치는 밤 매출을 되찾으면 (lib/model.ts economy, 산업연관분석) */
function Economy() {
  const S = demo.seoul;
  const f = demo.model.foodCostRate;
  const disp = DISPLACEMENT.evidence;
  const p1 = (v: number) => `${(v * 100).toFixed(1)}%`;
  const net = netOf(S.missedYear, disp);
  const e = economy(net, f);
  const eStd = economy(netOf(S.missedYear, DISPLACEMENT.standard), f);
  const eMax = economy(S.missedYear, f);
  const ppl = (v: number) => `${Math.round(v).toLocaleString("ko-KR")}명`;
  const cell = (n: string, unit: string, label: ReactNode) => (
    <div>
      <p className="whitespace-nowrap text-[88px] leading-[1] font-extrabold tracking-[-0.04em] tabular-nums">
        {n}
        <span className="ml-1 text-[44px] tracking-normal">{unit}</span>
      </p>
      <p className="mt-3 text-[26px] leading-[34px] text-muted-foreground">{label}</p>
    </div>
  );
  return (
    <div className="flex h-full flex-col justify-between gap-7">
      <Title kicker="경제 효과">옮겨 온 소비를 빼고도, 유동인구 대비 매출이 적은 상권의 밤 매출은 세금과 일자리를 늘립니다</Title>
      <div className="grid grid-cols-[1fr_1.2fr] gap-14">
        <div className="grid grid-cols-2 content-start gap-x-10 gap-y-10">
          {cell(eok(e.vat), "원", <>부가세 · 해마다<br />그중 지방소비세 {eok(e.localVat)}원</>)}
          {cell(Math.round(e.jobs).toLocaleString("ko-KR"), "명", "일자리 (취업 유발)")}
          {cell(eok(e.output), "원", "생산 유발")}
          {cell(eok(e.valueAdded), "원", "부가가치 유발")}
        </div>
        <table className="w-full self-start text-[24px] leading-[34px] tabular-nums">
          <tbody className="[&_td]:border-t [&_td]:border-border [&_td]:py-2.5 [&_td]:align-top">
            <tr><td className="pr-6 font-semibold whitespace-nowrap">밤 매출 여지</td><td>연 {eok(S.missedYear)}원 <span className="text-muted-foreground">— 유동인구 대비 매출이 적은 상권 {S.closed}곳의 밤 매출 유지율을 저녁 외식 상권 중앙값까지만 올린 값</span></td></tr>
            <tr><td className="pr-6 font-semibold whitespace-nowrap">옮겨 온 몫 빼기</td><td>× (1 − {p1(disp)}) = 순증 <b>{eok(net)}원</b> <span className="text-muted-foreground">— 카드 데이터 논문④의 대체 비율 (유사 업종 연구)</span></td></tr>
            <tr><td className="pr-6 font-semibold whitespace-nowrap">부가세</td><td>순증 ÷ 1.1 × {Math.round(TAX.vat * 100)}% − 재료비 {pct(f)} × 108분의 8 <span className="text-muted-foreground">(의제매입세액)</span> · 지방소비세 {(TAX.localShare * 100).toFixed(1)}%</td></tr>
            <tr><td className="pr-6 font-semibold whitespace-nowrap">파급 효과</td><td>공급가 × 생산 {IO.output} · 부가가치 {IO.valueAdded} · 일자리 {IO.jobsPerBillion}명/10억 원 <span className="text-muted-foreground">({IO.sector})</span></td></tr>
          </tbody>
        </table>
      </div>
      <div className="grid gap-2 text-[21px] leading-[30px] text-muted-foreground">
        <p className="text-[24px] leading-[34px] text-foreground">
          대체 비율에 따라: 영국 정부 표준 &lsquo;중간&rsquo; {pct(DISPLACEMENT.standard)}⑤면 부가세 {eok(eStd.vat)}원 · 일자리 {ppl(eStd.jobs)} — 옮겨 온 몫을 하나도 빼지 않은 상한은 {eok(eMax.vat)}원 · {ppl(eMax.jobs)}
        </p>
        <p>① 한국은행 「2020년 기준년 산업연관표」(2024.4) 생산·부가가치유발계수 ② 한국은행 「2020년 고용표」(2024.6) 취업유발계수 ③ 부가가치세법 제30·42·72조 · 지방세법 제69조</p>
        <p>④ Gonzalez-Navarro·이재철·이수진 「Restricting Large Firms to Protect Small Businesses」 워킹페이퍼 표3 — 2019 수도권 카드 거래, 마트 휴업일에 사라진 매출의 17.5+20.4+24.6+1.0% = {p1(disp)}가 다른 가게·날로 옮겨 감 ⑤ 영국 HCA 「Additionality Guide」 4판(2014) 표4.8</p>
      </div>
    </div>
  );
}
