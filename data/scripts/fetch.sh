#!/usr/bin/env bash
# 서울시 상권분석서비스 원자료 받기 → data/raw/ (커밋 안 함, 이 스크립트로 다시 받는다)
#   bash data/scripts/fetch.sh [분기=20262]
set -euo pipefail
Q="${1:-20262}"
HERE="$(cd "$(dirname "$0")/.." && pwd)"
API="$(git -C "$HERE" rev-parse --show-toplevel)/scripts/seoul-api.sh"
OUT="$HERE/raw"
bash "$API" --all VwsmTrdarSelngQq "$Q" > "$OUT/selng_$Q.json"   # 추정매출-상권
bash "$API" --all VwsmTrdarStorQq  "$Q" > "$OUT/stor_$Q.json"    # 점포-상권
bash "$API" --all VwsmTrdarFlpopQq "$Q" > "$OUT/flpop_$Q.json"   # 길단위인구-상권
bash "$API" --all TbgisTrdarRelm        > "$OUT/relm.json"        # 영역-상권
# 성동구 음식점 인허가 — 성수동 공공 데이터 가게 (2026-12-19, 이어서 frontend에서 npm run public-shops)
bash "$API" --all LOCALDATA_072404_SD   > "$OUT/food_sd.json"     # 일반음식점
bash "$API" --all LOCALDATA_072405_SD   > "$OUT/cafe_sd.json"     # 휴게음식점
ls -lh "$OUT"
