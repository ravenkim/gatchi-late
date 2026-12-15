import { defineConfig, loadEnv, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { apiMiddleware } from "./server/node.js";

// dev·preview 서버에도 /api/room · /api/live · /api/lan을 붙인다 (Vercel 함수와 같은 핸들러).
// 키는 레포 루트 .env(SEOUL_API_KEY)와 frontend/.env.local(vercel env pull)에서 읽는다.
function api(): Plugin {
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

export default defineConfig({ plugins: [react(), api()] });
