"use strict";

/**
 * Firestore ストア。コレクション "shops" に保存する。
 * 店舗数は数百件規模を想定し、一覧は status で取得してメモリ上で検索する。
 * 読み取り回数を抑えるため、インスタンス内で短時間キャッシュする。
 */
function createFirestoreStore(db, { cacheMs = 60_000 } = {}) {
  const col = db.collection("shops");
  const cache = new Map(); // status -> { at, data }

  const fromDoc = (doc) => {
    const d = doc.data();
    const iso = (v) => (v && typeof v.toDate === "function" ? v.toDate().toISOString() : v || null);
    return { ...d, id: doc.id, createdAt: iso(d.createdAt), updatedAt: iso(d.updatedAt) };
  };

  return {
    async listShops({ status = "published" } = {}) {
      const hit = cache.get(status);
      if (hit && Date.now() - hit.at < cacheMs) return hit.data.map((s) => ({ ...s }));
      const snap = status === "all" ? await col.get() : await col.where("status", "==", status).get();
      const data = snap.docs.map(fromDoc);
      cache.set(status, { at: Date.now(), data });
      return data.map((s) => ({ ...s }));
    },
    async getShop(id) {
      const doc = await col.doc(id).get();
      return doc.exists ? fromDoc(doc) : null;
    },
    async addShop(data) {
      const now = new Date();
      const ref = await col.add({ ...data, createdAt: now, updatedAt: now });
      cache.clear();
      return { ...data, id: ref.id, createdAt: now.toISOString(), updatedAt: now.toISOString() };
    },
    async updateShop(id, patch) {
      const ref = col.doc(id);
      const doc = await ref.get();
      if (!doc.exists) return null;
      await ref.update({ ...patch, updatedAt: new Date() });
      cache.clear();
      return fromDoc(await ref.get());
    },
  };
}

module.exports = { createFirestoreStore };
