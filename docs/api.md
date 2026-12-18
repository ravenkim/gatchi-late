# 같이 늦게 — API 명세

- 기준: 2026-12-19 (커밋 `81239f1`). 서버 로직은 `frontend/server/*.ts`에 있다.
- 같은 핸들러를 Vercel 함수(`frontend/api/*.ts`)와 vite dev·preview 미들웨어(`frontend/vite.config.ts`)가 함께 쓴다.
- 모든 응답은 JSON(`application/json; charset=utf-8`)이다. 오류 본문은 `{ "error": "<코드>", "message": "<한국어 한 줄>" }`.
- 비밀값(서울 열린데이터 키, Upstash 토큰)은 서버 환경변수에만 있다. 응답·로그에 내보내지 않는다(키는 `***`로 가린다).

| 경로 | 메서드 | 쓰는 곳 | 캐시 |
|---|---|---|---|
| `/api/room` | GET · POST | 방 모드 약속·동참·서울시 승인 공유 (C-03 · S-06) | 없음 (`no-store`) |
| `/api/live?area=` | GET | 핫플 실시간 혼잡·인구 예보 (U-08, S-03, 손익) | 장소별 5분 |
| `/api/events?date=` | GET | 오늘 문화행사 (U-09 등) | 행사 풀 30분 (일부 실패면 5분) |
| `/api/lan` | GET | 발표 화면 QR에 노트북 LAN 주소 (dev·preview만) | — |

## 1. `/api/room` — 방

### 1.1 데이터
- 저장소: Upstash Redis (Vercel 연동 변수 `KV_REST_API_URL`·`KV_REST_API_TOKEN`). 없으면 503 `no-store`. 로컬은 `GATCHI_STORE=memory`로 메모리 저장소.
- 키 5개, 쓰기마다 TTL을 **72시간**으로 늘린다:

| 키 | 형 | 내용 |
|---|---|---|
| `gl:<방>:meta` | 해시 | `hostKey` · `createdAt` · `locked`("0"/"1") · `alley`(상권 코드) |
| `gl:<방>:pledges` | 해시 | 가게 ID → `{ tiers, by: "seed"\|"guest"\|"bot", at, group? }` |
| `gl:<방>:claims` | 해시 | 가게 ID → 기기 ID (자동 진행은 `bot-<가게>`) |
| `gl:<방>:ver` | 문자열 | 쓰기마다 1씩 오르는 버전 |
| `gl:<방>:approvals` | 해시 | `대표 가게 ID\|테마` → `ok`(승인)·`no`(반려) — 서울시 승인 (2026-12-18 밤). 화면 쪽 키는 상권 코드를 앞에 붙인 `상권\|대표\|테마`(`src/lib/approvals.ts` `approvalKey`)이고, 방 모드의 삼청동 신청만 서버에 보낸다 |

- 방 코드: `^[A-HJ-NP-Z2-9]{4}$` (I·O·0·1 없음). 기기 ID: `^[A-Za-z0-9_-]{16,40}$` (브라우저가 만들어 localStorage에 둠).
- 약속 단계 `tiers`: 1~3개, `until` ∈ {22, 23, 24, 25, 26, 27}(27 = 새벽 3시, `UNTILS`), `minShops` 1~20 정수(2026-12-18부터 1 허용, 예전 2~20), 같은 `until` 두 번 금지. 늦은 마감 순으로 정렬해 저장.
  - 여는 방식은 `minShops` 값으로만 나뉜다(필드 이름은 호환을 위해 `pledge`·`minShops` 그대로):
    - 상인끼리 골목 약속: `[{ until, minShops: 4 }]` — 나 포함 4곳(`MIN_TEAMS`)이 모이면 성립(켜지려면 서울시 승인도 있어야 한다 — 1.2)
    - 행사 지역 동참: `[{ until, minShops: 1 }]` — 조건 없음, 저장하는 순간 켜진다. 행사가 근처에 있는지는 화면이 판단하고 서버는 확인하지 않는다
