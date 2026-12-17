"""기획안 근거 수치 — 서울시 상권분석서비스로 '사람은 남아 있는데 가게가 닫히는' 골목을 찾는다.

  python3 -I data/scripts/analyze.py [분기=20262]
  입력: data/raw/{selng,stor,flpop}_<분기>.json, relm.json (data/scripts/fetch.sh)
  출력: data/evidence.json, data/evidence.md

정의
- 외식업 = 상권분석서비스 외식 10업종(CS100001~CS100010: 한식·중식·일식·양식·제과·패스트푸드·치킨·분식·호프-간이주점·커피-음료)
- 추정매출은 분기 합계(한식 점포당 분기 약 8,800만 원 = 월 2,900만 원 수준이라 분기 값으로 판단)
- 저녁 = 17~21시(4시간), 밤 = 21~24시(3시간). 시간당 값으로 맞춰 비교한다
- 밤 인구 유지율 = 밤 시간당 유동인구 ÷ 저녁 시간당 유동인구
- 밤 매출 유지율 = 밤 시간당 외식 매출 ÷ 저녁 시간당 외식 매출
- 밤 전환 비율 = 밤 매출 유지율 ÷ 밤 인구 유지율 (1이면 사람이 남은 만큼 매출도 남음, 0.5면 사람에 비해 매출이 절반만 남음)
- 분석 대상 = 외식 점포 30곳 이상 상권. '저녁 외식 상권' = 그중 저녁 외식 매출이 중앙값 이상(저녁에 사람들이 먹으러 오는 곳)
- '닫히는 골목' = 저녁 외식 상권 중 밤 전환 비율 ≤ 0.5 (밤 9시 이후 사람은 남는데 매출은 그 절반도 안 남는 곳)
- 놓친 밤 매출(보수 추정) = '닫히는 골목'의 밤 매출 유지율을 저녁 외식 상권 중앙값까지만 올렸을 때 늘어나는 분기 21~24시 외식 매출
- '닫히는 골목 점수'(0~100, 저녁 외식 상권끼리 비교) = 100 × √(밤 수요 × (0.6 × 공급 부족 + 0.4 × 소비 격차))
  · 밤 수요 = 밤(21~24시) 시간당 유동인구의 백분위
  · 공급 부족 = 1 − 밤 전환 비율(0~1로 자름)의 백분위 — 사람이 남은 만큼 가게 매출이 따라오지 못하는 정도
  · 소비 격차 = 밤 매출 유지율을 저녁 외식 상권 중앙값까지 올릴 때 늘어나는 분기 21~24시 외식 매출(원)의 백분위 — 돈으로 본 빈자리
    (1인당 밤 지출은 사람이 많을수록 낮아져 밤 수요와 겹치므로 쓰지 않는다)
  · 백분위는 저녁 외식 상권 안에서 0(가장 낮음)~1(가장 높음). 밤 수요가 0이면 점수도 0 — 사람이 없는 곳은 고르지 않는다
- 00~06시는 6시간 묶음이라 새벽 귀가·출근 전 인구가 섞여 유지율 비교에서 빼고, 매출 비중·0 여부만 따로 본다
"""
import json
import statistics as st
import sys
from collections import defaultdict
from pathlib import Path

Q = sys.argv[1] if len(sys.argv) > 1 else "20262"
D = Path(__file__).resolve().parent.parent
RAW = D / "raw"
FOOD = {f"CS1000{i:02d}" for i in range(1, 11)}
MIN_STORES = 30
CLOSED_TH = 0.5
DEMO = {  # 데모·실증 후보 (이름은 상권분석서비스 상권명)
    "삼청동": "삼청동",
    "샤로수길": "샤로수길",
    "성수동카페거리": "성수동카페거리",
    "연트럴파크(연남동주민센터)": "연트럴파크(연남동)",
    "망원역 1번": "망원역 1번",
    "해방촌예술마을": "해방촌",
    "연남동(홍대)": "연남동(홍대)",
    "을지로3가역": "을지로3가",
    "문래예술촌(문래창작촌)": "문래예술촌",
}

