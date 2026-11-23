"use strict";

const crypto = require("crypto");

/** ローカル開発・テスト用のインメモリストア */
function createMemoryStore(initial = []) {
  const shops = new Map();
  for (const s of initial) {
    const id = s.id || crypto.randomUUID().slice(0, 8);
    shops.set(id, { status: "published", createdAt: new Date().toISOString(), ...s, id });
  }

  return {
    async listShops({ status = "published" } = {}) {
      return [...shops.values()].filter((s) => status === "all" || s.status === status).map((s) => ({ ...s }));
    },
    async getShop(id) {
      const s = shops.get(id);
      return s ? { ...s } : null;
    },
    async addShop(data) {
      const id = crypto.randomUUID().replace(/-/g, "").slice(0, 10);
      const now = new Date().toISOString();
      const shop = { ...data, id, createdAt: now, updatedAt: now };
      shops.set(id, shop);
      return { ...shop };
    },
    async updateShop(id, patch) {
      const s = shops.get(id);
      if (!s) return null;
      const next = { ...s, ...patch, id, updatedAt: new Date().toISOString() };
      shops.set(id, next);
      return { ...next };
    },
  };
}

module.exports = { createMemoryStore };
