// JSON の店舗リストを D1 用の INSERT 文に変換する
//   node scripts/seed-sql.js seed/sample-shops.json > .seed.sql
import fs from "node:fs";
import { normalizeShopInput } from "../src/shops.js";

const items = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const q = (s) => `'${String(s).replace(/'/g, "''")}'`;
const now = Date.now();
items.forEach((item, i) => {
  const r = normalizeShopInput(item);
  if (!r.ok) return console.error(`skip ${item.name}: ${r.errors.join(", ")}`);
  const id = crypto.randomUUID().replace(/-/g, "").slice(0, 10);
  const at = new Date(now - i * 60000).toISOString();
  const data = JSON.stringify({ ...r.shop, source: "seed" });
  console.log(`INSERT INTO shops (id, status, data, created_at, updated_at) VALUES (${q(id)}, 'published', ${q(data)}, ${q(at)}, ${q(at)});`);
});