sel = json.loads((RAW / f"selng_{Q}.json").read_text())
sto = json.loads((RAW / f"stor_{Q}.json").read_text())
flp = json.loads((RAW / f"flpop_{Q}.json").read_text())
relm = {r["TRDAR_CD"]: r for r in json.loads((RAW / "relm.json").read_text())}

stores = defaultdict(float)
stores_ind = {}
for r in sto:
    if r["SVC_INDUTY_CD"] in FOOD:
        n = r["SIMILR_INDUTY_STOR_CO"] or r["STOR_CO"] or 0
        stores[r["TRDAR_CD"]] += n
        stores_ind[(r["TRDAR_CD"], r["SVC_INDUTY_CD"])] = n

A = defaultdict(lambda: defaultdict(float))
by_ind = defaultdict(dict)
for r in sel:
    if r["SVC_INDUTY_CD"] not in FOOD:
        continue
    a = A[r["TRDAR_CD"]]
    a["total"] += r["THSMON_SELNG_AMT"]
    a["eve"] += r["TMZON_17_21_SELNG_AMT"]
    a["night"] += r["TMZON_21_24_SELNG_AMT"]
    a["dawn"] += r["TMZON_00_06_SELNG_AMT"]
    by_ind[r["TRDAR_CD"]][r["SVC_INDUTY_CD_NM"]] = r

rows = []
for f in flp:
    cd = f["TRDAR_CD"]
    a = A.get(cd)
    if not a or stores[cd] < MIN_STORES or a["eve"] <= 0 or f["TMZON_17_21_FLPOP_CO"] <= 0:
        continue
    pop_ret = (f["TMZON_21_24_FLPOP_CO"] / 3) / (f["TMZON_17_21_FLPOP_CO"] / 4)
    sales_ret = (a["night"] / 3) / (a["eve"] / 4)
    rows.append({
        "dawn_pop_ratio": (f["TMZON_00_06_FLPOP_CO"] / 6) / (f["TMZON_21_24_FLPOP_CO"] / 3) if f["TMZON_21_24_FLPOP_CO"] else None,
        "cd": cd, "name": f["TRDAR_CD_NM"], "type": f["TRDAR_SE_CD_NM"],
        "gu": relm.get(cd, {}).get("SIGNGU_CD_NM", ""), "dong": relm.get(cd, {}).get("ADSTRD_CD_NM", ""),
        "stores": stores[cd], "total": a["total"], "eve": a["eve"], "night": a["night"], "dawn": a["dawn"],
        "pop_ret": pop_ret, "sales_ret": sales_ret, "conv": sales_ret / pop_ret,
        "night_pop_h": f["TMZON_21_24_FLPOP_CO"] / 3,
    })

med_eve = st.median(r["eve"] for r in rows)
dinner = [r for r in rows if r["eve"] >= med_eve]
med_sales_ret_dinner = st.median(r["sales_ret"] for r in dinner)
closed = [r for r in dinner if r["conv"] <= CLOSED_TH]
for r in closed:
    # 밤 매출 유지율을 저녁 외식 상권 중앙값까지 올릴 때 늘어나는 분기 21~24시 매출
    r["missed_q"] = max(0.0, (med_sales_ret_dinner - r["sales_ret"]) * (r["eve"] / 4) * 3)
missed = sum(r["missed_q"] for r in closed)


def pct_rank(items, key):
    """0(가장 낮음)~1(가장 높음) 백분위. 같은 값은 같은 백분위"""
    vals = sorted(key(r) for r in items)
    n = len(vals)
    pos = {}
    for i, v in enumerate(vals):
        pos.setdefault(v, []).append(i)
    return lambda r: (sum(pos[key(r)]) / len(pos[key(r)])) / (n - 1) if n > 1 else 0.0


for r in dinner:
    r["gap_q"] = max(0.0, (med_sales_ret_dinner - r["sales_ret"]) * (r["eve"] / 4) * 3)
demand = pct_rank(dinner, lambda r: r["night_pop_h"])
supply_gap = pct_rank(dinner, lambda r: 1 - min(1.0, r["conv"]))
spend_gap = pct_rank(dinner, lambda r: r["gap_q"])
for r in dinner:
    d, sg, cg = demand(r), supply_gap(r), spend_gap(r)
    r["score"] = 100 * (d * (0.6 * sg + 0.4 * cg)) ** 0.5
    r["score_parts"] = {"demand": d, "supply": sg, "spend": cg}


