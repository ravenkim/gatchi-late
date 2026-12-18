# 데이터·그림 출처 기록

같이 늦게가 화면에 쓰는 모든 외부 데이터와 그림을 어디서, 어떻게, 언제 받았는지 적는다. 새 데이터를 붙이면 여기와 소개 페이지(`#/about` "출처" 슬라이드, `frontend/src/screens/About.tsx`)를 같이 고친다.
키·내부 주소는 적지 않는다 — 키는 실행할 때 환경변수로만 넘기고 저장소에 넣지 않는다.

## 1. 서울 열린데이터광장 (공공누리, 출처 표시)

자세한 쓰임은 [design.md §2](design.md#2-데이터--무엇을-어디에-쓰나). 이 절만 따로 정리한 문서는 [seoul-open-data.md](seoul-open-data.md).

| 데이터 | ID / API | 받는 방법 | 어디에 | 주기 |
|---|---|---|---|---|
| 상권분석서비스 추정매출·점포·길단위인구·영역 | OA-15572 외, `VwsmTrdarSelngQq` `VwsmTrdarStorQq` `VwsmTrdarFlpopQq` `TbgisTrdarRelm` | `bash data/scripts/fetch.sh` → `data/scripts/analyze.py` → `npm run data` (영역의 중심 좌표 XCNTS/YDNTS는 EPSG:5181 → WGS84로 바꿔 상권마다 `lat`·`lon`) | 손익 기준값, 유동인구 대비 매출이 적은 상권, 늦게까지 순위, 일반 사용자 '지역 추천'의 근처 상권 | 분기 (2026년 2분기) |
| └ 상권별 업종 점포당 시간당 매출 (`frontend/src/data/regions.json`, 2026-12-18) | 위와 같은 원자료(`data/raw/selng_20262.json` · `stor_20262.json`) — 새로 받은 데이터 없음 | `npm run regions` (`frontend/scripts/build-regions.mjs`). 서울 저녁 외식 상권 480곳 × 업종(점포 3곳 이상) = [점포 수, 저녁 시간당 매출, 밤 시간당 매출]. 계산은 `analyze.py` `per_store_night`와 같고, 삼청동 값이 `demo.json`과 같은지 만들 때 확인한다 | 사장님 화면 — 삼청동 밖 상권의 손익 계산 (`src/lib/place.ts`) | 분기 (2026년 2분기) |
| └ 상권별 시간대·요일·연령대 사람과 외식 매출 (`frontend/src/data/region-flow.json`, 2026-12-18) | 위와 같은 원자료(`data/raw/flpop_20262.json` 길단위 유동인구 · `selng_20262.json` 외식 10업종 추정매출 합계) — 새로 받은 데이터 없음 | `npm run regions`가 같이 만든다. 서울 저녁 외식 상권 480곳마다 `t`·`ts` = 시간대(06~11 · 11~14 · 14~17 · 17~21 · 21~24시) 시간당 유동인구·매출, 저녁 = 100 / `d`·`ds` = 요일별 비중(‰) / `a`·`as` = 연령대별 비중(‰). 00~06시는 6시간 묶음이라 뺀다. 21~24시 값이 `demo.json`의 `popRet`·`salesRet`과 같은지 만들 때 확인한다. 요일·연령은 하루 전체 값이다(밤만 따로 나온 자료 없음) | 사장님 첫 페이지 '이 동네의 밤' — 시간대·요일·연령 그림 (`src/ui/PairBars.tsx`). 추천 영업시간의 근거인 막차 시각은 이미 쓰던 `last-train.json`(서울교통공사 역별 막차 시각)을 그대로 쓴다 (`src/lib/nightAdvice.ts`) | 분기 (2026년 2분기) |
| 일반·휴게음식점 인허가 (종로구) | LOCALDATA_072404_JN, LOCALDATA_072405_JN | 파일 → `scripts/build-data.mjs` | 삼청동 가게 83곳 위치·업종 (좌표 EPSG:5174) | 빌드 |
| 일반·휴게음식점 인허가 (성동구, 2026-12-19) | LOCALDATA_072404_SD, LOCALDATA_072405_SD | `bash scripts/seoul-api.sh --all …_SD` → `data/raw/food_sd.json`·`cafe_sd.json` → `npm run public-shops` (`frontend/scripts/build-public-shops.mjs`) → `src/data/public-shops/seongsu.json` + `index.json`(가게 수) | 성수동(1가·2가) 지금 영업 중인 음식점 1,968곳 위치·업종·도로명주소 (상호는 넣지 않음, 좌표 EPSG:5174). 3D 관제 '공공 데이터 가게' 층(기본 꺼짐, 성수카페거리 받침대 안 662곳) · 사장님이 가게 추가에서 적은 주소의 자리 찾기(`src/lib/addedShops.ts`) | 빌드 |
| └ 사장님이 넣어 더한 가게 (2026-12-19) | 외부 데이터 아님 — 사장님이 가게 추가에서 적은 주소 | 공공 데이터(삼청동 83곳 · 성수동 1,968곳)에 같은 도로명주소가 없으면 이 기기 localStorage(`gatchi-late-added-shops`)에 더한다. 자리는 같은 길에서 번지가 가장 가까운 공공 데이터 가게 자리, 그 길이 없으면 대표 가게 자리(대략 위치). 삼청동(로컬 모드)은 골목 가게 목록에도 넣어 약속을 걸 수 있다(방 모드는 서버가 모르는 가게라 넣지 않음) | 3D '공공 데이터 가게' 층의 밝은 점 · 신청 가게 리스트 "공공 데이터에 없어 지도에 새로 더한 가게" | 사장님이 넣을 때 |
| 실시간 도시데이터 | OA-21285 `citydata` | 서버 `/api/live` (5분 캐시), 장애 대비 스냅샷 `npm run live:snapshot` | 오늘 밤 인구 예보, 핫플 121곳 혼잡·결제·기온 | 5분 |
| 서울시 주요 121장소 영역 | OA-21285 첨부 shapefile | `npm run hotspots` | 핫플 목록·분류·좌표 | 빌드 |
| 문화행사 정보 | OA-15486 `culturalEventInfo` | 서버 `/api/events` (30분 캐시), 스냅샷 `npm run events:snapshot` | 오늘 축제, 핫플 근처 행사, 사장님 "오늘 밤 근처에서"(골목 1.5km 안·그날 요일 기준 19시 이후까지 하는 행사 먼저), 사장님 '행사 지역 동참'을 켤지(골목 1.5km 안 오늘 행사가 있는가, 2026-12-18), 손님 야경 코스 | 30분 |
| 지하철 막차 (서울교통공사) | OA-15492 계열 `SearchLastTrainTimeByIDService` (역·요일·상하행별 행선지·출발 시각) | `npm run lasttrain` → `src/data/last-train.json` (2~9호선 355역 — 행선지마다 마지막 열차. 1호선·코레일·민자선은 API 자료 없음) · 역 위치 `subwayStationMaster` · 노선 순서 `SearchSTNBySubwayLineInfo` | 일반 사용자 3D 역 표지판, 상권 지도 역 이름표, '집에 가는 막차'(한 번 갈아타기까지) | 빌드 (2026-12-17) |
| 역 위치 (역사마스터) | `subwayStationMaster` | 같은 스크립트 | 역 좌표 → 3D 표지판 방향·거리, 걸어서 몇 분 | 빌드 |
| 심야버스(N버스) 정류장 | 「서울시 버스노선별 정류장별 시간대별 승하차 인원 정보」 `CardBusTimeNew` (2026-11) · 「서울시 버스정류소 위치정보」(OA-15067) `busStopLocationXyInfo` · 역 좌표 `subwayStationMaster` | `npm run nightbus` → `src/data/night-bus.json` (N노선 14개, 그 달 손님이 탄 정류장 1,479곳, 역 700m 안에 서는 N노선 264역). 정류장 순서·배차 간격·첫차 시각은 없다 — 서울시 버스 API(`ws.bus.go.kr`)는 공공데이터포털 키가 따로 필요 | '집에 가는 막차' 아래 "막차를 놓치면 심야버스" 한 줄 — 걸어서 1.3km 안 가장 가까운 정류장, 집 역 근처에도 서는 노선이면 그 정류장 먼저. 방향·시각은 길찾기로 | 빌드 (2026-12-18) |
| 지하철역 정보 (노선별 역 순서) | `SearchSTNBySubwayLineInfo` (역명·노선·외부코드 FR_CODE) | 같은 스크립트 → `last-train.json`의 `lines`(3·5호선 역 순서, 5호선은 하남검단산·마천 두 갈래), `allStations`(서울 지하철역 이름 → 노선) | 손님 '집에 가는 길' 목적지 입력 — 그 역까지 가는 마지막 열차(행선지가 목적지와 같거나 더 먼 열차)·가게에서 나설 시각, 다른 노선이면 '갈아타야 해요' 안내 | 빌드 (2026-12-16) |
| 야경명소 정보 | OA-22579 `viewNightSpot` | `npm run night` → `src/data/night-spots.json` (51곳, 설명은 HTML을 벗겨 앞 두 문장만) | 손님 "야경" 탭(골목에서 가까운 순·밤에도 열린 곳), 오늘 밤 코스, 사장님 "오늘 밤 근처에서"(2km 안 밤에도 열린 곳) | 빌드 (2026-12-16) |
| 행정동별 생활인구 (250m) | OA-23016 | (실증 때) | 실증 KPI — 켜진 밤(성립·동참) vs 아닌 밤 | 실증 |

## 2. 3D 관제 디오라마 (`#/twin`)

| 데이터 | 제공 | 받는 방법 | 결과 | 라이선스·표기 | 받은 날 |
|---|---|---|---|---|---|
| 건물 윤곽·높이·층수·구조 | 국토교통부 **GIS건물통합정보** (브이월드 데이터 API `LT_C_BLDGINFO`) | `VWORLD_KEY=… VWORLD_DOMAIN=… node scripts/build-buildings.mjs` (LX 기관 키, 실행할 때만) | `src/data/buildings.json` 1,180동. 높이 = 실측 높이 → 지상 층수×3.3m → 모르면 6.4m(197동). 구조 51(일반목구조) 400동은 한옥 기와지붕 | 브이월드 이용약관, 화면에 "국토교통부 GIS건물통합정보(브이월드)" 표기 | 2026-12-16 |
| 지형 높이 | AWS Open Data **Terrain Tiles** (terrarium, 원자료 SRTM 등) | `node scripts/build-terrain.mjs` (키 없음) | `src/data/terrain.json` 10m 격자 54×103, 43~131m. 받침대 윗면 경사 | 원자료별 공개 라이선스, 출처 표기 | 2026-12-16 |
| 도로 | **OpenStreetMap** (Overpass) | `npm run data` | 2D 골목 지도, 3D 도로·길 이름 | ODbL, "© OpenStreetMap contributors" | 2026-12-15 |
| 핫플 지역 3D (홍대·연남동·성수카페거리·이태원·익선동·서촌·강남역·건대입구) | 건물·도로·랜드마크 **OpenStreetMap** (Overpass) · 지형 AWS **Terrain Tiles** · 셸에 `VWORLD_KEY`가 있으면 건물은 국토교통부 GIS건물통합정보 | `npm run areas` (한 곳만: `npm run areas -- gangnam`) → `src/data/areas/<key>.json` + `index.json`. 핫플 중심 900×900m 상자 | 일반 사용자 '오늘 밤' 2·3단계 지역 3D. 건물 11,707동 중 높이(height·층수) 없는 건물은 바닥 면적으로 층수 추정(2~14층, 화면에 "높이 일부 추정"). 큰길 이름만 표시 | ODbL "© OpenStreetMap contributors" · AWS 공개 데이터, 3D 화면 크레딧에 표기 | 2026-12-17 |
| 관제에서 추가한 지역 3D (구·동·핫플·상권 중 고른 곳) · 삼청동 밖 상권 사장님의 신청이 서울시 승인을 받아 켜질 때 자동으로 만드는 3D (`src/lib/regionMap.ts`, 2026-12-18 — 같은 방식·같은 저장소) | 건물·도로·랜드마크 **OpenStreetMap** (Overpass API — overpass-api.de · private.coffee · kumi.systems · mail.ru 차례로, 다 실패하면 쉬었다 최대 4바퀴) · 지형 AWS **Terrain Tiles** (terrarium z15, 타일마다 3번까지) | 서울시 관제 '골목 추가'(`#/twin?tab=add`)에서 고를 때 **브라우저가 직접** 받는다(키 없음, `src/twin/areaBuild.ts`, `npm run areas`와 같은 규칙). 고른 곳 가운데 900×900m 상자. 고를 곳의 구·동 가운데는 서울시 상권분석서비스 상권 좌표(§ 상권)로 만든다(`src/twin/places.ts`) | 이 기기 IndexedDB(`gatchi-areas`)·localStorage(`gatchi.city.areas`)에만 저장, 서버로 보내지 않음. 지형을 못 받으면 평지. 높이 없는 건물은 바닥 면적으로 층수 추정 | ODbL "© OpenStreetMap contributors" · AWS 공개 데이터, 3D 화면 크레딧에 표기 | 받을 때마다 (제목 카드에 받은 날) |
| 2D 지도 바탕 타일 (일반 사용자 상권·행사장 2D 지도, 2026-12-18 밤 · 공고 상세 위치 약도, 2026-12-19 흑백 필터) | **Esri World Dark Gray Base** (ArcGIS Online, 원자료 Esri·HERE·Garmin·OpenStreetMap 등). CARTO basemaps는 키를 요구해("API KEY REQUIRED") 쓰지 않는다 | 브라우저가 볼 때마다 `server.arcgisonline.com/.../Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}`에서 받는다(키 없음, 저장 안 함, `src/lib/baseTiles.ts` `useBaseTiles` — `tonight/Flow.tsx` · `BizNotice.tsx` 약도). 서울은 16단계까지라 그 위는 늘려 쓴다. 테마와 상관없이 어두운 지도 하나만 쓴다 | 2D 지도 바탕(길·한글 지명). 오프라인이면 빈 바탕 | "Powered by Esri · Esri, HERE, Garmin, © OpenStreetMap contributors", 지도 아래에 링크로 표기 | 볼 때마다 |
| 아는 장소 이름 (랜드마크) | **OpenStreetMap** (Overpass, 이름 있는 박물관·관광지·공원·도서관·관공서 등) | `npm run landmarks` → `src/data/landmarks.json` (골목 범위 60m 밖까지, 화면에 올릴 12곳만 골라 이름 정리) | 손님·관제 3D와 2D 지도의 장소 이름 (경복궁·삼청공원·정독도서관 등). 받침대 밖은 그 방향 가장자리에 "○○ 쪽" | ODbL, "© OpenStreetMap contributors" | 2026-12-16 |

- 브이월드 3D 지형 타일(XDServer `dem`)은 이 기관 키로 `ERROR_DB_GENERAL`이 나서 쓰지 않았다 (2026-12-16).
- 키 없이 `build-buildings.mjs`를 돌리면 예전처럼 OSM 건물(높이 대부분 7m 추정)을 받는다.
- 손님 화면(`#/tonight`)도 같은 디오라마를 쓴다. 받침대 밖의 지하철역·오늘 행사·야경명소는 골목 가운데에서 그 방향 가장자리에 표지판으로 세운다(실제 위치가 아님, 방향·거리만 맞다).
- 3D 화면이 열릴 때는 외부 요청이 없다 — 모두 빌드 때 받은 JSON이다 (오프라인 시연 가능).

## 2.4 같이 열면 오르는 비율 — 집적 탄력성 (`frontend/src/lib/model.ts` `AGGLO`·`conv`, 소개 슬라이드 '계산'·'계산 근거'·'출처' 장, 대문 FAQ)

- 논문: Koster, H.R.A., Pasidis, I., van Ommeren, J. (2019). "Shopping externalities and retail concentration: Evidence from Dutch shopping streets". *Journal of Urban Economics* 114, 103194. https://doi.org/10.1016/j.jue.2019.103194 (원문: VU Research Portal 공개 PDF)
- 원문에서 확인한 숫자 (2026-12-18)
  - 초록: "an elasticity of rental income with respect to footfall as well as number of shops in the vicinity of (at least) 0.25"
  - 본문: 탄력성 "ranging from 0.25 … 0.50", "When instrumenting, the estimates for both footfall and number of shops are somewhat higher"
  - 근처 = 반경 200m(평균 132곳). 표본 쇼핑거리의 카페·식당 비중 16%. 카페·식당이 다른 업종과 다르다는 증거는 약함(도구변수 추정에서 유의하지 않음)
  - 결론: 가게 하나는 이 효과를 스스로 거두지 못해(internalise 안 됨) 가게 지원금이 후생을 높인다 — 자치구 야간 지원금 근거로도 쓴다
- 쓰는 법: 밤 전환 비율 = 혼자 값 × n^0.5 (n = 같은 시각까지 여는 가게 수), 상한은 서울 저녁 외식 상권 중앙값(상권분석서비스 2026년 2분기)
- **(가정)으로 밝히는 이유**: 낮 쇼핑거리·임대수입 탄력성을 밤 골목 매출에 옮겨 씀. 범위(0.25~0.50)의 위쪽 0.5를 고름. 실증에서 켜진 밤 vs 아닌 밤 매출로 확인한다
- 바꾸기 전(~2026-12-18): 근거 없이 '8곳이면 서울 중앙값까지 직선'이었고, 이 경우 탄력성은 양식 약 0.72로 논문 범위보다 컸다

## 2.5 경제 효과 계수·세율 (소개 슬라이드 '경제 효과' 장, `frontend/src/lib/model.ts` `economy`)

| 숫자 | 출처 | 어디에 있나 | 쓴 곳 | 확인한 날 |
|---|---|---|---|---|
| 생산유발계수 2.2161 · 부가가치유발계수 0.8225 (33부문 '음식점및숙박서비스', 2020) | 한국은행 「2020년 기준년 산업연관표」 작성 결과 (공보 2024-04-25호) | 첨부 엑셀 '11.품목별 생산유발계수' · '12.품목별 부가가치유발계수' 시트. https://eiec.kdi.re.kr/policy/materialView.do?num=250896 | 늘어난 공급가 × 계수 = 생산·부가가치 유발 | 2026-12-17 |
| 취업유발계수 18.4명/10억 원 ('음식점 및 숙박 서비스', 2020, 명목) | 한국은행 「2020년 고용표」 작성 결과 (공보 2024-06-17호) | 본문 13쪽, 16쪽 '품목별 직간접 취업유발효과'. https://eiec.kdi.re.kr/policy/materialView.do?num=253220 | 일자리 유발 | 2026-12-17 |
| 부가세율 10% · 의제매입세액 108분의 8 · 지방소비세 1천분의 253 | 부가가치세법 제30조·제42조①·제72조①, 지방세법 제69조② (국가법령정보센터 현행) | https://www.law.go.kr/법령/부가가치세법 · https://www.law.go.kr/법령/지방세법 | 낼 부가세 = 공급가×10% − 재료비×8/108, 그중 지방소비세 25.3% | 2026-12-17 |
| 대체 비율 63.5% (= 17.5% + 20.4% + 24.6% + 1.0%) | Gonzalez-Navarro, M., 이재철(Jaecheol Lee), 이수진(Sujin Lee), "Restricting Large Firms to Protect Small Businesses: Evidence from Retail Operating-Day Restrictions" 워킹페이퍼 (학술지 미게재) | 44쪽 Table 3 'Quantifying Expenditure Substitution'. https://sujinhome.github.io/assets/papers/LeeSujin_Paper_retail_shopping_day_restriction.pdf — 2019 수도권 카드 거래, 대형마트 의무휴업 일요일에 사라진 매출 중 독립 소매점 17.5% · 다른 업태 20.4% · 같은 마트 다른 날 24.6% · 다른 구 마트 1.0%로 옮겨 감 | 밤 매출 여지 × (1 − 63.5%) = 순증. 슬라이드 참고 ④ | 2026-12-17 |
| 대체 비율 표준값 '중간' 50% | 영국 Homes and Communities Agency, 「Additionality Guide」 4판 (2014, 지금은 철회) | Table 4.8 'Displacement' (원문 29–30쪽): 지역 정보가 없을 때 없음 0% · 낮음 25% · 중간 50% · 높음 75% · 전부 100%. https://assets.publishing.service.gov.uk/government/uploads/system/uploads/attachment_data/file/378177/additionality_guide_2014_full.pdf | 비교 줄 "중간 50%면…". 슬라이드 참고 ⑤ | 2026-12-17 |

- 음식점만 따로 나온 계수는 확인하지 못해 숙박을 포함한 '음식점및숙박서비스' 계수를 쓴다. 2020은 코로나 해다.
- 2023 연장표(2025-09)는 부문별 계수를 확인하지 못해 쓰지 않았다.
- 계산 순서: '밤 매출 여지 연 1,975억 원'(상권분석서비스, 팀 추정 — 유동인구 대비 매출이 적은 상권의 밤 매출 유지율을 서울 중앙값까지만 올린 값) → 옮겨 온 몫 63.5%를 빼 **순증 721억 원** → 부가세·지방소비세·유발효과.
  - 결과(2026-12-17): 부가세 49억 원(지방소비세 12억) · 일자리 1,206명 · 생산 유발 1,452억 원 · 부가가치 유발 539억 원.
  - 비교: 영국 표준 '중간' 50%면 부가세 67억 · 1,652명. 옮겨 온 몫을 빼지 않은 상한은 133억 · 3,304명.
- 대체 비율은 업종이 다른(생필품 소매) 연구의 값이라 **유사 업종 근거, 가정**으로 밝힌다. 외식은 다른 날로 미루기 어려운 반면 다른 가게로 옮기기는 쉬워 실제 값은 다를 수 있다.
- 영업시간 1시간 연장의 매출 효과와 그 대체분을 함께 추정한 한국 논문은 찾지 못했다(KCI·DBpia·한국은행·KDI·서울연구원, 2026-12-17). 카드사 단순 비교(KB국민카드 2022, "21시 제한 대비 22시 제한 때 18시 이후 매출 +5%")는 언론 기사로만 확인돼 계산에 쓰지 않았다.
- 재료 외 과세 매입(전기·가스 등)은 빼지 않아 부가세는 조금 크게 나온다. 의제매입은 재료비 전부가 면세 농·수산물이라고 가정했다.
- 예전 슬라이드의 '10%만 되찾아도'(근거 없는 비율)와 맥락 참고 논문(신지민 외 2025, 숫자 계산에 안 씀)은 2026-12-17에 뺐다.
- 연 매출 2억 원 이하 개인 음식점의 109분의 9 특례(2026-12-31까지)와 2028년까지 연장안은 쓰지 않았다(연장안은 공포 전).

## 2.6 공공 사업 예산·수입 근거 (대문 '서비스 구성·예산' 장, `frontend/src/lib/budget.ts`, 입찰 예시 `frontend/src/lib/popup.ts`)

공식 공고·지침 원문·지자체 발표를 먼저 쓴다. 뉴스로만 확인된 숫자는 "보도"로 밝힌다.

| 숫자 | 출처 (공식) | 어디에 있나 | 쓴 곳 | 확인한 날 |
|---|---|---|---|---|
| 직무별 월평균임금(M/M): IT PM 10,086,804원 · 응용SW개발자 7,754,124원 · UI/UX디자이너 5,159,246원 · 정보시스템운용자 10,649,117원 · 정보보안전문가 10,411,680원 · 데이터분석가 8,499,309원. 기본급·제수당·상여금·퇴직급여충당금·법인 부담금(4대 보험) 포함, 일 임금 = 월 ÷ 20.5일, 2026-01-01~12-31 적용 | 한국인공지능·소프트웨어산업협회(KOSA) 「2026년 적용 SW기술자 평균임금 공표」(2025-12-19, 통계법 제27조, 2025년 SW기술자 임금실태조사 통계승인 제375001호) | 공지 https://www.sw.or.kr/site/kipa/ex/board/View.do?cbIdx=304&bcIdx=64717&gubun=G — 첨부 xlsx '2026년 적용 SW기술자 평균임금 공표' 표 | 직접인건비 = Σ M/M × 직무별 월평균임금 | 2026-12-18 |
| 투입공수 방식: 제경비 = 직접인건비의 144%~154%, 기술료 = (직접인건비 + 제경비)의 20%~40%, 직접경비 별도. '투입공수방식 운영비'도 같은 식 | KOSA 「SW사업 대가산정 가이드」 2025년 개정판(2025-08-11 공표) | 표1-4 '대가산정 방법별 주요 내용 요약'(가이드 16쪽), 투입공수 절차(18쪽). 공표 안내 https://www.sw.or.kr/site/kipa/ex/board/View.do?cbIdx=379&bcIdx=63625&gubun=G — "운영 및 유지관리비는 투입공수 방식으로 산정" | 보수적으로 상한 제경비 154%·기술료 40%를 **골라** 직접인건비 × 3.556 | 2026-12-18 |
| 서울 달빛야장 2026년 6곳 → 2028년 25곳 | 서울시 '내 손안에 서울' 「즐거움이 빛나는 '별밤서울'…서울형 야간경제 본격화」(2026-08-20, 수정 2026-10-27) | https://mediahub.seoul.go.kr/archives/2019126 | 비교 줄 | 2026-12-18 |
| 달빛야장 시범 상권 매출 최대 32% 증가 | 서울시 보도자료(2026-12-15, 민생노동국 상권활성화과) | https://www.seoul.go.kr/news/news_report.do?nttNo=472184&srchCtgry=464 | 참고(계산에 안 씀) | 2026-12-18 |
| 문자 LMS 건당 45원 | 솔라피 공개 요금 (민간 사업자 공식 요금표) | https://solapi.com/msg | 알림 문자 = 골목·가게 수 × 104밤 × 45원 | 2026-12-18 |
| (보도) 달빛야장 상권당 최대 20억 원, 2028년까지 | 머니투데이 2026-09-14 — 서울시 공식 페이지에서는 이 금액을 찾지 못함 | https://www.mt.co.kr/policy/2026/09/14/2026091416164587869 | 비교 줄에 "보도됐다"로만 | 2026-12-18 |
| (보도) 성수동 160㎡ 팝업 하루 대관료 300만 원대 | 아시아경제 2026-07-28 | https://view.asiae.co.kr/article/2026072810213276857 | 계산에 안 씀. 골목 밤 3시간 자리가 이보다 훨씬 싸다는 감 잡기용 | 2026-12-18 |

- **가정으로 남긴 것**: 직무·인원·개월(M/M 배분), 제경비·기술료 상한 선택(보수적으로, 2026-12-18 요청), 공공 클라우드 월 사용료(150만·300만·600만 원 — 네이버클라우드 공공·KT Cloud 요금표가 화면에서 읽히지 않아 확인 못 함), 개인정보 영향평가 3,000만 원(KISA 「개인정보 영향평가 대가산정 가이드」로 산정할 항목, 평균 금액 공개 자료 없음), QR 안내판, 참여 점포 20%, 성립률 30%, 플랫폼 수수료 10%, 기업 낙찰가 30만 원(입찰 예시에서 떨어진 쪽 값 — 보수적으로), 기업 낙찰금 나누는 비율(보조 30% · 수수료 10% · 나머지 빈 점포 사용료·운영).
- 신규 개발은 가이드상 기능점수 방식이 기본이다. 여기서는 투입공수로 어림했고, 실제 발주 땐 기능점수로 다시 산정한다.
- 결과(2026-12-18, 보수적으로 — 비용은 범위 상한, 수입은 낮게): 실증 16 M/M 5.1억 · 확산 1년 56 M/M 18.3억 · 플랫폼 해마다 33 M/M 11.9억. 기업 팝업 수수료 해마다 2.9억(가정) — 플랫폼 운영비는 늘어나는 부가세(49억)의 약 24%, 팝업 수수료가 그 약 24%를 메운다.
- 2026-12-18 처음 계산 때 쓴 '일평균임금 414,762원 × 20.6일'(보도 기준)은 공식 공표 표에 전체 평균 줄이 없고 나눗수도 20.5일이라 버리고 직무별 월평균임금으로 바꿨다.

## 2.7 함께 읽은 논문 · 보고서 — 숫자 계산에 쓰지 않음 (대문 맨 끝 '함께 읽은 논문 · 보고서', 2026-12-18)

2026-12-17~18 근거 조사 때 초록이나 원문을 읽은 것만 적는다. 방향·맥락용이고 화면의 어떤 숫자도 여기서 나오지 않는다. 서지는 Crossref(2026-12-18)로 다시 확인했다.

| 문헌 | 읽은 내용 | 주소 |
|---|---|---|
| Wolinsky, A. (1983). "Retail Trade Concentration Due to Consumers' Imperfect Information". *Bell Journal of Economics* 14(1), 275–282 | 이론 — 손님이 어디가 열렸는지 모르면 가게가 모일수록 손님이 온다. 숫자 없음 | https://ideas.repec.org/a/rje/bellje/v14y1983ispringp275-282.html |
| 신지민·홍찬영·이가인·우영진 (2025). 「야간경제 활성화를 위한 지역별 수요의 시공간적 분석: 서울시 사례를 중심으로」. 한국경제지리학회지 28(1), 52–66 | 서울 야간 산업이 지역별로 모여 있고 건대·성수·구로가산은 성장, 신촌·동대문·신당은 쇠퇴. 금액 없음 (2026-12-17에 슬라이드에서는 뺐고 대문 목록에만 다시 넣음) | https://koreascience.or.kr/article/JAKO202512764802401.page |
| 양준석·김수동 (2019). 「대형마트 의무휴업이 중소서비스업체에 미치는 효과: 신용카드매출 데이터를 활용한 분석」. 산업조직연구 27(3), 1–26 | 의무휴업일에 인근 중소서비스업 매출 약 6.1% 높음(슈퍼마켓 17.0%) | https://doi.org/10.36354/KJIO.27.3.1 |
| 김현아·서진형·조춘한·Napel·정환 (2022). 「대형마트의 의무휴업일이 주변 상권에 미친 영향 — 음식점의 매출 성과를 중심으로」. 유통물류연구 9(4), 19–35 | 인근 음식점 이용 건수는 늘고 건당 매출은 줄어듦. 초록에 % 없음 | https://doi.org/10.22321/jdl2022090402 |
| 신현재 (2021). 「코로나19 사회적 거리두기 정책이 소상공인 매출에 미친 영향 분석: 2차 확산 시기를 중심으로」. 중소기업정책연구 6(2), 1–32 | 이중차분법 — 2단계 거리두기가 소상공인 매출 감소에 유의. 영업시간만의 효과·%는 초록에 없음 | https://doi.org/10.23099/jsmep.2021.6.2.1 |
| Kim, S., Kim, H. (2022). "Structural Relationship between COVID-19, Night-Time Economic Vitality, and Credit-Card Sales: The Application of a Formative Measurement Model in PLS-SEM". *Buildings* 12(10), 1606 | 시간 제한 효과를 따로 추정하지 않음 | https://doi.org/10.3390/buildings12101606 |
| Rhee (2024). "Assessing the Economic Impact of Covid-19 through a Counterfactual Analysis". *East Asian Economic Review* 28(1), 69–94 | 호프·주점 매출 반사실 대비 −5.24%(골목)~−27.1%(관광 상권). 영업시간 효과로 분리한 값 아님 | https://doi.org/10.11644/kiep.eaer.2024.28.1.431 |
| Rizzica, L., Roma, G., Rovigatti, G. (2020). "The effects of shop opening hours deregulation: evidence from Italy". Banca d'Italia Working Paper No. 1281 | 초록 — 24시간 영업 허용으로 소매 고용 약 +3%, 점포 수 약 +2%. 매출 순증은 다루지 않음. 제목은 기억으로 적었으니 인용 전 원문 확인 | — |
| 엄문연·조윤경, 「쿨한 야간관광도시 서울」, 서울연구원 | 24쪽 — 서울시 2023.5.10 여론조사 재인용: 최근 1년 야간활동 경험 78.8%, 1회 평균 지출 74,562원 | — |

- 쓰지 않은 것(대문에도 안 적음): KB국민카드·BC카드 카드 매출 비교(언론 기사로만 확인), 한국은행 내부 분석 보도, 한국관광공사 야간관광 추정(원문 미확인), 스웨덴 '1시간 연장당 +2.5%'(2차 인용).

## 3. 핫플·야경명소 장소 사진 (`#/tonight?tab=hot`, `?tab=night`)

| 데이터 | 제공 | 받는 방법 | 결과 | 라이선스·표기 |
|---|---|---|---|---|
| 장소 대표 사진 | **위키백과**(ko) 문서 대표 이미지 → **위키미디어 공용** 원본 | `node scripts/build-place-photos.mjs` → `python scripts/place-art.py photos` | 핫플 121곳 중 64곳 `public/places/POI*.webp`, 야경명소 51곳 중 37곳 `public/places/NV*.webp`, 출처 `src/data/place-photos.json` | 자유 라이선스만 (CC BY·BY-SA·CC0·PD·공공누리 1유형). 사진마다 작가·라이선스·원본 링크를 화면에 표시 |

- 역 이름판·승강장·지도·다른 장소·겹치는 사진 17장은 사람이 보고 뺐다 (2026-12-15, 스크립트의 `SKIP`).
- 야경명소는 인물 사진(백범광장 → 김구), 다른 박물관·다리, 다른 곳과 같은 사진 7장을 사람이 보고 뺐다 (2026-12-16). 광진교 8번가는 자유 라이선스 사진이 없었다.
- 라이선스 분포(101장): CC BY-SA 4.0 23 · CC BY-SA 3.0 14 · 공공누리 1유형 11 · PD 10 · CC BY 2.0 8 · CC BY 4.0 8 · CC0 7 · CC BY-SA 2.0 9 · 그 밖 11.

## 4. 만든 그림 (실제 사진·데이터 아님)

| 그림 | 만든 방법 | 어디에 | 표기 |
|---|---|---|---|
| 마스코트 반디 6포즈 | FLUX.1 schnell (Apache-2.0), 사내 ComfyUI(A100)로 생성 → 배경 제거 (`scripts/mascot.py`) | 대문, 각 화면 | — |
| 서비스 아키텍처 구성도 2장 — 지금(해커톤) · 실증부터(공공 서비스) (2026-12-18) | 이미지 생성 모델 없이 **HTML로 그려 Chrome으로 찍음** (`frontend/scripts/build-arch.mjs`, `npm run arch`) — 한글·기술 용어가 틀리지 않게. 글꼴 Pretendard(OFL). 내용 근거는 [design.md §3](design.md) · [product-plan.md §13](product-plan.md). 가로 1920×1080과 폰용 세로 두 벌 (`frontend/public/arch/`) | 대문 '서비스 구성·예산' 장 | 팀이 그린 그림이고 외부 자료가 없어 소개 슬라이드 '출처' 장에는 넣지 않는다 |
| 3D 관제 화면 캡쳐 1장 (2026-12-19) | 팀이 앱의 성수카페거리 3D 관제(`#/twin`)를 직접 찍은 화면 1917×941 (`frontend/public/screens/twin.webp`). 화면 속 건물·도로·지형·가게는 위 3D 데이터 줄 그대로이고, 이벤트 묶음 3개는 지어낸 예시(화면에 "예시") | 소개 슬라이드 '3D 관제' 장 오른쪽 그림 (누르면 `#/twin`) | 우리 앱 화면이라 새 외부 자료는 없다. 그 장의 `src` 줄(건물·지형·도로·가게 출처)이 화면 속 데이터 출처를 그대로 밝힌다 |
| 장소 분류 그림 5장 | 같은 모델 (`scripts/place-art.py art`) | 사진이 없는 핫플 57곳·야경명소 14곳 | "분류 그림 — 실제 사진 아님" |

## 4.1 시연용 예시 데이터 (실제 가게·브랜드 아님)

| 무엇 | 어디에 | 밝히는 법 |
|---|---|---|

| 예시 신청 5묶음 · 가게 20곳 (2026-12-18 밤 ~ 12-19) — 성수역 '하이볼 골목' · '수제맥주 골목' · 성수동카페거리 '밤 디저트 골목' · 삼청동 '한옥 와인 골목' · 삼청동 '달빛 찻집 골목'(승인 대기), 대표 5팀이 4곳씩 (경수초등학교 '심야 해장 골목'은 뺐다) | `frontend/src/lib/seongsuDemo.ts` → 손님 핫플 보기 · 관제(지금 켜진 상권 · 신청 이벤트 · 3D 구역) · 서울시 신청 승인 · 활성화된 상권 · 산점도 불빛 점 | 가게 이름·종류·혜택·마감·좌표를 모두 팀이 지어냈다(상권 코드와 좌표가 드는 성수카페거리·삼청로 3D는 실제 데이터). 화면마다 `예시` 딱지 · "(예시)" · 이름표 "· 예시". 주소는 적지 않아 네이버 검색 버튼이 없다. 외부 데이터가 아니므로 소개 슬라이드 '출처' 장에는 넣지 않는다 |
| 기업 공고 상세의 빈 점포 위치(약도 위 번호)와 부스 시설 값 — 전면 폭 · 천장 높이 · 전기 · 수도 · 운영 시간 · 반입 · 철거 (2026-12-18) | `frontend/src/screens/BizNotice.tsx` (`pinsOf` · `boothOf`) → `#/biz?notice=…` | 팀이 지어낸 예시. 제목 옆 `예시 페이지`, 약도 아래 "빈 점포 위치는 예시예요", 부스 아래 "시설 정보는 예시예요". 약도 바탕 지도(Esri 타일, 위 2D 지도 바탕 줄)와 도로(OSM)와 가장 가까운 역(서울교통공사 역 좌표)은 실제 데이터 — 새로 받은 것은 없다. 성수역 인근 예시 공고(`lib/notices.ts` `demo-seongsu`)의 약도 도로는 이미 받아 둔 성수카페거리 3D 데이터(`src/data/areas/seongsu.json`, OSM)이고, 빈 점포 3곳·좌표·입찰 3건은 지어낸 예시 |

## 5. 링크만 거는 것

- 네이버 지도 검색 링크 (가게·장소 메뉴 보기) — 데이터를 받아 오지 않는다.
- 글꼴 Pretendard (SIL OFL 1.1) — `public/fonts/`.
