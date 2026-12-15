# TODO — 본선 (2026-12-18 15:00 ~ 12-19 12:20, KT&G 상상플래닛 성수)

> 대회 정보는 [docs/contest/overview.md](docs/contest/overview.md), 결정 기록은 [docs/decisions.md](docs/decisions.md). 끝낸 일은 `[x]`로 두고 날짜를 붙인다.

## 🔥 지금

- [ ] **12-15(화) 14:00까지** 본선 안내 메일(cs@aifactory.page)에 답장 — 참석 여부 + 팀 소개서 1장 첨부 (초안·첨부 파일은 contest 레포 `done/2026-seoul-night-hackathon/` 의 `submission/본선회신-메일.md`, `final/김해준_같이늦게_팀소개서.pdf`)

## 📅 본선 전

- [ ] 본선 안내 페이지 확인 (평가 기준·발표 시간과 형식·발표자료 제출 여부) → [docs/contest/overview.md](docs/contest/overview.md) 반영
- [ ] Q&A로 확인: 본선 전에 만든 코드를 본선에서 이어 개발해도 되는지 (규칙에 허용·금지 문장 없음, "무박 2일 동안 개발"만 있음)
- [ ] 대회 페이지 '데이터' 탭 추천 데이터셋 확인 → [docs/contest/references.md](docs/contest/references.md)
- [ ] 약속 공유 서버 — 지금은 localStorage라 각자 폰에서 따로 논다. 심사위원 여러 명이 QR로 들어와 상인 역할로 약속을 넣으면 같은 골목 조건이 채워지는 실시간 시연이 되게
- [ ] 실시간 도시데이터(citydata) 실제 연동 — 지금은 `demo.json` 고정값. 시연 날 그 시각 인구·결제로 연장 손익이 바뀌게
- [ ] 발표 자료 — 사업성(예선 배점 30) 위주: 돈 내는 주체, PoC 파트너 후보, 실증 계획(장소·기간·KPI). 시연 시나리오 대본. 바탕은 [docs/proposal.md](docs/proposal.md)·[docs/plan.md](docs/plan.md)
- [ ] 현장 대비 — 와이파이 끊길 때 로컬 빌드로 시연(`npm run preview` + 핫스팟), 시연용 QR 출력

## 🎒 현장

- 준비물: 신분증, 노트북·충전기, 세면도구
- 개발장·라운지 3층, 발표 1층 커넥트홀
- 12-19 08:00 1차 투표 — 그 전에 자리에 (이후 도착하면 투표 불가)
- 출석 때 촬영 동의서

## 🏁 끝나고

- [ ] 결과를 contest 레포에 반영 (`done/2026-seoul-night-hackathon` README·회고, `docs/contests.md`, `docs/profile.md` 수상 이력)