def ratio(items, num, den):
    d = sum(r[den] for r in items)
    return sum(r[num] for r in items) / d if d else 0


seoul = {
    "기준 분기": f"{Q[:4]}년 {Q[4]}분기",
    "분석 상권 수 (외식 점포 30곳 이상)": len(rows),
    "밤 인구 유지율 (상권 중앙값)": st.median(r["pop_ret"] for r in rows),
    "밤 매출 유지율 (상권 중앙값)": st.median(r["sales_ret"] for r in rows),
    "밤 전환 비율 (상권 중앙값)": st.median(r["conv"] for r in rows),
    "저녁 외식 상권 수": len(dinner),
    "밤 매출 유지율 (저녁 외식 상권 중앙값)": med_sales_ret_dinner,
    "'닫히는 골목' 수": len(closed),
    "'닫히는 골목' 중 골목상권": sum(r["type"] == "골목상권" for r in closed),
    "'닫히는 골목' 외식 점포 수": sum(r["stores"] for r in closed),
    "외식 매출 중 21~24시 비중": ratio(rows, "night", "total"),
    "외식 매출 중 00~06시 비중": ratio(rows, "dawn", "total"),
    "놓친 밤 외식 매출 (분기, 원)": missed,
    "놓친 밤 외식 매출 (연, 원)": missed * 4,
}
by_type = {}
for t in ["골목상권", "발달상권", "전통시장", "관광특구"]:
    it = [r for r in rows if r["type"] == t]
    if it:
        by_type[t] = {
            "상권 수": len(it),
            "밤 인구 유지율": st.median(r["pop_ret"] for r in it),
            "밤 매출 유지율": st.median(r["sales_ret"] for r in it),
            "00~06시 매출 비중": ratio(it, "dawn", "total"),
            "00~06시 외식 매출 0 비율": sum(r["dawn"] == 0 for r in it) / len(it),
            "닫히는 골목": sum(r in closed for r in it),
        }


def per_store_night(cd):
    out = {}
    for nm, r in by_ind.get(cd, {}).items():
        n = stores_ind.get((cd, r["SVC_INDUTY_CD"]), 0)
        if n >= 3:
            out[nm] = {"stores": n,
                       "eve_hour": r["TMZON_17_21_SELNG_AMT"] / n / 91 / 4,
                       "night_hour": r["TMZON_21_24_SELNG_AMT"] / n / 91 / 3}
    return out


keep = ["cd", "name", "type", "gu", "dong", "stores", "pop_ret", "sales_ret", "conv"]
demo = []
for nm, label in DEMO.items():
    r = next((x for x in rows if x["name"] == nm), None)
    if r:
        demo.append({k: r[k] for k in keep + ["dawn_pop_ratio"]} | {"label": label, "dinner": r in dinner, "closed": r in closed,
                                               "per_store": per_store_night(r["cd"])})
top = sorted(closed, key=lambda r: r["missed_q"], reverse=True)
for r in rows:
    r["dinner"] = r in dinner
    r["closed"] = r in closed
med_conv_dinner = st.median(r["conv"] for r in dinner)
seoul["밤 전환 비율 (저녁 외식 상권 중앙값)"] = med_conv_dinner
out = {"seoul": seoul, "by_type": by_type, "demo": demo,
       "rows": [{k: (round(r[k], 4) if isinstance(r[k], float) else r[k]) for k in keep + ["dinner", "closed", "dawn_pop_ratio"]}
                | {"missed_q": round(r.get("missed_q", 0))}
                | ({"score": round(r["score"], 1), "night_pop_h": round(r["night_pop_h"]),
                    "score_parts": {k: round(v, 3) for k, v in r["score_parts"].items()}} if "score" in r else {}) for r in rows],
       "closed": [{k: r[k] for k in keep} | {"missed_q": r["missed_q"]} for r in top]}
(D / "evidence.json").write_text(json.dumps(out, ensure_ascii=False, indent=1))

