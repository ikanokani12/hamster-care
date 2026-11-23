"use strict";

const crypto = require("crypto");
const { normalizeShopInput, filterShops, parseQuery, toHalfWidth } = require("./shops");

const MAX_RESULTS = 10;

// 「項目名：値」形式の項目名 → フィールド名
const FIELD_ALIASES = {
  name: ["店名", "名前", "店", "お店"],
  area: ["エリア", "地域", "場所", "地区"],
  drinkPrice: ["値段", "価格", "料金", "ドリンク代", "金額", "円"],
  morningHours: ["時間", "モーニング時間", "提供時間", "営業時間"],
  contents: ["内容", "中身", "メニュー", "セット"],
  comment: ["特長", "特徴", "コメント", "メモ", "感想", "おすすめ"],
  address: ["住所", "所在地"],
  closedDays: ["定休日", "休み", "休業日"],
  tags: ["タグ", "キーワード"],
  parking: ["駐車場", "P"],
  smoking: ["喫煙", "たばこ", "タバコ"],
  url: ["url", "URL", "サイト", "リンク", "HP"],
};

const ADD_TEMPLATE = [
  "追加",
  "店名：",
  "エリア：一宮",
  "値段：",
  "時間：7:00〜11:00",
  "内容：トースト、ゆで卵",
  "特長：",
  "住所：",
  "定休日：",
  "駐車場：あり",
  "タグ：",
].join("\n");

/** LINE の署名検証 */
function verifySignature(rawBody, signature, channelSecret) {
  if (!rawBody || !signature || !channelSecret) return false;
  const expected = crypto.createHmac("sha256", channelSecret).update(rawBody).digest();
  let given;
  try {
    given = Buffer.from(String(signature), "base64");
  } catch {
    return false;
  }
  return given.length === expected.length && crypto.timingSafeEqual(given, expected);
}

/**
 * 「追加」メッセージを解析する。
 *   追加
 *   店名：喫茶〇〇
 *   値段：480円
 *   ...
 * @returns {object|null} 項目が1つも無ければ null
 */
function parseAddMessage(text) {
  const lines = String(text || "").split(/\r?\n/).slice(1);
  const out = {};
  let found = false;
  for (const line of lines) {
    const m = line.match(/^\s*([^:：=＝]{1,12})\s*[:：=＝]\s*(.*)$/);
    if (!m) continue;
    const key = toHalfWidth(m[1]).trim();
    const value = m[2].trim();
    if (!value) continue;
    for (const [field, aliases] of Object.entries(FIELD_ALIASES)) {
      if (aliases.some((a) => a.toLowerCase() === key.toLowerCase())) {
        out[field] = value;
        found = true;
        break;
      }
    }
  }
  return found ? out : null;
}

function shopUrl(siteUrl, id) {
  return siteUrl ? `${siteUrl.replace(/\/+$/, "")}/?shop=${encodeURIComponent(id)}` : null;
}

function text(t, extra = {}) {
  return { type: "text", text: t, wrap: true, ...extra };
}

/** 店舗1件分の Flex バブル */
function buildShopBubble(shop, siteUrl) {
  const sub = [shop.area, shop.distanceKm != null ? `約${shop.distanceKm}km` : null].filter(Boolean).join(" ・ ");
  const body = [
    text(shop.name, { weight: "bold", size: "lg" }),
    sub && text(sub, { size: "xs", color: "#8a7560" }),
    {
      type: "box",
      layout: "baseline",
      margin: "md",
      contents: [
        { type: "text", text: "ドリンク代", size: "xs", color: "#8a7560", flex: 0 },
        { type: "text", text: `${shop.drinkPrice}円`, size: "xl", weight: "bold", color: "#b5541c", flex: 0, margin: "md" },
      ],
    },
    shop.contents && text(`🍞 ${shop.contents}`, { size: "sm", maxLines: 3, margin: "md" }),
    shop.morningHours && text(`⏰ ${shop.morningHours}`, { size: "sm", color: "#555555" }),
    shop.comment && text(shop.comment, { size: "xs", color: "#777777", maxLines: 3, margin: "sm" }),
    shop.tags && shop.tags.length && text(shop.tags.map((t) => `#${t}`).join(" "), { size: "xs", color: "#b5541c", margin: "sm" }),
  ].filter(Boolean);

  const bubble = {
    type: "bubble",
    size: "kilo",
    body: { type: "box", layout: "vertical", spacing: "xs", contents: body },
  };
  const url = shopUrl(siteUrl, shop.id);
  if (url) {
    bubble.footer = {
      type: "box",
      layout: "vertical",
      contents: [{ type: "button", style: "primary", color: "#7a4a2a", height: "sm", action: { type: "uri", label: "詳しく見る", uri: url } }],
    };
  }
  return bubble;
}

