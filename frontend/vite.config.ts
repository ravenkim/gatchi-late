import { defineConfig, loadEnv, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { fileURLToPath } from "node:url";
import { apiMiddleware } from "./server/node.js";

// dev·preview 서버에도 /api/room · /api/live · /api/events · /api/lan을 붙인다 (Vercel 함수와 같은 핸들러).
// 키는 레포 루트 .env(SEOUL_API_KEY)와 frontend/.env.local(vercel env pull)에서 읽는다.
function api(): Plugin {
  // process.env도 loadEnv에 섞여 들어온다 → GATCHI_STORE=memory를 명령줄에서 줄 수 있다
  const env = () => ({ ...loadEnv("production", "..", ""), ...loadEnv("development", ".", "") });
  return {
    name: "gatchi-api",
    configureServer(server) {
      server.middlewares.use(apiMiddleware(env()));
    },
    configurePreviewServer(server) {
      server.middlewares.use(apiMiddleware(env()));
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), api()],
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
});
