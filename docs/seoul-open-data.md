# 서울 열린데이터광장 데이터 — 쓴 것만 따로

같이 늦게가 **서울 열린데이터광장**(data.seoul.go.kr, Open API `openapi.seoul.go.kr:8088`)에서 받아 쓰는 데이터만 모았다. 3D·사진·경제 계수까지 포함한 전체 출처는 [data-sources.md](data-sources.md), 화면별 쓰임은 [design.md §2](design.md#2-데이터--무엇을-어디에-쓰나)에 있다.
코드에서 서비스 이름을 직접 찾아 확인했다 (2026-12-18, 성동구 음식점 인허가는 2026-12-19에 더함).

## 한눈에

- **화면에 쓰는 것 6종**(Open API 서비스 15개 — 성동구 음식점 인허가 2개 포함 + 파일 3개 — 종로구 음식점 인허가 2 · 121장소 영역 1) + **실증 계획에만 넣은 것 1종**(생활인구). 소개 슬라이드 '데이터' 장의 "7종"은 이 6종 + 생활인구다.
- 키는 하나다 — 루트 `.env`의 `SEOUL_API_KEY`. 스크립트와 서버 함수가 환경변수로만 읽는다. (저장소에 없음)
- 실시간으로 부르는 것은 **실시간 도시데이터**(5분 캐시)와 **문화행사 정보**(30분 캐시) 둘뿐이다. 나머지는 빌드 때 받아 JSON으로 저장해서, 시연 중에는 외부 요청이 없다.
- 실시간 둘도 장애 대비 스냅샷이 있다 (`npm run live:snapshot`, `npm run events:snapshot`).

## 1. 화면에 쓰는 데이터

| # | 데이터셋 | ID | Open API 서비스 | 받는 방법 → 결과 | 어디에 쓰나 | 주기 |
|---|---|---|---|---|---|---|
| 1 | 서울시 상권분석서비스 (추정매출·점포·길단위인구·영역) | OA-15572 외 | `VwsmTrdarSelngQq` · `VwsmTrdarStorQq` · `VwsmTrdarFlpopQq` · `TbgisTrdarRelm` | `bash data/scripts/fetch.sh` → `data/raw/` → `python3 -I data/scripts/analyze.py` → `data/evidence.json`·`evidence.md` → `npm run data` → `src/data/demo.json` | 손익 기준값(삼청동 밖 상권은 `npm run regions` → `regions.json`), 사장님 '이 동네의 밤'(추천 여부 · 시간대·요일·연령 그림, `region-flow.json`), 서울시 상권 분석(유동인구 대비 매출이 적은 상권 153곳 · 지금 켜진 상권 기준 예상 성장), 손님 추천 단계 '상권'(늦게까지 하는 상권) 순서, 경제 효과의 '밤 매출 여지 연 1,975억 원' | 분기 (2026년 2분기) |
| 2 | 일반음식점·휴게음식점 인허가 (종로구) | `LOCALDATA_072404_JN` · `LOCALDATA_072405_JN` | (파일) | `data/raw/food_jn.json`·`cafe_jn.json` → `scripts/build-data.mjs` (좌표 EPSG:5174) | 삼청동 데모 골목 가게 83곳 위치·업종, 관제 삼청로 '공공 데이터 가게' 층(기본 꺼짐) | 빌드 |
| 2-1 | 일반음식점·휴게음식점 인허가 (성동구, 2026-12-19) | `LOCALDATA_072404_SD` · `LOCALDATA_072405_SD` | 같음 (`bash scripts/seoul-api.sh --all`) | `data/raw/food_sd.json`·`cafe_sd.json` → `npm run public-shops` → `src/data/public-shops/seongsu.json` (좌표 EPSG:5174) | 성수동 음식점 1,968곳 — 3D '공공 데이터 가게' 층(기본 꺼짐), 사장님이 적은 주소의 자리 찾기 | 빌드 |
| 3 | 서울시 실시간 도시데이터 | OA-21285 | `citydata` (서버) · `citydata_ppltn` (목록 빌드) · 첨부 「서울시 주요 121장소 영역」 shapefile | 서버 `server/live.ts` → `/api/live` (5분 캐시). 장소 목록은 `npm run hotspots` → `src/data/hotspots.json` (121곳) | 오늘 밤 인구 예보 → 손익, 핫플 121곳 사람·기온·시간대별 예상 인구, 관제 지역 3D 혼잡. 장소 주변 행사(`EVENT_STTS`)는 서버가 받아 두지만 화면은 문화행사 정보(#4)로 보여 준다(혼잡·카드 결제 칸은 2026-12-19에 손님 카드에서 뺐다). 삼청동은 121장소에 없어 **북촌한옥마을(POI066)** 기준 | 5분 |
| 4 | 서울시 문화행사 정보 | OA-15486 | `culturalEventInfo` | 서버 `server/events.ts` → `/api/events` (30분 캐시, 앞 5,000줄을 받아 진행 중인 행사를 직접 거름) | 오늘 축제, 추천 '행사'·상권 지도 '근처 행사', 사장님 '이 지역 행사 일정' · 행사 지역 동참 · "오늘 밤 근처에서", 관제 행사 | 30분 |
| 5 | 지하철 막차·역사마스터·노선별 역 (서울교통공사) | OA-15492 계열 | `SearchLastTrainTimeByIDService` · `subwayStationMaster` · `SearchSTNBySubwayLineInfo` | `npm run lasttrain` → `src/data/last-train.json` (2~9호선 355역) | 3D 역 표지판, 상권 지도 역 이름표, '집에 가는 막차'(한 번 갈아타기까지), 걸어서 몇 분, 사장님 '몇 시까지 여는 것을 추천' | 빌드 (2026-12-17) |
| 6 | 심야버스 정류장 — 버스 승하차 · 버스정류소 위치 | 정류소 위치 OA-15067 | `CardBusTimeNew` (2026-11) · `busStopLocationXyInfo` · 역 좌표 `subwayStationMaster` | `npm run nightbus` → `src/data/night-bus.json` (N노선 14개, 정류장 1,479곳) | '집에 가는 막차' 아래 "막차를 놓치면 심야버스" 한 줄 | 빌드 (2026-12-18) |
| 7 | 서울시 야경명소 정보 | OA-22579 | `viewNightSpot` | `npm run night` → `src/data/night-spots.json` (51곳) | 손님 '야경' 탭, 추천 '야경'·핫플 둘러보기 '야경 보기 좋은 곳'·상권 지도 '근처 야경', 사장님 "오늘 밤 근처에서" | 빌드 (2026-12-16) |

- 5와 6은 슬라이드에서 한 줄('지하철 막차 · 역 정보 · 심야버스 정류장')로 묶여 6종이 된다. 2와 2-1은 같은 데이터셋(자치구만 다름)이라 1종이다.
- 상권분석서비스 원자료(`data/raw/`)는 커밋하지 않는다. `fetch.sh`로 다시 받는다.

## 2. 아직 화면에 안 쓰는 것

| 데이터셋 | ID | 왜 | 쓸 때 |
|---|---|---|---|
| [내국인] 행정동별 생활인구 (250m) | OA-23016 | Open API는 최근 2개월만 준다. 본선 MVP에는 넣지 않고 측정 방법으로만 발표 | 실증 KPI — 성립한 밤과 아닌 밤의 삼청동 21~24시 인구 비교 |

## 3. 받을 수 없어 대신한 것

- **삼청동 실시간 도시데이터** — `citydata/삼청동`은 ERROR-500 (121장소에 없음, 2026-12-15). 북촌한옥마을로 대신하고 화면에 밝힌다.
- **심야버스 배차·첫차·정류장 순서** — 서울시 버스 API(`ws.bus.go.kr`)는 공공데이터포털 키가 따로 필요하다. 화면은 길찾기 링크로 넘긴다.
- **1호선·코레일·민자선 막차** — 막차 API에 자료가 없다.

## 4. 라이선스 — 확인 남음

열린데이터광장 데이터는 데이터셋마다 공공누리 유형이 다르다. 화면과 슬라이드는 "서울 열린데이터광장 · 공공누리 출처 표시"로 적고 있지만, 데이터셋별 유형은 아직 확인하지 않았다 ([design.md §2.1](design.md#21-라이선스--공공누리) 표가 비어 있음). 제2유형(상업 이용 금지)이 섞이면 사업성 설명이 달라지므로 발표 전에 데이터셋 페이지에서 확인해 그 표를 채운다.

## 5. 문서끼리 어긋난 곳 (참고)

- [design.md §2](design.md#2-데이터--무엇을-어디에-쓰나)는 "5종 결합", 문화행사는 "`EVENT_STTS`로 받는다"고 적혀 있다. 지금 코드는 `EVENT_STTS`(실시간 도시데이터 안 행사)와 `culturalEventInfo`(`/api/events`)를 **둘 다** 쓰고, 막차·야경·심야버스가 더해져 이 문서 기준 6종이다.
