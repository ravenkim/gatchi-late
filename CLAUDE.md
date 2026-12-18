# 같이 늦게 — Claude 작업 안내

2026 서울 야간경제 해커톤 본선 MVP. 사람용 소개는 [README.md](README.md), 문서 목록은 [docs/README.md](docs/README.md)에 있다. 기능·시나리오·API를 바꾸면 [features.md](docs/features.md) · [user-scenarios.md](docs/user-scenarios.md) · [api.md](docs/api.md)도 같은 변경에서 고친다. 다른 기기에서 이어 받아도 이 파일과 `docs/`만으로 이어 갈 수 있게 적는다.

- 답은 한국어로 한다.
- 작업 브랜치: `feat/final-prep`. 아직 `main`에 합치지 않았다.

## 대회 일정 — 가장 먼저 확인

- **최종 제출 2026-12-19 07:00.** 이후에 코드나 배포를 고치면 실격이다.
  - 제출물: 시연 URL(로그인 없이), 발표자료 PDF, 데모 영상, 코드 저장소
- 12-19 일정: 08:00~09:50 1차 투표(40팀 → 10팀), 10:00~12:15 발표.
  - 발표 7분(시연·영상 포함, 오류로 연장 없음) + Q&A 5분. 본인 기기로 하고, 어댑터를 챙긴다.
- 심사 배점: 타당성 20 · 창의성 25 · 완성도 25 · 사업성 30. 자세한 내용은 [docs/contest/overview.md](docs/contest/overview.md).

## 명령 (`frontend/`에서)

