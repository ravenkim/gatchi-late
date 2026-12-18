# 같이 늦게

골목 가게들이 "N곳 이상 같이 열면 나도 늦게까지 연다"는 조건부 약속을 걸고, 조건이 채워진 골목만 '오늘 밤 같이 늦게'로 손님에게 공개하는 서비스. 상인에게는 서울시 상권분석서비스 심야 매출과 실시간 도시데이터로 계산한 연장 손익을 보여 준다.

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
| `#/` | 모두 | 대문 — 역할 세 문과 기능 지도 |
| `#/owner` | 사장님 | 처음엔 가게 지역 → 상호·주소, 그다음 오늘 밤 연장 손익과 조건부 약속 |
| `#/tonight` | 일반 사용자 | 집 → 지역 → 추천 → 상권 지도(3D) → 막차, 같이 늦게 골목 · 막차 · 핫플 · 축제 · 야경 |
| `#/twin` | 서울시 | 3D 관제 — 삼청동 골목, 핫플 8곳 (서울시 첫 화면) |
| `#/seoul` | 서울시 | 닫히는 골목 153곳 분석 |
| `#/about` | 발표 | 서비스 소개 슬라이드 17장 |
| `#/stage` | 발표자 | 공유 방 만들기·QR·실시간 골목 지도 (프로젝터 1920×1080) |
| `#/join?room=코드` | 심사위원 폰 | 가게 하나 배정 → 사장님 화면 |

주소에 `?room=코드`가 붙으면 같은 방의 모든 기기가 약속을 공유한다(`/api/room`, Upstash Redis). 없으면 예선처럼 이 브라우저에만 저장. 기능 전체는 [docs/features.md](docs/features.md), 발표 대본은 [docs/demo-script.md](docs/demo-script.md).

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
