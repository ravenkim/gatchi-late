# 같이 늦게

골목 가게들이 "N곳 이상 같이 열면 나도 늦게까지 연다"는 조건부 약속을 걸고, 조건이 채워진 골목만 '오늘 밤 같이 늦게'로 손님에게 공개하는 서비스. 상인에게는 서울시 상권분석서비스 심야 매출과 실시간 도시데이터로 계산한 연장 손익을 보여 준다.

- 2026 서울 야간경제 활성화 해커톤 (Dopamine Seoul 24) · 트랙 01 골목 연결 · 본선 2026-12-18~19 KT&G 상상플래닛 성수
- 데모: https://gatchi-late.vercel.app

## 문서

- [TODO](TODO.md) — 본선까지 할 일
- [대회 개요](docs/contest/overview.md) · [대회 페이지 원문](docs/contest/공고.md) · [참고자료](docs/contest/references.md)
- [기획](docs/plan.md) · [예선 기획안 원고](docs/proposal.md) · [결정 기록](docs/decisions.md) · [근거 수치](data/evidence.md)

## 화면

| 경로 | 누가 | 내용 |
|---|---|---|
| `#/` | 사장님 | 오늘 밤 연장 손익, 조건부 약속 걸기 |
| `#/tonight` | 손님 | 조건이 채워진 '같이 늦게' 골목 |
| `#/seoul` | 서울시 | 닫히는 골목 현황 |

## 실행

```bash
cd frontend
npm install
npm test
npm run dev
```

빌드 미리보기: `npm run build && npm run preview` (포트 4173). 화면 캡처: `CHROME_PATH=<chrome> node scripts/capture.mjs` → `build/screens/`

## 데이터

데모 데이터 `frontend/src/data/demo.json`은 커밋되어 있어 위 실행만으로 돌아간다. 다시 만들 때만:

1. 레포 루트 `.env`에 `SEOUL_API_KEY` (서울 열린데이터광장 인증키, `.env.example` 참고)
2. `bash data/scripts/fetch.sh` → `data/raw/` (커밋 안 함). 음식점 인허가(종로구)·OSM 도로 원자료도 `data/raw/`에 둔다 (`frontend/scripts/build-data.mjs` 머리말)
3. `python3 -I data/scripts/analyze.py` → [data/evidence.md](data/evidence.md) (근거 수치)
4. `cd frontend && npm run data` → `src/data/demo.json`

## 배포

`frontend/`에서 `npx vercel deploy --prod` (Vercel 프로젝트 gatchi-late)
