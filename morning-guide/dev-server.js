/**
 * ローカル確認用サーバー（Firebase 不要・データはメモリ上）。
 *   npm run dev  →  http://localhost:5050   （合言葉は環境変数 ADMIN_KEY、既定 "chiroru"）
 * LINE の動作は test/ のテストか、ngrok 等で /line に転送して確認できます
 * （その場合は LINE_CHANNEL_SECRET / LINE_CHANNEL_ACCESS_TOKEN を環境変数で渡す）。
 */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { handleApi } from "./src/api.js";
import { handleLineWebhook, createLineReplier } from "./src/line.js";
import { createMemoryStore } from "./src/store/memory.js";
import { normalizeShopInput } from "./src/shops.js";
import { parseIdList, parseFlag } from "./src/config.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ADMIN_KEY = process.env.ADMIN_KEY ?? "chiroru";

const PORT = Number(process.env.PORT || 5050);
const PUBLIC_DIR = path.join(__dirname, "public");
const seed = JSON.parse(fs.readFileSync(path.join(__dirname, "seed/sample-shops.json"), "utf8"));
const store = createMemoryStore(
  seed.map((s, i) => ({ ...normalizeShopInput(s).shop, id: `sample${i + 1}`, createdAt: new Date(Date.now() - i * 3600e3).toISOString() }))
);

const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml", ".json": "application/json", ".webp": "image/webp", ".png": "image/png" };

function readBody(req) {
  return new Promise((resolve) => {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => resolve(Buffer.concat(chunks)));
  });
}

http
  .createServer(async (req, res) => {
    const url = new URL(req.url, `http://localhost:${PORT}`);
    const send = (status, body) => {
      res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify(body));
    };
    try {
      if (url.pathname.startsWith("/api/")) {
        const raw = await readBody(req);
        let body = {};
        try {
          body = raw.length ? JSON.parse(raw.toString("utf8")) : {};
        } catch {
          return send(400, { error: "invalid json" });
        }
        const out = await handleApi(
          { method: req.method, path: url.pathname, query: Object.fromEntries(url.searchParams), body, headers: req.headers },
          { store, config: { autoPublish: parseFlag(process.env.AUTO_PUBLISH), adminKey: ADMIN_KEY } }
        );
        return send(out.status, out.body);
      }
      if (url.pathname === "/line" && req.method === "POST") {
        const rawBody = await readBody(req);
        const out = await handleLineWebhook(
          { rawBody, signature: req.headers["x-line-signature"] },
          {
            store,
            reply: process.env.LINE_CHANNEL_ACCESS_TOKEN
              ? createLineReplier(process.env.LINE_CHANNEL_ACCESS_TOKEN)
              : async (token, messages) => console.log("[LINE reply]", JSON.stringify(messages, null, 2)),
            config: {
              channelSecret: process.env.LINE_CHANNEL_SECRET,
              siteUrl: process.env.SITE_URL || `http://localhost:${PORT}`,
              adminUserIds: parseIdList(process.env.ADMIN_LINE_USER_IDS),
              autoPublish: parseFlag(process.env.AUTO_PUBLISH),
            },
          }
        );
        return send(out.status, out.body);
      }
      const rel = url.pathname === "/" ? "index.html" : decodeURIComponent(url.pathname).replace(/^\/+/, "");
      const file = path.join(PUBLIC_DIR, rel);
      if (!file.startsWith(PUBLIC_DIR) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
        res.writeHead(404);
        return res.end("Not Found");
      }
      res.writeHead(200, { "Content-Type": TYPES[path.extname(file)] || "application/octet-stream" });
      fs.createReadStream(file).pipe(res);
    } catch (err) {
      console.error(err);
      send(500, { error: "server error" });
    }
  })
  .listen(PORT, () => console.log(`🐹 http://localhost:${PORT}`));
