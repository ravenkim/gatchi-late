# 데이터·그림 출처 기록

같이 늦게가 화면에 쓰는 모든 외부 데이터와 그림을 어디서, 어떻게, 언제 받았는지 적는다. 새 데이터를 붙이면 여기와 소개 페이지(`#/about` "출처" 슬라이드, `frontend/src/screens/About.tsx`)를 같이 고친다.
키·내부 주소는 적지 않는다 — 키는 실행할 때 환경변수로만 넘기고 저장소에 넣지 않는다.

## 1. 서울 열린데이터광장 (공공누리, 출처 표시)

자세한 쓰임은 [design.md §2](design.md#2-데이터--무엇을-어디에-쓰나). 이 절만 따로 정리한 문서는 [seoul-open-data.md](seoul-open-data.md).

| 데이터 | ID / API | 받는 방법 | 어디에 | 주기 |
|---|---|---|---|---|
| 상권분석서비스 추정매출·점포·길단위인구·영역 | OA-15572 외, `VwsmTrdarSelngQq` `VwsmTrdarStorQq` `VwsmTrdarFlpopQq` `TbgisTrdarRelm` | `bash data/scripts/fetch.sh` → `data/scripts/analyze.py` → `npm run data` (영역의 중심 좌표 XCNTS/YDNTS는 EPSG:5181 → WGS84로 바꿔 상권마다 `lat`·`lon`) | 손익 기준값, 닫히는 골목, 늦게까지 순위, 일반 사용자 '지역 추천'의 근처 상권 | 분기 (2026년 2분기) |
| 일반·휴게음식점 인허가 (종로구) | LOCALDATA_072404_JN, LOCALDATA_072405_JN | 파일 → `scripts/build-data.mjs` | 삼청동 가게 83곳 위치·업종 (좌표 EPSG:5174) | 빌드 |
| 실시간 도시데이터 | OA-21285 `citydata` | 서버 `/api/live` (5분 캐시), 장애 대비 스냅샷 `npm run live:snapshot` | 오늘 밤 인구 예보, 핫플 121곳 혼잡·결제·기온 | 5분 |
| 서울시 주요 121장소 영역 | OA-21285 첨부 shapefile | `npm run hotspots` | 핫플 목록·분류·좌표 | 빌드 |
| 문화행사 정보 | OA-15486 `culturalEventInfo` | 서버 `/api/events` (30분 캐시), 스냅샷 `npm run events:snapshot` | 오늘 축제, 핫플 근처 행사, 사장님 "오늘 밤 근처에서"(골목 1.5km 안·그날 요일 기준 19시 이후까지 하는 행사 먼저), 손님 야경 코스 | 30분 |
| 지하철 막차 (서울교통공사) | OA-15492 계열 `SearchLastTrainTimeByIDService` (역·요일·상하행별 행선지·출발 시각) | `npm run lasttrain` → `src/data/last-train.json` (2~9호선 355역 — 행선지마다 마지막 열차. 1호선·코레일·민자선은 API 자료 없음) · 역 위치 `subwayStationMaster` · 노선 순서 `SearchSTNBySubwayLineInfo` | 일반 사용자 3D 역 표지판, 상권 지도 역 이름표, '집에 가는 막차'(한 번 갈아타기까지) | 빌드 (2026-12-17) |
| 역 위치 (역사마스터) | `subwayStationMaster` | 같은 스크립트 | 역 좌표 → 3D 표지판 방향·거리, 걸어서 몇 분 | 빌드 |
| 심야버스(N버스) 정류장 | 「서울시 버스노선별 정류장별 시간대별 승하차 인원 정보」 `CardBusTimeNew` (2026-11) · 「서울시 버스정류소 위치정보」(OA-15067) `busStopLocationXyInfo` · 역 좌표 `subwayStationMaster` | `npm run nightbus` → `src/data/night-bus.json` (N노선 14개, 그 달 손님이 탄 정류장 1,479곳, 역 700m 안에 서는 N노선 264역). 정류장 순서·배차 간격·첫차 시각은 없다 — 서울시 버스 API(`ws.bus.go.kr`)는 공공데이터포털 키가 따로 필요 | '집에 가는 막차' 아래 "막차를 놓치면 심야버스" 한 줄 — 걸어서 1.3km 안 가장 가까운 정류장, 집 역 근처에도 서는 노선이면 그 정류장 먼저. 방향·시각은 길찾기로 | 빌드 (2026-12-18) |
| 지하철역 정보 (노선별 역 순서) | `SearchSTNBySubwayLineInfo` (역명·노선·외부코드 FR_CODE) | 같은 스크립트 → `last-train.json`의 `lines`(3·5호선 역 순서, 5호선은 하남검단산·마천 두 갈래), `allStations`(서울 지하철역 이름 → 노선) | 손님 '집에 가는 길' 목적지 입력 — 그 역까지 가는 마지막 열차(행선지가 목적지와 같거나 더 먼 열차)·가게에서 나설 시각, 다른 노선이면 '갈아타야 해요' 안내 | 빌드 (2026-12-16) |
| 야경명소 정보 | OA-22579 `viewNightSpot` | `npm run night` → `src/data/night-spots.json` (51곳, 설명은 HTML을 벗겨 앞 두 문장만) | 손님 "야경" 탭(골목에서 가까운 순·밤에도 열린 곳), 오늘 밤 코스, 사장님 "오늘 밤 근처에서"(2km 안 밤에도 열린 곳) | 빌드 (2026-12-16) |
| 행정동별 생활인구 (250m) | OA-23016 | (실증 때) | 실증 KPI — 성립한 밤 vs 아닌 밤 | 실증 |

## 2. 3D 관제 디오라마 (`#/twin`)

| 데이터 | 제공 | 받는 방법 | 결과 | 라이선스·표기 | 받은 날 |
|---|---|---|---|---|---|
| 건물 윤곽·높이·층수·구조 | 국토교통부 **GIS건물통합정보** (브이월드 데이터 API `LT_C_BLDGINFO`) | `VWORLD_KEY=… VWORLD_DOMAIN=… node scripts/build-buildings.mjs` (LX 기관 키, 실행할 때만) | `src/data/buildings.json` 1,180동. 높이 = 실측 높이 → 지상 층수×3.3m → 모르면 6.4m(197동). 구조 51(일반목구조) 400동은 한옥 기와지붕 | 브이월드 이용약관, 화면에 "국토교통부 GIS건물통합정보(브이월드)" 표기 | 2026-12-16 |
| 지형 높이 | AWS Open Data **Terrain Tiles** (terrarium, 원자료 SRTM 등) | `node scripts/build-terrain.mjs` (키 없음) | `src/data/terrain.json` 10m 격자 54×103, 43~131m. 받침대 윗면 경사 | 원자료별 공개 라이선스, 출처 표기 | 2026-12-16 |
| 도로 | **OpenStreetMap** (Overpass) | `npm run data` | 2D 골목 지도, 3D 도로·길 이름 | ODbL, "© OpenStreetMap contributors" | 2026-12-15 |
| 핫플 지역 3D (홍대·연남동·성수카페거리·이태원·익선동·서촌·강남역·건대입구) | 건물·도로·랜드마크 **OpenStreetMap** (Overpass) · 지형 AWS **Terrain Tiles** · 셸에 `VWORLD_KEY`가 있으면 건물은 국토교통부 GIS건물통합정보 | `npm run areas` (한 곳만: `npm run areas -- gangnam`) → `src/data/areas/<key>.json` + `index.json`. 핫플 중심 900×900m 상자 | 일반 사용자 '오늘 밤' 2·3단계 지역 3D. 건물 11,707동 중 높이(height·층수) 없는 건물은 바닥 면적으로 층수 추정(2~14층, 화면에 "높이 일부 추정"). 큰길 이름만 표시 | ODbL "© OpenStreetMap contributors" · AWS 공개 데이터, 3D 화면 크레딧에 표기 | 2026-12-17 |
| 관제에서 추가한 지역 3D (구·동·핫플·상권 중 고른 곳) | 건물·도로·랜드마크 **OpenStreetMap** (Overpass API — overpass-api.de · private.coffee · kumi.systems · mail.ru 차례로, 다 실패하면 쉬었다 최대 4바퀴) · 지형 AWS **Terrain Tiles** (terrarium z15, 타일마다 3번까지) | 서울시 관제 '골목 추가'(`#/twin?tab=add`)에서 고를 때 **브라우저가 직접** 받는다(키 없음, `src/twin/areaBuild.ts`, `npm run areas`와 같은 규칙). 고른 곳 가운데 900×900m 상자. 고를 곳의 구·동 가운데는 서울시 상권분석서비스 상권 좌표(§ 상권)로 만든다(`src/twin/places.ts`) | 이 기기 IndexedDB(`gatchi-areas`)·localStorage(`gatchi.city.areas`)에만 저장, 서버로 보내지 않음. 지형을 못 받으면 평지. 높이 없는 건물은 바닥 면적으로 층수 추정 | ODbL "© OpenStreetMap contributors" · AWS 공개 데이터, 3D 화면 크레딧에 표기 | 받을 때마다 (제목 카드에 받은 날) |
| 아는 장소 이름 (랜드마크) | **OpenStreetMap** (Overpass, 이름 있는 박물관·관광지·공원·도서관·관공서 등) | `npm run landmarks` → `src/data/landmarks.json` (골목 범위 60m 밖까지, 화면에 올릴 12곳만 골라 이름 정리) | 손님·관제 3D와 2D 지도의 장소 이름 (경복궁·삼청공원·정독도서관 등). 받침대 밖은 그 방향 가장자리에 "○○ 쪽" | ODbL, "© OpenStreetMap contributors" | 2026-12-16 |

- 브이월드 3D 지형 타일(XDServer `dem`)은 이 기관 키로 `ERROR_DB_GENERAL`이 나서 쓰지 않았다 (2026-12-16).
- 키 없이 `build-buildings.mjs`를 돌리면 예전처럼 OSM 건물(높이 대부분 7m 추정)을 받는다.
- 손님 화면(`#/tonight`)도 같은 디오라마를 쓴다. 받침대 밖의 지하철역·오늘 행사·야경명소는 골목 가운데에서 그 방향 가장자리에 표지판으로 세운다(실제 위치가 아님, 방향·거리만 맞다).
- 3D 화면이 열릴 때는 외부 요청이 없다 — 모두 빌드 때 받은 JSON이다 (오프라인 시연 가능).

## 2.5 경제 효과 계수·세율 (소개 슬라이드 '경제 효과' 장, `frontend/src/lib/model.ts` `economy`)

| 숫자 | 출처 | 어디에 있나 | 쓴 곳 | 확인한 날 |
|---|---|---|---|---|
| 생산유발계수 2.2161 · 부가가치유발계수 0.8225 (33부문 '음식점및숙박서비스', 2020) | 한국은행 「2020년 기준년 산업연관표」 작성 결과 (공보 2024-04-25호) | 첨부 엑셀 '11.품목별 생산유발계수' · '12.품목별 부가가치유발계수' 시트. https://eiec.kdi.re.kr/policy/materialView.do?num=250896 | 늘어난 공급가 × 계수 = 생산·부가가치 유발 | 2026-12-17 |
| 취업유발계수 18.4명/10억 원 ('음식점 및 숙박 서비스', 2020, 명목) | 한국은행 「2020년 고용표」 작성 결과 (공보 2024-06-17호) | 본문 13쪽, 16쪽 '품목별 직간접 취업유발효과'. https://eiec.kdi.re.kr/policy/materialView.do?num=253220 | 일자리 유발 | 2026-12-17 |
| 부가세율 10% · 의제매입세액 108분의 8 · 지방소비세 1천분의 253 | 부가가치세법 제30조·제42조①·제72조①, 지방세법 제69조② (국가법령정보센터 현행) | https://www.law.go.kr/법령/부가가치세법 · https://www.law.go.kr/법령/지방세법 | 낼 부가세 = 공급가×10% − 재료비×8/108, 그중 지방소비세 25.3% | 2026-12-17 |
| 대체 비율 63.5% (= 17.5% + 20.4% + 24.6% + 1.0%) | Gonzalez-Navarro, M., 이재철(Jaecheol Lee), 이수진(Sujin Lee), "Restricting Large Firms to Protect Small Businesses: Evidence from Retail Operating-Day Restrictions" 워킹페이퍼 (학술지 미게재) | 44쪽 Table 3 'Quantifying Expenditure Substitution'. https://sujinhome.github.io/assets/papers/LeeSujin_Paper_retail_shopping_day_restriction.pdf — 2019 수도권 카드 거래, 대형마트 의무휴업 일요일에 사라진 매출 중 독립 소매점 17.5% · 다른 업태 20.4% · 같은 마트 다른 날 24.6% · 다른 구 마트 1.0%로 옮겨 감 | 놓친 밤 매출 × (1 − 63.5%) = 순증. 슬라이드 참고 ④ | 2026-12-17 |
| 대체 비율 표준값 '중간' 50% | 영국 Homes and Communities Agency, 「Additionality Guide」 4판 (2014, 지금은 철회) | Table 4.8 'Displacement' (원문 29–30쪽): 지역 정보가 없을 때 없음 0% · 낮음 25% · 중간 50% · 높음 75% · 전부 100%. https://assets.publishing.service.gov.uk/government/uploads/system/uploads/attachment_data/file/378177/additionality_guide_2014_full.pdf | 비교 줄 "중간 50%면…". 슬라이드 참고 ⑤ | 2026-12-17 |

- 음식점만 따로 나온 계수는 확인하지 못해 숙박을 포함한 '음식점및숙박서비스' 계수를 쓴다. 2020은 코로나 해다.
- 2023 연장표(2025-09)는 부문별 계수를 확인하지 못해 쓰지 않았다.
- 계산 순서: '놓친 밤 매출 연 1,975억 원'(상권분석서비스, 팀 추정 — 닫히는 골목의 밤 매출 유지율을 서울 중앙값까지만 올린 값) → 옮겨 온 몫 63.5%를 빼 **순증 721억 원** → 부가세·지방소비세·유발효과.
  - 결과(2026-12-17): 부가세 49억 원(지방소비세 12억) · 일자리 1,206명 · 생산 유발 1,452억 원 · 부가가치 유발 539억 원.
  - 비교: 영국 표준 '중간' 50%면 부가세 67억 · 1,652명. 옮겨 온 몫을 빼지 않은 상한은 133억 · 3,304명.
- 대체 비율은 업종이 다른(생필품 소매) 연구의 값이라 **유사 업종 근거, 가정**으로 밝힌다. 외식은 다른 날로 미루기 어려운 반면 다른 가게로 옮기기는 쉬워 실제 값은 다를 수 있다.
- 영업시간 1시간 연장의 매출 효과와 그 대체분을 함께 추정한 한국 논문은 찾지 못했다(KCI·DBpia·한국은행·KDI·서울연구원, 2026-12-17). 카드사 단순 비교(KB국민카드 2022, "21시 제한 대비 22시 제한 때 18시 이후 매출 +5%")는 언론 기사로만 확인돼 계산에 쓰지 않았다.
- 재료 외 과세 매입(전기·가스 등)은 빼지 않아 부가세는 조금 크게 나온다. 의제매입은 재료비 전부가 면세 농·수산물이라고 가정했다.
- 예전 슬라이드의 '10%만 되찾아도'(근거 없는 비율)와 맥락 참고 논문(신지민 외 2025, 숫자 계산에 안 씀)은 2026-12-17에 뺐다.
- 연 매출 2억 원 이하 개인 음식점의 109분의 9 특례(2026-12-31까지)와 2028년까지 연장안은 쓰지 않았다(연장안은 공포 전).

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
| 장소 분류 그림 5장 | 같은 모델 (`scripts/place-art.py art`) | 사진이 없는 핫플 57곳·야경명소 14곳 | "분류 그림 — 실제 사진 아님" |

## 5. 링크만 거는 것

- 네이버 지도 검색 링크 (가게·장소 메뉴 보기) — 데이터를 받아 오지 않는다.
- 글꼴 Pretendard (SIL OFL 1.1) — `public/fonts/`.
