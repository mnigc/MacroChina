// Cloudflare Workers Builds 在仓库根执行依赖安装，若根目录无依赖会跳过 web/ 下的包。
// 在 build 前检查 web/node_modules，缺失时按 web/package-lock.json 精确安装，且不改写 lockfile。
import { existsSync } from "node:fs";
import { execSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const web = join(root, "web");

if (!existsSync(join(web, "node_modules", "astro", "package.json"))) {
  execSync("npm ci --no-audit --no-fund", {
    cwd: web,
    stdio: "inherit",
  });
}
