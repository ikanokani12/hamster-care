// Cloudflare Pages Functions: /line → LINE Messaging API の Webhook
import { handleLineWebhook, createLineReplier } from "../src/line.js";
import { createD1Store } from "../src/store/d1.js";
import { parseIdList, parseFlag } from "../src/config.js";

export async function onRequestPost({ request, env }) {
  const rawBody = new Uint8Array(await request.arrayBuffer());
  const out = await handleLineWebhook(
    { rawBody, signature: request.headers.get("x-line-signature") },
    {
      store: createD1Store(env.DB),
      reply: createLineReplier(env.LINE_CHANNEL_ACCESS_TOKEN),
      config: {
        channelSecret: env.LINE_CHANNEL_SECRET,
        siteUrl: env.SITE_URL || new URL(request.url).origin,
        adminUserIds: parseIdList(env.ADMIN_LINE_USER_IDS),
        autoPublish: parseFlag(env.AUTO_PUBLISH),
      },
    }
  );
  return Response.json(out.body, { status: out.status });
}