function buildCarousel(shops, siteUrl, altText) {
  return {
    type: "flex",
    altText: altText.slice(0, 400),
    contents: { type: "carousel", contents: shops.slice(0, MAX_RESULTS).map((s) => buildShopBubble(s, siteUrl)) },
  };
}

function quickReply() {
  return {
    items: [
      { type: "action", action: { type: "location", label: "現在地から探す" } },
      { type: "action", action: { type: "message", label: "安い順", text: "検索 安い順" } },
      { type: "action", action: { type: "message", label: "新着", text: "新着" } },
      { type: "action", action: { type: "message", label: "茶碗蒸し", text: "検索 茶碗蒸し" } },
      { type: "action", action: { type: "message", label: "終日モーニング", text: "検索 終日モーニング" } },
      { type: "action", action: { type: "message", label: "お店を追加", text: "追加" } },
    ],
  };
}

function helpMessage(siteUrl) {
  return {
    type: "text",
    text: [
      "☕ モーニング帖の使い方",
      "",
      "【さがす】",
      "・キーワードを送るだけ（例：茶碗蒸し / 尾西 / 小倉）",
      "・「500円以下」「安い順」も使えます",
      "・位置情報を送ると近い順に表示",
      "",
      "【追加する】",
      "「追加」と送るとテンプレートが届きます。",
      "埋めて送り返せば登録完了！",
      siteUrl ? `\n🌐 サイト：${siteUrl}` : "",
    ]
      .join("\n")
      .trim(),
    quickReply: quickReply(),
  };
}

function resultMessages(shops, label, siteUrl) {
  if (!shops.length) {
    return [
      {
        type: "text",
        text: `「${label}」に合うモーニングは見つかりませんでした😢\n別のキーワードを試すか、「追加」でお店を教えてください！`,
        quickReply: quickReply(),
      },
    ];
  }
  const more = shops.length > MAX_RESULTS ? `（上位${MAX_RESULTS}件を表示）` : "";
  const carousel = buildCarousel(shops, siteUrl, `${label}：${shops.length}件のモーニング`);
  return [
    { type: "text", text: `「${label}」で${shops.length}件見つかりました${more}` },
    { ...carousel, quickReply: quickReply() },
  ];
}