- 테마 신청 묶음 `group` (선택, 2026-12-18): `{ lead, theme, perk?, from?, to? }` — 대표 가게 ID와 테마 한 줄(필수), `perk`는 테마 공통 혜택 한 줄(선택, 2026-12-18 밤에 테마와 나눔. 로컬 모드의 가게별 혜택은 기기에만 두고 서버로 보내지 않는다), `to`는 그 테마로 여는 마지막 날(`YYYY-MM-DD`, 없으면 오늘 하루. 날짜 꼴이 아니면 버린다). 마감 시각 `until`은 22~27(새벽 3시). `op: "pledge"` 본문에 같이 보내면 그 약속에 붙어 저장되고 방 상태로 돌아온다. `from`은 기간 첫날(YYYY-MM-DD, 2026-12-18 밤 추가 — 날짜 꼴이 아니면 버림, 없으면 오늘부터).
  - `lead`는 이 골목 가게(배정 후보 또는 예시 약속 가게)여야 한다. 아니면 400 `lead`.
  - 다른 대표의 테마에 함께할 때(`lead`가 내 가게가 아닐 때)는 내 가게가 대표 가게에서 직선 260m(걸어서 약 5분, 가정) 안이어야 한다. 아니면 400 `far`(2026-12-18 밤). 가게 좌표는 `server/seed.gen.ts` `COORDS`, 기준은 `server/room.ts` `MATE_RADIUS_M`(화면 쪽 `src/lib/theme.ts`와 같은지 `server.test.ts`가 확인). `bot`도 예시 테마 대표 가게에서 그 안의 가게만 고른다.
  - `theme`은 서버의 `THEMES` 보기 다섯 개 중 하나여야 한다(발표 화면에 다 같이 보이므로 자유 입력을 받지 않는다). 아니면 400 `theme`. `perk`는 서버의 `PERKS` 보기 셋 중 하나일 때만 남기고, 보기 밖의 값은 오류 없이 버린다(테마만으로 신청된다). 화면 쪽 보기는 `src/lib/theme.ts`, 둘이 같은지는 `server.test.ts`가 확인한다.
  - 대표가 정한 테마에 다른 참가자가 함께할 때는 같은 `group`을 붙여 자기 가게로 `pledge`한다. 방 모드에서는 대표가 다른 가게 몫까지 한 번에 올리지 못한다(가게마다 기기가 다르다).
  - `group`이 없으면 테마 없는 약속(행사 지역 동참 등)이다. 예시 약속(`by: "seed"`)과 자동 진행(`by: "bot"`)의 테마는 서버에 두지 않고 화면이 붙인다(`groupOf`).
  - 성립 계산에는 쓰지 않는다 — `tiers`만 본다.
- 본문 최대 2,048바이트.

### 1.2 방 상태 (응답 공통)
```json
{
  "id": "K7QX",
  "v": 12,
  "locked": false,
  "createdAt": "2026-12-19T01:10:00.000Z",
  "pledges": [{ "shop": "3000000-101-2013-00221", "tiers": [{ "until": 24, "minShops": 4 }], "by": "seed", "at": 1797000000000 }],
  "claims": 5,
  "approvals": { "3000000-101-2013-00221|맥주의 거리": "ok" },
  "you": { "shop": "3000000-101-2022-00117" }
}
```
- `claims`는 사람이 받은 가게 수(자동 진행 제외). `you`는 요청한 기기가 받은 가게가 있을 때만.
- 성립 여부는 서버가 계산하지 않는다 — 클라이언트가 `pledges`로 `resolve`(C-04)한다. 켜짐은 성립한 가게 가운데 테마 묶음이 `approvals`에서 `ok`인 것만이다(`src/lib/lit.ts` `litOf`, 2026-12-18 밤). `minShops: 1`인 동참(테마 없음)은 늘 켜진다. 서버 시드 약속은 24시 '맥주의 거리' 3곳(모집 중)뿐이다 — 처음부터 켜져 있던 23시 '야식 골목' 시드는 2026-12-19에 뺐다. 화면의 예시 묶음(`src/lib/seongsuDemo.ts`)은 서버에 없고, 처음부터 승인된 것으로 본다(승인 대기 묶음은 빼고, `PRE_APPROVED`). 기간 첫날(`group.from`)이 아직 안 왔으면 켜지지 않는다.

### 1.3 GET `/api/room?id=K7QX&v=12&client=<기기 ID>`
- `v`가 지금 버전과 같으면 `{ "id": "K7QX", "v": 12, "same": true }`만 돌려준다(폴링 절약). 다르거나 없으면 방 상태 전체.
- 클라이언트는 1.5초마다 부르고, 실패하면 최대 6초까지 늦춘다.

