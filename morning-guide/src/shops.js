/**
 * モーニング店舗データの正規化・検証・検索ロジック（ストレージ非依存）。
 */

const KNOWN_TAGS = [
  "トースト",
  "ゆで卵",
  "茶碗蒸し",
  "サラダ",
  "小倉",
  "ご飯もの",
  "麺類",
  "デザート",
  "選べる",
  "豪華",
  "終日モーニング",
  "駐車場あり",
  "禁煙",
];

const SMOKING_VALUES = ["禁煙", "分煙", "喫煙可"];

const LIMITS = {
  name: 60,
  area: 30,
  address: 120,
  morningHours: 40,
  closedDays: 40,
  contents: 300,
  comment: 500,
  url: 300,
  memo: 500,
  tags: 12,
  tag: 20,
};

/** 全角英数字・記号を半角へ */
function toHalfWidth(str) {
  return String(str)
    .replace(/[！-～]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/　/g, " ");
}

function cleanText(value, max) {
  if (value === undefined || value === null) return "";
  return String(value).replace(/\s+/g, " ").trim().slice(0, max);
}

/** "480円" "￥５００" "500" などを整数に */
function parsePrice(value) {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value === "number") return Number.isFinite(value) ? Math.round(value) : null;
  const m = toHalfWidth(value).replace(/,/g, "").match(/\d+/);
  return m ? parseInt(m[0], 10) : null;
}

function parseBool(value) {
  if (typeof value === "boolean") return value;
  if (value === undefined || value === null || value === "") return null;
  const v = toHalfWidth(String(value)).trim().toLowerCase();
  if (/^(あり|有|有り|○|〇|yes|y|true|1|ある)/.test(v)) return true;
  if (/^(なし|無|無し|×|no|n|false|0|ない)/.test(v)) return false;
  return null;
}

