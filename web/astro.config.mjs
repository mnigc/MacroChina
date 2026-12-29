import { defineConfig } from "astro/config";
import react from "@astrojs/react";

// 构建与开发使用不同 Vite 缓存目录，避免 astro build 的预打包产物污染运行中的 dev React island。
const isBuild = process.argv.includes("build");

export default defineConfig({
  output: "static",
  integrations: [react()],
  vite: {
    cacheDir: isBuild ? "node_modules/.vite-build" : "node_modules/.vite",
    optimizeDeps: { include: ["echarts"] },
  },
});
