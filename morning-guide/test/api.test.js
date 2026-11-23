import test from "node:test";
import assert from "node:assert/strict";
import { handleApi } from "../src/api.js";
import { createMemoryStore } from "../src/store/memory.js";

const seed = () =>
  createMemoryStore([
    { id: "s1", name: "喫茶A", area: "一宮", drinkPrice: 450, tags: ["トースト"] },
    { id: "s2", name: "喫茶B", area: "尾西", drinkPrice: 500, tags: ["茶碗蒸し"], status: "pending" },
  ]);

test("GET /api/shops は公開分のみ返す", async () => {
  const r = await handleApi({ method: "GET", path: "/api/shops", query: {} }, { store: seed() });
  assert.equal(r.status, 200);
  assert.deepEqual(r.body.shops.map((s) => s.id), ["s1"]);
  assert.deepEqual(r.body.areas, ["一宮"]);
});

test("GET /api/shops/:id 未公開は 404", async () => {
  const store = seed();
  assert.equal((await handleApi({ method: "GET", path: "/api/shops/s1" }, { store })).status, 200);
  assert.equal((await handleApi({ method: "GET", path: "/api/shops/s2" }, { store })).status, 404);
});

test("POST /api/shops は承認待ちで保存、autoPublish なら公開", async () => {
  const store = seed();
  const body = { name: "喫茶C", area: "木曽川", drinkPrice: "420" };
  const r = await handleApi({ method: "POST", path: "/api/shops", body }, { store });
  assert.equal(r.status, 201);
  assert.equal(r.body.status, "pending");
  assert.equal((await store.getShop(r.body.id)).source, "web");

  const r2 = await handleApi({ method: "POST", path: "/api/shops", body }, { store, config: { autoPublish: true } });
  assert.equal(r2.body.status, "published");
});

test("POST /api/shops 入力エラーは 400、ハニーポットは保存しない", async () => {
  const store = seed();
  const bad = await handleApi({ method: "POST", path: "/api/shops", body: { name: "x" } }, { store });
  assert.equal(bad.status, 400);
  await handleApi({ method: "POST", path: "/api/shops", body: { name: "spam", area: "a", drinkPrice: 1, website: "http://x" } }, { store });
  assert.equal((await store.listShops({ status: "all" })).length, 2);
});

test("合言葉が合えば即公開・/api/admin/check", async () => {
  const store = seed();
  const config = { adminKey: "secret" };
  const body = { name: "喫茶K", area: "一宮", drinkPrice: 400, rating: "🌻🌻🌻" };
  const ok = await handleApi({ method: "POST", path: "/api/shops", body, headers: { "x-admin-key": "secret" } }, { store, config });
  assert.equal(ok.body.status, "published");
  assert.equal((await store.getShop(ok.body.id)).rating, 3);
  const ng = await handleApi({ method: "POST", path: "/api/shops", body, headers: { "x-admin-key": "nope" } }, { store, config });
  assert.equal(ng.body.status, "pending");
  assert.equal((await handleApi({ method: "GET", path: "/api/admin/check", headers: { "x-admin-key": "secret" } }, { store, config })).status, 200);
  assert.equal((await handleApi({ method: "GET", path: "/api/admin/check", headers: {} }, { store, config })).status, 401);
});