async function handleText(event, deps) {
  const { store, config } = deps;
  const raw = String(event.message.text || "").trim();
  const firstLine = toHalfWidth(raw.split(/\r?\n/)[0]).trim();
  const userId = event.source && event.source.userId;
  const isAdmin = !!userId && (config.adminUserIds || []).includes(userId);

  if (/^(ヘルプ|使い方|help|\?|？)$/i.test(firstLine)) return [helpMessage(config.siteUrl)];

  if (/^(myid|id確認)$/i.test(firstLine)) {
    return [{ type: "text", text: userId ? `あなたのユーザーID：\n${userId}` : "ユーザーIDを取得できませんでした" }];
  }

  // 追加
  if (/^(追加|登録|投稿)$/.test(firstLine)) {
    const parsed = parseAddMessage(raw);
    if (!parsed) {
      const formNote = config.siteUrl ? `\n\nサイトのフォームからも追加できます👇\n${config.siteUrl.replace(/\/+$/, "")}/#add` : "";
      return [
        { type: "text", text: `下のテンプレートをコピーして、埋めて送ってください✍️\n（店名・エリア・値段は必須）${formNote}` },
        { type: "text", text: ADD_TEMPLATE },
      ];
    }
    const result = normalizeShopInput(parsed);
    if (!result.ok) {
      return [{ type: "text", text: `登録できませんでした🙏\n・${result.errors.join("\n・")}\n\nもう一度送ってください。` }];
    }
    const status = isAdmin || config.autoPublish ? "published" : "pending";
    const shop = await deps.store.addShop({ ...result.shop, status, source: "line", submittedBy: userId || null });
    const head =
      status === "published"
        ? `「${shop.name}」を登録しました☕`
        : `「${shop.name}」を受け付けました☕\n管理者の確認後に公開されます。ありがとうございます！`;
    return [{ type: "text", text: head }, buildCarousel([shop], status === "published" ? config.siteUrl : null, head)];
  }

  // 管理者コマンド
  if (isAdmin) {
    if (/^(承認待ち|未承認)$/.test(firstLine)) {
      const pending = await store.listShops({ status: "pending" });
      if (!pending.length) return [{ type: "text", text: "承認待ちはありません👍" }];
      const lines = pending.slice(0, 20).map((s) => `・${s.name}（${s.area} / ${s.drinkPrice}円）\n  承認 ${s.id}`);
      return [{ type: "text", text: `承認待ち ${pending.length}件\n\n${lines.join("\n")}` }];
    }
    const cmd = firstLine.match(/^(承認|非公開|却下)\s+([A-Za-z0-9_-]+)$/);
    if (cmd) {
      const status = cmd[1] === "承認" ? "published" : cmd[1] === "非公開" ? "hidden" : "rejected";
      const shop = await store.updateShop(cmd[2], { status });
      if (!shop) return [{ type: "text", text: `ID「${cmd[2]}」は見つかりませんでした` }];
      return [{ type: "text", text: `「${shop.name}」を${cmd[1]}にしました` }];
    }
  }

  const published = await store.listShops({ status: "published" });

  if (/^(新着|一覧)$/.test(firstLine)) {
    return resultMessages(filterShops(published, { sort: "new" }), "新着", config.siteUrl);
  }

  // 検索（「検索 ○○」でも、キーワードだけでも OK）
  const m = firstLine.match(/^(検索|さがす|探す|search)\s*(.*)$/i);
  const queryText = m ? m[2] : firstLine;
  const q = parseQuery(queryText);
  const shops = filterShops(published, { keywords: q.keywords, maxPrice: q.maxPrice, sort: q.sort || "new" });
  return resultMessages(shops, queryText || "すべて", config.siteUrl);
}

async function handleEvent(event, deps) {
  if (event.type === "follow") {
    return [{ type: "text", text: "友だち追加ありがとうございます☕\n一宮周辺のモーニング情報をお届けします！" }, helpMessage(deps.config.siteUrl)];
  }
  if (event.type !== "message") return null;

  if (event.message.type === "text") return handleText(event, deps);

  if (event.message.type === "location") {
    const { latitude: lat, longitude: lng } = event.message;
    const published = await deps.store.listShops({ status: "published" });
    const near = filterShops(published, { lat, lng, sort: "distance" }).filter((s) => s.distanceKm !== null && s.distanceKm <= 10);
    return resultMessages(near, "現在地から10km以内", deps.config.siteUrl);
  }

  return [helpMessage(deps.config.siteUrl)];
}

/**
 * Webhook 本体。
 * @param {{rawBody:Buffer|string, signature:string}} req
 * @param {{store:object, config:object, reply:(token:string, messages:object[])=>Promise<void>, logger?:object}} deps
 */
async function handleLineWebhook(req, deps) {
  const { config } = deps;
  if (!verifySignature(req.rawBody, req.signature, config.channelSecret)) {
    return { status: 401, body: { error: "invalid signature" } };
  }
  let payload;
  try {
    payload = JSON.parse(Buffer.isBuffer(req.rawBody) ? req.rawBody.toString("utf8") : req.rawBody);
  } catch {
    return { status: 400, body: { error: "invalid json" } };
  }

  const logger = deps.logger || console;
  for (const event of payload.events || []) {
    try {
      const messages = await handleEvent(event, deps);
      if (messages && messages.length && event.replyToken) {
        await deps.reply(event.replyToken, messages.slice(0, 5));
      }
    } catch (err) {
      logger.error("LINE event failed", err);
    }
  }
  return { status: 200, body: { ok: true } };
}

/** LINE Messaging API の返信関数を作る */
function createLineReplier(channelAccessToken, fetchImpl = fetch) {
  return async (replyToken, messages) => {
    const res = await fetchImpl("https://api.line.me/v2/bot/message/reply", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${channelAccessToken}` },
      body: JSON.stringify({ replyToken, messages }),
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      throw new Error(`LINE reply failed: ${res.status} ${detail}`);
    }
  };
}

module.exports = {
  ADD_TEMPLATE,
  verifySignature,
  parseAddMessage,
  buildShopBubble,
  handleEvent,
  handleLineWebhook,
  createLineReplier,
};
