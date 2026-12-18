# 같이 늦게 — 문서 안내

이 폴더의 문서를 무엇을 알고 싶은지에 따라 고른다. 코드가 바뀌면 그 내용을 적은 문서를 같은 변경에서 고친다.

## 처음 보는 사람

| 알고 싶은 것 | 문서 |
|---|---|
| 서비스 한 장 요약, 실행·배포 | [../README.md](../README.md) |
| 누가 어떤 화면에서 무엇을 하나 | [user-scenarios.md](user-scenarios.md) — 사용자 시나리오 |
| 기능 전체와 규칙 | [features.md](features.md) — 기능 정의서 |
| 대회 규칙·일정·심사 배점 | [contest/overview.md](contest/overview.md) · [contest/공고.md](contest/공고.md) · [contest/references.md](contest/references.md) |

## 만드는 사람

| 알고 싶은 것 | 문서 |
|---|---|
| 기능 ID · 입력 · 처리 규칙 · 예외 | [features.md](features.md) |
| 화면 배치 · 주소 · 개선 목록 | [screens.md](screens.md) — 화면 정의서 |
| 색 · 글자 · 컴포넌트 · 메뉴 표 | [design-system.md](design-system.md) — 디자인 설계서 |
| 방 서버 · 실시간 데이터 · 저장소 설계 | [design.md](design.md) — 본선 기술 설계 |
| 서버 API 요청·응답·오류 | [api.md](api.md) — API 명세 |
| 데이터·그림을 어디서 받았나 | [data-sources.md](data-sources.md) — 출처 기록 · 서울 열린데이터광장만 따로 [seoul-open-data.md](seoul-open-data.md) |
| 테스트 · 검수 · 제출 직전 점검 | [test-plan.md](test-plan.md) — 테스트·검수 시나리오 |
| 왜 이렇게 정했나 | [decisions.md](decisions.md) — 결정 기록 |
| 지금 지킬 규칙 · 최근 결정 한눈에 | [../CLAUDE.md](../CLAUDE.md) — 작업 안내 |

## 발표하는 사람

| 알고 싶은 것 | 문서 |
|---|---|
| 7분 발표 대본 · 실패 대비 · Q&A | [demo-script.md](demo-script.md) — 발표·시연 대본 |
| 슬라이드 26장을 넘기며 읽는 말 (녹음본 정리) | [presentation-script.md](presentation-script.md) — 발표 대본 |
| 슬라이드 26장 구성 | [product-plan.md](product-plan.md) §5.7 |
| 읽는 사람용 발표자료 PDF (표지 · 슬라이드와 대본 · 전체 화면 구성) | `frontend`에서 `npm run deck:pdf` → `npm run book:pdf` (`scripts/export-book.mjs`) |
| 근거 수치 | [../data/evidence.md](../data/evidence.md) |

## 기획 기록

| 문서 | 내용 |
|---|---|
| [plan.md](plan.md) | 아이디어 후보와 고른 이유 (예선) |
| [proposal.md](proposal.md) | 예선 기획안 원고 (2026-12-07 제출, 낸 그대로 — 본선에서 바뀐 것은 머리말) |
| [product-plan.md](product-plan.md) | 본선 서비스 기획서 (2026-12-15 작성, 2026-12-19 최종 코드에 맞춰 고침). 화면 하나하나는 [screens.md](screens.md)·[features.md](features.md)가 더 자세하다 |
