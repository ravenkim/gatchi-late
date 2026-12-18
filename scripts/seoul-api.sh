#!/usr/bin/env bash
# 서울 열린데이터광장 OpenAPI 호출 — 키는 레포 루트 .env의 SEOUL_API_KEY (contest 레포 scripts/seoul-api.sh 복사본)
#
#   bash scripts/seoul-api.sh <서비스> [시작=1] [끝=5] [인자...]      한 번 호출, JSON 출력
#   bash scripts/seoul-api.sh --all <서비스> [인자...] > out.json     1,000건씩 끝까지 받아 row 배열(JSON)로 출력
#
# 예)
#   bash scripts/seoul-api.sh VwsmTrdarSelngQq 1 3 20262              상권 추정매출 2026년 2분기 3건
#   bash scripts/seoul-api.sh citydata 1 5 "홍대 관광특구"              실시간 도시데이터
#   bash scripts/seoul-api.sh --all VwsmTrdarStorQq 20262 > stor.json  점포-상권 2026년 2분기 전체
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
if [[ -z "${SEOUL_API_KEY:-}" && -f "$ROOT/.env" ]]; then
  set -a; . "$ROOT/.env"; set +a
fi
if [[ -z "${SEOUL_API_KEY:-}" ]]; then
  echo "SEOUL_API_KEY가 없습니다 — 레포 루트 .env에 넣으세요 (.env.example 참고)" >&2
  exit 1
fi

[[ $# -lt 1 ]] && { sed -n '2,11p' "$0" | sed 's/^# \{0,1\}//' >&2; exit 1; }

exec python3 -I - "$@" <<'PY'
import json, os, sys, time, urllib.parse, urllib.request

KEY = os.environ["SEOUL_API_KEY"]
BASE = "http://openapi.seoul.go.kr:8088"

def call(service, start, end, args):
    path = "/".join(urllib.parse.quote(str(p), safe="") for p in [KEY, "json", service, start, end, *args])
    url = f"{BASE}/{path}/"
    for attempt in range(3):
        try:
            with urllib.request.urlopen(url, timeout=60) as r:
                return json.loads(r.read().decode("utf-8"))
        except Exception as e:  # 일시 오류는 재시도
            if attempt == 2:
                raise SystemExit(f"요청 실패: {service} {start}-{end}: {e}")
            time.sleep(2)

def unwrap(service, data):
    """서비스명 키 아래 row / list_total_count / RESULT를 꺼낸다 (citydata처럼 구조가 다른 건 None)."""
    body = data.get(service)
    if isinstance(body, dict):
        return body.get("row", []), int(body.get("list_total_count", 0)), body.get("RESULT", {})
    return None, 0, data.get("RESULT", {})

argv = sys.argv[1:]
if argv[0] == "--all":
    service, args = argv[1], argv[2:]
    rows, start, total = [], 1, None
    while True:
        data = call(service, start, start + 999, args)
        got, count, result = unwrap(service, data)
        if got is None:
            raise SystemExit(f"--all을 쓸 수 없는 응답입니다: {json.dumps(data, ensure_ascii=False)[:300]}")
        total = count if total is None else total
        rows += got
        if sys.stderr.isatty():
            print(f"\r{service}: {len(rows)}/{total}", end="", file=sys.stderr)
        if not got or len(rows) >= total:
            break
        start += 1000
    print(f"\r{service}: {len(rows)}/{total}" if sys.stderr.isatty() else f"{service}: {len(rows)}/{total}", file=sys.stderr)
    json.dump(rows, sys.stdout, ensure_ascii=False)
    print()
else:
    service = argv[0]
    start = argv[1] if len(argv) > 1 else 1
    end = argv[2] if len(argv) > 2 else 5
    data = call(service, start, end, argv[3:])
    json.dump(data, sys.stdout, ensure_ascii=False, indent=1)
    print()
PY