### 1.4 POST `/api/room` — `op`별

| op | 본문 | 누가 | 하는 일 | 성공 |
|---|---|---|---|---|
| `create` | `{}` | 발표 화면 | 새 방 + 호스트 키(32자), 시드 약속을 넣는다 | 201 방 상태 + `hostKey` |
| `claim` | `{ id, client }` | 참여자 | 후보 가게(시드 약속 무게중심에서 가까운 순) 중 빈 것을 배정. 같은 기기는 같은 가게 | 200 |
| `pledge` | `{ id, client, tiers, group? }` | 참여자 | 내 가게 약속·동참을 쓴다(덮어씀). 동참은 `tiers: [{ until, minShops: 1 }]`, 테마 신청·함께하기는 `group`을 붙인다(1.1) | 200 |
| `cancel` | `{ id, client }` | 참여자 | 내 가게 약속·동참을 지운다 | 200 |
| `reset` | `{ id, hostKey, claims? }` | 호스트 | 약속을 시드로 되돌리고 확정을 푼다. 서울시 승인 기록도 지운다. `claims: true`면 배정도 지운다 | 200 |
| `lock` | `{ id, hostKey, locked }` | 호스트 | 오후 5시 확정 켜기/끄기 | 200 |
| `bot` | `{ id, hostKey }` | 호스트 | 비어 있는 후보 가게 하나가 `24시 · 4곳`으로 약속(자동 진행) | 200 |
| `approve` | `{ id, key, state }` | 누구나(서울시 화면, 데모라 로그인 없음) | 테마 묶음 `key`(`대표 가게 ID\|테마`, 테마는 보기 가운데 하나)를 `state` `"ok"`·`"no"`로 정하거나 `null`로 되돌린다. 확정된 방에서도 된다. `reset`이면 지워진다 | 200 |

### 1.5 오류

| HTTP | error | 뜻 |
|---|---|---|
| 400 | `json` · `op` · `id` · `client` · `tiers` · `until` · `minShops` · `dup` · `lead` · `theme` · `far` · `key` · `state` | 본문·값이 규칙에 안 맞음 (`minShops`는 1~20 밖일 때) |
| 403 | `unclaimed` | 배정받은 가게 없이 약속·동참하려 함 — QR로 다시 |
| 403 | `host` | 호스트 키가 틀림 — 발표 화면에서만 |
| 404 | `missing` | 방이 없거나 만료(72시간) |
| 405 | `method` | GET·POST 외 |
| 409 | `full` | 배정할 가게가 남지 않음 |
| 409 | `locked` | 확정된 방에서 약속·동참·취소·자동 진행 |
| 413 | `size` | 본문 2KB 초과 |
| 503 | `no-store` · `store` · `code` | 저장소 없음·장애·방 코드 생성 실패 |

## 2. `/api/live?area=POI066` — 실시간 도시데이터

- 원천: 서울 열린데이터광장 실시간 도시데이터(OA-21285 `citydata`). 키는 `SEOUL_API_KEY`.
- **허용 목록**: 실시간 도시데이터 121장소 코드(`server/hotspots.gen.ts`)만 받는다 — 열린 프록시가 되지 않게. 그 밖은 400 `area`.
- 원문을 줄여 필요한 것만 돌려준다(`src/lib/live.ts` `Live`):

```json
{
  "area": { "code": "POI014", "name": "강남역", "cat": "인구밀집지역" },
  "at": "2026-12-17 21:05",
  "congest": "붐빔",
  "congestMsg": "…",
  "ppl": { "min": 88000, "max": 90000 },
  "series": [{ "t": "2026-12-17 22:00", "h": 22, "ppl": 85000 }],
  "cmrcl": { "level": "바쁨", "at": "…" },
  "events": [{ "name": "…", "place": "…", "period": "…", "url": "…" }],
  "weather": { "temp": 6, "pcp": "없음" },
  "source": "live"
}
```
- 오류: 400 `area`, 502 `key`(키 없음) · `upstream`(원천 실패). 화면은 북촌(POI066)만 번들 스냅샷(`src/data/live-snapshot.json`)으로 대신한다.

## 3. `/api/events?date=YYYY-MM-DD` — 오늘 문화행사

