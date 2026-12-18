# 같이 늦게

"오늘 내가 늦게까지 열면 얼마 남을까?" — 골목 사장님에게 오늘 밤 연장영업의 **사장님 시급**(재료비·추가 인력 인건비·전기·가스를 뺀 남는 돈 ÷ 더 여는 시간, 알바 없이 사장님 혼자 지킬 때)을 최저시급과 비교해 보여 주고, 두 방식으로 늦게 연다. ① **상인끼리 골목 약속**(기본, 서울시 없이도 됨): "나 포함 4곳이 같은 시각까지 열면 나도 연다"는 조건부 약속이 채워지면 성립해 켜진다. ② **행사 지역 동참**: 서울시·자치구가 연 행사·축제가 오늘 골목 근처에 있으면 몇 곳을 기다리지 않고 [나도 동참]을 누르는 순간 '연장영업 중'으로 켜진다. 손님은 오늘 늦게까지 여는 가게(연장영업)와 몇 시까지 여는지를 한눈에 본다. 손익은 서울시 상권분석서비스 심야 매출과 실시간 도시데이터로 계산한다.

**시작은 소상공인이다(2026-12-18).** 대표 사장님이 근처 사장님들과 미리 합의하고 테마·혜택 한 줄("맥주의 거리" · "사이드 안주 서비스" · "모든 클럽 동시 입장")을 적어 합의한 가게를 묶어 대표로 신청한다. 대표 포함 4곳이면 골목이 켜지고, 손님은 그 테마를 보고 찾아온다. 켜진 골목이 붐비면 서울시·자치구가 그 상권을 골라 빈 점포에 기업 팝업을 공모한다 — 상인 → 시민 → 서울시 → 기업.

- 2026 서울 야간경제 활성화 해커톤 (Dopamine Seoul 24) · 트랙 01 골목 연결 · 본선 2026-12-18~19 KT&G 상상플래닛 성수
- 데모: https://gatchi-late.vercel.app

## 문서

- [문서 안내](docs/README.md) — 기능 정의서 · 사용자 시나리오 · API 명세 · 테스트·검수 · 발표 대본
- [TODO](TODO.md) — 본선까지 할 일
- [대회 개요](docs/contest/overview.md) · [대회 페이지 원문](docs/contest/공고.md) · [참고자료](docs/contest/references.md)
- [기획](docs/plan.md) · [예선 기획안 원고](docs/proposal.md) · [결정 기록](docs/decisions.md) · [근거 수치](data/evidence.md)

## 화면

| 경로 | 누가 | 내용 |
|---|---|---|
| `#/` | 모두 | 대문 — 맨 위 역할 네 문(사장님·일반 사용자·서울시·기업)과 기능 지도, 아래로 사업 설명(문제·해결·앵커 팝업·돈 내는 곳·골목에서 상권으로·경제 효과) |
| `#/owner` | 사장님 | 첫 페이지에서 할 일 셋(이벤트 참여 · 주변 사장님들과 시작 · 행사 일정)과 연장영업 효과·세금 혜택을 보고(가게는 묻지 않음, [내 가게 정하기]로 나중에), 그다음 오늘 늦게 열면 시간당 얼마 남나(사장님 시급) 보고 골목 약속 또는 행사 지역 동참 |
| `#/tonight` | 일반 사용자 | 집 → 지역 → 추천 → 상권 지도(3D) → 막차, 오늘 연장영업하는 가게 · 막차 · 핫플 · 축제 · 야경 |
| `#/twin` | 서울시 | 3D 관제 — 삼청동 골목, 핫플 8곳 (서울시 첫 화면) |
| `#/seoul` | 서울시 | 닫히는 골목 153곳 분석 |
| `#/seoul?tab=approve` | 서울시 | 신청 승인 — 사장님들이 테마로 묶어 올린 연장영업 신청을 승인·반려(승인 = 세금 혜택 대상, 제안) |
| `#/seoul?tab=popup` | 서울시 | 팝업 공고 — 골목을 추가해(`#/twin?tab=add`) 빈 점포와 기간(1주·1달)을 공고, 입찰 현황, 골목 가게 → 동네 추첨 → 기업 시장가 배정 미리 보기 |
| `#/biz` | 기업 | 열린 공고(빈 점포 기간 공고 · 사장님 오늘 밤 가게 앞)를 보고 입찰, 내 입찰 |
| `#/about` | 발표 | 서비스 소개 슬라이드 19장 |
| `#/stage` | 발표자 | 공유 방 만들기·QR·실시간 골목 지도 (프로젝터 1920×1080) |
| `#/join?room=코드` | 심사위원 폰 | 가게 하나 배정 → 사장님 화면 |

주소에 `?room=코드`가 붙으면 같은 방의 모든 기기가 약속·동참을 공유한다(`/api/room`, Upstash Redis). 없으면 예선처럼 이 브라우저에만 저장. 기능 전체는 [docs/features.md](docs/features.md), 발표 대본은 [docs/demo-script.md](docs/demo-script.md).

## 실행

```bash
cd frontend
npm install
npm test
npm run dev
```

빌드 미리보기: `npm run build && npm run preview` (포트 4173). dev·preview 서버에도 `/api/room`·`/api/live`가 붙는다 — 방 저장소는 Upstash 변수(`frontend/.env.local`)가 있으면 Redis, 없거나 `GATCHI_STORE=memory`면 메모리, 서울 API 키는 레포 루트 `.env`.

오프라인 시연(노트북 핫스팟): `npm run build && npm run preview:offline` (메모리 저장소 강제) → `http://localhost:4173/#/stage`. 방 API 점검: `npm run smoke -- http://localhost:4173 20`. 화면 캡처: `CHROME_PATH=<chrome> node scripts/capture.mjs` → `build/screens/`

## 데이터

데모 데이터 `frontend/src/data/demo.json`은 커밋되어 있어 위 실행만으로 돌아간다. 다시 만들 때만:

1. 레포 루트 `.env`에 `SEOUL_API_KEY` (서울 열린데이터광장 인증키, `.env.example` 참고)
2. `bash data/scripts/fetch.sh` → `data/raw/` (커밋 안 함). 음식점 인허가(종로구)·OSM 도로 원자료도 `data/raw/`에 둔다 (`frontend/scripts/build-data.mjs` 머리말)
3. `python3 -I data/scripts/analyze.py` → [data/evidence.md](data/evidence.md) (근거 수치)
4. `cd frontend && npm run data` → `src/data/demo.json`, `server/seed.gen.ts`(방 서버 시드)
5. 실시간 도시데이터 스냅샷(오프라인 대비): `npm run live:snapshot` → `src/data/live-snapshot.json`. 저녁 예보가 들어가게 17시 이후에 받는다

## 배포

`frontend/`에서 `npx vercel deploy --prod` (Vercel 프로젝트 gatchi-late). 먼저 한 번만:

- Upstash for Redis(무료, 도쿄 hnd1) 연결됨 — `KV_REST_API_URL`·`KV_REST_API_TOKEN` 자동 주입. 없으면 `/api/room`이 503
- `npx vercel env add SEOUL_API_KEY production` — 없으면 `/api/live`가 502, 화면은 스냅샷 사용
