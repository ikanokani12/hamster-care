"use strict";

const { onRequest } = require("firebase-functions/v2/https");
const { defineSecret, defineString } = require("firebase-functions/params");
const logger = require("firebase-functions/logger");
const admin = require("firebase-admin");

const { handleApi } = require("./src/api");
const { handleLineWebhook, createLineReplier } = require("./src/line");
const { createFirestoreStore } = require("./src/store/firestore");
const { parseIdList, parseFlag } = require("./src/config");

admin.initializeApp();
const store = createFirestoreStore(admin.firestore());

// シークレット（firebase functions:secrets:set で登録）
const LINE_CHANNEL_SECRET = defineSecret("LINE_CHANNEL_SECRET");
const LINE_CHANNEL_ACCESS_TOKEN = defineSecret("LINE_CHANNEL_ACCESS_TOKEN");
// 通常の設定値（デプロイ時に聞かれる / functions/.env に書ける）
const SITE_URL = defineString("SITE_URL", { default: "" });
const ADMIN_LINE_USER_IDS = defineString("ADMIN_LINE_USER_IDS", { default: "" });
const AUTO_PUBLISH = defineString("AUTO_PUBLISH", { default: "false" });

const REGION = "asia-northeast1";

/** Web サイト用 API（Hosting の /api/** から呼ばれる） */
exports.api = onRequest({ region: REGION }, async (req, res) => {
  try {
    const out = await handleApi(
      { method: req.method, path: req.path, query: req.query, body: req.body },
      { store, config: { autoPublish: parseFlag(AUTO_PUBLISH.value()) } }
    );
    if (req.method === "GET" && out.status === 200) res.set("Cache-Control", "public, max-age=60, s-maxage=60");
    res.status(out.status).json(out.body);
  } catch (err) {
    logger.error(err);
    res.status(500).json({ error: "サーバーエラーが発生しました" });
  }
});

/** LINE Messaging API の Webhook（LINE Developers に URL を登録） */
exports.line = onRequest({ region: REGION, secrets: [LINE_CHANNEL_SECRET, LINE_CHANNEL_ACCESS_TOKEN] }, async (req, res) => {
  if (req.method !== "POST") {
    res.status(405).send("Method Not Allowed");
    return;
  }
  const out = await handleLineWebhook(
    { rawBody: req.rawBody, signature: req.get("x-line-signature") },
    {
      store,
      logger,
      reply: createLineReplier(LINE_CHANNEL_ACCESS_TOKEN.value()),
      config: {
        channelSecret: LINE_CHANNEL_SECRET.value(),
        siteUrl: SITE_URL.value(),
        adminUserIds: parseIdList(ADMIN_LINE_USER_IDS.value()),
        autoPublish: parseFlag(AUTO_PUBLISH.value()),
      },
    }
  );
  res.status(out.status).json(out.body);
});
