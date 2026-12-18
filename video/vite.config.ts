// 영상 계획판 — `npm run plan` (http://localhost:5180)
// 탭 목록을 앱의 nav.ts에서 읽으므로 레포 루트까지 읽기를 허락하고, React는 한 벌만 쓴다.
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  resolve: { dedupe: ["react", "react-dom"] },
  server: { fs: { allow: [".."] } },
});
