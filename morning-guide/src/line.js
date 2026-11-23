import { normalizeShopInput, filterShops, parseQuery, toHalfWidth } from "./shops.js";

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
  rating: ["評価", "おすすめ度", "点数", "チロル評価"],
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
  "評価：4（1〜5）",
].join("\n");

const enc = new TextEncoder();
const toBytes = (v) => (typeof v === "string" ? enc.encode(v) : v instanceof Uint8Array ? v : new Uint8Array(v));

/** LINE の署名検証（Web Crypto。Cloudflare / Node 両対応） */
async function verifySignature(rawBody, signature, channelSecret) {
  if (!rawBody || !signature || !channelSecret) return false;
  let sig;
  try {
    sig = Uint8Array.from(atob(String(signature)), (c) => c.charCodeAt(0));
  } catch {
    return false;
  }
  const key = await crypto.subtle.importKey("raw", enc.encode(channelSecret), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
  return crypto.subtle.verify("HMAC", key, sig, toBytes(rawBody));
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

const seeds = (n) => (n ? "🌻".repeat(n) : "");

/** 店舗1件分の Flex バブル */
function buildShopBubble(shop, siteUrl) {
  const sub = [shop.area, shop.distanceKm != null ? `約${shop.distanceKm}km` : null].filter(Boolean).join(" ・ ");
  const site = siteUrl ? siteUrl.replace(/\/+$/, "") : null;
  const title = text(shop.name, { weight: "bold", size: "lg", color: "#5b3a1e" });
  const body = [
    site
      ? {
          type: "box",
          layout: "horizontal",
          spacing: "sm",
          alignItems: "center",
          contents: [
            { type: "image", url: `${site}/img/icon.png`, size: "28px", aspectMode: "cover", flex: 0 },
            { ...title, flex: 1 },
          ],
        }
      : title,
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
    shop.rating && text(`チロル評価 ${seeds(shop.rating)}`, { size: "xs", color: "#8a7560", margin: "sm" }),
    shop.comment && text(shop.comment, { size: "xs", color: "#777777", maxLines: 3, margin: "sm" }),
    shop.tags && shop.tags.length && text(shop.tags.map((t) => `#${t}`).join(" "), { size: "xs", color: "#b5541c", margin: "sm" }),
  ].filter(Boolean);

  const bubble = {
    type: "bubble",
    size: "kilo",
    body: { type: "box", layout: "vertical", spacing: "xs", backgroundColor: "#FFF9F0", contents: body },
  };
  const url = shopUrl(siteUrl, shop.id);
  if (url) {
    bubble.footer = {
      type: "box",
      layout: "vertical",
      contents: [{ type: "button", style: "primary", color: "#B5651D", height: "sm", action: { type: "uri", label: "詳しく見る", uri: url } }],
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
      { type: "action", action: { type: "message", label: "チロルのおすすめ", text: "おすすめ" } },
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
      "🐹 チロルのモーニング帖の使い方",
      "",
      "【さがす】",
      "・キーワードを送るだけ（例：茶碗蒸し / 尾西 / 小倉）",
      "・「おすすめ」でチロル評価が高い順",
      "・「500円以下」「安い順」も使えます",
      "・位置情報を送ると近い順に表示",
      "",
      "【追加する】",
      "「追加」と送るとテンプレートが届きます。",
      "埋めて送り返せば、チロルがほお袋にしまうよ！",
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
        text: `くんくん…「${label}」のモーニングは見つからなかったよ🐹💦\n別のキーワードで探すか、「追加」でお店を教えてね！`,
        quickReply: quickReply(),
      },
    ];
  }
  const more = shops.length > MAX_RESULTS ? `（上位${MAX_RESULTS}件を表示）` : "";
  const carousel = buildCarousel(shops, siteUrl, `${label}：${shops.length}件のモーニング`);
  return [
    { type: "text", text: `🐹 チロルが「${label}」で${shops.length}件見つけてきたよ！${more}` },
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
        { type: "text", text: `下のテンプレートをコピーして、埋めて送ってね✍️🐹\n（店名・エリア・値段は必須）${formNote}` },
        { type: "text", text: ADD_TEMPLATE },
      ];
    }
    const result = normalizeShopInput(parsed);
    if (!result.ok) {
      return [{ type: "text", text: `うまく登録できなかったよ🐹💦\n・${result.errors.join("\n・")}\n\nもう一度送ってね。` }];
    }
    const status = isAdmin || config.autoPublish ? "published" : "pending";
    const shop = await deps.store.addShop({ ...result.shop, status, source: "line", submittedBy: userId || null });
    const head =
      status === "published"
        ? `「${shop.name}」をほお袋にしまったよ！🐹☕`
        : `「${shop.name}」を受け取ったよ🐹☕\n確認してから公開するね。ありがとう！`;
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

  if (/^(おすすめ|オススメ|ランキング)$/.test(firstLine)) {
    return resultMessages(filterShops(published, { sort: "rating" }).filter((s) => s.rating), "チロルのおすすめ", config.siteUrl);
  }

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
    return [{ type: "text", text: "友だち追加ありがとう！チロルだよ🐹☕\n一宮まわりのモーニングを一緒に探そうね！" }, helpMessage(deps.config.siteUrl)];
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
 * @param {{rawBody:Uint8Array|ArrayBuffer|string, signature:string}} req
 * @param {{store:object, config:object, reply:(token:string, messages:object[])=>Promise<void>, logger?:object}} deps
 */
async function handleLineWebhook(req, deps) {
  const { config } = deps;
  if (!(await verifySignature(req.rawBody, req.signature, config.channelSecret))) {
    return { status: 401, body: { error: "invalid signature" } };
  }
  let payload;
  try {
    payload = JSON.parse(typeof req.rawBody === "string" ? req.rawBody : new TextDecoder().decode(toBytes(req.rawBody)));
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

export {
  ADD_TEMPLATE,
  verifySignature,
  parseAddMessage,
  buildShopBubble,
  handleEvent,
  handleLineWebhook,
  createLineReplier,
};
