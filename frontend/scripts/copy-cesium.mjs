// Cesium 정적 파일 → public/cesium/  (Twin 화면이 window.CESIUM_BASE_URL = "/cesium/" 로 읽는다)
//   실행:  node scripts/copy-cesium.mjs      (dev·build 앞에 붙인다. 이미 최신이면 건너뛴다)
//
// 필요한 것만 복사한다 (기본 위젯·스카이박스·glTF·ion을 안 쓰므로):
//   Workers/                              지형 타일·폴리곤 지오메트리를 만드는 웹 워커
//   Assets/Images/                        크레딧 로고
//   Assets/approximateTerrainHeights.json 지면 기준 계산
//   Assets/IAU2006_XYS/                   천구↔지구 변환 (해·달 위치)
// 쓰지 않는 것: ThirdParty(draco·basis wasm = glTF용), Widgets(css는 번들에서 import), Assets/Textures(스카이박스·달)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.resolve(HERE, "../node_modules/cesium/Build/Cesium");
const DST = path.resolve(HERE, "../public/cesium");
const PARTS = ["Workers", "Assets/Images", "Assets/approximateTerrainHeights.json", "Assets/IAU2006_XYS"];

if (!fs.existsSync(SRC)) {
  console.error(`cesium이 설치되지 않았습니다: ${SRC}`);
  process.exit(1);
}

let copied = 0, skipped = 0, bytes = 0;
function copy(src, dst) {
  const st = fs.statSync(src);
  if (st.isDirectory()) {
    fs.mkdirSync(dst, { recursive: true });
    for (const f of fs.readdirSync(src)) copy(path.join(src, f), path.join(dst, f));
    return;
  }
  bytes += st.size;
  const d = fs.existsSync(dst) ? fs.statSync(dst) : null;
  if (d && d.size === st.size && d.mtimeMs + 1000 >= st.mtimeMs) return void skipped++;
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.copyFileSync(src, dst);
  fs.utimesSync(dst, st.atimeMs / 1000, st.mtimeMs / 1000);
  copied++;
}
for (const p of PARTS) copy(path.join(SRC, p), path.join(DST, p));
console.log(`cesium 정적 파일: ${copied}개 복사, ${skipped}개 최신 → public/cesium/ (${(bytes / 1024 / 1024).toFixed(1)} MB)`);
