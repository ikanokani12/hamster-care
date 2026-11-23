// Cloudflare Pages Functions: /api/* → src/api.js
import { handleApi } from "../../src/api.js";
import { createD1Store } from "../../src/store/d1.js";
import { parseFlag } from "../../src/config.js";

export async function onRequest({ request, env }) {
  const url = new URL(request.url);
  let body = {};
  if (request.method === "POST") {
    try {
      body = await request.json();
    } catch {
      return Response.json({ error: "invalid json" }, { status: 400 });
    }
  }
  try {
    const out = await handleApi(
      {
        method: request.method,
        path: url.pathname,
        query: Object.fromEntries(url.searchParams),
        body,
        headers: { "x-admin-key": request.headers.get("x-admin-key") || "" },
      },
      { store: createD1Store(env.DB), config: { autoPublish: parseFlag(env.AUTO_PUBLISH), adminKey: env.ADMIN_KEY } }
    );
    return Response.json(out.body, { status: out.status, headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    console.error(err);
    return Response.json({ error: "サーバーエラーが発生しました" }, { status: 500 });
  }
}
