// 확인용 — 고른 시각(초)의 한 장면씩을 그림으로 뽑는다: node scripts/stills.mjs <나올 폴더> 86 95.5 …
import path from "node:path";
import { fileURLToPath } from "node:url";
import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const [out, ...secs] = process.argv.slice(2);
const browserExecutable = process.env.CHROME_SHELL || null;
const t0 = Date.now();
const serveUrl = await bundle({ entryPoint: path.join(root, "src/index.ts"), publicDir: path.join(root, "public") });
const composition = await selectComposition({ serveUrl, id: "Demo", browserExecutable });
console.log("bundle", ((Date.now() - t0) / 1000).toFixed(1), "s", composition.durationInFrames, "frames");
for (const s of secs) {
  const t = Date.now();
  await renderStill({ composition, serveUrl, frame: Math.round(Number(s) * composition.fps), output: path.join(out, `t${String(s).padStart(5, "0")}.jpg`), imageFormat: "jpeg", jpegQuality: 80, scale: 0.5, browserExecutable });
  console.log(s, ((Date.now() - t) / 1000).toFixed(1), "s");
}
