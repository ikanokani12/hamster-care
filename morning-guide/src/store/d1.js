/**
 * Cloudflare D1 ストア（テーブル定義は schema.sql）。
 * 店舗の項目は data 列に JSON で入れ、検索は取得後にメモリ上で行う（数百件規模を想定）。
 */
function createD1Store(db) {
  const fromRow = (r) => ({ ...JSON.parse(r.data), id: r.id, status: r.status, createdAt: r.created_at, updatedAt: r.updated_at });
  const split = (shop) => {
    // eslint-disable-next-line no-unused-vars
    const { id, status, createdAt, updatedAt, ...data } = shop;
    return { status, data: JSON.stringify(data) };
  };

  return {
    async listShops({ status = "published" } = {}) {
      const stmt =
        status === "all"
          ? db.prepare("SELECT * FROM shops ORDER BY created_at DESC")
          : db.prepare("SELECT * FROM shops WHERE status = ? ORDER BY created_at DESC").bind(status);
      const { results } = await stmt.all();
      return results.map(fromRow);
    },
    async getShop(id) {
      const r = await db.prepare("SELECT * FROM shops WHERE id = ?").bind(id).first();
      return r ? fromRow(r) : null;
    },
    async addShop(shop) {
      const id = crypto.randomUUID().replace(/-/g, "").slice(0, 10);
      const now = new Date().toISOString();
      const { status, data } = split(shop);
      await db
        .prepare("INSERT INTO shops (id, status, data, created_at, updated_at) VALUES (?, ?, ?, ?, ?)")
        .bind(id, status, data, now, now)
        .run();
      return { ...shop, id, createdAt: now, updatedAt: now };
    },
    async updateShop(id, patch) {
      const cur = await this.getShop(id);
      if (!cur) return null;
      const next = { ...cur, ...patch, id, updatedAt: new Date().toISOString() };
      const { status, data } = split(next);
      await db.prepare("UPDATE shops SET status = ?, data = ?, updated_at = ? WHERE id = ?").bind(status, data, next.updatedAt, id).run();
      return next;
    },
  };
}

export { createD1Store };
