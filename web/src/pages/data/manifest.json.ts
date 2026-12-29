import type { APIRoute } from "astro";
import { resolveDataFile } from "../../lib/server-data";
import fs from "node:fs";

export const GET: APIRoute = async () => {
  const file = resolveDataFile("manifest.json");
  if (!file) {
    return new Response(JSON.stringify({ error: "manifest 不存在，请先运行 npm run sync" }), {
      status: 404,
      headers: { "Content-Type": "application/json; charset=utf-8" },
    });
  }
  const body = fs.readFileSync(file, "utf8");
  return new Response(body, {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
};