- 원천: 서울시 문화행사 정보(`culturalEventInfo`). 기본 날짜는 오늘(KST), 오늘 앞뒤 **7일**만.
- 원천의 날짜 인자는 '그날 시작하는 행사'만 주므로, 앞 5페이지(5,000줄)를 받아 `시작일 ≤ date ≤ 종료일`을 직접 거른다. 축제 먼저, 그다음 자치구 순, 최대 300건.
- `soon`: 아직 시작 안 했고 `date < 시작일 ≤ date + 7일`인 행사, 시작일 순, 최대 100건(2026-12-18 추가, 스냅샷일 때도 같은 규칙으로 만든다).
- 응답(`src/lib/events.ts` `EventsResponse`):

```json
{
  "date": "2026-12-17",
  "source": "live",
  "at": "2026-12-17 20:30",
  "events": [{ "id": "…", "title": "…", "cat": "축제-문화/예술", "gu": "종로구", "place": "…", "start": "2026-12-01", "end": "2026-12-31", "lat": 37.58, "lon": 126.98, "free": true, "fee": "…", "time": "…", "url": "https://…", "img": "https://…", "festival": true }],
  "soon": [{ "id": "…", "start": "2026-12-20", "…": "events와 같은 모양" }]
}
```
- 링크·이미지는 http(s)만 남긴다.
- 오류: 400 `date`, 502 `key` · `upstream`. 화면은 번들 스냅샷으로 대신하고 "스냅샷"이라고 표시한다.

## 4. `/api/lan` (dev·preview만)

- `{ "origins": ["http://192.168.0.12:4173"] }` — 발표 화면을 `localhost`로 띄웠을 때 QR에 같은 와이파이 기기가 들어올 주소를 넣는다(`server/node.ts`). Vercel에는 없다.

## 5. 기기 저장 (서버로 보내지 않음)

| localStorage 키 | 내용 | 기능 |
|---|---|---|
| `gatchi-late-demo-v1` | 로컬 모드 약속·동참 목록 | C-03 |
| `gatchi-late-client` | 방 모드 기기 ID | C-03 |
| `gatchi-late-me` | 로컬 모드 내 가게 ID | O-06 |
| `gatchi-late-owner` | 예전에 정한 사장님 상호·가게 (읽기만 — 새로 저장하는 화면은 2026-12-18 밤에 뺐다) | O-01 |
| `gatchi-late-owner-area` | 사장님 첫 페이지에서 고른 동 `{ dong, gu, cd }` | O-01 |
| `gatchi-late-owner-start` | 고른 여는 방식(`lead` 주변 사장님들과 신청하기 · `join` 우리 동네 이벤트 참여하기) | O-01 · O-02 |
| `gatchi-late-mates` | 신청 가게 리스트에 적은 가게마다 가게명·주소·상세주소·종류·분야·조리시간·혜택 | O-02 · U-06 |
| `gatchi-late-region-pledge` | 삼청동 밖 상권의 약속(테마·혜택·함께하는 가게·기간) — 삼청동 약속과 따로 | O-01 |
| `gatchi-late-approvals` | 서울시 승인·반려 기록 (로컬 모드. 방 모드의 삼청동 신청은 서버 `approvals`) | S-06 |
| `gatchi-late-added-shops` | 공공 데이터에 없어 이 기기 지도 데이터에 더한 가게 · 사장님이 적은 주소의 자리 | O-02 · S-02 · S-03 |
| `gatchi-late-home` · `gatchi-late-home-later` | 집 역 · '나중에' 눌렀는지 | U-01 |
| `gatchi-late-recent-hot` | 최근 본 핫플 3곳 | U-08 |
| `gatchi-late-host` | 이 브라우저가 만든 방의 호스트 키 | P-01 |
| `gatchi-late-recent-dest` | 막차 목적지 최근 기록 (예전 이름, 집으로 옮겨 옴) | U-07 |
| `gatchi-late-theme` | 색상 셋 | C-09 |
| `gatchi-late-seed` | 같은 점수대 순서를 섞는 이 기기의 무작위 시드 | C-10 |
| `gatchi.city.areas` | 골목 추가로 만든 지역 목록 (3D 데이터는 IndexedDB `gatchi-areas`) | S-04 |
| `gatchi.popup.v1` | 이 기기에서 올린 팝업 공고(기간 공고, 모집 마감 포함) · 기업 입찰 · 브랜드 이름 `{ notices, bids, brand }` | S-05 · B-01 |

위치(GPS) 좌표는 어디에도 저장하지 않는다.