pct = lambda x: f"{x * 100:.0f}%"
won = lambda x: f"{x / 1e8:,.0f}억 원" if x >= 1e8 else f"{x / 1e4:,.1f}만 원"
fmt = lambda k, v: won(v) if "원" in k else pct(v) if isinstance(v, float) and v < 5 else f"{v:,.0f}" if isinstance(v, float) else str(v)
L = [f"# 근거 수치 — 서울시 상권분석서비스 {seoul['기준 분기']}", "",
     "`python3 -I data/scripts/analyze.py` 출력 — 직접 고치지 말 것. 정의는 스크립트 머리말.", "",
     "## 서울 전체", "", "| 항목 | 값 |", "|---|---|"]
L += [f"| {k} | {fmt(k, v)} |" for k, v in seoul.items()]
L += ["", "## 상권 유형별 (외식 점포 30곳 이상)", "",
      "| 유형 | 상권 수 | 밤 인구 유지율 | 밤 매출 유지율 | 00~06시 매출 비중 | 00~06시 매출 0 비율 | 닫히는 골목 |", "|---|---|---|---|---|---|---|"]
L += [f"| {t} | {v['상권 수']} | {pct(v['밤 인구 유지율'])} | {pct(v['밤 매출 유지율'])} | {pct(v['00~06시 매출 비중'])} | {pct(v['00~06시 외식 매출 0 비율'])} | {v['닫히는 골목']} |" for t, v in by_type.items()]
L += ["", f"## '닫히는 골목' — 놓친 밤 매출 순 (전체 {len(closed)}곳 중 상위 30)", "",
      "| 상권 | 유형 | 자치구·동 | 외식 점포 | 밤 인구 유지율 | 밤 매출 유지율 | 전환 비율 | 놓친 밤 매출(분기) |", "|---|---|---|---|---|---|---|---|"]
L += [f"| {r['name']} | {r['type']} | {r['gu']} {r['dong']} | {r['stores']:.0f} | {pct(r['pop_ret'])} | {pct(r['sales_ret'])} | {r['conv']:.2f} | {won(r['missed_q'])} |" for r in top[:30]]
by_score = sorted(dinner, key=lambda r: r["score"], reverse=True)
L += ["", f"## '닫히는 골목 점수' 순 (저녁 외식 상권 {len(dinner)}곳 중 상위 30)", "",
      "점수 = 100 × √(밤 수요 × (0.6 × 공급 부족 + 0.4 × 소비 격차)), 세 값은 저녁 외식 상권 안 백분위(0~1).", "",
      "| 상권 | 자치구·동 | 점수 | 밤 수요 | 공급 부족 | 소비 격차 | 밤 시간당 유동인구 | 전환 비율 | 닫히는 골목 |", "|---|---|---|---|---|---|---|---|---|"]
L += [f"| {r['name']} | {r['gu']} {r['dong']} | {r['score']:.1f} | {r['score_parts']['demand']:.2f} | {r['score_parts']['supply']:.2f} | {r['score_parts']['spend']:.2f} | {r['night_pop_h']:,.0f} | {r['conv']:.2f} | {'✓' if r in closed else ''} |" for r in by_score[:30]]
L += ["", "## 데모·실증 후보", "",
      "| 골목 | 유형 | 외식 점포 | 밤 인구 유지율 | 밤 매출 유지율 | 전환 비율 | 저녁 외식 상권 | 닫히는 골목 |", "|---|---|---|---|---|---|---|---|"]
L += [f"| {r['label']} | {r['type']} | {r['stores']:.0f} | {pct(r['pop_ret'])} | {pct(r['sales_ret'])} | {r['conv']:.2f} | {'✓' if r['dinner'] else ''} | {'✓' if r['closed'] else ''} |" for r in demo]
L += ["", "### 업종별 점포당 시간당 매출 — 저녁 17~21시 → 밤 21~24시 (분기 ÷ 91일 ÷ 시간)", ""]
for r in demo:
    ps = sorted(r["per_store"].items(), key=lambda kv: -kv[1]["stores"])[:4]
    L.append(f"- **{r['label']}**: " + " · ".join(f"{nm} {v['stores']:.0f}곳 {won(v['eve_hour'])} → {won(v['night_hour'])}" for nm, v in ps))
(D / "evidence.md").write_text("\n".join(L) + "\n")
print("\n".join(L))
