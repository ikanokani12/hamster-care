"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { normalizeShopInput, parseQuery, filterShops, parsePrice } = require("../src/shops");

test("値段は全角や「円」付きでも数値になる", () => {
  assert.equal(parsePrice("４８０円"), 480);
  assert.equal(parsePrice("￥1,000"), 1000);
  assert.equal(parsePrice(""), null);
});

test("必須項目が無いとエラー", () => {
  const r = normalizeShopInput({ name: "", area: "", drinkPrice: "" });
  assert.equal(r.ok, false);
  assert.equal(r.errors.length, 3);
});

test("正規化：駐車場・禁煙・終日がタグに入る", () => {
  const r = normalizeShopInput({ name: " 喫茶A ", area: "一宮", drinkPrice: "450", parking: "あり", smoking: "禁煙", morningHours: "終日" });
  assert.equal(r.ok, true);
  assert.equal(r.shop.name, "喫茶A");
  assert.equal(r.shop.parking, true);
  assert.deepEqual(r.shop.tags, ["駐車場あり", "禁煙", "終日モーニング"]);
});

test("URL は http(s) のみ許可", () => {
  const r = normalizeShopInput({ name: "A", area: "一宮", drinkPrice: 400, url: "javascript:alert(1)" });
  assert.equal(r.ok, false);
});

test("parseQuery：値段・並び順・キーワード", () => {
  assert.deepEqual(parseQuery("茶碗蒸し ５００円以下 安い順"), { keywords: ["茶碗蒸し"], maxPrice: 500, sort: "price" });
  assert.deepEqual(parseQuery("尾西のモーニング"), { keywords: ["尾西"], maxPrice: null, sort: null });
});

const shops = [
  { id: "a", name: "喫茶A", area: "一宮", drinkPrice: 500, tags: ["茶碗蒸し"], contents: "トースト", createdAt: "2026-01-01", lat: 35.30, lng: 136.80 },
  { id: "b", name: "喫茶B", area: "尾西", drinkPrice: 400, tags: ["小倉"], contents: "小倉トースト", createdAt: "2026-02-01", lat: 35.32, lng: 136.75 },
  { id: "c", name: "喫茶C", area: "一宮", drinkPrice: 600, tags: ["豪華", "茶碗蒸し"], contents: "", createdAt: "2026-03-01" },
];

test("filterShops：キーワード・エリア・値段・タグ", () => {
  assert.deepEqual(filterShops(shops, { q: "トースト" }).map((s) => s.id), ["b", "a"]);
  assert.deepEqual(filterShops(shops, { area: "一宮" }).map((s) => s.id), ["c", "a"]);
  assert.deepEqual(filterShops(shops, { maxPrice: 500, sort: "price" }).map((s) => s.id), ["b", "a"]);
  assert.deepEqual(filterShops(shops, { tags: ["茶碗蒸し", "豪華"] }).map((s) => s.id), ["c"]);
});

test("filterShops：位置情報で近い順、座標なしは最後", () => {
  const r = filterShops(shops, { lat: 35.321, lng: 136.751 });
  assert.deepEqual(r.map((s) => s.id), ["b", "a", "c"]);
  assert.ok(r[0].distanceKm < 1);
  assert.equal(r[2].distanceKm, null);
});
