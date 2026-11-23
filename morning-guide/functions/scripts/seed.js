"use strict";

/**
 * JSON ファイルの店舗を Firestore に一括登録する。
 *   GOOGLE_CLOUD_PROJECT=<プロジェクトID> node scripts/seed.js ../seed/sample-shops.json
 * 事前に `gcloud auth application-default login` などで認証しておくこと。
 */
const fs = require("fs");
const path = require("path");
const admin = require("firebase-admin");
const { normalizeShopInput } = require("../src/shops");
const { createFirestoreStore } = require("../src/store/firestore");

async function main() {
  const file = process.argv[2] || path.join(__dirname, "../../seed/sample-shops.json");
  const items = JSON.parse(fs.readFileSync(file, "utf8"));
  admin.initializeApp();
  const store = createFirestoreStore(admin.firestore());
  let ok = 0;
  for (const item of items) {
    const r = normalizeShopInput(item);
    if (!r.ok) {
      console.error(`スキップ: ${item.name || "(名前なし)"} → ${r.errors.join(", ")}`);
      continue;
    }
    await store.addShop({ ...r.shop, status: "published", source: "seed" });
    ok++;
  }
  console.log(`${ok}/${items.length} 件を登録しました`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
