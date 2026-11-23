import { normalizeShopInput, filterShops, toPublic, KNOWN_TAGS } from "./shops.js";

/**
 * Web サイト向け REST API（フレームワーク非依存）。
 *
 *   GET  /api/shops        一覧・検索 (q, area, tags, maxPrice, sort, lat, lng)
 *   GET  /api/shops/:id    詳細
 *   POST /api/shops        投稿（既定では承認待ち。合言葉ヘッダー X-Admin-Key が正しければ即公開）
 *   GET  /api/admin/check  合言葉の確認
 *
 * @param {{method:string, path:string, query:object, body:any, headers?:object}} req
 * @param {{store:object, config:{autoPublish?:boolean, adminKey?:string}}} deps
 * @returns {Promise<{status:number, body:object}>}
 */
async function handleApi(req, { store, config = {} }) {
  const path = (req.path || "").replace(/\/+$/, "");
  const method = (req.method || "GET").toUpperCase();
  const headers = req.headers || {};
  const isAdmin = !!config.adminKey && headers["x-admin-key"] === config.adminKey;

  if (path === "/api/admin/check") {
    return isAdmin ? { status: 200, body: { ok: true } } : { status: 401, body: { error: "合言葉がちがいます" } };
  }

  if (path === "/api/shops" && method === "GET") {
    const q = req.query || {};
    const num = (v) => (v === undefined || v === "" ? undefined : Number(v));
    const all = await store.listShops({ status: "published" });
    const shops = filterShops(all, {
      q: q.q,
      area: q.area || undefined,
      tags: q.tags ? String(q.tags).split(",") : [],
      maxPrice: num(q.maxPrice) ?? null,
      sort: q.sort || undefined,
      lat: num(q.lat),
      lng: num(q.lng),
    });
    const areas = [...new Set(all.map((s) => s.area).filter(Boolean))].sort((a, b) => a.localeCompare(b, "ja"));
    const usedTags = new Set(all.flatMap((s) => s.tags || []));
    const tags = [...KNOWN_TAGS.filter((t) => usedTags.has(t)), ...[...usedTags].filter((t) => !KNOWN_TAGS.includes(t))];
    const prices = all.map((s) => s.drinkPrice).filter(Number.isFinite);
    const stats = {
      total: all.length,
      avgPrice: prices.length ? Math.round(prices.reduce((a, b) => a + b, 0) / prices.length) : null,
      minPrice: prices.length ? Math.min(...prices) : null,
    };
    return { status: 200, body: { total: all.length, count: shops.length, shops: shops.map(toPublic), areas, tags, stats } };
  }

  const detail = path.match(/^\/api\/shops\/([A-Za-z0-9_-]{1,40})$/);
  if (detail && method === "GET") {
    const shop = await store.getShop(detail[1]);
    if (!shop || shop.status !== "published") return { status: 404, body: { error: "見つかりませんでした" } };
    return { status: 200, body: { shop: toPublic(shop) } };
  }

  if (path === "/api/shops" && method === "POST") {
    const body = req.body && typeof req.body === "object" ? req.body : {};
    // スパム対策のハニーポット（人間には見えない入力欄）
    if (body.website) return { status: 200, body: { ok: true, status: "pending" } };
    const result = normalizeShopInput(body);
    if (!result.ok) return { status: 400, body: { error: result.errors.join(" / "), errors: result.errors } };
    const status = isAdmin || config.autoPublish ? "published" : "pending";
    const shop = await store.addShop({ ...result.shop, status, source: "web" });
    return { status: 201, body: { ok: true, id: shop.id, status } };
  }

  return { status: 404, body: { error: "Not Found" } };
}

export { handleApi };
