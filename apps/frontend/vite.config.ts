import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    proxy: {
      "/uploads": "http://localhost:3000",
      "/api-docs": {
        target: "http://localhost:5174",
        ws: true,
      },
    },
  },
  optimizeDeps: {
    include: ["uplot"],
  },
});
