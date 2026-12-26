import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

export default defineConfig(({ mode }) => {
  const { API_TARGET } = loadEnv(mode, process.cwd(), "API_TARGET");
  if (!API_TARGET || !URL.canParse(API_TARGET)) {
    throw new Error("Set API_TARGET in frontend/.env to the backend URL.");
  }

  return {
    plugins: [react(), tailwindcss()],
    optimizeDeps: { include: ["pdfjs-dist", "pdf-lib", "@pdf-lib/fontkit"] },
    server: {
      host: "127.0.0.1",
      port: 5173,
      strictPort: true,
      proxy: { "/api": API_TARGET },
    },
  };
});