| 할 일 | 명령 |
|---|---|
| 개발 서버 | `npm run dev` |
| 테스트 · 빌드 · 색 대비 | `npm test` · `npm run build` · `npm run contrast` |
| 발표 PDF (19장) | `CHROME_PATH=<chrome> npm run deck:pdf` → `build/presentation/같이늦게-발표.pdf`. 인자 없이 돌리면 실서버, 로컬 서버를 주면 배포 전 미리보기 |
| 배포 | `npx vercel deploy --prod --yes` (실서버 https://gatchi-late.vercel.app) |
| 핫플 지역 3D 데이터 | `npm run areas` (OSM·AWS 지형, 키 없음. 셸에 `VWORLD_KEY`를 주면 건물은 국토부) |
| 오프라인 시연 | `npm run preview:offline` (메모리 저장소, 같은 와이파이 기기 접속) |

## 꼭 지킬 것

- **커밋·push·배포는 사용자가 하라고 한 뒤에만** 한다(예: "Deploy it"). 한 번 허락했다고 다음 묶음까지 허락한 것은 아니다.
- **비밀값을 출력하거나 커밋하지 않는다.**
  - 루트 `.env`의 `SEOUL_API_KEY`, `frontend/.env.local`의 Upstash 값은 읽어서 보여 주지 않는다.
  - 브이월드 키도 환경변수로만 쓴다. 키와 그 도메인을 레포에 적지 않고, 응답 본문도 출력하지 않는다.
  - 사내 ComfyUI 서버 주소를 레포에 적지 않는다.
- **새 기기 준비**
  - 배포: `npx vercel login` → `npx vercel link`
  - 방 모드용 값: `npx vercel env pull .env.local`
  - 데이터를 다시 만들 때만 `.env`에 `SEOUL_API_KEY`를 직접 넣는다.
- **git 기록을 고쳐 날짜를 꾸미지 않는다.**
- **대회가 끝나면** Vercel "Protection Bypass for Automation" 비밀값을 지우라고 사용자에게 알린다.

## 바꿀 때 같이 고칠 것

- **새 데이터나 이미지를 넣으면** 같은 변경 안에서 아래 두 곳을 함께 고친다.
  - [docs/data-sources.md](docs/data-sources.md)
  - 소개 슬라이드의 '출처' 장과, 그 장의 `src` 줄(`frontend/src/screens/About.tsx`)
- **메뉴(역할 3개 × 기능 탭)**
  - 메뉴는 [frontend/src/app/nav.ts](frontend/src/app/nav.ts) 한 곳에만 있다.
  - 탭 주소는 `#/경로?tab=id`이다.
  - 표는 [docs/design-system.md](docs/design-system.md) §8.1에 있다.
- **소개 슬라이드** (`#/about`)
  - 장 수가 바뀌면 `docs/product-plan.md` §5.7, `docs/design.md`, `docs/screens.md`의 장 수 표기를 같이 고친다.
  - 큰 제목은 발표자가 그대로 읽는 합니다체 한 문장으로 쓴다.
  - 숫자·그림이 있는 장에는 `src`로 출처 한 줄을 둔다.
  - 고친 뒤에는 1920×1080에서 잘림이 없는지 보고 PDF를 다시 뽑는다.
  - **첫 장은 제출 페이지 썸네일로 뜬다.** 가로 300px 안팎으로 줄여도 서비스 이름과 한 줄 가치 제안이 읽히게 만들고, 작은 글씨는 뺀다.
- **손익 숫자**
  - 계산은 [frontend/src/lib/model.ts](frontend/src/lib/model.ts)에 있다. 앱 화면과 슬라이드 9장(계산 근거)이 같은 함수를 쓴다.
  - 가정(원가율, 전기·가스, '같이 열면 쓰는 비율')은 화면과 슬라이드에 "(가정)"이라고 밝힌다.
  - 경제 효과(세금·생산·일자리)도 같은 파일의 `economy`다. 옮겨 온 소비(`DISPLACEMENT`, 논문 값)를 먼저 빼고 순증으로 계산한다. 계수·세율 출처는 [docs/data-sources.md](docs/data-sources.md) §2.5, 원문에서 확인한 숫자만 쓰고, 다른 업종에서 빌린 값은 "(가정)"으로 밝힌다.

## 화면 규칙 (자세히는 docs/design-system.md · docs/screens.md)

- **불빛 색(`--lit`)은 '오늘 늦게까지 여는 가게(상인끼리 성립·행사 지역 동참)'에만** 쓴다. 메뉴, 버튼, 장식에는 쓰지 않는다.
- **폴드폰까지 글자 넘침 0.** 검수 크기는 다음 네 가지다.
  - 접은 화면 344×882
  - 작은 폰 360×780
  - 펼친 세로 690×830
  - 펼친 가로 884×690
- **글자를 한 줄 `truncate`로 자르지 않는다.**
  - `wrap-text`(어절 단위 줄바꿈)를 쓰고, 목록에서는 `line-clamp-2`나 `line-clamp-3`을 더한다.
  - `overflow-wrap:anywhere`는 쓰지 않는다.
- **누를 수 있는 것은 44px 이상**으로 만든다. 키보드 순서는 건너뛰기 → 기능 탭 → 본문이다. 역할마다 따로 나눠 주는 사이트라 위에는 기능 탭 한 줄만 두고 역할 메뉴·로고는 두지 않는다.
- **일반 사용자 '오늘 밤'은 단계 흐름이다**: 집(처음 한 번, 반디가 말풍선으로 묻는다) → 지역 → 추천 → 상권 지도 → 막차. 주소 `?area=`·`&spot=`, 정의는 [docs/screens.md](docs/screens.md) §5.0. 무언가를 물을 때는 반디(`Ask`)가 묻는다.
- **사장님 첫 방문**: 로그인이 없으니 반디가 가게 지역(동네 검색·내 위치) → 상호·주소를 묻는다(로컬 모드만, [docs/screens.md](docs/screens.md) §4.0). 모바일 아래 역할 바는 없다.
- **점수로 줄 세우는 목록은 같은 점수대 안 순서를 기기마다 다르게** 한다(`src/lib/fair.ts`, 이 기기 시드). 서울시 닫히는 골목 점수 식은 `data/scripts/analyze.py` 머리말에 있다.
- **마지막 주문 추천은 손님 기준**: 집 막차 − 그 가게에서 역까지 걷는 시간과 가게 마감 중 이른 쪽 − 먹는 시간(가정) (`src/lib/lastOrder.ts`).
- **위치(GPS)는 사용자가 누른 뒤에만 묻는다.** 서버로 보내지도, 저장하지도 않는다(`src/lib/geo.ts`).
- **3D**(`src/twin/scene.ts`)는 Intel 내장 GPU에서 화면이 비던 문제를 막으려고 두 가지 장치를 둔다.
  - Sanitize 패스
  - 화면이 비었는지 스스로 확인하고, 비었으면 후처리를 끈다
  - 빛 양이나 후처리를 바꾸면 실제 GPU에서 다시 확인한다.