function parseTags(value) {
  if (!value) return [];
  const list = Array.isArray(value) ? value : String(value).split(/[、,，\s#＃]+/);
  const seen = new Set();
  const out = [];
  for (const raw of list) {
    const t = cleanText(raw, LIMITS.tag);
    if (t && !seen.has(t)) {
      seen.add(t);
      out.push(t);
    }
    if (out.length >= LIMITS.tags) break;
  }
  return out;
}

/** 1〜5 のおすすめ度（チロル評価）。それ以外は null */
function parseRating(value) {
  if (value === undefined || value === null || value === "") return null;
  const s = toHalfWidth(String(value));
  const seeds = (s.match(/🌻/gu) || []).length;
  const n = seeds || parseInt(s, 10);
  return Number.isInteger(n) && n >= 1 && n <= 5 ? n : null;
}

function parseCoord(value, min, max) {
  if (value === undefined || value === null || value === "") return null;
  const n = typeof value === "number" ? value : parseFloat(toHalfWidth(value));
  return Number.isFinite(n) && n >= min && n <= max ? n : null;
}

/**
 * 入力値を正規化して検証する。
 * @returns {{ok: true, shop: object} | {ok: false, errors: string[]}}
 */
function normalizeShopInput(input) {
  const errors = [];
  const src = input || {};

  const shop = {
    name: cleanText(src.name, LIMITS.name),
    area: cleanText(src.area, LIMITS.area),
    address: cleanText(src.address, LIMITS.address),
    drinkPrice: parsePrice(src.drinkPrice),
    morningHours: cleanText(src.morningHours, LIMITS.morningHours),
    closedDays: cleanText(src.closedDays, LIMITS.closedDays),
    contents: cleanText(src.contents, LIMITS.contents),
    comment: cleanText(src.comment, LIMITS.comment),
    tags: parseTags(src.tags),
    parking: parseBool(src.parking),
    smoking: SMOKING_VALUES.includes(cleanText(src.smoking, 10)) ? cleanText(src.smoking, 10) : "",
    url: cleanText(src.url, LIMITS.url),
    lat: parseCoord(src.lat, -90, 90),
    lng: parseCoord(src.lng, -180, 180),
    rating: parseRating(src.rating),
  };

  if (!shop.name) errors.push("店名は必須です");
  if (!shop.area) errors.push("エリアは必須です");
  if (shop.drinkPrice === null) errors.push("値段（ドリンク代）は必須です");
  else if (shop.drinkPrice < 0 || shop.drinkPrice > 5000) errors.push("値段は0〜5000円で入力してください");
  if (shop.url && !/^https?:\/\//i.test(shop.url)) errors.push("URLは http(s):// から始めてください");
  if ((shop.lat === null) !== (shop.lng === null)) errors.push("緯度と経度は両方入力してください");

  // 駐車場・禁煙・終日はタグにも反映して検索しやすくする
  if (shop.parking === true && !shop.tags.includes("駐車場あり")) shop.tags.push("駐車場あり");
  if (shop.smoking === "禁煙" && !shop.tags.includes("禁煙")) shop.tags.push("禁煙");
  if (/終日|一日中|1日中|閉店まで/.test(shop.morningHours) && !shop.tags.includes("終日モーニング")) {
    shop.tags.push("終日モーニング");
  }

  return errors.length ? { ok: false, errors } : { ok: true, shop };
}

/** 2点間の距離（km） */
function distanceKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const rad = (d) => (d * Math.PI) / 180;
  const dLat = rad(lat2 - lat1);
  const dLng = rad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

function searchableText(shop) {
  return toHalfWidth(
    [shop.name, shop.area, shop.address, shop.contents, shop.comment, shop.morningHours, (shop.tags || []).join(" ")].join(" ")
  ).toLowerCase();
}

/**
 * 自由入力のキーワードから条件を取り出す。
 * 例: "茶碗蒸し 500円以下 安い順" → { keywords:["茶碗蒸し"], maxPrice:500, sort:"price" }
 */
function parseQuery(text) {
  let rest = toHalfWidth(text || "");
  const result = { keywords: [], maxPrice: null, sort: null };

  const price = rest.match(/(\d+)\s*円?\s*(以下|まで|以内)/);
  if (price) {
    result.maxPrice = parseInt(price[1], 10);
    rest = rest.replace(price[0], " ");
  }
  if (/安い順|安い|激安|格安/.test(rest)) {
    result.sort = "price";
    rest = rest.replace(/安い順|安い|激安|格安/g, " ");
  } else if (/新着|新しい/.test(rest)) {
    result.sort = "new";
    rest = rest.replace(/新着|新しい/g, " ");
  }
  rest = rest.replace(/モーニング|のお店|お店|の店/g, " ");
  result.keywords = rest
    .split(/[\s、,]+/)
    .map((k) => (k.length > 2 ? k.replace(/(の|で|が|に|は)$/, "") : k))
    .filter(Boolean);
  return result;
}

/**
 * 店舗リストを絞り込み・並び替え。
 * @param {object[]} shops
 * @param {{q?:string, keywords?:string[], area?:string, tags?:string[], maxPrice?:number|null, sort?:string, lat?:number, lng?:number}} opts
 */
function filterShops(shops, opts = {}) {
  const keywords = (opts.keywords || (opts.q ? String(opts.q).split(/[\s　、,]+/) : []))
    .map((k) => toHalfWidth(k).toLowerCase().trim())
    .filter(Boolean);
  const tags = (opts.tags || []).filter(Boolean);
  const maxPrice = opts.maxPrice === undefined || opts.maxPrice === null || opts.maxPrice === "" ? null : Number(opts.maxPrice);
  const hasLoc = Number.isFinite(opts.lat) && Number.isFinite(opts.lng);

  let list = shops.filter((s) => {
    if (opts.area && s.area !== opts.area) return false;
    if (maxPrice !== null && Number.isFinite(maxPrice) && !(s.drinkPrice <= maxPrice)) return false;
    if (tags.length && !tags.every((t) => (s.tags || []).includes(t))) return false;
    if (keywords.length) {
      const text = searchableText(s);
      if (!keywords.every((k) => text.includes(k))) return false;
    }
    return true;
  });

  if (hasLoc) {
    list = list.map((s) => ({
      ...s,
      distanceKm:
        Number.isFinite(s.lat) && Number.isFinite(s.lng) ? Math.round(distanceKm(opts.lat, opts.lng, s.lat, s.lng) * 10) / 10 : null,
    }));
  }

  const sort = opts.sort || (hasLoc ? "distance" : "new");
  const byNew = (a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || ""));
  if (sort === "price") list.sort((a, b) => a.drinkPrice - b.drinkPrice || byNew(a, b));
  else if (sort === "rating") list.sort((a, b) => (b.rating || 0) - (a.rating || 0) || a.drinkPrice - b.drinkPrice);
  else if (sort === "name") list.sort((a, b) => a.name.localeCompare(b.name, "ja"));
  else if (sort === "distance" && hasLoc)
    list.sort((a, b) => (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity));
  else list.sort(byNew);

  return list;
}

/** 公開用に内部フィールドを除く */
function toPublic(shop) {
  // eslint-disable-next-line no-unused-vars
  const { submittedBy, ...rest } = shop;
  return rest;
}

export {
  parseRating,
  KNOWN_TAGS,
  SMOKING_VALUES,
  toHalfWidth,
  parsePrice,
  parseBool,
  parseTags,
  normalizeShopInput,
  parseQuery,
  filterShops,
  distanceKm,
  toPublic,
};
